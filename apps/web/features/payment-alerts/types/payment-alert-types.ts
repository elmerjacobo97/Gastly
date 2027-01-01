import { type TransactionType } from "@/lib/transaction-types";

export const PAYMENT_ALERT_PROVIDERS = [
  "bcp",
  "yape",
  "interbank",
  "prexpe",
] as const;

export const PAYMENT_ALERT_CURRENCIES = ["PEN", "USD"] as const;

export const PAYMENT_ALERT_STATUSES = [
  "pending",
  "recorded",
  "ignored",
] as const;

export type PaymentAlertProvider = (typeof PAYMENT_ALERT_PROVIDERS)[number];
export type PaymentAlertCurrency = (typeof PAYMENT_ALERT_CURRENCIES)[number];
export type PaymentAlertStatus = (typeof PAYMENT_ALERT_STATUSES)[number];

/** How the last payment with the same person or shop was recorded. */
export type PreviousRecord = {
  type: TransactionType;
  description: string;
  categoryName: string;
};

export type PaymentAlert = {
  id: string;
  provider: PaymentAlertProvider;
  direction: "out" | "in";
  amount: number;
  currency: PaymentAlertCurrency;
  counterparty: string;
  operationNumber: string | null;
  occurredOn: string;
  occurredTime: string;
  /** Movements that should not count as an expense or income. */
  hint: "own_transfer" | "card_payment" | null;
  previousRecord: PreviousRecord | null;
};

export type PaymentAlertConnection = {
  lastSyncedAt: string | null;
};
