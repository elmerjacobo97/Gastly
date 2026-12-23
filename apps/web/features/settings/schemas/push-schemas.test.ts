import { describe, expect, it } from "vitest";

import { pushSubscriptionSchema } from "@/features/settings/schemas/push-schemas";

const subscription = {
  endpoint: "https://web.push.apple.com/token",
  keys: { p256dh: "key", auth: "secret" },
};

describe("pushSubscriptionSchema", () => {
  it("accepts a browser subscription and drops extra fields", () => {
    expect(
      pushSubscriptionSchema.parse({ ...subscription, expirationTime: null }),
    ).toEqual(subscription);
  });

  it("rejects endpoints that are not https", () => {
    expect(
      pushSubscriptionSchema.safeParse({
        ...subscription,
        endpoint: "http://web.push.apple.com/token",
      }).success,
    ).toBe(false);
  });

  it("rejects missing keys", () => {
    expect(
      pushSubscriptionSchema.safeParse({
        ...subscription,
        keys: { p256dh: "", auth: "" },
      }).success,
    ).toBe(false);
  });
});
