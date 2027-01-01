"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useMemo, useTransition } from "react";
import { toast } from "sonner";
import { type Resolver, Controller, useForm, useWatch } from "react-hook-form";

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
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { FirstInterestField } from "@/features/loans/components/first-interest-field";
import { PrincipalOnlyField } from "@/features/loans/components/principal-only-field";
import {
  loanDisbursementSchema,
  type LoanDisbursementValues,
} from "@/features/loans/schemas/loan-schemas";
import {
  updateLoanDisbursement,
  updateLoanPayment,
} from "@/features/loans/server/actions";
import { type LoanMovementRow } from "@/features/loans/types/loan-types";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type EditLoanEventDialogProps = {
  entry: LoanMovementRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditLoanEventDialog({
  entry,
  open,
  onOpenChange,
}: EditLoanEventDialogProps) {
  const isPayment = entry.kind === "payment";
  const canBeSale = !isPayment && entry.direction === "lent";
  const defaults = useMemo(
    () => ({
      amount: entry.amount,
      occurredOn: entry.occurredOn,
      description: entry.description ?? "",
      notes: entry.notes ?? "",
      interestRate: entry.interestRate,
      firstInterestOn: entry.firstInterestOn ?? "",
      principalOnly: entry.principalOnly,
      isSale: entry.isSale,
    }),
    [
      entry.amount,
      entry.occurredOn,
      entry.description,
      entry.notes,
      entry.interestRate,
      entry.firstInterestOn,
      entry.principalOnly,
      entry.isSale,
    ],
  );

  const form = useForm<LoanDisbursementValues>({
    resolver: zodResolver(
      loanDisbursementSchema,
    ) as Resolver<LoanDisbursementValues>,
    defaultValues: defaults,
    values: defaults,
  });

  const interestRate = useWatch({
    control: form.control,
    name: "interestRate",
  });
  const [isPending, startTransition] = useTransition();

  function onSubmit(values: LoanDisbursementValues) {
    startTransition(async () => {
      try {
        if (isPayment) {
          unwrapAction(await updateLoanPayment(entry.id, values));
          toast.success("Abono actualizado");
        } else {
          unwrapAction(await updateLoanDisbursement(entry.id, values));
          toast.success("Préstamo actualizado");
        }
        onOpenChange(false);
      } catch (error) {
        toast.error(
          isPayment
            ? "No se pudo actualizar el abono"
            : "No se pudo actualizar el préstamo",
          {
            description:
              error instanceof Error ? error.message : "Inténtalo de nuevo.",
          },
        );
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {isPayment ? "Editar abono" : "Editar préstamo"}
          </DialogTitle>
          <DialogDescription>
            {isPayment
              ? "Corrige el monto, la fecha o las notas de este abono."
              : "Corrige los datos de este préstamo. La fecha límite se cambia en «Editar persona»."}
          </DialogDescription>
        </DialogHeader>
        <form
          id="edit-loan-event-form"
          className="flex flex-col gap-5"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FieldGroup>
            <div className="grid grid-cols-2 gap-3">
              <Controller
                control={form.control}
                name="amount"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="ee-amount">Monto</FieldLabel>
                    <NumberInput
                      {...field}
                      id="ee-amount"
                      {...fieldErrorProps("ee-amount", fieldState.invalid)}
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id={fieldErrorId("ee-amount")}
                        errors={[fieldState.error]}
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="occurredOn"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="ee-date">
                      {isPayment ? "Fecha del abono" : "Fecha del préstamo"}
                    </FieldLabel>
                    <DatePicker
                      id="ee-date"
                      value={field.value}
                      onChange={field.onChange}
                      {...fieldErrorProps("ee-date", fieldState.invalid)}
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id={fieldErrorId("ee-date")}
                        errors={[fieldState.error]}
                      />
                    )}
                  </Field>
                )}
              />
            </div>
            {canBeSale && (
              <Controller
                control={form.control}
                name="isSale"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="ee-kind">Tipo</FieldLabel>
                    <NativeSelect
                      id="ee-kind"
                      name={field.name}
                      onBlur={field.onBlur}
                      onChange={(event) =>
                        field.onChange(event.target.value === "sale")
                      }
                      ref={field.ref}
                      value={field.value ? "sale" : "loan"}
                    >
                      <NativeSelectOption value="loan">
                        Préstamo
                      </NativeSelectOption>
                      <NativeSelectOption value="sale">
                        Venta a crédito
                      </NativeSelectOption>
                    </NativeSelect>
                  </Field>
                )}
              />
            )}
            {!isPayment && (
              <Controller
                control={form.control}
                name="description"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="ee-description">
                      Motivo{" "}
                      <span className="font-normal text-muted-foreground">
                        (opcional)
                      </span>
                    </FieldLabel>
                    <Input
                      {...field}
                      id="ee-description"
                      {...fieldErrorProps("ee-description", fieldState.invalid)}
                      placeholder="Ej: Pollo de pico rico"
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id={fieldErrorId("ee-description")}
                        errors={[fieldState.error]}
                      />
                    )}
                  </Field>
                )}
              />
            )}
            {!isPayment && (
              <Controller
                control={form.control}
                name="interestRate"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="ee-interest">
                      Interés mensual (%){" "}
                      <span className="font-normal text-muted-foreground">
                        (opc.)
                      </span>
                    </FieldLabel>
                    <NumberInput
                      {...field}
                      id="ee-interest"
                      {...fieldErrorProps("ee-interest", fieldState.invalid)}
                      inputMode="decimal"
                      max="100"
                      min="0"
                      placeholder="0"
                      step="0.1"
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id={fieldErrorId("ee-interest")}
                        errors={[fieldState.error]}
                      />
                    )}
                  </Field>
                )}
              />
            )}
            {!isPayment && Number(interestRate) > 0 && (
              <Controller
                control={form.control}
                name="firstInterestOn"
                render={({ field, fieldState }) => (
                  <FirstInterestField
                    error={fieldState.error}
                    id="ee-first-interest"
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
            )}
            {isPayment && (
              <Controller
                control={form.control}
                name="notes"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="ee-notes">
                      Notas{" "}
                      <span className="font-normal text-muted-foreground">
                        (opcional)
                      </span>
                    </FieldLabel>
                    <Input
                      {...field}
                      id="ee-notes"
                      {...fieldErrorProps("ee-notes", fieldState.invalid)}
                      placeholder="Ej: Yape"
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id={fieldErrorId("ee-notes")}
                        errors={[fieldState.error]}
                      />
                    )}
                  </Field>
                )}
              />
            )}
            {isPayment && entry.interestRate > 0 && (
              <Controller
                control={form.control}
                name="principalOnly"
                render={({ field }) => (
                  <PrincipalOnlyField
                    checked={field.value ?? false}
                    id="ee-principal-only"
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            )}
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button
            disabled={isPending}
            form="edit-loan-event-form"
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
