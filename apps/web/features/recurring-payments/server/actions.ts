"use server";

import { revalidatePath } from "next/cache";
import {
  addMonths,
  addYears,
  endOfMonth,
  format,
  isLastDayOfMonth,
} from "date-fns";

import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";
import {
  reactivateRecurringPaymentSchema,
  recurringPaymentActiveSchema,
  recurringPaymentIdSchema,
  recurringPaymentPaymentSchema,
  recurringPaymentRefSchema,
  recurringPaymentSchema,
  type ReactivateRecurringPaymentValues,
  type RecurringPaymentPaymentValues,
  type RecurringPaymentValues,
} from "@/features/recurring-payments/schemas/recurring-payment-schemas";
import { type RecurringPayment } from "@/lib/recurring-payment-types";
import { type ActionResult, UserError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new UserError("Debes iniciar sesión.");
  }

  return { supabase, userId: user.id };
}

function revalidateRecurring() {
  revalidatePath("/recurring-payments");
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
}

function getNextDueDate(
  currentDate: string,
  frequency: RecurringPayment["frequency"],
  intervalMonths: number,
) {
  const date = new Date(`${currentDate}T12:00:00`);
  if (frequency === "yearly") return format(addYears(date, 1), "yyyy-MM-dd");
  const next = addMonths(date, frequency === "monthly" ? 1 : intervalMonths);
  // Month-end dues stay at month end (30 Sep -> 31 Oct, not 30 Oct).
  return format(isLastDayOfMonth(date) ? endOfMonth(next) : next, "yyyy-MM-dd");
}

function getIntervalMonths(values: {
  frequency: RecurringPayment["frequency"];
  intervalMonths: number;
}) {
  if (values.frequency === "custom_months") return values.intervalMonths;
  return values.frequency === "yearly" ? 12 : 1;
}

export async function createRecurringPayment(
  rawValues: RecurringPaymentValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const values = parseOrThrow(recurringPaymentSchema, rawValues);
    const { supabase, userId } = await requireUser();

    const { error } = await supabase.from("recurring_expenses").insert({
      user_id: userId,
      category_id: values.categoryId,
      amount: values.amount,
      currency: values.currency,
      description: values.description,
      frequency: values.frequency,
      interval_months:
        values.frequency === "custom_months"
          ? values.intervalMonths
          : values.frequency === "yearly"
            ? 12
            : 1,
      payment_kind: values.paymentKind,
      next_due_on: values.nextDueOn,
      billing_day: new Date(`${values.nextDueOn}T12:00:00`).getDate(),
      notes: values.notes || null,
      is_active: true,
      type: values.type ?? "expense",
    });

    if (error) {
      throw new Error(error.message);
    }

    revalidateRecurring();
  });
}

export async function updateRecurringPayment(
  rawId: string,
  rawValues: RecurringPaymentValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(recurringPaymentIdSchema, rawId);
    const values = parseOrThrow(recurringPaymentSchema, rawValues);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("recurring_expenses")
      .update({
        category_id: values.categoryId,
        amount: values.amount,
        currency: values.currency,
        description: values.description,
        frequency: values.frequency,
        interval_months: getIntervalMonths(values),
        payment_kind: values.paymentKind,
        next_due_on: values.nextDueOn,
        billing_day: new Date(`${values.nextDueOn}T12:00:00`).getDate(),
        notes: values.notes || null,
        type: values.type ?? "expense",
      })
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidateRecurring();
  });
}

export async function reactivateRecurringPayment(
  rawId: string,
  rawValues: ReactivateRecurringPaymentValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(recurringPaymentIdSchema, rawId);
    const values = parseOrThrow(reactivateRecurringPaymentSchema, rawValues);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("recurring_expenses")
      .update({
        is_active: true,
        amount: values.amount,
        currency: values.currency,
        frequency: values.frequency,
        interval_months: getIntervalMonths(values),
        next_due_on: values.nextDueOn,
        billing_day: new Date(`${values.nextDueOn}T12:00:00`).getDate(),
      })
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidateRecurring();
  });
}

export async function setRecurringPaymentActive(
  rawId: string,
  rawIsActive: boolean,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(recurringPaymentIdSchema, rawId);
    const isActive = parseOrThrow(recurringPaymentActiveSchema, rawIsActive);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("recurring_expenses")
      .update({ is_active: isActive })
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidateRecurring();
  });
}

export async function deleteRecurringPayment(
  rawId: string,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(recurringPaymentIdSchema, rawId);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("recurring_expenses")
      .delete()
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidateRecurring();
  });
}

export async function registerRecurringPaymentPayment(
  rawPayment: RecurringPayment,
  rawValues: RecurringPaymentPaymentValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const payment = parseOrThrow(recurringPaymentRefSchema, rawPayment);
    const values = parseOrThrow(recurringPaymentPaymentSchema, rawValues);

    if (!payment.category) {
      throw new UserError(
        "El pago recurrente necesita una categoría para registrar el pago.",
      );
    }

    const { supabase, userId } = await requireUser();

    const { error } = await supabase.from("transactions").insert({
      user_id: userId,
      category_id: payment.category.id,
      recurring_expense_id: payment.id,
      type: payment.type === "income" ? "income" : "expense",
      amount: values.amount,
      currency: values.currency,
      description: payment.description,
      occurred_on: values.occurredOn,
      notes: values.notes || payment.notes,
    });

    if (error) {
      throw new Error(error.message);
    }

    const nextDueOn = getNextDueDate(
      payment.nextDueOn,
      payment.frequency,
      payment.intervalMonths,
    );

    const { error: updateError } = await supabase
      .from("recurring_expenses")
      .update({
        next_due_on: nextDueOn,
        billing_day: new Date(`${nextDueOn}T12:00:00`).getDate(),
      })
      .eq("id", payment.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    revalidateRecurring();
  });
}
