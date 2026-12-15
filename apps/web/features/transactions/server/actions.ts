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

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Debes iniciar sesión para gestionar transacciones.");
  }

  return { supabase, userId: user.id };
}

function revalidateTransactions() {
  revalidatePath("/transactions");
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/budgets");
}

export async function createTransaction(rawValues: TransactionValues) {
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

  const { error } = await supabase.from("transactions").insert({
    user_id: userId,
    category_id: category.id,
    type: values.type,
    amount: values.amount,
    currency: values.currency,
    description: values.description,
    occurred_on: values.occurredOn,
    notes: values.notes || null,
  });

  if (error) throw new Error(error.message);

  revalidateTransactions();
}

export async function updateTransaction(
  rawId: string,
  rawValues: TransactionValues,
) {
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
}

export async function deleteTransaction(rawId: string) {
  const id = parseOrThrow(transactionIdSchema, rawId);
  const { supabase } = await requireUser();

  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidateTransactions();
}
