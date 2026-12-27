"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { HistoryIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { InlineRowActions } from "@/components/inline-row-actions";
import { TableSearchInput } from "@/components/table-search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import { type LoanMovementRow } from "@/features/loans/types/loan-types";
import { formatCurrency } from "@/lib/format";

function formatLoanDate(value: string) {
  return format(new Date(`${value}T12:00:00`), "d MMM yyyy", { locale: es });
}

function movementLabel(movement: LoanMovementRow) {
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

function isActive(movement: LoanMovementRow) {
  return movement.kind === "disbursement" && movement.pendingAmount > 0;
}

function movementBadgeClass(movement: LoanMovementRow) {
  if (movement.isSale) {
    return "bg-violet-500/10 text-violet-700 dark:text-violet-400";
  }
  if (movement.kind === "payment") {
    return movement.direction === "lent"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
      : "bg-rose-500/10 text-rose-700 dark:text-rose-400";
  }
  return movement.direction === "lent"
    ? "bg-sky-500/10 text-sky-700 dark:text-sky-400"
    : "bg-amber-500/10 text-amber-700 dark:text-amber-400";
}

function matchesMovement(movement: LoanMovementRow, term: string) {
  return [
    movement.description,
    movement.notes,
    movementLabel(movement),
    String(movement.amount),
  ]
    .filter(Boolean)
    .some((value) => value!.toLowerCase().includes(term));
}

function LoanMovementItem({
  movement,
  onPay,
  onEdit,
  onDelete,
}: {
  movement: LoanMovementRow;
  onPay: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const incoming = isIncoming(movement);
  const isPending = isActive(movement);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
        isPending ? "" : "opacity-75"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">
            {formatLoanDate(movement.occurredOn)}
          </span>
          <Badge className={movementBadgeClass(movement)} variant="secondary">
            {movementLabel(movement)}
          </Badge>
          {movement.kind === "disbursement" && movement.interestRate > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {movement.interestRate}% mensual
            </span>
          )}
        </div>
        {movement.description && (
          <p className="mt-1 text-sm">{movement.description}</p>
        )}
        {movement.kind === "payment" && movement.notes && (
          <p className="mt-0.5 text-xs text-muted-foreground italic">
            {movement.notes}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="text-right">
          <span
            className={`text-sm font-semibold tabular-nums ${
              incoming
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-destructive"
            }`}
          >
            {incoming ? "+" : "-"}
            {formatCurrency(movement.amount, movement.currency)}
          </span>
          {movement.kind === "disbursement" && (
            <span className="block text-xs text-muted-foreground tabular-nums">
              {isPending
                ? `Pendiente ${formatCurrency(movement.pendingAmount, movement.currency)}`
                : "Pagado"}
            </span>
          )}
        </div>
        {isPending && (
          <Button size="sm" variant="outline" onClick={onPay}>
            {movement.direction === "lent" ? "Cobrar" : "Pagar"}
          </Button>
        )}
        <InlineRowActions
          onEdit={isPending ? onEdit : undefined}
          onDelete={onDelete}
          editLabel="Editar movimiento"
          deleteLabel="Eliminar movimiento"
        />
      </div>
    </div>
  );
}

function LoanMovementsSection({
  title,
  movements,
  muted = false,
  onPay,
  onEdit,
  onDelete,
}: {
  title: string;
  muted?: boolean;
  movements: LoanMovementRow[];
  onPay: (movement: LoanMovementRow) => void;
  onEdit: (movement: LoanMovementRow) => void;
  onDelete: (movement: LoanMovementRow) => void;
}) {
  if (movements.length === 0) return null;

  return (
    <section
      className={`flex flex-col ${muted ? "rounded-lg border bg-muted/30 px-4 py-3" : ""}`}
    >
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title} · {movements.length}
      </h3>
      {movements.map((movement, index) => (
        <div className="flex flex-col" key={`${movement.kind}-${movement.id}`}>
          {index > 0 && <Separator />}
          <LoanMovementItem
            movement={movement}
            onDelete={() => onDelete(movement)}
            onEdit={() => onEdit(movement)}
            onPay={() => onPay(movement)}
          />
        </div>
      ))}
    </section>
  );
}

type LoanPersonMovementsCardProps = {
  movements: LoanMovementRow[];
  onPay: (movement: LoanMovementRow) => void;
  onEdit: (movement: LoanMovementRow) => void;
  onDelete: (movement: LoanMovementRow) => void;
};

export function LoanPersonMovementsCard({
  movements,
  onPay,
  onEdit,
  onDelete,
}: LoanPersonMovementsCardProps) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const visibleMovements = useMemo(
    () =>
      term
        ? movements.filter((movement) => matchesMovement(movement, term))
        : movements,
    [movements, term],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Movimientos</CardTitle>
        <CardDescription>
          {visibleMovements.length} movimiento
          {visibleMovements.length !== 1 ? "s" : ""} registrado
          {visibleMovements.length !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <TableSearchInput value={query} onChange={setQuery} />

        {visibleMovements.length === 0 ? (
          <Empty className="bg-muted/20">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HistoryIcon />
              </EmptyMedia>
              <EmptyTitle>
                {term ? "Sin resultados" : "Sin movimientos"}
              </EmptyTitle>
              <EmptyDescription>
                {term
                  ? "Prueba con otro motivo, nota o monto."
                  : "Los préstamos y devoluciones de esta persona aparecerán aquí."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-6">
            <LoanMovementsSection
              movements={visibleMovements.filter(isActive)}
              onDelete={onDelete}
              onEdit={onEdit}
              onPay={onPay}
              title="Pendientes"
            />
            <LoanMovementsSection
              movements={visibleMovements.filter(
                (movement) => !isActive(movement),
              )}
              onDelete={onDelete}
              onEdit={onEdit}
              onPay={onPay}
              muted
              title="Historial"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
