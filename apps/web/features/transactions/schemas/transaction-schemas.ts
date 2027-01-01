import { z } from "zod";

import { CURRENCY_CODES } from "@/lib/format";
import { transactionTypes } from "@/lib/transaction-types";
import { numberInput } from "@/lib/validation";

export const transactionSchema = z.object({
  type: z.enum(transactionTypes),
  amount: numberInput(
    z
      .number({ error: "Ingresa un monto válido." })
      .positive("Ingresa un monto mayor a 0."),
  ),
  currency: z.enum(CURRENCY_CODES).default("PEN"),
  description: z.string().trim().min(2, "Describe la transacción."),
  categoryName: z.string().trim().min(2, "Ingresa una categoría."),
  eventId: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || z.string().uuid().safeParse(value).success,
      "Selecciona un evento válido.",
    )
    .optional(),
  occurredOn: z.string().min(1, "Selecciona una fecha."),
  notes: z.string().trim().optional(),
});

export type TransactionValues = z.infer<typeof transactionSchema>;

export const transactionIdSchema = z
  .string()
  .uuid("Selecciona una transacción válida.");
