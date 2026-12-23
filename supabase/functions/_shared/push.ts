import type { SupabaseClient } from "@supabase/supabase-js";
// @ts-types="@types/web-push"
import webpush from "web-push";

import {
  buildPushPayload,
  isKnownPushEndpoint,
  type PushMessage,
} from "./push-message.ts";

const APP_URL = Deno.env.get("APP_URL") ?? "https://gastly.elmerjacobo.dev";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");
const TIME_TO_LIVE_SECONDS = 24 * 60 * 60;
const REQUEST_TIMEOUT_MS = 10_000;
const GONE_STATUSES = [404, 410];

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

/** Sends to every device of the user and returns how many accepted it. */
export async function sendPushToUser(
  supabase: SupabaseClient,
  userId: string,
  message: PushMessage,
): Promise<number> {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    console.error("VAPID keys are not configured; push skipped");
    return 0;
  }
  const vapidDetails = {
    subject: APP_URL,
    publicKey: VAPID_PUBLIC_KEY,
    privateKey: VAPID_PRIVATE_KEY,
  };

  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) throw new Error(`Push subscriptions query: ${error.message}`);

  const payload = buildPushPayload(message, APP_URL);

  async function sendToDevice(row: SubscriptionRow): Promise<boolean> {
    if (!isKnownPushEndpoint(row.endpoint)) return false;
    try {
      await webpush.sendNotification(
        {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        },
        payload,
        {
          vapidDetails,
          TTL: TIME_TO_LIVE_SECONDS,
          timeout: REQUEST_TIMEOUT_MS,
        },
      );
      return true;
    } catch (sendError) {
      if (
        sendError instanceof webpush.WebPushError &&
        GONE_STATUSES.includes(sendError.statusCode)
      ) {
        await supabase.from("push_subscriptions").delete().eq("id", row.id);
        return false;
      }
      const detail =
        sendError instanceof webpush.WebPushError
          ? `${sendError.statusCode} ${sendError.body}`
          : String(sendError);
      console.error(`Push failed for subscription ${row.id}: ${detail}`);
      return false;
    }
  }

  const results = await Promise.all(
    ((data ?? []) as SubscriptionRow[]).map(sendToDevice),
  );
  return results.filter(Boolean).length;
}
