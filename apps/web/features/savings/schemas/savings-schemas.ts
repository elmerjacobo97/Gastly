import { z } from "zod";

import { numberInput } from "@/lib/validation";

export const GOAL_COLORS = [
  { value: "#3f607d", hex: "#3f607d", label: "Azul pizarra" },
  { value: "#386b4e", hex: "#386b4e", label: "Bosque" },
  { value: "#b87a24", hex: "#b87a24", label: "Ocre" },
  { value: "#c85232", hex: "#c85232", label: "Terracota" },
  { value: "#6d4c78", hex: "#6d4c78", label: "Ciruela" },
  { value: "#9c4e6b", hex: "#9c4e6b", label: "Malva" },
  { value: "#2c6f6d", hex: "#2c6f6d", label: "Pino" },
  { value: "#8b7a5b", hex: "#8b7a5b", label: "Bronce" },
] as const;

export const savingsGoalSchema = z.object({
  name: z.string().trim().min(2, "Ingresa el nombre de la meta."),
  targetAmount: numberInput(
    z
      .number({ error: "Ingresa un monto objetivo válido." })
      .positive("El monto objetivo debe ser mayor a 0."),
  ),
  targetDate: z.string().optional(),
  color: z.string(),
  notes: z.string().trim().optional(),
});

export const contributionSchema = z.object({
  amount: numberInput(
    z
      .number({ error: "Ingresa un monto válido." })
      .positive("El monto debe ser mayor a 0."),
  ),
  occurredOn: z.string().min(1, "Selecciona una fecha."),
  notes: z.string().trim().optional(),
});

export type SavingsGoalValues = z.infer<typeof savingsGoalSchema>;
export type ContributionValues = z.infer<typeof contributionSchema>;

export const savingsGoalIdSchema = z
  .string()
  .uuid("Selecciona una meta válida.");
