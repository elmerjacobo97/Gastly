"use client";

import { SummaryMetricCards } from "@/components/summary-metric-cards";
import { formatCurrencyTotals } from "@/lib/currency-totals";
import { type CurrencyTotals } from "@/lib/format";

type MovementsSummaryCardsProps = {
  income: CurrencyTotals;
  expense: CurrencyTotals;
  balance: CurrencyTotals;
  incomeCount: number;
  expenseCount: number;
  refundCount: number;
};

export function MovementsSummaryCards({
  income,
  expense,
  balance,
  incomeCount,
  expenseCount,
  refundCount,
}: MovementsSummaryCardsProps) {
  const expenseDescription =
    refundCount > 0
      ? `${expenseCount} ${expenseCount === 1 ? "gasto" : "gastos"} · ${refundCount} ${refundCount === 1 ? "reembolso" : "reembolsos"}`
      : `${expenseCount} ${expenseCount === 1 ? "registro" : "registros"}`;

  return (
    <SummaryMetricCards
      ariaLabel="Resumen de movimientos"
      cards={[
        {
          title: "Ingresos",
          value: formatCurrencyTotals(income),
          description: `${incomeCount} ${incomeCount === 1 ? "registro" : "registros"}`,
        },
        {
          title: "Gastos",
          value: formatCurrencyTotals(expense),
          description: expenseDescription,
        },
        {
          title: "Diferencia",
          value: formatCurrencyTotals(balance),
          description: "Ingresos menos gastos netos",
          negative: Object.values(balance).some((amount) => amount < 0),
        },
      ]}
      columns={3}
    />
  );
}
