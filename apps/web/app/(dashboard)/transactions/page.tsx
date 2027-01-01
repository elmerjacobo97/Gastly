import { format } from "date-fns";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PaymentAlertsInbox } from "@/app/(dashboard)/transactions/payment-alerts-inbox";
import { MovementsPanel } from "@/features/transactions/components/movements-panel";
import { getCategories } from "@/features/categories/server/queries";
import { getEventRefs } from "@/features/events/server/queries";
import { getLoans } from "@/features/loans/server/queries";
import { getPendingPaymentAlerts } from "@/features/payment-alerts/server/queries";
import { getTransactions } from "@/features/transactions/server/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Transacciones",
};

function parseMonth(month: string | undefined): Date {
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    return new Date(`${month}-01T12:00:00`);
  }
  return new Date();
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { month } = await searchParams;
  const monthDate = parseMonth(month);

  const [transactions, categories, events, paymentAlerts] = await Promise.all([
    getTransactions({ month: monthDate }),
    getCategories(),
    getEventRefs(),
    getPendingPaymentAlerts(user.user_metadata?.full_name ?? ""),
  ]);
  const loans = paymentAlerts.length > 0 ? await getLoans() : [];

  return (
    <MovementsPanel
      transactions={transactions}
      categories={categories}
      events={events}
      month={format(monthDate, "yyyy-MM")}
      paymentAlertsInbox={
        paymentAlerts.length > 0 && (
          <PaymentAlertsInbox
            alerts={paymentAlerts}
            categories={categories}
            events={events}
            loans={loans}
          />
        )
      }
    />
  );
}
