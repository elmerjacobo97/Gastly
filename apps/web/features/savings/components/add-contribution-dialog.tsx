"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { type Resolver, Controller, useForm } from "react-hook-form";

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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { DatePicker } from "@/components/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { Textarea } from "@/components/ui/textarea";
import { addContribution } from "@/features/savings/server/actions";
import {
  contributionSchema,
  type ContributionValues,
} from "@/features/savings/schemas/savings-schemas";
import { type SavingsGoal } from "@/features/savings/types/savings-types";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type AddContributionDialogProps = {
  goal: SavingsGoal;
  trigger?: React.ReactElement;
  defaultAmount?: number;
};

function getToday() {
  return format(new Date(), "yyyy-MM-dd");
}

const emptyValues: ContributionValues = {
  amount: 0,
  occurredOn: "",
  notes: "",
};

export function AddContributionDialog({
  goal,
  trigger,
  defaultAmount,
}: AddContributionDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ContributionValues>({
    resolver: zodResolver(contributionSchema) as Resolver<ContributionValues>,
    defaultValues: {
      ...emptyValues,
      amount: defaultAmount ?? 0,
      occurredOn: getToday(),
    },
  });

  function onSubmit(values: ContributionValues) {
    startTransition(async () => {
      try {
        unwrapAction(await addContribution(goal.id, values));
        toast.success("Aporte registrado");
        form.reset({
          ...emptyValues,
          amount: defaultAmount ?? 0,
          occurredOn: getToday(),
        });
        setOpen(false);
      } catch (error) {
        toast.error("No se pudo registrar el aporte", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          trigger ?? (
            <Button
              size="sm"
              disabled={goal.isCompleted}
              aria-label={`Añadir aporte a ${goal.name}`}
            >
              <PlusIcon className="size-4" />
              Añadir aporte
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Añadir aporte</DialogTitle>
          <DialogDescription>
            Registra cuánto ahorras para{" "}
            <span className="font-medium">{goal.name}</span>.
          </DialogDescription>
        </DialogHeader>
        <form
          id="contribution-form"
          className="flex flex-col gap-5"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FieldGroup>
            <Controller
              control={form.control}
              name="amount"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="ac-amount">Monto</FieldLabel>
                  <NumberInput
                    {...field}
                    id="ac-amount"
                    {...fieldErrorProps("ac-amount", fieldState.invalid)}
                    inputMode="decimal"
                    min="0"
                    placeholder="0.00"
                    step="0.01"
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("ac-amount")}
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
                  <FieldLabel htmlFor="ac-date">Fecha</FieldLabel>
                  <DatePicker
                    id="ac-date"
                    value={field.value}
                    onChange={field.onChange}
                    {...fieldErrorProps("ac-date", fieldState.invalid)}
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={fieldErrorId("ac-date")}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="notes"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="ac-notes">
                    Notas{" "}
                    <span className="text-muted-foreground">(opcional)</span>
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id="ac-notes"
                    placeholder="Detalle adicional"
                    rows={2}
                  />
                </Field>
              )}
            />
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button disabled={isPending} form="contribution-form" type="submit">
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
