import { type TransactionType } from "@/lib/transaction-types";

type MovementsTypeFilter = "all" | TransactionType;

export function transactionAddLabel(typeFilter: MovementsTypeFilter) {
  if (typeFilter === "income") return "Nuevo ingreso";
  if (typeFilter === "expense") return "Nuevo gasto";
  if (typeFilter === "refund") return "Nuevo reembolso";
  return "Nueva transacción";
}

export function movementsCardTitle(typeFilter: MovementsTypeFilter) {
  if (typeFilter === "all") return "Todas las transacciones";
  if (typeFilter === "refund") return "Reembolsos";
  return typeFilter === "expense" ? "Gastos" : "Ingresos";
}
