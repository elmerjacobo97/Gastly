"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  buildSettlement,
  settlementDateError,
} from "@/features/loans/lib/loan-settlement";
import {
  loanSettlementSchema,
  type LoanSettlementValues,
} from "@/features/loans/schemas/loan-schemas";
import { settleLoan } from "@/features/loans/server/actions";
import {
  LOAN_CURRENCY_LABELS,
  type Loan,
} from "@/features/loans/types/loan-types";
import { formatCurrency } from "@/lib/format";

type SettleLoanDialogProps = {
  balances: Loan[];
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function SettleLoanDialog({
  balances,
  onOpenChange,
  open,
}: SettleLoanDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [loanId, setLoanId] = useState(balances[0].id);
  const loan = balances.find((item) => item.id === loanId) ?? balances[0];
  const isLent = loan.direction === "lent";
  const today = format(new Date(), "yyyy-MM-dd");
  const form = useForm<LoanSettlementValues>({
    resolver: zodResolver(loanSettlementSchema),
    defaultValues: { occurredOn: today, notes: "" },
  });
  const occurredOn = useWatch({ control: form.control, name: "occurredOn" });
  const dateError = settlementDateError(loan, occurredOn, today);
  const settlement = buildSettlement(loan, occurredOn);
  const total = formatCurrency(settlement.total, loan.currency);
  const hasSales = settlement.items.some((item) => item.isSale);

  function onSubmit(values: LoanSettlementValues) {
    startTransition(async () => {
      try {
        await settleLoan(loan.id, values);
        toast.success(isLent ? "Cobro registrado" : "Pago registrado");
        onOpenChange(false);
      } catch (error) {
        toast.error(
          isLent
            ? "No se pudo registrar el cobro"
            : "No se pudo registrar el pago",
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
          <DialogTitle>{isLent ? "Cobrar todo" : "Pagar todo"}</DialogTitle>
          <DialogDescription>
            {loan.personName}
            {!dateError &&
              ` · ${total} · ${settlement.items.length} ${
                settlement.items.length === 1 ? "pendiente" : "pendientes"
              }`}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          id="loan-settlement-form"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FieldGroup>
            {balances.length > 1 && (
              <Field>
                <FieldLabel htmlFor="ls-currency">Moneda</FieldLabel>
                <NativeSelect
                  id="ls-currency"
                  onChange={(event) => setLoanId(event.target.value)}
                  value={loan.id}
                >
                  {balances.map((balance) => (
                    <NativeSelectOption key={balance.id} value={balance.id}>
                      {LOAN_CURRENCY_LABELS[balance.currency]} ·{" "}
                      {formatCurrency(balance.pendingAmount, balance.currency)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            )}
            <Controller
              control={form.control}
              name="occurredOn"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || Boolean(dateError)}>
                  <FieldLabel htmlFor="ls-date">Fecha</FieldLabel>
                  <DatePicker
                    {...field}
                    aria-invalid={fieldState.invalid || Boolean(dateError)}
                    id="ls-date"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                  {dateError && <FieldError>{dateError}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="notes"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="ls-notes">
                    Notas{" "}
                    <span className="font-normal text-muted-foreground">
                      (opcional)
                    </span>
                  </FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id="ls-notes"
                    placeholder="Ej: Transferencia BCP"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            {hasSales && (
              <FieldDescription>
                Las ventas se registrarán como ingreso en Transacciones
                (categoría Ventas).
              </FieldDescription>
            )}
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancelar
          </DialogClose>
          <Button
            disabled={isPending || Boolean(dateError)}
            form="loan-settlement-form"
            type="submit"
          >
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            {isLent ? "Confirmar cobro" : "Confirmar pago"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
