"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { addMonths, format, subMonths } from "date-fns";
import { es } from "date-fns/locale";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type Resolver,
  Controller,
  type UseFormReturn,
  useForm,
  useWatch,
} from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DialogContent } from "@/components/dialog-content";
import {
  Dialog,
  DialogDescription,
  DialogClose,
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
import { DatePicker } from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CategorySelect } from "@/components/category-select";
import {
  installmentPurchaseSchema,
  type InstallmentPurchaseValues,
} from "@/features/installments/schemas/installment-schemas";
import { createInstallmentPurchase } from "@/features/installments/server/actions";
import { getNextPaymentDefault } from "@/features/installments/lib/installment-date-utils";
import { type Category } from "@/lib/category-types";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

function getLastPaymentDate(
  firstPaymentOn: string,
  totalInstallments: number,
): string | null {
  if (!firstPaymentOn || !totalInstallments || totalInstallments < 2)
    return null;
  try {
    const first = new Date(`${firstPaymentOn}T12:00:00`);
    return format(addMonths(first, totalInstallments - 1), "MMMM yyyy", {
      locale: es,
    });
  } catch {
    return null;
  }
}

type InstallmentDialogProps = {
  categories: Category[];
  triggerLabel?: string;
};

function InstallmentForm({
  form,
  categories,
  total,
  interest,
  installmentAmount,
  lastPaymentLabel,
  remaining,
  alreadyPaid,
  onSubmit,
}: {
  form: UseFormReturn<InstallmentPurchaseValues>;
  categories: Category[];
  total: number;
  interest: number;
  installmentAmount: number;
  lastPaymentLabel: string | null;
  remaining: number;
  alreadyPaid: number | undefined;
  onSubmit: (values: InstallmentPurchaseValues) => void;
}) {
  return (
    <form
      id="installment-form"
      className="flex flex-col gap-5"
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <FieldGroup>
        <Controller
          control={form.control}
          name="description"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="inst-description">Descripción</FieldLabel>
              <Input
                {...field}
                id="inst-description"
                {...fieldErrorProps("inst-description", fieldState.invalid)}
                placeholder="Ej: Camisa Mercado Libre"
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId("inst-description")}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="categoryId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="inst-category">Categoría</FieldLabel>
              <CategorySelect
                categories={categories}
                id="inst-category"
                value={field.value}
                onChange={field.onChange}
                type="expense"
                {...fieldErrorProps("inst-category", fieldState.invalid)}
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId("inst-category")}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <Controller
            control={form.control}
            name="totalAmount"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="inst-total">Precio original</FieldLabel>
                <NumberInput
                  {...field}
                  id="inst-total"
                  {...fieldErrorProps("inst-total", fieldState.invalid)}
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
                {fieldState.invalid && (
                  <FieldError
                    id={fieldErrorId("inst-total")}
                    errors={[fieldState.error]}
                  />
                )}
              </Field>
            )}
          />

          <Controller
            control={form.control}
            name="interestAmount"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="inst-interest">
                  Intereses{" "}
                  <span className="font-normal text-muted-foreground">
                    (opc.)
                  </span>
                </FieldLabel>
                <NumberInput
                  {...field}
                  id="inst-interest"
                  {...fieldErrorProps("inst-interest", fieldState.invalid)}
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
                {fieldState.invalid && (
                  <FieldError
                    id={fieldErrorId("inst-interest")}
                    errors={[fieldState.error]}
                  />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Controller
            control={form.control}
            name="totalInstallments"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="inst-count">Cuotas</FieldLabel>
                <NumberInput
                  {...field}
                  id="inst-count"
                  {...fieldErrorProps("inst-count", fieldState.invalid)}
                  inputMode="numeric"
                  min="2"
                  max="60"
                  placeholder="6"
                />
                {fieldState.invalid && (
                  <FieldError
                    id={fieldErrorId("inst-count")}
                    errors={[fieldState.error]}
                  />
                )}
              </Field>
            )}
          />

          <Field>
            <FieldLabel htmlFor="in-total">Total a pagar</FieldLabel>
            <Input
              id="in-total"
              readOnly
              disabled
              value={total > 0 ? `S/ ${total.toFixed(2)}` : ""}
              placeholder="—"
              className="tabular-nums"
            />
          </Field>
        </div>

        {installmentAmount > 0 && (
          <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Por cuota: </span>
            <span className="font-semibold">
              S/ {installmentAmount.toFixed(2)}
            </span>
            {interest > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · Intereses: S/ {interest.toFixed(2)}
              </span>
            )}
            {lastPaymentLabel && (
              <span className="text-muted-foreground">
                {" "}
                · Último pago: {lastPaymentLabel}
              </span>
            )}
          </div>
        )}

        <Controller
          control={form.control}
          name="firstPaymentOn"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="inst-first-payment">
                Fecha del primer pago
              </FieldLabel>
              <DatePicker
                id="inst-first-payment"
                value={field.value}
                onChange={field.onChange}
                {...fieldErrorProps("inst-first-payment", fieldState.invalid)}
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId("inst-first-payment")}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="alreadyPaid"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="inst-already-paid">
                Cuotas ya pagadas{" "}
                <span className="font-normal text-muted-foreground">
                  (para compras en curso)
                </span>
              </FieldLabel>
              <NumberInput
                {...field}
                id="inst-already-paid"
                {...fieldErrorProps("inst-already-paid", fieldState.invalid)}
                inputMode="numeric"
                min="0"
                placeholder="0"
                onChange={(event) => {
                  field.onChange(event);
                  const paid =
                    Number((event.target as HTMLInputElement).value) || 0;
                  const nextPayment = new Date(
                    `${getNextPaymentDefault()}T12:00:00`,
                  );
                  form.setValue(
                    "firstPaymentOn",
                    format(subMonths(nextPayment, paid), "yyyy-MM-dd"),
                  );
                }}
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId("inst-already-paid")}
                  errors={[fieldState.error]}
                />
              )}
              {remaining > 0 && (alreadyPaid ?? 0) > 0 && (
                <p className="text-xs text-muted-foreground">
                  Quedan {remaining} cuota{remaining !== 1 ? "s" : ""} por
                  pagar.
                </p>
              )}
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="notes"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="inst-notes">
                Notas{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </FieldLabel>
              <Input
                {...field}
                id="inst-notes"
                {...fieldErrorProps("inst-notes", fieldState.invalid)}
                placeholder="Ej: Comprado en Saga, sin intereses"
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId("inst-notes")}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
      </FieldGroup>
    </form>
  );
}

