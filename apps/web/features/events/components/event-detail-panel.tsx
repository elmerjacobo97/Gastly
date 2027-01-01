"use client";

import { ArchiveIcon, ArchiveRestoreIcon, PencilIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { toast } from "sonner";

import { CategoryIconBadge } from "@/components/category-icon-badge";
import { getCategoryColorHex } from "@/components/category-icon-data";
import { DetailPageHeader } from "@/components/detail-page-header";
import { ProgressCell } from "@/components/progress-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { SignedCurrencyTotals } from "@/components/signed-currency-totals";
import { StatusBadge } from "@/components/status-badge";
import {
  SummaryMetricCards,
  type SummaryMetricCard,
} from "@/components/summary-metric-cards";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditEventDialog } from "@/features/events/components/edit-event-dialog";
import { formatEventDateRange } from "@/features/events/lib/event-calculations";
import { deleteEvent, setEventStatus } from "@/features/events/server/actions";
import { formatCurrencyTotals } from "@/lib/currency-totals";
import {
  type EventCategoryBreakdownItem,
  type EventSummary,
} from "@/lib/event-types";
import { formatCurrency } from "@/lib/format";
import { unwrapAction } from "@/lib/action-result";

type EventDetailPanelProps = {
  event: EventSummary;
  breakdown: EventCategoryBreakdownItem[];
  addTransactionSlot: ReactNode;
  transactionsSection: ReactNode;
};

function describeBudget(event: EventSummary): string {
  if (event.budgetRemaining === null || event.budgetProgress === null) {
    return "Edita el evento para fijar un límite";
  }
  if (event.isOverBudget) {
    return `Excedido por ${formatCurrency(Math.abs(event.budgetRemaining), event.currency)} (${event.budgetProgress}%)`;
  }
  return `Disponible: ${formatCurrency(event.budgetRemaining, event.currency)} (${event.budgetProgress}% usado)`;
}

function buildEventDetailCards(
  event: EventSummary,
  categoryCount: number,
): SummaryMetricCard[] {
  const hasIncome = Object.keys(event.income).length > 0;
  const hasRefunds = Object.keys(event.refunds).length > 0;
  const plural = event.transactionCount !== 1 ? "s" : "";

  return [
    {
      title: "Gastado neto",
      value: <SignedCurrencyTotals totals={event.expenses} />,
      description: hasRefunds
        ? `Incluye ${formatCurrencyTotals(event.refunds)} en reembolsos`
        : `${event.transactionCount} movimiento${plural} registrado${plural}`,
      negative: event.isOverBudget,
    },
    {
      title: "Presupuesto",
      value:
        event.budgetAmount !== null
          ? formatCurrency(event.budgetAmount, event.currency)
          : "Sin definir",
      description: describeBudget(event),
      negative: event.isOverBudget,
    },
    {
      title: hasIncome ? "Ingresos del evento" : "Movimientos",
      value: hasIncome ? (
        <SignedCurrencyTotals totals={event.income} showPlus />
      ) : (
        String(event.transactionCount)
      ),
      description: hasIncome
        ? `${event.transactionCount} movimiento${plural} en total`
        : categoryCount > 0
          ? `En ${categoryCount} categoría${categoryCount !== 1 ? "s" : ""}`
          : "Aún sin gastos registrados",
    },
  ];
}

function EventBreakdownCard({
  breakdown,
}: {
  breakdown: EventCategoryBreakdownItem[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Desglose por categoría</CardTitle>
        <CardDescription>
          Distribución de gastos netos (descontando reembolsos) dentro de este
          evento.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="isolate rounded-md border [&>[data-slot=table-container]]:max-h-72 [&>[data-slot=table-container]]:overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead>Categoría</TableHead>
                <TableHead>Participación</TableHead>
                <TableHead className="text-right">Movimientos</TableHead>
                <TableHead className="text-right">Total neto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {breakdown.map((item) => (
                <TableRow key={`${item.currency}:${item.categoryName}`}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <CategoryIconBadge
                        icon={item.icon}
                        color={item.color}
                        className="size-7 rounded-md"
                      />
                      <span className="font-medium">{item.categoryName}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <ProgressCell
                      percent={item.share}
                      color={getCategoryColorHex(item.color ?? undefined)}
                    >
                      {item.share}%
                    </ProgressCell>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {item.transactionCount}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatCurrency(item.amount, item.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

export function EventDetailPanel({
  event,
  breakdown,
  addTransactionSlot,
  transactionsSection,
}: EventDetailPanelProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isArchived = event.status === "archived";
  const dateRange = formatEventDateRange(event.startDate, event.endDate);
  const subtitle = [dateRange, event.description].filter(Boolean).join(" · ");

  function handleToggleStatus() {
    const nextStatus = isArchived ? "active" : "archived";
    startTransition(async () => {
      try {
        unwrapAction(await setEventStatus(event.id, nextStatus));
        toast.success(
          nextStatus === "archived" ? "Evento archivado" : "Evento reactivado",
        );
      } catch (error) {
        toast.error("No se pudo actualizar el estado", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        unwrapAction(await deleteEvent(event.id));
        toast.success("Evento eliminado");
        router.push("/events");
      } catch (error) {
        toast.error("No se pudo eliminar el evento", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <DetailPageHeader
        backHref="/events"
        backLabel="Volver a eventos"
        title={event.name}
        badge={
          <StatusBadge tone={isArchived ? "muted" : "success"}>
            {isArchived ? "Archivado" : "Activo"}
          </StatusBadge>
        }
        subtitle={subtitle}
        actions={
          <>
            <div className="contents">{addTransactionSlot}</div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
              disabled={isPending || isArchived}
              title={
                isArchived ? "Reactiva el evento para editarlo" : undefined
              }
            >
              <PencilIcon data-icon="inline-start" />
              Editar
            </Button>
            <RowActionsMenu
              itemName={event.name}
              triggerVariant="outline"
              disabled={isPending}
              onDelete={() => setDeleteOpen(true)}
              deleteLabel="Eliminar evento"
              additionalActions={[
                {
                  icon: isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />,
                  label: isArchived ? "Reactivar evento" : "Archivar evento",
                  onSelect: handleToggleStatus,
                },
              ]}
            />
          </>
        }
      />

      <SummaryMetricCards
        ariaLabel="Resumen del evento"
        cards={buildEventDetailCards(event, breakdown.length)}
        columns={3}
      />

      {breakdown.length > 0 && <EventBreakdownCard breakdown={breakdown} />}

      <div>{transactionsSection}</div>

      <EditEventDialog
        event={event}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        description="Se eliminará el evento, pero sus transacciones seguirán existiendo en tu historial (solo quedarán desvinculadas)."
        pending={isPending}
        onConfirm={handleDelete}
      />
    </main>
  );
}
