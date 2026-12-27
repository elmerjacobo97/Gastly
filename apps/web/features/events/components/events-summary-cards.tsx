import {
  SummaryMetricCards,
  type SummaryMetricCard,
} from "@/components/summary-metric-cards";
import { SignedCurrencyTotals } from "@/components/signed-currency-totals";
import { type EventSummary } from "@/lib/event-types";
import { CURRENCY_CODES, type CurrencyTotals } from "@/lib/format";

type EventsSummaryCardsProps = {
  events: EventSummary[];
};

function mergeCurrencyTotals(list: CurrencyTotals[]): CurrencyTotals {
  const merged: CurrencyTotals = {};
  for (const totals of list) {
    for (const code of CURRENCY_CODES) {
      if (totals[code] !== undefined) {
        merged[code] = (merged[code] ?? 0) + (totals[code] ?? 0);
      }
    }
  }
  return merged;
}

function summarizeActiveBudgets(activeEvents: EventSummary[]) {
  const totals: CurrencyTotals = {};
  let withBudget = 0;
  let overBudget = 0;

  for (const event of activeEvents) {
    if (event.budgetAmount === null) continue;
    withBudget += 1;
    totals[event.currency] = (totals[event.currency] ?? 0) + event.budgetAmount;
    if (event.isOverBudget) overBudget += 1;
  }

  return { totals, withBudget, overBudget };
}

function budgetDescription(withBudget: number, overBudget: number): string {
  if (overBudget > 0) {
    return `${overBudget} evento${overBudget !== 1 ? "s" : ""} excedido${overBudget !== 1 ? "s" : ""}`;
  }
  if (withBudget > 0) {
    return `En ${withBudget} evento${withBudget !== 1 ? "s" : ""} con límite`;
  }
  return "Opcional al crear o editar un evento";
}

function buildEventsSummaryCards(events: EventSummary[]): SummaryMetricCard[] {
  const activeEvents = events.filter((event) => event.status === "active");
  const archivedCount = events.length - activeEvents.length;
  const activeExpenses = mergeCurrencyTotals(
    activeEvents.map((event) => event.expenses),
  );
  const movementCount = activeEvents.reduce(
    (sum, event) => sum + event.transactionCount,
    0,
  );
  const budgets = summarizeActiveBudgets(activeEvents);

  return [
    {
      title: "Eventos activos",
      value: String(activeEvents.length),
      description:
        archivedCount > 0
          ? `${archivedCount} archivado${archivedCount !== 1 ? "s" : ""}`
          : "Listos para agrupar movimientos",
    },
    {
      title: "Gastado en activos",
      value: <SignedCurrencyTotals totals={activeExpenses} />,
      description: `${movementCount} movimientos asociados`,
    },
    {
      title: "Presupuesto activo",
      value:
        budgets.withBudget > 0 ? (
          <SignedCurrencyTotals totals={budgets.totals} />
        ) : (
          "Sin definir"
        ),
      description: budgetDescription(budgets.withBudget, budgets.overBudget),
      negative: budgets.overBudget > 0,
    },
  ];
}

export function EventsSummaryCards({ events }: EventsSummaryCardsProps) {
  return (
    <SummaryMetricCards
      ariaLabel="Resumen de eventos"
      cards={buildEventsSummaryCards(events)}
      columns={3}
    />
  );
}
