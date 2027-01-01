import { z } from "zod";

import {
  PAYMENT_ALERT_CURRENCIES,
  PAYMENT_ALERT_PROVIDERS,
  PAYMENT_ALERT_STATUSES,
} from "@/features/payment-alerts/types/payment-alert-types";

// Same limits as the payment_alerts table and the batch size of the Gmail script.
export const incomingPaymentAlertsSchema = z.object({
  alerts: z
    .array(
      z.object({
        sourceId: z.string().min(1).max(100),
        provider: z.enum(PAYMENT_ALERT_PROVIDERS),
        direction: z.enum(["out", "in"]),
        kind: z.enum(["payment", "card_payment"]),
        amount: z.number().min(0.01).max(9_999_999_999.99),
        currency: z.enum(PAYMENT_ALERT_CURRENCIES),
        counterparty: z.string().trim().min(1).max(120),
        operationNumber: z.string().max(40).nullable(),
        occurredAt: z.iso.datetime({ offset: true }),
      }),
    )
    .max(50),
});

export type IncomingPaymentAlert = z.infer<
  typeof incomingPaymentAlertsSchema
>["alerts"][number];

export const resolvePaymentAlertSchema = z.object({
  id: z.string().uuid("Selecciona un aviso válido."),
  status: z.enum(PAYMENT_ALERT_STATUSES),
  transactionId: z.string().uuid("Selecciona un movimiento válido.").optional(),
});

export type ResolvePaymentAlertValues = z.infer<
  typeof resolvePaymentAlertSchema
>;
