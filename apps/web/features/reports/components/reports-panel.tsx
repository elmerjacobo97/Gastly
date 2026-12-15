"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { DownloadIcon, PrinterIcon } from "lucide-react";
import {
  endOfMonth,
  endOfYear,
  format,
  startOfMonth,
  startOfYear,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import { CsvExportConfirmDialog } from "@/components/csv-export-confirm-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import {
  transactionTypeLabel,
  type Transaction,
} from "@/lib/transaction-types";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/format";
import { type ReportTypeFilter } from "@/features/reports/components/reports-visuals";

// recharts is heavy, so the charts load after the rest of the page.
const ReportsVisuals = dynamic(
  () =>
    import("@/features/reports/components/reports-visuals").then(
      (module) => module.ReportsVisuals,
    ),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-lg" />,
  },
);

type Period = "1m" | "3m" | "6m" | "year" | "last-year";

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "1m", label: "Este mes" },
  { value: "3m", label: "3 meses" },
  { value: "6m", label: "6 meses" },
  { value: "year", label: "Este año" },
  { value: "last-year", label: "Año pasado" },
];

function getPeriodDates(period: Period): {
  from: string;
  to: string;
  label: string;
} {
  const today = new Date();
  switch (period) {
    case "1m":
      return {
        from: format(startOfMonth(today), "yyyy-MM-dd"),
        to: format(endOfMonth(today), "yyyy-MM-dd"),
        label: format(today, "MMMM yyyy", { locale: es }),
      };
    case "3m":
      return {
        from: format(startOfMonth(subMonths(today, 2)), "yyyy-MM-dd"),
        to: format(endOfMonth(today), "yyyy-MM-dd"),
        label: "Últimos 3 meses",
      };
    case "6m":
      return {
        from: format(startOfMonth(subMonths(today, 5)), "yyyy-MM-dd"),
        to: format(endOfMonth(today), "yyyy-MM-dd"),
        label: "Últimos 6 meses",
      };
    case "year":
      return {
        from: format(startOfYear(today), "yyyy-MM-dd"),
        to: format(endOfYear(today), "yyyy-MM-dd"),
        label: `Año ${today.getFullYear()}`,
      };
    case "last-year": {
      const lastYear = new Date(today.getFullYear() - 1, 0, 1);
      return {
        from: format(startOfYear(lastYear), "yyyy-MM-dd"),
        to: format(endOfYear(lastYear), "yyyy-MM-dd"),
        label: `Año ${today.getFullYear() - 1}`,
      };
    }
  }
}

function computeMonthlyData(transactions: Transaction[]) {
  const map: Record<string, { income: number; expenses: number }> = {};
  for (const transaction of transactions) {
    const key = transaction.occurredOn.slice(0, 7);
    const entry = map[key] ?? { income: 0, expenses: 0 };
    if (transaction.type === "income") entry.income += transaction.amount;
    else if (transaction.type === "refund")
      entry.expenses -= transaction.amount;
    else entry.expenses += transaction.amount;
    map[key] = entry;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, data]) => ({
      month: format(new Date(`${key}-15`), "MMM", { locale: es }),
      income: data.income,
      expenses: Math.max(0, data.expenses),
    }));
}

