import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function getTelegramConnection() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("telegram_connections")
    .select("telegram_user_id, telegram_username, created_at")
    .single();
  return data ?? null;
}

export async function getPushEndpoints(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("push_subscriptions").select("endpoint");
  return (data ?? []).map((subscription) => subscription.endpoint);
}
