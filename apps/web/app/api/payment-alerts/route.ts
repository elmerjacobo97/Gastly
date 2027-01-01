import { type NextRequest, NextResponse } from "next/server";

import { incomingPaymentAlertsSchema } from "@/features/payment-alerts/schemas/payment-alert-schemas";
import { hashPaymentAlertToken } from "@/features/payment-alerts/server/token";
import { createAdminClient } from "@/lib/supabase/admin";

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Receives the payments that the user's Gmail script reads from bank emails. */
export async function POST(request: NextRequest) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([\w-]{43})$/)?.[1];
  if (!token) return errorResponse("Invalid key", 401);

  const supabase = createAdminClient();
  const { data: connection, error: connectionError } = await supabase
    .from("payment_alert_connections")
    .select("user_id")
    .eq("token_hash", hashPaymentAlertToken(token))
    .maybeSingle();

  if (connectionError) {
    console.error("Payment alert key lookup failed:", connectionError);
    return errorResponse("Service unavailable", 503);
  }
  if (!connection) return errorResponse("Invalid key", 401);

  const body: unknown = await request.json().catch(() => null);
  const parsed = incomingPaymentAlertsSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid payload", 400);

  const { alerts } = parsed.data;
  if (alerts.length > 0) {
    // A notice that is already stored keeps its status: it never comes back.
    const { error } = await supabase.from("payment_alerts").upsert(
      alerts.map((alert) => ({
        user_id: connection.user_id,
        source: "gmail",
        source_id: alert.sourceId,
        provider: alert.provider,
        direction: alert.direction,
        kind: alert.kind,
        amount: alert.amount,
        currency: alert.currency,
        counterparty: alert.counterparty,
        operation_number: alert.operationNumber,
        occurred_at: alert.occurredAt,
      })),
      { onConflict: "user_id,source,source_id", ignoreDuplicates: true },
    );
    if (error) {
      console.error("Payment alerts insert failed:", error);
      return errorResponse("Service unavailable", 503);
    }
  }

  const { error: syncError } = await supabase
    .from("payment_alert_connections")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("user_id", connection.user_id);
  if (syncError) console.error("Payment alert sync date failed:", syncError);

  return NextResponse.json({ received: alerts.length });
}
