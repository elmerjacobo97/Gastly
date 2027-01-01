"use client";

import { DownloadIcon } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { CsvExportConfirmDialog } from "@/components/csv-export-confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EditTransactionDialog } from "@/features/transactions/components/edit-transaction-dialog";
import {
  MovementsTable,
  type TypeFilter,
} from "@/features/transactions/components/movements-table";
import { exportTransactionsToCSV } from "@/features/transactions/lib/export-transactions-csv";
import { deleteTransaction } from "@/features/transactions/server/actions";
import { type Category } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";
import { type Transaction } from "@/lib/transaction-types";
import { unwrapAction } from "@/lib/action-result";

type EventTransactionsSectionProps = {
  event: EventRef;
  events: EventRef[];
  transactions: Transaction[];
  categories: Category[];
};

function slugifyEventName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "evento"
  );
}

export function EventTransactionsSection({
  event,
  events,
  transactions,
  categories,
}: EventTransactionsSectionProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [editTransaction, setEditTransaction] = useState<Transaction | null>(
    null,
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [csvConfirmOpen, setCsvConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const rows = useMemo(
    () =>
      typeFilter === "all"
        ? transactions
        : transactions.filter((t) => t.type === typeFilter),
    [transactions, typeFilter],
  );

  const selectableEvents = useMemo(() => {
    if (events.some((item) => item.id === event.id)) return events;
    return [event, ...events];
  }, [event, events]);

  const isArchived = event.status === "archived";
  const csvFilename = `eskala-cash-evento-${slugifyEventName(event.name)}.csv`;

  function handleDelete(id: string) {
    startTransition(async () => {
      try {
        unwrapAction(await deleteTransaction(id));
        toast.success("Transacción eliminada");
        setDeleteId(null);
      } catch (error) {
        toast.error("No se pudo eliminar la transacción", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Movimientos del evento</CardTitle>
            <CardDescription>
              {rows.length} registro{rows.length !== 1 ? "s" : ""} (sin límite
              de mes)
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={rows.length === 0}
            onClick={() => setCsvConfirmOpen(true)}
          >
            <DownloadIcon data-icon="inline-start" />
            Exportar CSV
          </Button>
        </CardHeader>
        <CardContent>
          <MovementsTable
            rows={rows}
            categories={categories}
            events={selectableEvents}
            defaultEventId={event.id}
            lockEvent
            disableCreate={isArchived}
            disableCreateTitle="Reactiva el evento para agregar movimientos"
            hideEventBadge
            emptyTitle="Sin movimientos en este evento"
            emptyDescription={
              isArchived
                ? "Este evento está archivado. Reactívalo si necesitas registrar nuevos movimientos."
                : "Agrega gastos, reembolsos o ingresos asociados a este evento para ver el resumen."
            }
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            onEdit={setEditTransaction}
            onDelete={setDeleteId}
          />
        </CardContent>
      </Card>

      {editTransaction && (
        <EditTransactionDialog
          transaction={editTransaction}
          categories={categories}
          events={selectableEvents}
          open={Boolean(editTransaction)}
          onOpenChange={(open) => !open && setEditTransaction(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        description="Se eliminará esta transacción permanentemente."
        pending={isPending}
        onConfirm={() => deleteId && handleDelete(deleteId)}
      />

      <CsvExportConfirmDialog
        open={csvConfirmOpen}
        onOpenChange={setCsvConfirmOpen}
        title="Exportar movimientos del evento"
        description={`Se descargará un archivo CSV con ${rows.length} movimiento${rows.length !== 1 ? "s" : ""} de "${event.name}".`}
        onConfirm={() => exportTransactionsToCSV(rows, csvFilename)}
      />
    </>
  );
}
