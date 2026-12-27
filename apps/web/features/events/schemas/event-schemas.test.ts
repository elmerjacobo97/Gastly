import { describe, expect, it } from "vitest";

import {
  eventIdSchema,
  eventSchema,
  eventStatusSchema,
} from "@/features/events/schemas/event-schemas";

describe("eventSchema", () => {
  it("parses a valid event with optional budget and dates", () => {
    const parsed = eventSchema.parse({
      name: "  Tour Pacasmayo  ",
      budgetAmount: "350.5",
      currency: "PEN",
      color: "#1d42d0",
      startDate: "2026-12-27",
      endDate: "2026-12-28",
      description: "  Full day con amigos  ",
    });

    expect(parsed).toEqual({
      name: "Tour Pacasmayo",
      budgetAmount: 350.5,
      currency: "PEN",
      color: "#1d42d0",
      startDate: "2026-12-27",
      endDate: "2026-12-28",
      description: "Full day con amigos",
    });
  });

  it("allows empty budget string as undefined", () => {
    const parsed = eventSchema.parse({
      name: "Viaje Oxapampa",
      budgetAmount: "",
      currency: "PEN",
      color: "#10b981",
    });

    expect(parsed.budgetAmount).toBeUndefined();
  });

  it("rejects zero or negative budget", () => {
    const zero = eventSchema.safeParse({
      name: "Viaje Oxapampa",
      budgetAmount: "0",
    });
    expect(zero.success).toBe(false);

    const negative = eventSchema.safeParse({
      name: "Viaje Oxapampa",
      budgetAmount: "-50",
    });
    expect(negative.success).toBe(false);
  });

  it("rejects end date earlier than start date", () => {
    const result = eventSchema.safeParse({
      name: "Tour Pacasmayo",
      startDate: "2026-12-28",
      endDate: "2026-12-27",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "La fecha de fin debe ser igual o posterior al inicio.",
      );
    }
  });

  it("rejects names shorter than 2 characters", () => {
    const result = eventSchema.safeParse({ name: "A" });
    expect(result.success).toBe(false);
  });
});

describe("eventIdSchema & eventStatusSchema", () => {
  it("validates UUIDs and statuses", () => {
    expect(eventIdSchema.parse("3f2504e0-4f89-41d3-9a0c-0305e82c3301")).toBe(
      "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    );
    expect(eventIdSchema.safeParse("not-a-uuid").success).toBe(false);
    expect(eventStatusSchema.parse("active")).toBe("active");
    expect(eventStatusSchema.parse("archived")).toBe("archived");
    expect(eventStatusSchema.safeParse("deleted").success).toBe(false);
  });
});
