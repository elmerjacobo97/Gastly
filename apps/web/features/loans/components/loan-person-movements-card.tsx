"use client";

import { HistoryIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { DateCell } from "@/components/date-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { StatusBadge } from "@/components/status-badge";
import { TableSearchInput } from "@/components/table-search-input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { SegmentedControl } from "@/components/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type LoanMovementRow } from "@/features/loans/types/loan-types";
import { formatCurrency, formatDate } from "@/lib/format";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

type MovementFilter = "all" | "pending" | "history";

const FILTER_OPTIONS: { value: MovementFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "pending", label: "Pendientes" },
  { value: "history", label: "Historial" },
];

// Keeps the row menu reachable when the table scrolls sideways on phones.
const STICKY_CELL_CLASS =
  "max-md:sticky max-md:right-0 max-md:bg-card max-md:shadow-[-1px_0_0_var(--border)]";

const MOVEMENT_COLUMNS = [
  { label: "Fecha", right: false },
  { label: "Tipo", right: false },
  { label: "Descripción", right: false },
  { label: "Estado", right: false },
  { label: "Monto", right: true },
  { label: "Acciones", right: true },
] as const;

function movementLabel(movement: LoanMovementRow) {
  if (movement.kind === "interest") return "Interés";
  if (movement.kind === "payment") {
    if (movement.isSale) return "Te pagó";
    return movement.direction === "lent" ? "Te devolvió" : "Le devolviste";
  }
  if (movement.isSale) return "Le vendiste";
  return movement.direction === "lent" ? "Le prestaste" : "Te prestó";
}

function isIncoming(movement: LoanMovementRow) {
  return movement.kind === "payment"
    ? movement.direction === "lent"
    : movement.direction === "borrowed";
}

function isPendingMovement(movement: LoanMovementRow) {
  return movement.pendingAmount > 0;
}

/** Interest only raises the debt, so it has no cash direction. */
function amountSign(movement: LoanMovementRow) {
  if (movement.kind === "interest") return "";
  return isIncoming(movement) ? "+" : "-";
}

/** Interest has its own rows, so a loan row shows only its principal. */
function MovementStatus({ movement }: { movement: LoanMovementRow }) {
  if (movement.kind === "payment") {
    return <span className="text-xs text-muted-foreground">Abono</span>;
  }
  const pending =
    movement.kind === "interest"
      ? movement.pendingAmount
      : movement.pendingAmount - movement.pendingInterest;
  if (pending <= 0) return <StatusBadge tone="success">Pagado</StatusBadge>;
  return (
    <StatusBadge tone="warning">
      Pendiente {formatCurrency(pending, movement.currency)}
    </StatusBadge>
  );
}

function movementBadgeClass(movement: LoanMovementRow) {
  if (movement.kind === "interest") {
    return "bg-teal-500/10 text-teal-700 dark:text-teal-400";
  }
  if (movement.isSale) {
    return "bg-violet-500/10 text-violet-700 dark:text-violet-400";
  }
  if (movement.kind === "payment") {
    return movement.direction === "lent"
      ? "bg-positive/10 text-positive"
      : "bg-rose-500/10 text-rose-700 dark:text-rose-400";
  }
  return movement.direction === "lent"
    ? "bg-sky-500/10 text-sky-700 dark:text-sky-400"
    : "bg-amber-500/10 text-amber-700 dark:text-amber-400";
}

type LoanPersonMovementsCardProps = {
  movements: LoanMovementRow[];
  onEdit: (movement: LoanMovementRow) => void;
  onDelete: (movement: LoanMovementRow) => void;
};

