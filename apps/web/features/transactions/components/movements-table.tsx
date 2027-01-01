"use client";

import { CalendarRangeIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CategoryIconBadge } from "@/components/category-icon-badge";
import { InlineRowActions } from "@/components/inline-row-actions";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { TableSearchInput } from "@/components/table-search-input";
import { Badge } from "@/components/ui/badge";
import { SegmentedControl } from "@/components/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MovementsEmptyState } from "@/features/transactions/components/movements-empty-state";
import { formatCurrency } from "@/lib/format";
import { DateCell } from "@/components/date-cell";
import { StatusBadge } from "@/components/status-badge";
import { type Category } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";
import { matchesQuery } from "@/lib/search";
import {
  type Transaction,
  type TransactionType,
} from "@/lib/transaction-types";

const EMPTY_EVENTS: EventRef[] = [];

export type TypeFilter = "all" | TransactionType;

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "expense", label: "Gastos" },
  { value: "income", label: "Ingresos" },
  { value: "refund", label: "Reembolsos" },
];

function TransactionDescriptionCell({
  transaction,
  hideEventBadge = false,
}: {
  transaction: Transaction;
  hideEventBadge?: boolean;
}) {
  return (
    <div className="flex min-w-44 max-w-64 flex-col gap-0.5 whitespace-normal">
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className="line-clamp-2 font-medium break-words"
          title={transaction.description}
        >
          {transaction.description}
        </span>
        {transaction.type === "refund" && (
          <StatusBadge tone="info">Reembolso</StatusBadge>
        )}
        {transaction.recurringExpenseId && (
          <StatusBadge tone="muted">Recurrente</StatusBadge>
        )}
        {!hideEventBadge && transaction.event && (
          <Badge
            variant="outline"
            className="max-w-40 gap-1.5 bg-muted/40"
            title={`Evento: ${transaction.event.name}`}
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: transaction.event.color }}
            />
            <span className="truncate">{transaction.event.name}</span>
          </Badge>
        )}
      </div>
      {transaction.notes && (
        <span
          className="line-clamp-1 text-xs break-words text-muted-foreground"
          title={transaction.notes}
        >
          {transaction.notes}
        </span>
      )}
    </div>
  );
}

function TransactionAmountCell({ transaction }: { transaction: Transaction }) {
  const isIncome = transaction.type === "income";
  const isRefund = transaction.type === "refund";
  const toneClass = isIncome
    ? "text-positive"
    : isRefund
      ? "text-sky-700 dark:text-sky-400"
      : "text-foreground";
  const sign = isIncome || isRefund ? "+" : "-";
  return (
    <div className={`text-right font-medium tabular-nums ${toneClass}`}>
      {sign}
      {formatCurrency(transaction.amount, transaction.currency)}
    </div>
  );
}

type MovementsTableProps = {
  rows: Transaction[];
  categories: Category[];
  events?: EventRef[];
  defaultEventId?: string;
  lockEvent?: boolean;
  disableCreate?: boolean;
  disableCreateTitle?: string;
  hideEventBadge?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  typeFilter: TypeFilter;
  onTypeFilterChange: (value: TypeFilter) => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: string) => void;
};

export function MovementsTable({
  rows,
  categories,
  events = EMPTY_EVENTS,
  defaultEventId,
  lockEvent = false,
  disableCreate = false,
  disableCreateTitle,
  hideEventBadge = false,
  emptyTitle,
  emptyDescription,
  typeFilter,
  onTypeFilterChange,
  onEdit,
  onDelete,
}: MovementsTableProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const visibleRows = rows.filter((transaction) =>
    matchesQuery(
      query,
      transaction.description,
      transaction.notes,
      transaction.category?.name,
      transaction.event?.name,
    ),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <TableSearchInput value={query} onChange={setQuery} />
        <SegmentedControl
          label="Filtrar por tipo"
          value={typeFilter}
          onChange={onTypeFilterChange}
          options={TYPE_OPTIONS}
        />
      </div>

      {rows.length === 0 ? (
        <MovementsEmptyState
          typeFilter={typeFilter}
          categories={categories}
          events={events}
          defaultEventId={defaultEventId}
          lockEvent={lockEvent}
          disableCreate={disableCreate}
          disableCreateTitle={disableCreateTitle}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descripción</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    Sin resultados.
                  </TableCell>
                </TableRow>
              ) : (
                visibleRows.map((transaction) => (
                  <TableRow key={transaction.id}>
                    <TableCell>
                      <TransactionDescriptionCell
                        transaction={transaction}
                        hideEventBadge={hideEventBadge}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        {transaction.category && (
                          <CategoryIconBadge
                            icon={transaction.category.icon}
                            color={transaction.category.color}
                            className="size-6 rounded-md"
                          />
                        )}
                        <span>
                          {transaction.category?.name ?? "Sin categoría"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <DateCell value={transaction.occurredOn} />
                    </TableCell>
                    <TableCell>
                      <TransactionAmountCell transaction={transaction} />
                    </TableCell>
                    <TableCell className="text-right">
                      {hideEventBadge ? (
                        <InlineRowActions
                          onEdit={() => onEdit(transaction)}
                          onDelete={() => onDelete(transaction.id)}
                          editLabel={`Editar ${transaction.description}`}
                          deleteLabel={`Eliminar ${transaction.description}`}
                        />
                      ) : (
                        <RowActionsMenu
                          itemName={transaction.description}
                          onEdit={() => onEdit(transaction)}
                          onDelete={() => onDelete(transaction.id)}
                          additionalActions={
                            transaction.event
                              ? [
                                  {
                                    icon: <CalendarRangeIcon />,
                                    label: "Ver evento",
                                    onSelect: () =>
                                      router.push(
                                        `/events/${transaction.event!.id}`,
                                      ),
                                  },
                                ]
                              : undefined
                          }
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
