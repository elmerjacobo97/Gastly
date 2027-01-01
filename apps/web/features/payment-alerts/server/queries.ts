import "server-only";

import { isOwnName } from "@/features/payment-alerts/lib/counterparty";
import {
  type PaymentAlert,
  type PaymentAlertConnection,
  type PreviousRecord,
} from "@/features/payment-alerts/types/payment-alert-types";
import { dateInTimeZone } from "@/lib/ics";
import { createClient } from "@/lib/supabase/server";
import { type TransactionType } from "@/lib/transaction-types";

type PendingAlertRow = {
  id: string;
  provider: PaymentAlert["provider"];
  direction: PaymentAlert["direction"];
  kind: "payment" | "card_payment";
  amount: number | string;
  currency: PaymentAlert["currency"];
  counterparty: string;
  operation_number: string | null;
  occurred_at: string;
};

type RecordedAlertRow = {
  counterparty: string;
  direction: PaymentAlert["direction"];
  transactions: {
    type: TransactionType;
    description: string;
    categories: { name: string } | null;
  } | null;
};

function counterpartyKey(row: { counterparty: string; direction: string }) {
  return `${row.direction}:${row.counterparty}`;
}

async function getPreviousRecords(
  supabase: Awaited<ReturnType<typeof createClient>>,
  counterparties: string[],
): Promise<Map<string, PreviousRecord>> {
  const { data, error } = await supabase
    .from("payment_alerts")
    .select(
      "counterparty, direction, transactions(type, description, categories(name))",
    )
    .eq("status", "recorded")
    .not("transaction_id", "is", null)
    .in("counterparty", counterparties)
    .order("occurred_at", { ascending: false })
    .limit(200)
    .overrideTypes<RecordedAlertRow[], { merge: false }>();

  const records = new Map<string, PreviousRecord>();
  if (error) {
    console.error("Payment alert suggestions query failed:", error);
    return records;
  }

  for (const row of data) {
    const key = counterpartyKey(row);
    if (!row.transactions || records.has(key)) continue;
    records.set(key, {
      type: row.transactions.type,
      description: row.transactions.description,
      categoryName: row.transactions.categories?.name ?? "",
    });
  }
  return records;
}

/** The inbox is an extra: if it fails, the transactions page still loads. */
export async function getPendingPaymentAlerts(
  ownerName: string,
): Promise<PaymentAlert[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payment_alerts")
    .select(
      "id, provider, direction, kind, amount, currency, counterparty, operation_number, occurred_at",
    )
    .eq("status", "pending")
    .order("occurred_at", { ascending: false })
    .limit(200)
    .overrideTypes<PendingAlertRow[], { merge: false }>();

  if (error) {
    console.error("Pending payment alerts query failed:", error);
    return [];
  }
  if (data.length === 0) return [];

  const previousRecords = await getPreviousRecords(supabase, [
    ...new Set(data.map((row) => row.counterparty)),
  ]);

  return data.map((row) => ({
    id: row.id,
    provider: row.provider,
    direction: row.direction,
    amount: Number(row.amount),
    currency: row.currency,
    counterparty: row.counterparty,
    operationNumber: row.operation_number,
    occurredOn: dateInTimeZone(new Date(row.occurred_at), "America/Lima"),
    hint:
      row.kind === "card_payment"
        ? "card_payment"
        : isOwnName(row.counterparty, ownerName)
          ? "own_transfer"
          : null,
    previousRecord: previousRecords.get(counterpartyKey(row)) ?? null,
  }));
}

export async function getPaymentAlertConnection(): Promise<PaymentAlertConnection | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payment_alert_connections")
    .select("last_synced_at")
    .maybeSingle();

  if (error) console.error("Payment alert connection query failed:", error);
  return data ? { lastSyncedAt: data.last_synced_at } : null;
}
