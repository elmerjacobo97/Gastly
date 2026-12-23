import type { PushMessage } from "../_shared/push-message.ts";
import { formatCurrency } from "./format.ts";

const MAX_LISTED_PAYMENTS = 3;

type ReminderPayment = {
  description: string;
  amount: number;
  currency: string;
};

function dueText(daysUntil: number, count: number) {
  if (daysUntil < 0) return count === 1 ? "venció ayer" : "vencieron ayer";
  const verb = count === 1 ? "vence" : "vencen";
  return daysUntil === 0 ? `${verb} hoy` : `${verb} en ${daysUntil} días`;
}

export function buildPushReminder(
  payments: ReminderPayment[],
  daysUntil: number,
  runDate: string,
): PushMessage {
  const [first] = payments;
  const subject =
    payments.length === 1 ? first.description : `${payments.length} pagos`;
  const listed = payments.slice(0, MAX_LISTED_PAYMENTS).map((payment) => {
    const amount = formatCurrency(payment.amount, payment.currency);
    return payments.length === 1 ? amount : `${payment.description}: ${amount}`;
  });
  const hiddenCount = payments.length - listed.length;
  if (hiddenCount > 0) listed.push(`y ${hiddenCount} más`);

  return {
    title: `${subject} ${dueText(daysUntil, payments.length)}`,
    body: listed.join("\n"),
    path: "/recurring-payments",
    tag: `reminder-${runDate}-${daysUntil}`,
  };
}
