"use client";

import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CalendarRangeIcon,
  ExternalLinkIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ProgressCell } from "@/components/progress-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { SignedCurrencyTotals } from "@/components/signed-currency-totals";
import { StatusBadge } from "@/components/status-badge";
import { TableSearchInput } from "@/components/table-search-input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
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
import { CreateEventDialog } from "@/features/events/components/create-event-dialog";
import { formatEventDateRange } from "@/features/events/lib/event-calculations";
import { type EventStatus, type EventSummary } from "@/lib/event-types";
import { formatCurrency } from "@/lib/format";
import { matchesQuery } from "@/lib/search";

type EventFilter = "active" | "archived" | "all";

const FILTER_OPTIONS: { value: EventFilter; label: string }[] = [
  { value: "active", label: "Activos" },
  { value: "archived", label: "Archivados" },
  { value: "all", label: "Todos" },
];

const EVENT_COLUMNS = [
  { label: "Evento", right: false },
  { label: "Presupuesto", right: false },
  { label: "Fechas", right: false },
  { label: "Estado", right: false },
  { label: "Gastado neto", right: true },
  { label: "Acciones", right: true },
] as const;

type EventsSectionProps = {
  events: EventSummary[];
  onEdit: (event: EventSummary) => void;
  onToggleStatus: (id: string, nextStatus: EventStatus) => void;
  onDelete: (id: string) => void;
};

export function EventsSection({
  events,
  onEdit,
  onToggleStatus,
  onDelete,
}: EventsSectionProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<EventFilter>("active");
  const [query, setQuery] = useState("");

  const activeCount = events.filter((e) => e.status === "active").length;
  const archivedCount = events.length - activeCount;

  const visibleEvents = useMemo(
    () =>
      events
        .filter((event) => {
          if (filter === "active") return event.status === "active";
          if (filter === "archived") return event.status === "archived";
          return true;
        })
        .filter((event) =>
          matchesQuery(query, event.name, event.description ?? undefined),
        ),
    [events, filter, query],
  );

  if (events.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CalendarRangeIcon />
          </EmptyMedia>
          <EmptyTitle>Sin eventos todavía</EmptyTitle>
          <EmptyDescription>
            Crea un evento para agrupar gastos de un viaje, tour, proyecto o
            compra grande.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <CreateEventDialog />
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tus eventos</CardTitle>
        <CardDescription>
          {activeCount} activo{activeCount !== 1 ? "s" : ""} · {archivedCount}{" "}
          archivado{archivedCount !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TableSearchInput value={query} onChange={setQuery} />
          <SegmentedControl
            label="Filtrar eventos"
            value={filter}
            onChange={setFilter}
            options={FILTER_OPTIONS}
          />
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {EVENT_COLUMNS.map((col) => (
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
              {visibleEvents.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    Sin resultados.
                  </TableCell>
                </TableRow>
              ) : (
                visibleEvents.map((event) => {
                  const dateRange = formatEventDateRange(
                    event.startDate,
                    event.endDate,
                  );
                  const isArchived = event.status === "archived";

                  return (
                    <TableRow key={event.id}>
                      <TableCell>
                        <Link
                          href={`/events/${event.id}`}
                          className="group flex items-start gap-2.5"
                        >
                          <span
                            className="mt-1.5 size-3 shrink-0 rounded-full"
                            style={{ backgroundColor: event.color }}
                          />
                          <div className="flex min-w-0 flex-col whitespace-normal">
                            <span
                              className="line-clamp-2 max-w-52 font-medium break-words group-hover:underline"
                              title={event.name}
                            >
                              {event.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {event.transactionCount} movimiento
                              {event.transactionCount !== 1 ? "s" : ""}
                            </span>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        {event.budgetAmount !== null &&
                        event.budgetProgress !== null &&
                        event.budgetRemaining !== null ? (
                          <ProgressCell
                            percent={event.budgetProgress}
                            color={
                              event.isOverBudget
                                ? "var(--destructive)"
                                : event.color
                            }
                          >
                            {event.isOverBudget
                              ? `${event.budgetProgress}% · Excedido por ${formatCurrency(Math.abs(event.budgetRemaining), event.currency)}`
                              : `${event.budgetProgress}% · Quedan ${formatCurrency(event.budgetRemaining, event.currency)}`}
                          </ProgressCell>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Sin presupuesto
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {dateRange ?? "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={isArchived ? "muted" : "success"}>
                          {isArchived ? "Archivado" : "Activo"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className="font-medium">
                          <SignedCurrencyTotals totals={event.expenses} />
                        </span>
                        {event.budgetAmount !== null && (
                          <span className="block text-xs text-muted-foreground">
                            de{" "}
                            {formatCurrency(event.budgetAmount, event.currency)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <RowActionsMenu
                          itemName={event.name}
                          onEdit={isArchived ? undefined : () => onEdit(event)}
                          onDelete={() => onDelete(event.id)}
                          additionalActions={[
                            {
                              icon: <ExternalLinkIcon />,
                              label: "Ver detalle",
                              onSelect: () =>
                                router.push(`/events/${event.id}`),
                            },
                            {
                              icon: isArchived ? (
                                <ArchiveRestoreIcon />
                              ) : (
                                <ArchiveIcon />
                              ),
                              label: isArchived ? "Reactivar" : "Archivar",
                              onSelect: () =>
                                onToggleStatus(
                                  event.id,
                                  isArchived ? "active" : "archived",
                                ),
                              separatorBefore: true,
                            },
                          ]}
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
