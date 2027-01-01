import { format } from "date-fns";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCategories } from "@/features/categories/server/queries";
import { RecurringPaymentsPanel } from "@/features/recurring-payments/components/recurring-payments-panel";
import {
  getRecurringPaymentHistories,
  getRecurringPayments,
} from "@/features/recurring-payments/server/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Pagos recurrentes",
};

function parseMonth(month: string | undefined): Date {
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    return new Date(`${month}-01T12:00:00`);
  }
  return new Date();
}

export default async function RecurringPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { month } = await searchParams;
  const monthDate = parseMonth(month);
  const [payments, categories, historyByPaymentId] = await Promise.all([
    getRecurringPayments(monthDate),
    getCategories(),
    getRecurringPaymentHistories(),
  ]);

  return (
    <RecurringPaymentsPanel
      payments={payments}
      historyByPaymentId={historyByPaymentId}
      categories={categories}
      month={format(monthDate, "yyyy-MM")}
    />
  );
}
