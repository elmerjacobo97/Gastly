import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { unwrapAction, UserError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

vi.mock("server-only", () => ({}));

describe("runAction", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the data of a successful action", async () => {
    const result = await runAction(async () => "new-id");

    expect(unwrapAction(result)).toBe("new-id");
  });

  it("gives the browser the message written for the user", async () => {
    const result = await runAction(async () => {
      throw new UserError("El monto supera el saldo.");
    });

    expect(result).toEqual({ ok: false, error: "El monto supera el saldo." });
    expect(() => unwrapAction(result)).toThrow("El monto supera el saldo.");
  });

  it("logs an unexpected error and hides its details", async () => {
    const result = await runAction(async () => {
      throw new Error('relation "loans" does not exist');
    });

    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).not.toContain("loans");
    expect(console.error).toHaveBeenCalled();
  });

  it("lets Next.js redirects through", async () => {
    await expect(runAction(async () => redirect("/login"))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
  });
});
