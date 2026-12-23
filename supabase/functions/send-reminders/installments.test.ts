import { toInstallmentReminder } from "./installments.ts";
import { buildPushReminder } from "./push-reminder.ts";

Deno.test("an installment shows its number, purchase and amount", () => {
  const reminder = toInstallmentReminder({
    payment_number: 3,
    amount: 250,
    installment_purchases: {
      user_id: "user",
      description: "Laptop",
      total_installments: 12,
    },
  });
  const message = buildPushReminder("installment", [reminder], 0, "2026-12-23");
  if (message.title !== "Cuota 3 de 12 de Laptop vence hoy") {
    throw new Error(message.title);
  }
  if (!message.body.includes("250.00")) throw new Error(message.body);
  if (message.path !== "/installments") throw new Error(message.path);
});
