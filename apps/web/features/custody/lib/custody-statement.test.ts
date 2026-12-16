import { describe, expect, it } from "vitest";

import { buildCustodyStatement } from "@/features/custody/lib/custody-statement";
import {
  type CustodyMovement,
  type CustodyOrder,
} from "@/features/custody/types/custody-types";
import { formatCurrency } from "@/lib/format";

function movement(
  type: CustodyMovement["type"],
  amount: number,
  occurredOn: string,
): CustodyMovement {
  return {
    id: occurredOn,
    custodyOrderId: "o1",
    type,
    amount,
    occurredOn,
    method: null,
    notes: null,
  };
}

const order: CustodyOrder = {
  id: "o1",
  personName: "María Peña",
  title: "Compra de iPhone",
  targetAmount: 5000,
  expectedOn: null,
  status: "active",
  notes: null,
  createdAt: "2026-06-01",
  movements: [
    movement("disbursement", 50, "2026-09-02"),
    movement("deposit", 200, "2026-06-21"),
  ],
  totalDeposited: 200,
  totalDisbursed: 50,
  balanceHeld: 150,
  isSettled: false,
};

const today = new Date("2026-12-15T12:00:00");

describe("buildCustodyStatement", () => {
  it("lists movements by date with the amount held after each one", () => {
    const [table] = buildCustodyStatement(order, today).tables;

    expect(table.rows.map((row) => row.slice(1))).toEqual([
      ["Recibido", `+ ${formatCurrency(200)}`, formatCurrency(200)],
      ["Entrega", `- ${formatCurrency(50)}`, formatCurrency(150)],
    ]);
  });

  it("highlights the held amount and the target", () => {
    const statement = buildCustodyStatement(order, today);

    expect(statement.highlights).toEqual([
      `Guardado: ${formatCurrency(150)}`,
      `Meta: ${formatCurrency(5000)}`,
    ]);
    expect(statement.fileName).toBe("encargo-maria-pena-2026-12-15.pdf");
  });
});
