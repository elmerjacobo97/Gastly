import { round2 } from "@eskala/loan-interest";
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

/** Interest has its own rows, so a loan row counts only its principal. */
function rowPendingAmount(movement: LoanMovementRow) {
  return movement.kind === "interest"
    ? movement.pendingAmount
    : round2(movement.pendingAmount - movement.pendingInterest);
}

function rowConcept(movement: LoanMovementRow) {
  if (movement.kind !== "interest") return movement.description ?? "";
  const concept = `Interés ${movement.description}`;
  return movement.notes ? `${concept} · ${movement.notes}` : concept;
}

function pendingTable(
  heading: string,
  movements: LoanMovementRow[],
): StatementTable {
  return {
    heading,
    columns: ["Fecha", "Concepto", "Original", "Pendiente"],
    rows: movements.map((movement) => [
      formatDate(movement.occurredOn),
      rowConcept(movement),
      formatCurrency(movement.amount, movement.currency),
      formatCurrency(rowPendingAmount(movement), movement.currency),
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

/** Only for one-way debts: with a netted balance the parts would not add up. */
function interestLines(total: LoanCurrencyTotal, pending: LoanMovementRow[]) {
  if (total.lent > 0 && total.borrowed > 0) return [];
  const interest = round2(
    pending
      .filter(
        (movement) =>
          movement.kind === "interest" && movement.currency === total.currency,
      )
      .reduce((sum, movement) => sum + movement.pendingAmount, 0),
  );
  if (interest <= 0) return [];
  const principal = round2(Math.abs(total.net) - interest);
  return [
    `Capital ${formatCurrency(principal, total.currency)} + interés ${formatCurrency(interest, total.currency)}`,
  ];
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
        movement.kind !== "payment" && rowPendingAmount(movement) > 0,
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
        : group.totals.flatMap((total) => [
            balanceLine(total, ownerName, group.personName),
            ...interestLines(total, pending),
          ]),
    tables,
  };
}