function computeCategoryBreakdown(transactions: Transaction[]) {
  const map: Record<string, { amount: number; color: string; icon: string }> =
    {};
  for (const transaction of transactions) {
    const name = transaction.category?.name ?? "Sin categoría";
    const entry = map[name] ?? {
      amount: 0,
      color: transaction.category?.color ?? "gray",
      icon: transaction.category?.icon ?? "tag",
    };
    entry.amount +=
      transaction.type === "refund" ? -transaction.amount : transaction.amount;
    map[name] = entry;
  }
  const positiveEntries = Object.entries(map).filter(
    ([, entry]) => entry.amount > 0,
  );
  const total = positiveEntries.reduce(
    (sum, [, entry]) => sum + entry.amount,
    0,
  );
  return positiveEntries
    .map(([name, entry]) => ({
      name,
      ...entry,
      pct: total > 0 ? Math.round((entry.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);
}

function computeRecurringVsVariable(transactions: Transaction[]) {
  const map: Record<string, { recurring: number; variable: number }> = {};
  for (const transaction of transactions.filter(
    (item) => item.type === "expense" || item.type === "refund",
  )) {
    const key = transaction.occurredOn.slice(0, 7);
    const entry = map[key] ?? { recurring: 0, variable: 0 };
    if (transaction.type === "refund") entry.variable -= transaction.amount;
    else if (transaction.recurringExpenseId)
      entry.recurring += transaction.amount;
    else entry.variable += transaction.amount;
    map[key] = entry;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, data]) => ({
      month: format(new Date(`${key}-15`), "MMM", { locale: es }),
      recurring: data.recurring,
      variable: Math.max(0, data.variable),
    }));
}

function exportToCSV(transactions: Transaction[], filename: string) {
  const headers = [
    "Fecha",
    "Tipo",
    "Descripción",
    "Categoría",
    "Monto",
    "Moneda",
    "Notas",
  ];
  const rows = transactions.map((transaction) => [
    transaction.occurredOn,
    transactionTypeLabel(transaction.type),
    transaction.description,
    transaction.category?.name ?? "Sin categoría",
    transaction.amount.toString(),
    transaction.currency,
    transaction.notes ?? "",
  ]);
  const csvContent = [headers, ...rows]
    .map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");
  const blob = new Blob(["﻿" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

type ReportsPanelProps = {
  transactions: Transaction[];
};

export function ReportsPanel({ transactions }: ReportsPanelProps) {
  const [period, setPeriod] = useState<Period>("3m");
  const [currency, setCurrency] = useState<CurrencyCode>(
    () =>
      transactions.find((transaction) => transaction.currency === "PEN")
        ?.currency ??
      transactions[0]?.currency ??
      "PEN",
  );
  const [csvConfirmOpen, setCsvConfirmOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<ReportTypeFilter>("expense");
  const {
    from: fromDate,
    to: toDate,
    label: periodLabel,
  } = getPeriodDates(period);
  const all = transactions.filter(
    (transaction) =>
      transaction.occurredOn >= fromDate && transaction.occurredOn <= toDate,
  );
  const currencyTransactions = all.filter(
    (transaction) => transaction.currency === currency,
  );
  const totalIncome = currencyTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const grossExpenses = currencyTransactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const totalRefunds = currencyTransactions
    .filter((transaction) => transaction.type === "refund")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const rawNetExpenses = grossExpenses - totalRefunds;
  const totalExpenses = Math.max(0, rawNetExpenses);
  const balance = totalIncome - rawNetExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : 0;
  const recurringExpenses = currencyTransactions.filter(
    (transaction) =>
      transaction.type === "expense" && transaction.recurringExpenseId,
  );
  const variableExpenses = currencyTransactions.filter(
    (transaction) =>
      transaction.type === "expense" && !transaction.recurringExpenseId,
  );
  const totalRecurring = recurringExpenses.reduce(
    (sum, transaction) => sum + transaction.amount,
    0,
  );
  const totalVariable = Math.max(
    0,
    variableExpenses.reduce((sum, transaction) => sum + transaction.amount, 0) -
      totalRefunds,
  );
  const monthlyData = computeMonthlyData(currencyTransactions);
  const recurringVsVariableData =
    computeRecurringVsVariable(currencyTransactions);
  const breakdownType = typeFilter === "all" ? "expense" : typeFilter;
  const filteredForBreakdown = currencyTransactions.filter((transaction) =>
    breakdownType === "expense"
      ? transaction.type === "expense" || transaction.type === "refund"
      : transaction.type === breakdownType,
  );
  const categoryBreakdown = computeCategoryBreakdown(filteredForBreakdown);
  const maxCategory = categoryBreakdown[0]?.amount ?? 1;

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6 print:p-0">
      <section className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Reportes
            </h1>
            <p className="mt-1 text-sm capitalize text-muted-foreground">
              {periodLabel}
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <Button
              variant="outline"
              disabled={all.length === 0}
              onClick={() => setCsvConfirmOpen(true)}
            >
              <DownloadIcon />
              Exportar CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <PrinterIcon />
              Imprimir
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <SegmentedControl
            value={period}
            onChange={setPeriod}
            options={PERIOD_OPTIONS}
          />
          <div role="group" aria-label="Moneda de reportes">
            <SegmentedControl
              value={currency}
              onChange={setCurrency}
              options={CURRENCY_CODES.map((code) => ({
                value: code,
                label: code,
              }))}
            />
          </div>
        </div>
      </section>

      <ReportsVisuals
        monthlyData={monthlyData}
        recurringVsVariableData={recurringVsVariableData}
        categoryBreakdown={categoryBreakdown}
        maxCategory={maxCategory}
        currency={currency}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        totalIncome={totalIncome}
        totalExpenses={totalExpenses}
        balance={balance}
        savingsRate={savingsRate}
        totalRecurring={totalRecurring}
        totalVariable={totalVariable}
        recurringCount={recurringExpenses.length}
        variableCount={variableExpenses.length}
      />

      <CsvExportConfirmDialog
        open={csvConfirmOpen}
        onOpenChange={setCsvConfirmOpen}
        title="Exportar reporte"
        description={`Se descargará un archivo CSV con ${all.length} transacción${all.length !== 1 ? "es" : ""} de todas las monedas del ${fromDate} al ${toDate} (${periodLabel}).`}
        onConfirm={() =>
          exportToCSV(all, `gastly-reporte-${fromDate}-${toDate}.csv`)
        }
      />
    </main>
  );
}
