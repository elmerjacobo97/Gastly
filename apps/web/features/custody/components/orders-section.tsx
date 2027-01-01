"use client";

import {
  CheckCircle2Icon,
  ExternalLinkIcon,
  PackageIcon,
  PlusIcon,
  Share2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ProgressCell } from "@/components/progress-cell";
import { DateCell } from "@/components/date-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { StatusBadge } from "@/components/status-badge";
import { TableSearchInput } from "@/components/table-search-input";
import { Button } from "@/components/ui/button";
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
import { CreateMovementDialog } from "@/features/custody/components/create-movement-dialog";
import { buildCustodyStatement } from "@/features/custody/lib/custody-statement";
import {
  type CustodyMovementType,
  type CustodyOrder,
} from "@/features/custody/types/custody-types";
import { dueTone } from "@/lib/due-tone";
import { formatCurrency } from "@/lib/format";
import { matchesQuery } from "@/lib/search";
import { shareStatementPdf } from "@/lib/statement-pdf";

type OrderFilter = "active" | "closed" | "all";

type MovementTarget = { order: CustodyOrder; type: CustodyMovementType };

const FILTER_OPTIONS: { value: OrderFilter; label: string }[] = [
  { value: "active", label: "Activos" },
  { value: "closed", label: "Cerrados" },
  { value: "all", label: "Todos" },
];

type OrdersSectionProps = {
  orders: CustodyOrder[];
  onEdit: (order: CustodyOrder) => void;
  onDelete: (id: string) => void;
  onComplete: (id: string) => void;
};

export function OrdersSection({
  orders,
  onEdit,
  onDelete,
  onComplete,
}: OrdersSectionProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<OrderFilter>("active");
  const [query, setQuery] = useState("");
  const [movement, setMovement] = useState<MovementTarget | null>(null);

  const activeCount = orders.filter(
    (order) => order.status === "active",
  ).length;
  const closedCount = orders.length - activeCount;

  const visibleOrders = useMemo(
    () =>
      orders
        .filter((order) => {
          if (filter === "active") return order.status === "active";
          if (filter === "closed") return order.status !== "active";
          return true;
        })
        .filter((order) =>
          matchesQuery(query, order.personName, order.title, order.notes),
        ),
    [filter, orders, query],
  );

  async function shareOrder(order: CustodyOrder) {
    try {
      await shareStatementPdf(buildCustodyStatement(order));
    } catch {
      toast.error("No se pudo generar el PDF");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Encargos registrados</CardTitle>
        <CardDescription>
          {activeCount} activo{activeCount !== 1 ? "s" : ""} · {closedCount}{" "}
          cerrado{closedCount !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TableSearchInput value={query} onChange={setQuery} />
          <SegmentedControl
            label="Filtrar encargos"
            value={filter}
            onChange={setFilter}
            options={FILTER_OPTIONS}
          />
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Encargo</TableHead>
                <TableHead>Progreso</TableHead>
                <TableHead>Estimado</TableHead>
                <TableHead className="text-right">Depositado</TableHead>
                <TableHead className="text-right">Devuelto</TableHead>
                <TableHead className="text-right">Guardado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleOrders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    Sin resultados.
                  </TableCell>
                </TableRow>
              ) : (
                visibleOrders.map((order) => {
                  const isActive = order.status === "active";
                  const target = order.targetAmount ?? 0;
                  const progressAmount = Math.max(0, order.balanceHeld);
                  const pctProgress =
                    target > 0
                      ? Math.min(
                          100,
                          Math.round((progressAmount / target) * 100),
                        )
                      : null;

                  return (
                    <TableRow key={order.id}>
                      <TableCell>
                        <Link
                          href={`/custody/${order.id}`}
                          className="group flex flex-col"
                        >
                          <div className="flex items-center gap-2">
                            <span className="max-w-48 truncate font-medium group-hover:underline">
                              {order.personName}
                            </span>
                            {order.status === "completed" && (
                              <StatusBadge tone="muted">Completado</StatusBadge>
                            )}
                            {order.status === "cancelled" && (
                              <StatusBadge tone="muted">Cancelado</StatusBadge>
                            )}
                          </div>
                          <span
                            className="line-clamp-2 max-w-64 text-xs whitespace-normal break-words text-muted-foreground"
                            title={order.title}
                          >
                            {order.title}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        {pctProgress === null ? (
                          <span className="text-xs text-muted-foreground">
                            Sin objetivo
                          </span>
                        ) : (
                          <ProgressCell percent={pctProgress}>
                            {formatCurrency(progressAmount)} de{" "}
                            {formatCurrency(target)}
                          </ProgressCell>
                        )}
                      </TableCell>
                      <TableCell>
                        <DateCell
                          value={order.expectedOn}
                          tone={
                            order.expectedOn && isActive
                              ? dueTone(order.expectedOn)
                              : "muted"
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {formatCurrency(order.totalDeposited)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {formatCurrency(order.totalDisbursed)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatCurrency(order.balanceHeld)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {isActive && (
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`Movimiento, ${order.personName}`}
                              onClick={() =>
                                setMovement({ order, type: "deposit" })
                              }
                            >
                              <PlusIcon data-icon="inline-start" />
                              Movimiento
                            </Button>
                          )}
                          <RowActionsMenu
                            itemName={order.personName}
                            onEdit={() => onEdit(order)}
                            onDelete={() => onDelete(order.id)}
                            additionalActions={[
                              {
                                icon: <ExternalLinkIcon />,
                                label: "Ver detalle",
                                onSelect: () =>
                                  router.push(`/custody/${order.id}`),
                              },
                              ...(isActive
                                ? [
                                    {
                                      icon: <CheckCircle2Icon />,
                                      label: "Marcar completado",
                                      onSelect: () => onComplete(order.id),
                                    },
                                  ]
                                : []),
                              {
                                icon: <Share2Icon />,
                                label: "Compartir PDF",
                                onSelect: () => shareOrder(order),
                              },
                            ]}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        {movement && (
          <CreateMovementDialog
            order={movement.order}
            type={movement.type}
            open
            onOpenChange={(open) => {
              if (!open) setMovement(null);
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

export function EmptyOrders() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border-dashed py-16 text-center border">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <PackageIcon className="size-6 text-muted-foreground" />
      </div>
      <div>
        <p className="font-medium">No hay encargos registrados</p>
        <p className="text-sm text-muted-foreground">
          Registra el dinero que te encargan para llevar un historial de
          depósitos y desembolsos.
        </p>
      </div>
    </div>
  );
}
