"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CreateEventDialog } from "@/features/events/components/create-event-dialog";
import { EditEventDialog } from "@/features/events/components/edit-event-dialog";
import { EventsSection } from "@/features/events/components/events-section";
import { EventsSummaryCards } from "@/features/events/components/events-summary-cards";
import { deleteEvent, setEventStatus } from "@/features/events/server/actions";
import { type EventStatus, type EventSummary } from "@/lib/event-types";
import { unwrapAction } from "@/lib/action-result";

type EventsPanelProps = {
  events: EventSummary[];
};

export function EventsPanel({ events }: EventsPanelProps) {
  const [isPending, startTransition] = useTransition();
  const [editEvent, setEditEvent] = useState<EventSummary | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  function handleToggleStatus(id: string, nextStatus: EventStatus) {
    startTransition(async () => {
      try {
        unwrapAction(await setEventStatus(id, nextStatus));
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

  function handleDelete(id: string) {
    startTransition(async () => {
      try {
        unwrapAction(await deleteEvent(id));
        toast.success("Evento eliminado");
        setDeleteId(null);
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
      <section className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-pixel text-3xl">Eventos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Agrupa los gastos, reembolsos e ingresos de tus viajes, proyectos y
            compras grandes.
          </p>
        </div>
        <CreateEventDialog />
      </section>

      {events.length > 0 && <EventsSummaryCards events={events} />}

      <EventsSection
        events={events}
        onEdit={setEditEvent}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteId}
      />

      {editEvent && (
        <EditEventDialog
          event={editEvent}
          open={Boolean(editEvent)}
          onOpenChange={(open) => !open && setEditEvent(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        description="Se eliminará el evento, pero tus transacciones se conservarán intactas (solo quedarán desvinculadas)."
        pending={isPending}
        onConfirm={() => deleteId && handleDelete(deleteId)}
      />
    </main>
  );
}
