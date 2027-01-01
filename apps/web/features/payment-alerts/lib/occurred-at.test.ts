import { describe, expect, it } from "vitest";

import { bankDateAndTime } from "@/features/payment-alerts/lib/occurred-at";

function readable(occurredAt: string) {
  const { occurredOn, occurredTime } = bankDateAndTime(occurredAt);
  return `${occurredOn} ${occurredTime.replace(/\s/g, " ")}`;
}

describe("bankDateAndTime", () => {
  it("shows the time in Peru", () => {
    expect(readable("2027-01-01T19:14:00+00:00")).toBe("2027-01-01 2:14 p. m.");
  });

  it("keeps a night payment on its day in Peru", () => {
    expect(readable("2027-01-02T03:30:00+00:00")).toBe(
      "2027-01-01 10:30 p. m.",
    );
  });

  it("writes midnight as 12", () => {
    expect(readable("2027-01-01T05:05:00+00:00")).toBe(
      "2027-01-01 12:05 a. m.",
    );
  });
});
