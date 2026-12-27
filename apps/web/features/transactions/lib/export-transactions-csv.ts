import {
  transactionTypeLabel,
  type Transaction,
} from "@/lib/transaction-types";

export function exportTransactionsToCSV(
  transactions: Transaction[],
  filename: string,
) {
  const headers = [
    "Fecha",
    "Tipo",
    "Descripción",
    "Categoría",
    "Evento",
    "Monto",
    "Moneda",
    "Notas",
  ];
  const rows = transactions.map((t) => [
    t.occurredOn,
    transactionTypeLabel(t.type),
    t.description,
    t.category?.name ?? "Sin categoría",
    t.event?.name ?? "",
    t.amount.toString(),
    t.currency,
    t.notes ?? "",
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
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
