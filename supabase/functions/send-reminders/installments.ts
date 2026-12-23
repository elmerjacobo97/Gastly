import type { SupabaseClient } from "@supabase/supabase-js";

import type { UserReminderPayment } from "./push-reminder.ts";

// Installment purchases have no currency column; the app treats them as soles.
const INSTALLMENT_CURRENCY = "PEN";

export type InstallmentRow = {
  payment_number: number;
  amount: number;
  installment_purchases: {
    user_id: string;
    description: string;
    total_installments: number;
  };
};

export function toInstallmentReminder(
  row: InstallmentRow,
): UserReminderPayment {
  const purchase = row.installment_purchases;
  return {
    user_id: purchase.user_id,
    description: `Cuota ${row.payment_number} de ${purchase.total_installments} de ${purchase.description}`,
    amount: Number(row.amount),
    currency: INSTALLMENT_CURRENCY,
  };
}

export async function installmentsDueOn(
  supabase: SupabaseClient,
  date: string,
): Promise<UserReminderPayment[]> {
  const { data, error } = await supabase
    .from("installment_payments")
    .select(
      "payment_number, amount, installment_purchases!inner(user_id, description, total_installments)",
    )
    .eq("due_on", date)
    .is("transaction_id", null)
    .eq("paid_externally", false)
    .overrideTypes<InstallmentRow[], { merge: false }>();
  if (error) {
    console.error(`Installments query for ${date}:`, error.message);
    return [];
  }
  return data.map(toInstallmentReminder);
}
