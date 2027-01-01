"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EventFormFields } from "@/features/events/components/event-form-fields";
import {
  eventSchema,
  type EventValues,
} from "@/features/events/schemas/event-schemas";
import { createEvent } from "@/features/events/server/actions";
import { unwrapAction } from "@/lib/action-result";

const defaultValues: EventValues = {
  name: "",
  description: "",
  budgetAmount: undefined,
  currency: "PEN",
  color: "#3f607d",
  startDate: "",
  endDate: "",
};

type CreateEventDialogProps = {
  trigger?: React.ReactElement;
  onSuccess?: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function CreateEventDialog({
  trigger,
  onSuccess,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: CreateEventDialogProps = {}) {
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? controlledOnOpenChange! : setInternalOpen;

  const form = useForm<EventValues>({
    resolver: zodResolver(eventSchema) as Resolver<EventValues>,
    defaultValues,
  });

  function onSubmit(values: EventValues) {
    startTransition(async () => {
      try {
        const id = unwrapAction(await createEvent(values));
        toast.success("Evento creado");
        form.reset(defaultValues);
        setOpen(false);
        onSuccess?.(id);
      } catch (error) {
        toast.error("No se pudo crear el evento", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!isControlled && (
        <DialogTrigger
          render={
            trigger ?? (
              <Button>
                <PlusIcon data-icon="inline-start" />
                <span className="hidden sm:inline">Nuevo evento</span>
              </Button>
            )
          }
        />
      )}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nuevo evento</DialogTitle>
          <DialogDescription>
            Agrupa gastos, reembolsos e ingresos de un viaje, proyecto o compra
            grande en un solo lugar.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mx-4 min-h-0">
          <div className="px-4 pb-1">
            <form
              id="create-event-form"
              className="flex flex-col gap-5"
              noValidate
              onSubmit={(e) => {
                e.stopPropagation();
                form.handleSubmit(onSubmit)(e);
              }}
            >
              <EventFormFields control={form.control} idPrefix="ce" />
            </form>
          </div>
        </ScrollArea>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button disabled={isPending} form="create-event-form" type="submit">
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Crear evento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
