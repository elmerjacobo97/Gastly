"use server";

import { revalidatePath } from "next/cache";

import {
  pushEndpointSchema,
  pushSubscriptionSchema,
  type PushSubscriptionValues,
} from "@/features/settings/schemas/push-schemas";
import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";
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

function revalidateSettings() {
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function generateTelegramLinkToken(): Promise<
  ActionResult<string>
> {
  return runAction(async () => {
    const { supabase, userId } = await requireUser();
    const { data, error } = await supabase
      .from("telegram_link_tokens")
      .insert({ user_id: userId })
      .select("token")
      .single();

    if (error) throw new Error(error.message);
    return String(data.token);
  });
}

export async function disconnectTelegram(): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase, userId } = await requireUser();
    const { error } = await supabase
      .from("telegram_connections")
      .delete()
      .eq("user_id", userId);

    if (error) throw new Error(error.message);
    revalidateSettings();
  });
}

export async function savePushSubscription(
  rawSubscription: PushSubscriptionValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const subscription = parseOrThrow(pushSubscriptionSchema, rawSubscription);
    const { supabase, userId } = await requireUser();
    const { error } = await supabase.from("push_subscriptions").insert({
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    });

    if (error) throw new Error(error.message);
    revalidateSettings();
  });
}

export async function deletePushSubscription(
  rawEndpoint: string,
): Promise<ActionResult> {
  return runAction(async () => {
    const endpoint = parseOrThrow(pushEndpointSchema, rawEndpoint);
    const { supabase, userId } = await requireUser();
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", endpoint);

    if (error) throw new Error(error.message);
    revalidateSettings();
  });
}

export async function sendTestPush(): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.functions.invoke<{ sent: number }>(
      "send-test-push",
    );

    if (error)
      throw new UserError("El servicio de notificaciones no respondió.");
    if (!data?.sent) {
      throw new UserError("Ningún dispositivo recibió la prueba. Reactívalas.");
    }
  });
}
