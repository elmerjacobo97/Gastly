import { buildPushReminder } from "./push-reminder.ts";

const payment = (description: string) => ({
  description,
  amount: 89,
  currency: "PEN",
});

Deno.test("a single payment shows its name, due day and amount", () => {
  const message = buildPushReminder(
    "recurring",
    [payment("Internet")],
    0,
    "2026-12-23",
  );
  if (message.title !== "Internet vence hoy") throw new Error(message.title);
  if (!message.body.includes("89.00")) throw new Error(message.body);
});

Deno.test("several payments are listed up to three", () => {
  const payments = ["A", "B", "C", "D", "E"].map(payment);
  const message = buildPushReminder("recurring", payments, 3, "2026-12-23");
  if (message.title !== "5 pagos vencen en 3 días") {
    throw new Error(message.title);
  }
  const lines = message.body.split("\n");
  if (lines.length !== 4 || lines[3] !== "y 2 más") {
    throw new Error(message.body);
  }
});

Deno.test("overdue payments use the past tense", () => {
  const { title } = buildPushReminder(
    "recurring",
    [payment("Luz")],
    -1,
    "2026-12-23",
  );
  if (title !== "Luz venció ayer") throw new Error(title);
});
