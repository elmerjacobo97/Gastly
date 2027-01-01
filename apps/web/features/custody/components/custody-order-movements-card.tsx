"use client";

import { useMemo, useState } from "react";

import { DateCell } from "@/components/date-cell";
import { InlineRowActions } from "@/components/inline-row-actions";
import { StatusBadge } from "@/components/status-badge";
import { TableSearchInput } from "@/components/table-search-input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SegmentedControl } from "@/components/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { METHOD_LABELS } from "@/features/custody/lib/method-labels";
import {
  type CustodyMovement,
  type CustodyMovementRow,
  type CustodyOrder,
} from "@/features/custody/types/custody-types";
import { formatCurrency, formatDate } from "@/lib/format";
import { matchesQuery } from "@/lib/search";

type MovementFilter = "all" | "deposit" | "disbursement";

const FILTER_OPTIONS: { value: MovementFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "deposit", label: "Depósitos" },
  { value: "disbursement", label: "Desembolsos" },
];

const COLUMNS = [
  { label: "Fecha", right: false },
  { label: "Tipo", right: false },
  { label: "Método", right: false },
  { label: "Notas", right: false },
  { label: "Monto", right: true },
  { label: "Acciones", right: true },
] as const;

type CustodyOrderMovementsCardProps = {
  order: CustodyOrder;
  onEdit: (movement: CustodyMovementRow) => void;
  onDelete: (movementId: string) => void;
};

function toMovementRow(
  order: CustodyOrder,
  movement: CustodyMovement,
): CustodyMovementRow {
  return {
    ...movement,
    personName: order.personName,
    orderTitle: order.title,
    orderStatus: order.status,
  };
}

export function CustodyOrderMovementsCard({
  order,
  onEdit,
  onDelete,
}: CustodyOrderMovementsCardProps) {
  const [filter, setFilter] = useState<MovementFilter>("all");
  const [query, setQuery] = useState("");

  const visibleMovements = useMemo(
    () =>
      order.movements
        .filter((m) => filter === "all" || m.type === filter)
        .filter((m) =>
          matchesQuery(
            query,
            m.notes,
            m.method ? METHOD_LABELS[m.method] : null,
            m.occurredOn,
          ),
        ),
    [filter, order.movements, query],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Movimientos del encargo</CardTitle>
        <CardDescription>
          {visibleMovements.length} movimiento
          {visibleMovements.length !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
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
                {COLUMNS.map((col) => (
                  <TableHead
                    key={col.label}
                    className={col.right ? "text-right" : undefined}
                  >
                    {col.label}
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
                    Sin movimientos registrados.
                  </TableCell>
                </TableRow>
              ) : (
                visibleMovements.map((movement) => {
                  const isDeposit = movement.type === "deposit";
                  return (
                    <TableRow key={movement.id}>
                      <TableCell>
                        <DateCell value={movement.occurredOn} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={isDeposit ? "success" : "danger"}>
                          {isDeposit ? "Depósito" : "Desembolso"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {movement.method ? METHOD_LABELS[movement.method] : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        <span className="line-clamp-2 max-w-60 whitespace-normal break-words">
                          {movement.notes || "—"}
                        </span>
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium tabular-nums ${
                          isDeposit ? "text-positive" : "text-foreground"
                        }`}
                      >
                        {isDeposit ? "+" : "-"}
                        {formatCurrency(movement.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <InlineRowActions
                          onEdit={() => onEdit(toMovementRow(order, movement))}
                          onDelete={() => onDelete(movement.id)}
                          editLabel={`Editar movimiento del ${formatDate(movement.occurredOn)}`}
                          deleteLabel={`Eliminar movimiento del ${formatDate(movement.occurredOn)}`}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
