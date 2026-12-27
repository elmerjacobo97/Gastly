import { z } from "zod";

import { eventStatuses } from "@/lib/event-types";
import { CURRENCY_CODES } from "@/lib/format";
import { optionalNumberInput } from "@/lib/validation";

export const EVENT_COLORS = [
  { value: "#3f607d", hex: "#3f607d", label: "Azul pizarra" },
  { value: "#386b4e", hex: "#386b4e", label: "Bosque" },
  { value: "#b87a24", hex: "#b87a24", label: "Ocre" },
  { value: "#c85232", hex: "#c85232", label: "Terracota" },
  { value: "#6d4c78", hex: "#6d4c78", label: "Ciruela" },
  { value: "#9c4e6b", hex: "#9c4e6b", label: "Malva" },
  { value: "#2c6f6d", hex: "#2c6f6d", label: "Pino" },
  { value: "#8b7a5b", hex: "#8b7a5b", label: "Bronce" },
] as const;

export const eventSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Ingresa el nombre del evento.")
      .max(120, "El nombre es demasiado largo."),
    description: z
      .string()
      .trim()
      .max(1000, "La descripción es demasiado larga.")
      .optional(),
    budgetAmount: optionalNumberInput(
      z
        .number({ error: "Ingresa un presupuesto válido." })
        .positive("El presupuesto debe ser mayor a 0."),
    ),
    currency: z.enum(CURRENCY_CODES).default("PEN"),
    color: z.string().min(1).default("#3f607d"),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })
  .refine(
    (data) =>
      !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      path: ["endDate"],
      message: "La fecha de fin debe ser igual o posterior al inicio.",
    },
  );

export type EventValues = z.infer<typeof eventSchema>;

export const eventIdSchema = z.string().uuid("Selecciona un evento válido.");

export const eventStatusSchema = z.enum(eventStatuses);
