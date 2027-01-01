"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useMemo, useTransition } from "react";
import { toast } from "sonner";
import { type Resolver, Controller, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { DialogContent } from "@/components/dialog-content";
import {
  Dialog,
  DialogDescription,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import {
  custodyOrderSchema,
  type CustodyOrderValues,
} from "@/features/custody/schemas/custody-schemas";
import { updateCustodyOrder } from "@/features/custody/server/actions";
import { type CustodyOrder } from "@/features/custody/types/custody-types";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type EditCustodyOrderDialogProps = {
  order: CustodyOrder;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditCustodyOrderDialog({
  order,
  open,
  onOpenChange,
}: EditCustodyOrderDialogProps) {
  const [isPending, startTransition] = useTransition();

  const { personName, title, targetAmount, expectedOn, notes } = order;

  const defaults = useMemo(
    () => ({
      personName,
      title,
      targetAmount: targetAmount ?? undefined,
      expectedOn: expectedOn ?? "",
      notes: notes ?? "",
    }),
    [personName, title, targetAmount, expectedOn, notes],
  );

  const form = useForm<CustodyOrderValues>({
    resolver: zodResolver(custodyOrderSchema) as Resolver<CustodyOrderValues>,
    defaultValues: defaults,
    values: defaults,
  });

  function onSubmit(values: CustodyOrderValues) {
    startTransition(async () => {
      try {
        unwrapAction(await updateCustodyOrder(order.id, values));
        toast.success("Encargo actualizado");
        onOpenChange(false);
      } catch (error) {
        toast.error("No se pudo actualizar el encargo", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar encargo</DialogTitle>
          <DialogDescription>
            Modifica los datos del encargo de {order.personName}.
          </DialogDescription>
        </DialogHeader>
        <form
          id="edit-custody-order-form"
          className="flex flex-col gap-5"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FieldGroup>
            <Controller
              control={form.control}
              name="personName"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="eco-person">Persona</FieldLabel>
                  <Input
                    {...field}
                    id="eco-person"
                    {...fieldErrorProps("eco-person", fieldState.invalid)}
                    placeholder="Ej: María López"
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("eco-person")}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="eco-title">Propósito</FieldLabel>
                  <Input
                    {...field}
                    id="eco-title"
                    {...fieldErrorProps("eco-title", fieldState.invalid)}
                    placeholder="Ej: Compra de laptop"
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("eco-title")}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="targetAmount"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="eco-target">
                    Monto objetivo (PEN){" "}
                    <span className="font-normal text-muted-foreground">
                      (opcional)
                    </span>
                  </FieldLabel>
                  <NumberInput
                    {...field}
                    value={field.value ?? ""}
                    id="eco-target"
                    {...fieldErrorProps("eco-target", fieldState.invalid)}
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("eco-target")}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="expectedOn"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="eco-expected">
                    Fecha estimada{" "}
                    <span className="font-normal text-muted-foreground">
                      (opcional)
                    </span>
                  </FieldLabel>
                  <DatePicker
                    id="eco-expected"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    placeholder="Sin fecha"
                    {...fieldErrorProps("eco-expected", fieldState.invalid)}
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("eco-expected")}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />

            <Controller
              control={form.control}
              name="notes"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="eco-notes">
                    Notas{" "}
                    <span className="font-normal text-muted-foreground">
                      (opcional)
                    </span>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="eco-notes"
                    {...fieldErrorProps("eco-notes", fieldState.invalid)}
                    placeholder="Ej: Link del producto"
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("eco-notes")}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button
            disabled={isPending}
            form="edit-custody-order-form"
            type="submit"
          >
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Guardar cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
