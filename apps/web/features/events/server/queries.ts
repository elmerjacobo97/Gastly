import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import { type Category, type CategoryType } from "@/lib/category-types";
import {
  type EventRef,
  type EventStatus,
  type EventSummary,
} from "@/lib/event-types";
import { type CurrencyCode } from "@/lib/format";
import {
  type Transaction,
  type TransactionType,
} from "@/lib/transaction-types";
import {
  summarizeEvent,
  type EventBase,
  type EventMovementLike,
} from "@/features/events/lib/event-calculations";

type EventRow = {
  id: string;
  name: string;
  description: string | null;
  budget_amount: number | string | null;
  currency: CurrencyCode;
  color: string;
  start_date: string | null;
  end_date: string | null;
  status: EventStatus;
  created_at: string;
};

type EventRefRow = {
  id: string;
  name: string;
  color: string;
  status: EventStatus;
};

type EventMovementRow = {
  event_id: string | null;
  type: TransactionType;
  amount: number | string;
  currency: CurrencyCode;
};

type CategoryRow = {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  description: string | null;
};

type EventTransactionRow = {
  id: string;
  type: TransactionType;
  amount: number | string;
  currency: CurrencyCode;
  description: string;
  occurred_on: string;
  notes: string | null;
  recurring_expense_id: string | null;
  categories: CategoryRow | null;
};

function mapEventBase(row: EventRow): EventBase {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    budgetAmount: row.budget_amount !== null ? Number(row.budget_amount) : null,
    currency: row.currency,
    color: row.color,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
    icon: row.icon,
    description: row.description ?? "",
  };
}

export async function getEventRefs(opts?: {
  includeArchived?: boolean;
}): Promise<EventRef[]> {
  const supabase = await createClient();
  let query = supabase
    .from("events")
    .select("id, name, color, status")
    .order("status", { ascending: true })
    .order("created_at", { ascending: false });

  if (!opts?.includeArchived) {
    query = query.eq("status", "active");
  }

  const { data, error } = await query.overrideTypes<
    EventRefRow[],
    { merge: false }
  >();
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getEvents(): Promise<EventSummary[]> {
  const supabase = await createClient();

  const [eventsResult, movementsResult] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, name, description, budget_amount, currency, color, start_date, end_date, status, created_at",
      )
      .order("status", { ascending: true })
      .order("created_at", { ascending: false })
      .overrideTypes<EventRow[], { merge: false }>(),
    supabase
      .from("transactions")
      .select("event_id, type, amount, currency")
      .not("event_id", "is", null)
      .overrideTypes<EventMovementRow[], { merge: false }>(),
  ]);

  if (eventsResult.error) throw new Error(eventsResult.error.message);
  if (movementsResult.error) throw new Error(movementsResult.error.message);

  const movementsByEvent = new Map<string, EventMovementLike[]>();
  for (const row of movementsResult.data ?? []) {
    if (!row.event_id) continue;
    const list = movementsByEvent.get(row.event_id) ?? [];
    list.push({
      type: row.type,
      amount: Number(row.amount),
      currency: row.currency,
    });
    movementsByEvent.set(row.event_id, list);
  }

  return (eventsResult.data ?? []).map((row) =>
    summarizeEvent(mapEventBase(row), movementsByEvent.get(row.id) ?? []),
  );
}

export const getEventDetail = cache(async function getEventDetail(
  id: string,
): Promise<{
  event: EventSummary;
  transactions: Transaction[];
} | null> {
  const supabase = await createClient();

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select(
      "id, name, description, budget_amount, currency, color, start_date, end_date, status, created_at",
    )
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<EventRow, { merge: false }>();

  if (eventError) throw new Error(eventError.message);
  if (!eventRow) return null;

  const { data: txRows, error: txError } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, description, occurred_on, notes, recurring_expense_id, categories(id, name, type, color, icon, description)",
    )
    .eq("event_id", id)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .overrideTypes<EventTransactionRow[], { merge: false }>();

  if (txError) throw new Error(txError.message);

  const eventRef: EventRef = {
    id: eventRow.id,
    name: eventRow.name,
    color: eventRow.color,
    status: eventRow.status,
  };

  const transactions: Transaction[] = (txRows ?? []).map((row) => ({
    id: row.id,
    type: row.type,
    amount: Number(row.amount),
    currency: row.currency,
    description: row.description,
    occurredOn: row.occurred_on,
    notes: row.notes,
    recurringExpenseId: row.recurring_expense_id,
    category: row.categories ? mapCategory(row.categories) : null,
    event: eventRef,
  }));

  const event = summarizeEvent(
    mapEventBase(eventRow),
    transactions.map((tx) => ({
      type: tx.type,
      amount: tx.amount,
      currency: tx.currency,
    })),
  );

  return { event, transactions };
});
