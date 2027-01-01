import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { NextRequest } from "next/server";

import { POST } from "@/app/api/payment-alerts/route";
import {
  createPaymentAlertToken,
  hashPaymentAlertToken,
} from "@/features/payment-alerts/server/token";
import { createAdminClient } from "@/lib/supabase/admin";

const token = createPaymentAlertToken();
const alert = {
  sourceId: "message-1",
  provider: "bcp",
  direction: "out",
  kind: "payment",
  amount: 39,
  currency: "PEN",
  counterparty: "Luis Prueba",
  operationNumber: null,
  occurredAt: "2027-01-01T13:22:00-05:00",
};

const findConnection = vi.fn();
const upsertAlerts = vi.fn();
const updateConnection = vi.fn();

function send(body: unknown, authorization = `Bearer ${token}`) {
  return POST(
    new NextRequest("https://app.test/api/payment-alerts", {
      method: "POST",
      headers: { authorization },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  findConnection.mockResolvedValue({
    data: { user_id: "user-1" },
    error: null,
  });
  upsertAlerts.mockResolvedValue({ error: null });
  vi.mocked(createAdminClient).mockReturnValue({
    from: (table: string) =>
      table === "payment_alerts"
        ? { upsert: upsertAlerts }
        : {
            select: () => ({
              eq: (_column: string, hash: string) => ({
                maybeSingle: () => findConnection(hash),
              }),
            }),
            update: (values: unknown) => ({
              eq: async (_column: string, userId: string) => {
                updateConnection(values, userId);
                return { error: null };
              },
            }),
          },
  } as unknown as ReturnType<typeof createAdminClient>);
});

describe("POST /api/payment-alerts", () => {
  it("stores new alerts for the owner of the key, without repeating them", async () => {
    const response = await send({ alerts: [alert] });

    expect(response.status).toBe(200);
    expect(findConnection).toHaveBeenCalledWith(hashPaymentAlertToken(token));
    expect(upsertAlerts).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          user_id: "user-1",
          source: "gmail",
          source_id: "message-1",
        }),
      ],
      { onConflict: "user_id,source,source_id", ignoreDuplicates: true },
    );
  });

  it("accepts an empty list as a connection check", async () => {
    const response = await send({ alerts: [] });

    expect(response.status).toBe(200);
    expect(upsertAlerts).not.toHaveBeenCalled();
    expect(updateConnection).toHaveBeenCalledWith(
      { last_synced_at: expect.any(String) },
      "user-1",
    );
  });

  it("rejects missing and unknown keys", async () => {
    expect((await send({ alerts: [] }, "")).status).toBe(401);
    expect(createAdminClient).not.toHaveBeenCalled();

    findConnection.mockResolvedValue({ data: null, error: null });
    expect((await send({ alerts: [alert] })).status).toBe(401);
    expect(upsertAlerts).not.toHaveBeenCalled();
  });

  it("rejects invalid data", async () => {
    expect((await send("not json")).status).toBe(400);
    expect((await send({ alerts: [{ ...alert, amount: 0 }] })).status).toBe(
      400,
    );
    expect(upsertAlerts).not.toHaveBeenCalled();
  });

  it("asks the script to retry when the database fails", async () => {
    upsertAlerts.mockResolvedValue({ error: { message: "down" } });
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect((await send({ alerts: [alert] })).status).toBe(503);
    expect(updateConnection).not.toHaveBeenCalled();
  });
});
