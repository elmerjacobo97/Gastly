"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { type Resolver, Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { EventSelect } from "@/components/event-select";
import { TransactionCategoryField } from "@/components/transaction-category-field";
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { QuickCreateCategoryDialog } from "@/components/quick-create-category-dialog";
import { type Category } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";
import {
  TransactionAmountFields,
  TransactionDateField,
  TransactionNotesField,
} from "@/features/transactions/components/transaction-form-fields";
import { createTransaction } from "@/features/transactions/server/actions";
import {
  categoryTypeForTransaction,
  type TransactionType,
} from "@/lib/transaction-types";
import {
  type TransactionValues,
  transactionSchema,
} from "@/features/transactions/schemas/transaction-schemas";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type CreateTransactionDialogProps = {
  categories: Category[];
  events?: EventRef[];
  defaultType?: TransactionType;
  defaultEventId?: string;
  lockType?: boolean;
  lockEvent?: boolean;
  disabled?: boolean;
  disabledTitle?: string;
  triggerLabel?: string;
  trigger?: React.ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialValues?: Partial<TransactionValues>;
  onSuccess?: (transactionId: string) => void;
};

const EMPTY_EVENTS: EventRef[] = [];

function getToday() {
  return format(new Date(), "yyyy-MM-dd");
}

function buildDefaultValues(
  defaultType: TransactionType,
  defaultEventId: string,
  initialValues: Partial<TransactionValues> = {},
): TransactionValues {
  return {
    type: defaultType,
    amount: 0,
    currency: "PEN",
    description: "",
    categoryName: "",
    eventId: defaultEventId,
    occurredOn: getToday(),
    notes: "",
    ...initialValues,
  };
}

export function CreateTransactionDialog({
  categories,
  events = EMPTY_EVENTS,
  defaultType = "expense",
  defaultEventId = "",
  lockType = false,
  lockEvent = false,
  disabled = false,
  disabledTitle,
  triggerLabel = "Nueva transacción",
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  initialValues,
  onSuccess,
}: CreateTransactionDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isControlled = controlledOpen !== undefined;
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  const form = useForm<TransactionValues>({
    resolver: zodResolver(transactionSchema) as Resolver<TransactionValues>,
    defaultValues: buildDefaultValues(
      defaultType,
      defaultEventId,
      initialValues,
    ),
  });

  const currentType = useWatch({
    control: form.control,
    name: "type",
  }) as TransactionType;

  const currentCategoryType = categoryTypeForTransaction(currentType);
  const existingCategories = categories.filter(
    (c) => c.type === currentCategoryType,
  );

  function onSubmit(values: TransactionValues) {
    startTransition(async () => {
      try {
        const transactionId = unwrapAction(await createTransaction(values));
        toast.success("Transacción registrada");
        form.reset(buildDefaultValues(defaultType, defaultEventId));
        setOpen(false);
        onSuccess?.(transactionId);
      } catch (error) {
        toast.error("No se pudo registrar la transacción", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  const defaultTrigger = (
    <Button disabled={disabled} title={disabled ? disabledTitle : undefined}>
      <PlusIcon data-icon="inline-start" />
      <span className="hidden sm:inline">{triggerLabel}</span>
    </Button>
  );

  return (
    <>
      <QuickCreateCategoryDialog
        open={quickCreateOpen}
        onOpenChange={setQuickCreateOpen}
        defaultType={currentCategoryType}
        onCreated={(_id, name) =>
          form.setValue("categoryName", name, { shouldValidate: true })
        }
      />
      <Dialog open={open} onOpenChange={setOpen}>
        {!isControlled && <DialogTrigger render={trigger ?? defaultTrigger} />}
        <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nueva transacción</DialogTitle>
            <DialogDescription>
              Registra un ingreso, gasto o reembolso para mantener tu balance al
              día.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="-mx-4 min-h-0">
            <div className="px-4 pb-1">
              <form
                className="flex flex-col gap-5"
                id="create-transaction-form"
                noValidate
                onSubmit={form.handleSubmit(onSubmit)}
              >
                <FieldGroup>
                  <TransactionAmountFields
                    control={form.control}
                    idPrefix="ct"
                    lockType={lockType}
                  />
                  <Controller
                    control={form.control}
                    name="description"
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="ct-description">
                          Descripción
                        </FieldLabel>
                        <Input
                          {...field}
                          {...fieldErrorProps(
                            "ct-description",
                            fieldState.invalid,
                          )}
                          id="ct-description"
                          placeholder="Ej. Almuerzo, sueldo de mayo"
                        />
                        {fieldState.invalid && (
                          <FieldError
                            id={fieldErrorId("ct-description")}
                            errors={[fieldState.error]}
                          />
                        )}
                      </Field>
                    )}
                  />
                  <Controller
                    control={form.control}
                    name="categoryName"
                    render={({ field, fieldState }) => (
                      <TransactionCategoryField
                        categories={existingCategories}
                        value={field.value}
                        invalid={fieldState.invalid}
                        error={fieldState.error}
                        onChange={field.onChange}
                        onCreate={() => setQuickCreateOpen(true)}
                      />
                    )}
                  />
                  {events.length > 0 && (
                    <Controller
                      control={form.control}
                      name="eventId"
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor="ct-event">
                            Evento{" "}
                            <span className="text-muted-foreground">
                              (opcional)
                            </span>
                          </FieldLabel>
                          <EventSelect
                            id="ct-event"
                            events={events}
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            disabled={lockEvent}
                            {...fieldErrorProps("ct-event", fieldState.invalid)}
                          />
                          {fieldState.invalid && (
                            <FieldError
                              id={fieldErrorId("ct-event")}
                              errors={[fieldState.error]}
                            />
                          )}
                        </Field>
                      )}
                    />
                  )}
                  <TransactionDateField control={form.control} idPrefix="ct" />
                  <TransactionNotesField control={form.control} idPrefix="ct" />
                </FieldGroup>
              </form>
            </div>
          </ScrollArea>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancelar
            </DialogClose>
            <Button
              disabled={isPending}
              form="create-transaction-form"
              type="submit"
            >
              {isPending && (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              )}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
