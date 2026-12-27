import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { EventsPanel } from "@/features/events/components/events-panel";
import { getEvents } from "@/features/events/server/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Eventos",
};

export default async function EventsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const events = await getEvents();

  return <EventsPanel events={events} />;
}
