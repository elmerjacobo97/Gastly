"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useMemo, useTransition } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogContent } from "@/components/dialog-content";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EventFormFields } from "@/features/events/components/event-form-fields";
import {
  eventSchema,
  type EventValues,
} from "@/features/events/schemas/event-schemas";
import { updateEvent } from "@/features/events/server/actions";
import { type EventSummary } from "@/lib/event-types";
import { unwrapAction } from "@/lib/action-result";

type EditEventDialogProps = {
  event: EventSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditEventDialog({
  event,
  open,
  onOpenChange,
}: EditEventDialogProps) {
  const [isPending, startTransition] = useTransition();

  const defaults = useMemo<EventValues>(
    () => ({
      name: event.name,
      description: event.description ?? "",
      budgetAmount: event.budgetAmount ?? undefined,
      currency: event.currency,
      color: event.color,
      startDate: event.startDate ?? "",
      endDate: event.endDate ?? "",
    }),
    [event],
  );

  const form = useForm<EventValues>({
    resolver: zodResolver(eventSchema) as Resolver<EventValues>,
    defaultValues: defaults,
    values: defaults,
  });

  function onSubmit(values: EventValues) {
    startTransition(async () => {
      try {
        unwrapAction(await updateEvent(event.id, values));
        toast.success("Evento actualizado");
        onOpenChange(false);
      } catch (error) {
        toast.error("No se pudo actualizar el evento", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar evento</DialogTitle>
          <DialogDescription>
            Actualiza el nombre, presupuesto, fechas o color de este evento.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mx-4 min-h-0">
          <div className="px-4 pb-1">
            <form
              id="edit-event-form"
              className="flex flex-col gap-5"
              noValidate
              onSubmit={form.handleSubmit(onSubmit)}
            >
              <EventFormFields control={form.control} idPrefix="ee" />
            </form>
          </div>
        </ScrollArea>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button disabled={isPending} form="edit-event-form" type="submit">
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Guardar cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
