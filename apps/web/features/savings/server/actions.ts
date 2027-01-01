"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";
import {
  contributionSchema,
  savingsGoalIdSchema,
  savingsGoalSchema,
  type ContributionValues,
  type SavingsGoalValues,
} from "@/features/savings/schemas/savings-schemas";
import { type ActionResult, UserError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) throw new UserError("Debes iniciar sesión.");

  return { supabase, userId: user.id };
}

function revalidateSavings() {
  revalidatePath("/savings");
}

export async function createSavingsGoal(
  rawValues: SavingsGoalValues,
): Promise<ActionResult<string>> {
  return runAction(async () => {
    const values = parseOrThrow(savingsGoalSchema, rawValues);
    const { supabase, userId } = await requireUser();

    const { data, error } = await supabase
      .from("savings_goals")
      .insert({
        user_id: userId,
        name: values.name,
        target_amount: values.targetAmount,
        target_date: values.targetDate || null,
        color: values.color,
        notes: values.notes || null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    revalidateSavings();
    return data.id;
  });
}

export async function updateSavingsGoal(
  rawId: string,
  rawValues: SavingsGoalValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(savingsGoalIdSchema, rawId);
    const values = parseOrThrow(savingsGoalSchema, rawValues);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("savings_goals")
      .update({
        name: values.name,
        target_amount: values.targetAmount,
        target_date: values.targetDate || null,
        color: values.color,
        notes: values.notes || null,
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    revalidateSavings();
  });
}

export async function deleteSavingsGoal(rawId: string): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(savingsGoalIdSchema, rawId);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("savings_goals")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    revalidateSavings();
  });
}

export async function addContribution(
  rawGoalId: string,
  rawValues: ContributionValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const goalId = parseOrThrow(savingsGoalIdSchema, rawGoalId);
    const values = parseOrThrow(contributionSchema, rawValues);
    const { supabase } = await requireUser();

    const { data: goal, error: fetchError } = await supabase
      .from("savings_goals")
      .select("current_amount")
      .eq("id", goalId)
      .single();

    if (fetchError) throw new Error(fetchError.message);

    const newTotal = Number(goal.current_amount) + values.amount;
    const { error } = await supabase
      .from("savings_goals")
      .update({ current_amount: newTotal })
      .eq("id", goalId);

    if (error) throw new Error(error.message);
    revalidateSavings();
  });
}
