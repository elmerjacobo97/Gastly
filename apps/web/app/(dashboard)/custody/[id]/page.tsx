import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { CustodyDetailPanel } from "@/features/custody/components/custody-detail-panel";
import { custodyOrderIdSchema } from "@/features/custody/schemas/custody-schemas";
import { getCustodyOrderById } from "@/features/custody/server/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Detalle de encargo",
};

export default async function CustodyDetailPage({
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
  if (!custodyOrderIdSchema.safeParse(id).success) notFound();

  const order = await getCustodyOrderById(id);
  if (!order) notFound();

  return <CustodyDetailPanel order={order} />;
}
