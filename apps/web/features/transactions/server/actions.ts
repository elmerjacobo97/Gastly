"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { categoryTypeForTransaction } from "@/lib/transaction-types";
import { parseOrThrow } from "@/lib/validation";
import {
  transactionIdSchema,
  transactionSchema,
  type TransactionValues,
} from "@/features/transactions/schemas/transaction-schemas";
import { type ActionResult, UserError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new UserError("Debes iniciar sesión para gestionar transacciones.");
  }

  return { supabase, userId: user.id };
}

function revalidateTransactions() {
  revalidatePath("/transactions");
  revalidatePath("/events", "layout");
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/budgets");
}

/** Returns the id of the new transaction. */
export async function createTransaction(
  rawValues: TransactionValues,
): Promise<ActionResult<string>> {
  return runAction(async () => {
    const values = parseOrThrow(transactionSchema, rawValues);
    const { supabase, userId } = await requireUser();

    if (values.eventId) {
      const { data: event, error: eventError } = await supabase
        .from("events")
        .select("id, status")
        .eq("id", values.eventId)
        .single();

      if (eventError || !event) {
        throw new UserError("El evento seleccionado no existe.");
      }
      if (event.status === "archived") {
        throw new UserError(
          "No puedes agregar movimientos a un evento archivado. Reactívalo primero.",
        );
      }
    }

    const { data: category, error: categoryError } = await supabase
      .from("categories")
      .upsert(
        {
          user_id: userId,
          name: values.categoryName,
          type: categoryTypeForTransaction(values.type),
        },
        { onConflict: "user_id,type,name" },
      )
      .select("id")
      .single();

    if (categoryError) throw new Error(categoryError.message);

    const { data: transaction, error } = await supabase
      .from("transactions")
      .insert({
        user_id: userId,
        category_id: category.id,
        event_id: values.eventId || null,
        type: values.type,
        amount: values.amount,
        currency: values.currency,
        description: values.description,
        occurred_on: values.occurredOn,
        notes: values.notes || null,
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    revalidateTransactions();
    return transaction.id;
  });
}

export async function updateTransaction(
  rawId: string,
  rawValues: TransactionValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(transactionIdSchema, rawId);
    const values = parseOrThrow(transactionSchema, rawValues);
    const { supabase, userId } = await requireUser();

    const { data: category, error: categoryError } = await supabase
      .from("categories")
      .upsert(
        {
          user_id: userId,
          name: values.categoryName,
          type: categoryTypeForTransaction(values.type),
        },
        { onConflict: "user_id,type,name" },
      )
      .select("id")
      .single();

    if (categoryError) throw new Error(categoryError.message);

    const updateData: TablesUpdate<"transactions"> = {
      category_id: category.id,
      event_id: values.eventId || null,
      type: values.type,
      amount: values.amount,
      currency: values.currency,
      description: values.description,
      occurred_on: values.occurredOn,
      notes: values.notes || null,
    };

    const { error } = await supabase
      .from("transactions")
      .update(updateData)
      .eq("id", id);
    if (error) throw new Error(error.message);

    revalidateTransactions();
  });
}

export async function deleteTransaction(rawId: string): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(transactionIdSchema, rawId);
    const { supabase } = await requireUser();

    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) throw new Error(error.message);

    revalidateTransactions();
  });
}
