"use client";

import { endOfMonth, format, startOfMonth } from "date-fns";
import { es } from "date-fns/locale";
import { DownloadIcon } from "lucide-react";
import { type ReactNode, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CsvExportConfirmDialog } from "@/components/csv-export-confirm-dialog";
import { MonthNav } from "@/components/month-nav";
import { CreateTransactionDialog } from "@/components/create-transaction-dialog";
import { EditTransactionDialog } from "@/features/transactions/components/edit-transaction-dialog";
import { MovementsSummaryCards } from "@/features/transactions/components/movements-summary-cards";
import {
  MovementsTable,
  type TypeFilter,
} from "@/features/transactions/components/movements-table";
import { exportTransactionsToCSV } from "@/features/transactions/lib/export-transactions-csv";
import { computeSummary } from "@/features/transactions/lib/transactions-api";
import {
  transactionAddLabel,
  movementsCardTitle,
} from "@/features/transactions/lib/movements-labels";
import { deleteTransaction } from "@/features/transactions/server/actions";
import { type Transaction } from "@/lib/transaction-types";
import { type Category } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";
import { unwrapAction } from "@/lib/action-result";

type MovementsPanelProps = {
  transactions: Transaction[];
  categories: Category[];
  events: EventRef[];
  month: string;
  /** Composed by the route: features do not import each other. */
  paymentAlertsInbox?: ReactNode;
};

export function MovementsPanel({
  transactions,
  categories,
  events,
  month: monthStr,
  paymentAlertsInbox,
}: MovementsPanelProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [editTransaction, setEditTransaction] = useState<Transaction | null>(
    null,
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [csvConfirmOpen, setCsvConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const month = useMemo(() => new Date(`${monthStr}-01T12:00:00`), [monthStr]);

  const rows = useMemo(
    () =>
      typeFilter === "all"
        ? transactions
        : transactions.filter((t) => t.type === typeFilter),
    [transactions, typeFilter],
  );

  const csvMonthLabel = format(month, "MMMM yyyy", { locale: es });
  const csvFrom = format(startOfMonth(month), "d 'de' MMMM", { locale: es });
  const csvTo = format(endOfMonth(month), "d 'de' MMMM yyyy", { locale: es });
  const csvFilename = `eskala-cash-transacciones-${format(month, "yyyy-MM")}.csv`;

  const summary = computeSummary(rows);
  const incomeCount = rows.filter((t) => t.type === "income").length;
  const expenseCount = rows.filter((t) => t.type === "expense").length;
  const refundCount = rows.filter((t) => t.type === "refund").length;

  function handleDelete(id: string) {
    startTransition(async () => {
      try {
        unwrapAction(await deleteTransaction(id));
        toast.success("Transacción eliminada");
        setDeleteId(null);
      } catch (error) {
        toast.error("No se pudo eliminar la transacción", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  const addLabel = transactionAddLabel(typeFilter);

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-pixel text-3xl">Transacciones</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gestiona todos tus ingresos, gastos y reembolsos en un solo lugar.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MonthNav value={month} allowFuture />
          <Button
            variant="outline"
            disabled={rows.length === 0}
            onClick={() => setCsvConfirmOpen(true)}
          >
            <DownloadIcon />
            <span className="hidden sm:inline">Exportar CSV</span>
          </Button>
          <CreateTransactionDialog
            categories={categories}
            events={events}
            defaultType={typeFilter === "all" ? "expense" : typeFilter}
            lockType={typeFilter !== "all"}
            triggerLabel={addLabel}
          />
        </div>
      </section>

      {paymentAlertsInbox}

      {rows.length > 0 && (
        <MovementsSummaryCards
          income={summary.income}
          expense={summary.expenses}
          balance={summary.balance}
          incomeCount={incomeCount}
          expenseCount={expenseCount}
          refundCount={refundCount}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {movementsCardTitle(typeFilter)}
          </CardTitle>
          <CardDescription>
            {rows.length} registro{rows.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MovementsTable
            rows={rows}
            categories={categories}
            events={events}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            onEdit={setEditTransaction}
            onDelete={setDeleteId}
          />
        </CardContent>
      </Card>

      {editTransaction && (
        <EditTransactionDialog
          transaction={editTransaction}
          categories={categories}
          events={events}
          open={Boolean(editTransaction)}
          onOpenChange={(o) => !o && setEditTransaction(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        description="Se eliminará esta transacción permanentemente."
        pending={isPending}
        onConfirm={() => deleteId && handleDelete(deleteId)}
      />
      <CsvExportConfirmDialog
        open={csvConfirmOpen}
        onOpenChange={setCsvConfirmOpen}
        title="Exportar transacciones"
        description={`Se descargará un archivo CSV con ${rows.length} transacción${rows.length !== 1 ? "es" : ""} del ${csvFrom} al ${csvTo} (${csvMonthLabel}).`}
        onConfirm={() => exportTransactionsToCSV(rows, csvFilename)}
      />
    </main>
  );
}
