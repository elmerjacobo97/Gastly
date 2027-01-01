"use server";

import { revalidatePath } from "next/cache";

import {
  resolvePaymentAlertSchema,
  type ResolvePaymentAlertValues,
} from "@/features/payment-alerts/schemas/payment-alert-schemas";
import {
  createPaymentAlertToken,
  hashPaymentAlertToken,
} from "@/features/payment-alerts/server/token";
import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";
import { type ActionResult, UserError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new UserError(
      "Debes iniciar sesión para gestionar los avisos de pago.",
    );
  }

  return { supabase, userId: user.id };
}

export async function resolvePaymentAlert(
  rawValues: ResolvePaymentAlertValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const values = parseOrThrow(resolvePaymentAlertSchema, rawValues);
    const { supabase, userId } = await requireUser();

    const { error } = await supabase
      .from("payment_alerts")
      .update({
        status: values.status,
        transaction_id: values.transactionId ?? null,
      })
      .eq("user_id", userId)
      .eq("id", values.id);

    if (error) throw new Error(error.message);
    revalidatePath("/transactions");
  });
}

/** Creates the key of the Gmail script. A new key replaces the previous one. */
export async function createPaymentAlertConnection(): Promise<
  ActionResult<string>
> {
  return runAction(async () => {
    const { supabase, userId } = await requireUser();
    const token = createPaymentAlertToken();

    const { error } = await supabase.from("payment_alert_connections").upsert(
      {
        user_id: userId,
        token_hash: hashPaymentAlertToken(token),
        last_synced_at: null,
      },
      { onConflict: "user_id" },
    );

    if (error) throw new Error(error.message);
    revalidatePath("/settings");
    return token;
  });
}

export async function deletePaymentAlertConnection(): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase, userId } = await requireUser();
    const { error } = await supabase
      .from("payment_alert_connections")
      .delete()
      .eq("user_id", userId);

    if (error) throw new Error(error.message);
    revalidatePath("/settings");
  });
}
