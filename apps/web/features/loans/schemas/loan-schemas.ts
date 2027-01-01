import { format } from "date-fns";
import { z } from "zod";

import { LOAN_CURRENCIES } from "@/features/loans/types/loan-types";
import { numberInput } from "@/lib/validation";

const FIRST_INTEREST_ERROR = {
  message: "El primer interés no puede ser anterior al préstamo.",
  path: ["firstInterestOn"],
};

/** Balances only count movements up to today, so a future one would vanish. */
function dateUntilToday(requiredMessage: string) {
  return z
    .string()
    .min(1, requiredMessage)
    .refine((value) => value <= format(new Date(), "yyyy-MM-dd"), {
      message: "La fecha no puede ser futura.",
    });
}

export const loanSchema = z
  .object({
    direction: z.enum(["lent", "borrowed"]),
    personName: z.string().trim().min(2, "Ingresa el nombre de la persona."),
    amount: numberInput(
      z
        .number({ error: "Ingresa un monto válido." })
        .positive("El monto debe ser mayor a 0."),
    ),
    currency: z.enum(LOAN_CURRENCIES),
    interestRate: numberInput(
      z
        .number({ error: "Ingresa un interés válido." })
        .min(0, "El interés no puede ser negativo.")
        .max(100, "El interés mensual no puede superar 100%."),
    ),
    firstInterestOn: z.string().optional(),
    description: z.string().trim().optional(),
    expectedOn: z.string().optional(),
    loanedOn: dateUntilToday("Selecciona la fecha del préstamo."),
    isSale: z.boolean().default(false),
  })
  .refine((values) => !(values.isSale && values.direction === "borrowed"), {
    message: "Solo puedes registrar ventas que tú hiciste.",
    path: ["isSale"],
  })
  .refine(
    (values) =>
      !values.firstInterestOn || values.firstInterestOn >= values.loanedOn,
    FIRST_INTEREST_ERROR,
  );

export type LoanValues = z.infer<typeof loanSchema>;

export const editLoanPersonSchema = z.object({
  personName: z.string().trim().min(2, "Ingresa el nombre de la persona."),
  expectedOn: z.string().optional(),
});

export type EditLoanPersonValues = z.infer<typeof editLoanPersonSchema>;

export const loanPaymentSchema = z.object({
  amount: numberInput(
    z
      .number({ error: "Ingresa un monto válido." })
      .positive("El monto debe ser mayor a 0."),
  ),
  occurredOn: dateUntilToday("Selecciona la fecha del pago."),
  notes: z.string().trim().optional(),
  principalOnly: z.boolean().optional(),
});

export type LoanPaymentValues = z.infer<typeof loanPaymentSchema>;

export const loanPaymentPlanSchema = z
  .object({
    kind: z.enum(["all", "interest", "custom"]),
    /** Empty means every open loan of the balance. */
    disbursementId: z
      .union([z.literal(""), z.string().uuid("Selecciona un préstamo válido.")])
      .optional(),
    amount: numberInput(
      z
        .number({ error: "Ingresa un monto válido." })
        .min(0, "El monto debe ser mayor a 0."),
    ),
    occurredOn: dateUntilToday("Selecciona la fecha del pago."),
    notes: z.string().trim().optional(),
    principalOnly: z.boolean().optional(),
  })
  .refine((values) => values.kind !== "custom" || values.amount > 0, {
    message: "El monto debe ser mayor a 0.",
    path: ["amount"],
  });

export type LoanPaymentPlanValues = z.infer<typeof loanPaymentPlanSchema>;

export const loanDisbursementSchema = loanPaymentSchema
  .extend({
    description: z.string().trim().optional(),
    interestRate: numberInput(
      z
        .number({ error: "Ingresa un interés válido." })
        .min(0, "El interés no puede ser negativo.")
        .max(100, "El interés mensual no puede superar 100%."),
    ),
    firstInterestOn: z.string().optional(),
    isSale: z.boolean().default(false),
  })
  .refine(
    (values) =>
      !values.firstInterestOn || values.firstInterestOn >= values.occurredOn,
    FIRST_INTEREST_ERROR,
  );

export type LoanDisbursementValues = z.infer<typeof loanDisbursementSchema>;

export const loanIdSchema = z.string().uuid("Selecciona un préstamo válido.");

export const loanDisbursementIdSchema = z
  .string()
  .uuid("Selecciona un préstamo válido.");

export const loanPaymentIdSchema = z
  .string()
  .uuid("Selecciona una devolución válida.");

export const loanIdsSchema = z.array(
  z.string().uuid("Selecciona un préstamo válido."),
);
