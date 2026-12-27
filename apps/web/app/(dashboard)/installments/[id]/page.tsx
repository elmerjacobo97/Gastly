import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getCategories } from "@/features/categories/server/queries";
import { InstallmentDetailPanel } from "@/features/installments/components/installment-detail-panel";
import { installmentPurchaseIdSchema } from "@/features/installments/schemas/installment-schemas";
import { getInstallmentPurchaseById } from "@/features/installments/server/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Cronograma de cuotas",
};

export default async function InstallmentDetailPage({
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
  if (!installmentPurchaseIdSchema.safeParse(id).success) notFound();

  const [purchase, categories] = await Promise.all([
    getInstallmentPurchaseById(id),
    getCategories(),
  ]);

  if (!purchase) notFound();

  return <InstallmentDetailPanel purchase={purchase} categories={categories} />;
}
