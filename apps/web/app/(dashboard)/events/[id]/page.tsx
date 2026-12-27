import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { CreateTransactionDialog } from "@/components/create-transaction-dialog";
import { getCategories } from "@/features/categories/server/queries";
import { EventDetailPanel } from "@/features/events/components/event-detail-panel";
import { computeEventCategoryBreakdown } from "@/features/events/lib/event-calculations";
import { eventIdSchema } from "@/features/events/schemas/event-schemas";
import { getEventDetail, getEventRefs } from "@/features/events/server/queries";
import { EventTransactionsSection } from "@/features/transactions/components/event-transactions-section";
import { type EventRef } from "@/lib/event-types";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Detalle de evento",
};

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { id } = await params;
  if (!eventIdSchema.safeParse(id).success) notFound();

  const [detail, categories, activeEvents] = await Promise.all([
    getEventDetail(id),
    getCategories(),
    getEventRefs(),
  ]);

  if (!detail) notFound();

  const { event, transactions } = detail;
  const breakdown = computeEventCategoryBreakdown(transactions);
  const currentEventRef: EventRef = {
    id: event.id,
    name: event.name,
    color: event.color,
    status: event.status,
  };
  const dialogEvents = activeEvents.some((item) => item.id === event.id)
    ? activeEvents
    : [currentEventRef, ...activeEvents];

  return (
    <EventDetailPanel
      event={event}
      breakdown={breakdown}
      addTransactionSlot={
        <CreateTransactionDialog
          categories={categories}
          events={dialogEvents}
          defaultEventId={event.id}
          lockEvent
          disabled={event.status === "archived"}
          disabledTitle="Reactiva el evento para agregar movimientos"
          triggerLabel="Agregar movimiento"
        />
      }
      transactionsSection={
        <EventTransactionsSection
          event={currentEventRef}
          events={dialogEvents}
          transactions={transactions}
          categories={categories}
        />
      }
    />
  );
}