export function LoanPersonMovementsCard({
  movements,
  onEdit,
  onDelete,
}: LoanPersonMovementsCardProps) {
  const [filter, setFilter] = useState<MovementFilter>("all");
  const [query, setQuery] = useState("");

  const pendingCount = movements.filter(isPendingMovement).length;
  const historyCount = movements.length - pendingCount;

  const visibleMovements = useMemo(
    () =>
      movements
        .filter((movement) => {
          if (filter === "pending") return isPendingMovement(movement);
          if (filter === "history") return !isPendingMovement(movement);
          return true;
        })
        .filter((movement) =>
          matchesQuery(
            query,
            movement.description,
            movement.notes,
            movementLabel(movement),
            String(movement.amount),
          ),
        ),
    [filter, movements, query],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Movimientos</CardTitle>
        <CardDescription>
          {pendingCount} pendiente{pendingCount !== 1 ? "s" : ""} ·{" "}
          {historyCount} en historial
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {movements.length === 0 ? (
          <Empty className="bg-muted/20">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HistoryIcon />
              </EmptyMedia>
              <EmptyTitle>Sin movimientos</EmptyTitle>
              <EmptyDescription>
                Los préstamos, intereses y devoluciones de esta persona
                aparecerán aquí.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <TableSearchInput value={query} onChange={setQuery} />
              <SegmentedControl
                label="Filtrar movimientos"
                value={filter}
                onChange={setFilter}
                options={FILTER_OPTIONS}
              />
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {MOVEMENT_COLUMNS.map((col) => (
                      <TableHead
                        key={col.label}
                        className={cn(
                          col.right && "text-right",
                          col.label === "Acciones" && STICKY_CELL_CLASS,
                        )}
                      >
                        <span
                          className={cn(
                            col.label === "Acciones" && "max-md:sr-only",
                          )}
                        >
                          {col.label}
                        </span>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleMovements.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-24 text-center text-sm text-muted-foreground"
                      >
                        Sin resultados.
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleMovements.map((movement) => {
                      const incoming =
                        movement.kind !== "interest" && isIncoming(movement);
                      const isPending = isPendingMovement(movement);
                      const secondaryNote =
                        movement.kind === "disbursement"
                          ? null
                          : movement.notes;

                      return (
                        <TableRow
                          key={`${movement.kind}-${movement.id}`}
                          className={cn(!isPending && "opacity-85")}
                        >
                          <TableCell>
                            <DateCell value={movement.occurredOn} />
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={movementBadgeClass(movement)}
                              variant="secondary"
                            >
                              {movementLabel(movement)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex min-w-0 max-w-72 flex-col whitespace-normal">
                              <span
                                className="line-clamp-2 font-medium break-words"
                                title={movement.description ?? undefined}
                              >
                                {movement.description || "—"}
                              </span>
                              {secondaryNote && (
                                <span
                                  className="line-clamp-1 text-xs text-muted-foreground"
                                  title={secondaryNote}
                                >
                                  {secondaryNote}
                                </span>
                              )}
                              {movement.kind === "disbursement" &&
                                movement.interestRate > 0 && (
                                  <span className="text-xs text-muted-foreground tabular-nums">
                                    {movement.interestRate}% mensual
                                    {movement.nextInterestOn &&
                                      ` · Próximo interés: ${formatDate(movement.nextInterestOn)}`}
                                  </span>
                                )}
                              {movement.principalOnly && (
                                <span className="text-xs text-muted-foreground">
                                  Solo capital
                                </span>
                              )}
                              {movement.interestPaid > 0 && (
                                <span className="text-xs text-muted-foreground tabular-nums">
                                  Interés{" "}
                                  {formatCurrency(
                                    movement.interestPaid,
                                    movement.currency,
                                  )}{" "}
                                  · Capital{" "}
                                  {formatCurrency(
                                    movement.amount - movement.interestPaid,
                                    movement.currency,
                                  )}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <MovementStatus movement={movement} />
                          </TableCell>
                          <TableCell
                            className={cn(
                              "text-right font-medium tabular-nums",
                              incoming ? "text-positive" : "text-foreground",
                            )}
                          >
                            {amountSign(movement)}
                            {formatCurrency(movement.amount, movement.currency)}
                          </TableCell>
                          <TableCell
                            className={cn("text-right", STICKY_CELL_CLASS)}
                          >
                            {movement.kind !== "interest" && (
                              <div className="flex items-center justify-end gap-1">
                                <RowActionsMenu
                                  itemName={
                                    movement.description ||
                                    formatDate(movement.occurredOn)
                                  }
                                  editLabel="Editar movimiento"
                                  onEdit={
                                    isPending || movement.kind === "payment"
                                      ? () => onEdit(movement)
                                      : undefined
                                  }
                                  onDelete={() => onDelete(movement)}
                                />
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
