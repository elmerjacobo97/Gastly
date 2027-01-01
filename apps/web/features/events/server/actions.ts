"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { type EventStatus } from "@/lib/event-types";
import { parseOrThrow } from "@/lib/validation";
import {
  eventIdSchema,
  eventSchema,
  eventStatusSchema,
  type EventValues,
} from "@/features/events/schemas/event-schemas";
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

function revalidateEvents(eventId?: string) {
  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
  revalidatePath("/transactions");
}

function mapWriteError(error: { code?: string; message: string }) {
  if (error.code === "23505") {
    return new UserError("Ya existe un evento con ese nombre.");
  }
  return new Error(error.message);
}

export async function createEvent(
  rawValues: EventValues,
): Promise<ActionResult<string>> {
  return runAction(async () => {
    const values = parseOrThrow(eventSchema, rawValues);
    const { supabase, userId } = await requireUser();

    const { data, error } = await supabase
      .from("events")
      .insert({
        user_id: userId,
        name: values.name,
        description: values.description || null,
        budget_amount: values.budgetAmount ?? null,
        currency: values.currency,
        color: values.color,
        start_date: values.startDate || null,
        end_date: values.endDate || null,
      })
      .select("id")
      .single();

    if (error) throw mapWriteError(error);
    revalidateEvents(data.id);
    return data.id;
  });
}

export async function updateEvent(
  rawId: string,
  rawValues: EventValues,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(eventIdSchema, rawId);
    const values = parseOrThrow(eventSchema, rawValues);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("events")
      .update({
        name: values.name,
        description: values.description || null,
        budget_amount: values.budgetAmount ?? null,
        currency: values.currency,
        color: values.color,
        start_date: values.startDate || null,
        end_date: values.endDate || null,
      })
      .eq("id", id);

    if (error) throw mapWriteError(error);
    revalidateEvents(id);
  });
}

export async function setEventStatus(
  rawId: string,
  rawStatus: EventStatus,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(eventIdSchema, rawId);
    const status = parseOrThrow(eventStatusSchema, rawStatus);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("events")
      .update({ status })
      .eq("id", id);

    if (error) throw new Error(error.message);
    revalidateEvents(id);
  });
}

export async function deleteEvent(rawId: string): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(eventIdSchema, rawId);
    const { supabase } = await requireUser();

    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidateEvents(id);
  });
}
