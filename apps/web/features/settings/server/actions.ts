"use server";

import { revalidatePath } from "next/cache";

import {
  pushEndpointSchema,
  pushSubscriptionSchema,
  type PushSubscriptionValues,
} from "@/features/settings/schemas/push-schemas";
import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Debes iniciar sesión.");

  return { supabase, userId: user.id };
}

function revalidateSettings() {
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function generateTelegramLinkToken(): Promise<
  { token: string } | { error: string }
> {
  try {
    const { supabase, userId } = await requireUser();
    const { data, error } = await supabase
      .from("telegram_link_tokens")
      .insert({ user_id: userId })
      .select("token")
      .single();

    if (error) throw new Error(error.message);
    return { token: String(data.token) };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "No se pudo generar el código.",
    };
  }
}

export async function disconnectTelegram(): Promise<{ error: string } | null> {
  try {
    const { supabase, userId } = await requireUser();
    const { error } = await supabase
      .from("telegram_connections")
      .delete()
      .eq("user_id", userId);

    if (error) throw new Error(error.message);
    revalidateSettings();
    return null;
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "No se pudo desconectar Telegram.",
    };
  }
}

export async function savePushSubscription(
  rawSubscription: PushSubscriptionValues,
): Promise<{ error: string } | null> {
  try {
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
    return null;
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "No se pudo guardar el dispositivo.",
    };
  }
}

export async function deletePushSubscription(
  rawEndpoint: string,
): Promise<{ error: string } | null> {
  try {
    const endpoint = parseOrThrow(pushEndpointSchema, rawEndpoint);
    const { supabase, userId } = await requireUser();
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", endpoint);

    if (error) throw new Error(error.message);
    revalidateSettings();
    return null;
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "No se pudo quitar el dispositivo.",
    };
  }
}

export async function sendTestPush(): Promise<{ error: string } | null> {
  try {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.functions.invoke<{ sent: number }>(
      "send-test-push",
    );

    if (error) throw new Error("El servicio de notificaciones no respondió.");
    if (!data?.sent) {
      throw new Error("Ningún dispositivo recibió la prueba. Reactívalas.");
    }
    return null;
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "No se pudo enviar la prueba.",
    };
  }
}