export function InstallmentDialog({
  categories,
  triggerLabel = "Nueva compra en cuotas",
}: InstallmentDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<InstallmentPurchaseValues>({
    resolver: zodResolver(
      installmentPurchaseSchema,
    ) as Resolver<InstallmentPurchaseValues>,
    defaultValues: {
      description: "",
      categoryId: "",
      totalAmount: 0,
      interestAmount: 0,
      totalInstallments: 6,
      firstPaymentOn: getNextPaymentDefault(),
      alreadyPaid: 0 as number,
      notes: "",
    },
  });

  function onSubmit(values: InstallmentPurchaseValues) {
    startTransition(async () => {
      try {
        unwrapAction(await createInstallmentPurchase(values));
        toast.success("Compra en cuotas registrada");
        form.reset({
          description: "",
          categoryId: "",
          totalAmount: 0,
          interestAmount: 0,
          totalInstallments: 6,
          firstPaymentOn: getNextPaymentDefault(),
          alreadyPaid: 0 as number,
          notes: "",
        });
        setOpen(false);
      } catch (error) {
        toast.error("No se pudo registrar la compra", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  const totalAmount = useWatch({ control: form.control, name: "totalAmount" });
  const interestAmount = useWatch({
    control: form.control,
    name: "interestAmount",
  });
  const totalInstallments = useWatch({
    control: form.control,
    name: "totalInstallments",
  });
  const firstPaymentOn = useWatch({
    control: form.control,
    name: "firstPaymentOn",
  });
  const alreadyPaid = useWatch({ control: form.control, name: "alreadyPaid" });

  const interest = Number(interestAmount) || 0;
  const total = (Number(totalAmount) || 0) + interest;
  const installmentAmount =
    total > 0 && totalInstallments > 0
      ? Math.round((total / totalInstallments) * 100) / 100
      : 0;
  const lastPaymentLabel = getLastPaymentDate(
    firstPaymentOn,
    totalInstallments,
  );
  const remaining = totalInstallments - (alreadyPaid ?? 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        <span className="hidden sm:inline">{triggerLabel}</span>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva compra en cuotas</DialogTitle>
          <DialogDescription>
            Registra una compra financiada. El sistema generará las cuotas
            automáticamente.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mx-4 min-h-0">
          <div className="px-4 pb-1">
            <InstallmentForm
              form={form}
              categories={categories}
              total={total}
              interest={interest}
              installmentAmount={installmentAmount}
              lastPaymentLabel={lastPaymentLabel}
              remaining={remaining}
              alreadyPaid={alreadyPaid}
              onSubmit={onSubmit}
            />
          </div>
        </ScrollArea>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button disabled={isPending} form="installment-form" type="submit">
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Registrar compra
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
