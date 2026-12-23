import type { PushMessage } from "../_shared/push-message.ts";
import { formatCurrency } from "./format.ts";

const MAX_LISTED_ITEMS = 3;

const REMINDER_KINDS = {
  recurring: { plural: "pagos", path: "/recurring-payments", tag: "reminder" },
  installment: { plural: "cuotas", path: "/installments", tag: "installments" },
} as const;

export type ReminderKind = keyof typeof REMINDER_KINDS;

export type ReminderPayment = {
  description: string;
  amount: number;
  currency: string;
};

export type UserReminderPayment = ReminderPayment & { user_id: string };

function dueText(daysUntil: number, count: number) {
  if (daysUntil < 0) return count === 1 ? "venció ayer" : "vencieron ayer";
  const verb = count === 1 ? "vence" : "vencen";
  return daysUntil === 0 ? `${verb} hoy` : `${verb} en ${daysUntil} días`;
}

export function listWithLimit(items: string[]): string {
  const listed = items.slice(0, MAX_LISTED_ITEMS);
  const hiddenCount = items.length - listed.length;
  if (hiddenCount > 0) listed.push(`y ${hiddenCount} más`);
  return listed.join("\n");
}

export function buildPushReminder(
  kind: ReminderKind,
  payments: ReminderPayment[],
  daysUntil: number,
  runDate: string,
): PushMessage {
  const { plural, path, tag } = REMINDER_KINDS[kind];
  const [first] = payments;
  const isSingle = payments.length === 1;
  const subject = isSingle ? first.description : `${payments.length} ${plural}`;

  return {
    title: `${subject} ${dueText(daysUntil, payments.length)}`,
    body: listWithLimit(
      payments.map((payment) => {
        const amount = formatCurrency(payment.amount, payment.currency);
        return isSingle ? amount : `${payment.description}: ${amount}`;
      }),
    ),
    path,
    tag: `${tag}-${runDate}-${daysUntil}`,
  };
}
