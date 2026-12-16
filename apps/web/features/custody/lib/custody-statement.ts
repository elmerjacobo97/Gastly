import { format } from "date-fns";

import { type CustodyOrder } from "@/features/custody/types/custody-types";
import { formatCurrency, formatDate } from "@/lib/format";
import { type Statement, statementFileName } from "@/lib/statement-pdf";

/** Full history of one order with the amount held after each movement. */
export function buildCustodyStatement(
  order: CustodyOrder,
  today = new Date(),
): Statement {
  const issuedOn = format(today, "yyyy-MM-dd");
  let held = 0;
  const rows = order.movements
    .toSorted((a, b) => a.occurredOn.localeCompare(b.occurredOn))
    .map((movement) => {
      const isDeposit = movement.type === "deposit";
      held += isDeposit ? movement.amount : -movement.amount;
      return [
        formatDate(movement.occurredOn),
        isDeposit ? "Recibido" : "Entrega",
        `${isDeposit ? "+" : "-"} ${formatCurrency(movement.amount)}`,
        formatCurrency(held),
      ];
    });

  const highlights = [`Guardado: ${formatCurrency(order.balanceHeld)}`];
  if (order.targetAmount != null) {
    highlights.push(`Meta: ${formatCurrency(order.targetAmount)}`);
  }

  return {
    fileName: statementFileName("encargo", order.personName, issuedOn),
    title: "Resumen de encargo",
    subtitle: `${order.personName} · ${order.title} · ${formatDate(issuedOn)}`,
    highlights,
    tables: [
      {
        columns: ["Fecha", "Movimiento", "Monto", "Guardado"],
        rows,
        amountColumns: [2, 3],
      },
    ],
  };
}
