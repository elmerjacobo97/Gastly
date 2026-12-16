import { format } from "date-fns";

import {
  type LoanCurrencyTotal,
  type LoanMovementRow,
  type LoanPersonGroup,
} from "@/features/loans/types/loan-types";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  type Statement,
  type StatementTable,
  statementFileName,
} from "@/lib/statement-pdf";

type AccountStatementInput = {
  group: LoanPersonGroup;
  movements: LoanMovementRow[];
  ownerName: string;
  today?: Date;
};

function pendingTable(
  heading: string,
  movements: LoanMovementRow[],
): StatementTable {
  return {
    heading,
    columns: ["Fecha", "Concepto", "Original", "Pendiente"],
    rows: movements.map((movement) => [
      formatDate(movement.occurredOn),
      movement.description ?? "",
      formatCurrency(movement.amount, movement.currency),
      formatCurrency(movement.pendingAmount, movement.currency),
    ]),
    amountColumns: [2, 3],
  };
}

function balanceLine(
  total: LoanCurrencyTotal,
  ownerName: string,
  personName: string,
) {
  if (total.net === 0) return "A mano";
  const debtor = total.net > 0 ? personName : ownerName;
  return `${debtor} debe ${formatCurrency(Math.abs(total.net), total.currency)}`;
}

/** What is still pending between the owner and one person. */
export function buildAccountStatement({
  group,
  movements,
  ownerName,
  today = new Date(),
}: AccountStatementInput): Statement {
  const issuedOn = format(today, "yyyy-MM-dd");
  const pending = movements
    .filter(
      (movement) =>
        movement.kind === "disbursement" && movement.pendingAmount > 0,
    )
    .toSorted((a, b) => a.occurredOn.localeCompare(b.occurredOn));

  const tables = [
    {
      heading: `${group.personName} debe a ${ownerName}`,
      movements: pending.filter((movement) => movement.direction === "lent"),
    },
    {
      heading: `${ownerName} debe a ${group.personName}`,
      movements: pending.filter(
        (movement) => movement.direction === "borrowed",
      ),
    },
  ]
    .filter((section) => section.movements.length > 0)
    .map((section) => pendingTable(section.heading, section.movements));

  return {
    fileName: statementFileName("estado", group.personName, issuedOn),
    title: "Estado de cuenta",
    subtitle: `${ownerName} y ${group.personName} · ${formatDate(issuedOn)}`,
    highlights:
      tables.length === 0
        ? ["Sin saldos pendientes."]
        : group.totals.map((total) =>
            balanceLine(total, ownerName, group.personName),
          ),
    tables,
  };
}
