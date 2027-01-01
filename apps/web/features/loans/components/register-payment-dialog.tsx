"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import {
  type Control,
  type Resolver,
  Controller,
  useForm,
  useWatch,
} from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { DialogContent } from "@/components/dialog-content";
import {
  Dialog,
  DialogClose,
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
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SegmentedControl } from "@/components/segmented-control";
import { PrincipalOnlyField } from "@/features/loans/components/principal-only-field";
import {
  type LoanPaymentPlan,
  planLoanPayment,
} from "@/features/loans/lib/loan-payment-plan";
import {
  loanPaymentPlanSchema,
  type LoanPaymentPlanValues,
} from "@/features/loans/schemas/loan-schemas";
import { registerLoanPayment } from "@/features/loans/server/actions";
import {
  LOAN_CURRENCY_LABELS,
  type Loan,
  type LoanDisbursement,
} from "@/features/loans/types/loan-types";
import { formatCurrency, formatDate } from "@/lib/format";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

const KIND_OPTIONS: { value: LoanPaymentPlanValues["kind"]; label: string }[] =
  [
    { value: "all", label: "Todo" },
    { value: "interest", label: "Solo interés" },
    { value: "custom", label: "Otro monto" },
  ];

type RegisterPaymentDialogProps = {
  balances: Loan[];
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

function PaymentSummary({
  isLent,
  loan,
  plan,
}: {
  isLent: boolean;
  loan: Loan;
  plan: LoanPaymentPlan;
}) {
  const money = (amount: number) => formatCurrency(amount, loan.currency);
  const hasSales = plan.items.some((item) => item.isSale);
  const hasInterestIncome =
    isLent && plan.items.some((item) => item.interest > 0 && !item.isSale);

  return (
    <div
      aria-live="polite"
      className="flex flex-col gap-1 rounded-md border p-3 text-sm tabular-nums"
    >
      <p className="font-medium">
        {isLent ? "Cobras" : "Pagas"} {money(plan.total)}
      </p>
      {plan.interest > 0 && (
        <p className="text-muted-foreground">
          {money(plan.interest)} a interés · {money(plan.principal)} a capital
        </p>
      )}
      <p className="text-muted-foreground">
        {plan.remaining > 0
          ? `${isLent ? "Quedará debiendo" : "Quedarás debiendo"} ${money(plan.remaining)}`
          : "La deuda queda saldada"}
      </p>
      {hasInterestIncome && (
        <p className="text-muted-foreground">
          El interés se registrará como ingreso (categoría Intereses).
        </p>
      )}
      {hasSales && (
        <p className="text-muted-foreground">
          Las ventas se registrarán como ingreso (categoría Ventas).
        </p>
      )}
    </div>
  );
}

type PaymentScopeFieldsProps = {
  balances: Loan[];
  disbursementId: string;
  isOldestFirst: boolean;
  loan: Loan;
  onDisbursementChange: (disbursementId: string) => void;
  onLoanChange: (loanId: string) => void;
  openItems: LoanDisbursement[];
};

function PaymentScopeFields({
  balances,
  disbursementId,
  isOldestFirst,
  loan,
  onDisbursementChange,
  onLoanChange,
  openItems,
}: PaymentScopeFieldsProps) {
  return (
    <>
      {balances.length > 1 && (
        <Field>
          <FieldLabel htmlFor="lp-currency">Moneda</FieldLabel>
          <NativeSelect
            id="lp-currency"
            onChange={(event) => onLoanChange(event.target.value)}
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

      {openItems.length > 1 && (
        <Field>
          <FieldLabel htmlFor="lp-disbursement">Préstamo</FieldLabel>
          <NativeSelect
            id="lp-disbursement"
            onChange={(event) => onDisbursementChange(event.target.value)}
            value={disbursementId}
          >
            <NativeSelectOption value="">
              Todos ({openItems.length})
            </NativeSelectOption>
            {openItems.map((item) => (
              <NativeSelectOption key={item.id} value={item.id}>
                {formatDate(item.occurredOn)} ·{" "}
                {item.description || "Sin motivo"} ·{" "}
                {formatCurrency(item.outstandingAmount, loan.currency)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {isOldestFirst && (
            <FieldDescription>
              Se cubre primero el préstamo más antiguo.
            </FieldDescription>
          )}
        </Field>
      )}
    </>
  );
}

type PaymentAmountFieldsProps = {
  control: Control<LoanPaymentPlanValues>;
  hasInterest: boolean;
  isLent: boolean;
  kind: LoanPaymentPlanValues["kind"];
  onKindChange: (kind: LoanPaymentPlanValues["kind"]) => void;
};

function PaymentAmountFields({
  control,
  hasInterest,
  isLent,
  kind,
  onKindChange,
}: PaymentAmountFieldsProps) {
  const kindOptions = KIND_OPTIONS.filter(
    (option) => option.value !== "interest" || hasInterest,
  );

  return (
    <>
      <Field>
        <FieldTitle>{isLent ? "¿Qué te pagó?" : "¿Qué pagaste?"}</FieldTitle>
        <SegmentedControl
          label={isLent ? "¿Qué te pagó?" : "¿Qué pagaste?"}
          className="w-fit"
          onChange={onKindChange}
          options={kindOptions}
          value={kind}
        />
      </Field>

      {kind === "custom" && (
        <Controller
          control={control}
          name="amount"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lp-amount">Monto</FieldLabel>
              <NumberInput
                {...field}
                {...fieldErrorProps("lp-amount", fieldState.invalid)}
                id="lp-amount"
                inputMode="decimal"
                min="0"
                placeholder="0.00"
                step="0.01"
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId("lp-amount")}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
      )}

      {kind === "custom" && hasInterest && (
        <Controller
          control={control}
          name="principalOnly"
          render={({ field }) => (
            <PrincipalOnlyField
              checked={field.value ?? false}
              id="lp-principal-only"
              onCheckedChange={field.onChange}
            />
          )}
        />
      )}
    </>
  );
}

export function RegisterPaymentDialog({
  balances,
  onOpenChange,
  open,
}: RegisterPaymentDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [loanId, setLoanId] = useState(balances[0].id);
  const loan = balances.find((item) => item.id === loanId) ?? balances[0];
  const isLent = loan.direction === "lent";
  const today = format(new Date(), "yyyy-MM-dd");
  const form = useForm<LoanPaymentPlanValues>({
    resolver: zodResolver(
      loanPaymentPlanSchema,
    ) as Resolver<LoanPaymentPlanValues>,
    defaultValues: {
      kind: "all",
      disbursementId: "",
      amount: 0,
      occurredOn: today,
      notes: "",
      principalOnly: false,
    },
  });
  const [kind, disbursementId, amount, occurredOn, principalOnly] = useWatch({
    control: form.control,
    name: ["kind", "disbursementId", "amount", "occurredOn", "principalOnly"],
  });

  const openItems = loan.disbursements
    .filter((item) => item.outstandingAmount > 0)
    .toSorted((a, b) => a.occurredOn.localeCompare(b.occurredOn));
  const hasInterest = openItems.some(
    (item) =>
      item.pendingInterest > 0 &&
      (!disbursementId || item.id === disbursementId),
  );
  const customAmount = Number(amount) || 0;
  const plan = planLoanPayment(
    loan,
    { kind, disbursementId, amount: customAmount, occurredOn, principalOnly },
    today,
  );
  const isAmountMissing = kind === "custom" && customAmount <= 0;

  function resetScope(nextDisbursementId: string) {
    form.setValue("disbursementId", nextDisbursementId);
    form.setValue("principalOnly", false);
    if (kind === "interest") form.setValue("kind", "all");
  }

  function handleKindChange(nextKind: LoanPaymentPlanValues["kind"]) {
    form.setValue("kind", nextKind);
    form.setValue("amount", 0);
    form.setValue("principalOnly", false);
    form.clearErrors();
  }

  function onSubmit(values: LoanPaymentPlanValues) {
    startTransition(async () => {
      try {
        unwrapAction(await registerLoanPayment(loan.id, values));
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
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isLent ? "Registrar cobro" : "Registrar pago"}
          </DialogTitle>
          <DialogDescription>
            {loan.personName} · {isLent ? "Te debe" : "Le debes"}{" "}
            {formatCurrency(loan.pendingAmount, loan.currency)}
            {loan.accruedInterest > 0 &&
              ` (capital ${formatCurrency(loan.pendingAmount - loan.accruedInterest, loan.currency)} + interés ${formatCurrency(loan.accruedInterest, loan.currency)})`}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mx-4 min-h-0">
          <div className="px-4 pb-1">
            <form
              className="flex flex-col gap-5"
              id="loan-payment-form"
              noValidate
              onSubmit={form.handleSubmit(onSubmit)}
            >
              <FieldGroup>
                <PaymentScopeFields
                  balances={balances}
                  disbursementId={disbursementId ?? ""}
                  isOldestFirst={!disbursementId && kind === "custom"}
                  loan={loan}
                  onDisbursementChange={resetScope}
                  onLoanChange={(nextLoanId) => {
                    setLoanId(nextLoanId);
                    resetScope("");
                  }}
                  openItems={openItems}
                />
                <PaymentAmountFields
                  control={form.control}
                  hasInterest={hasInterest}
                  isLent={isLent}
                  kind={kind}
                  onKindChange={handleKindChange}
                />

                <Controller
                  control={form.control}
                  name="occurredOn"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="lp-date">Fecha</FieldLabel>
                      <DatePicker
                        {...field}
                        {...fieldErrorProps("lp-date", fieldState.invalid)}
                        id="lp-date"
                      />
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("lp-date")}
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
                      <FieldLabel htmlFor="lp-notes">
                        Notas{" "}
                        <span className="font-normal text-muted-foreground">
                          (opcional)
                        </span>
                      </FieldLabel>
                      <Input
                        {...field}
                        {...fieldErrorProps("lp-notes", fieldState.invalid)}
                        id="lp-notes"
                        placeholder="Ej: Transferencia BCP"
                      />
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("lp-notes")}
                          errors={[fieldState.error]}
                        />
                      )}
                    </Field>
                  )}
                />

                {plan.error && !isAmountMissing && (
                  <FieldError>{plan.error}</FieldError>
                )}
                {!plan.error && (
                  <PaymentSummary isLent={isLent} loan={loan} plan={plan} />
                )}
              </FieldGroup>
            </form>
          </div>
        </ScrollArea>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancelar
          </DialogClose>
          <Button
            disabled={isPending || Boolean(plan.error)}
            form="loan-payment-form"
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
