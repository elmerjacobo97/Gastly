import { describe, expect, it } from "vitest";

import {
  isOwnName,
  readableCounterparty,
} from "@/features/payment-alerts/lib/counterparty";

describe("isOwnName", () => {
  it.each(["Ana Prueba", "ANA LUCIA PRUEBA D.", "Ana Lucía Prueb"])(
    "recognizes the owner in %s",
    (counterparty) => {
      expect(isOwnName(counterparty, "Ana Prueba")).toBe(true);
    },
  );

  it.each(["Prueba Luis J.", "Ana Torres", "Ana P.", "BOTICA PRUEBA"])(
    "does not take %s for the owner",
    (counterparty) => {
      expect(isOwnName(counterparty, "Ana Prueba")).toBe(false);
    },
  );

  it("needs a full name to compare", () => {
    expect(isOwnName("Ana Prueba", "")).toBe(false);
    expect(isOwnName("Ana Prueba", "Ana")).toBe(false);
  });
});

describe("readableCounterparty", () => {
  it("softens names in capitals and keeps the others", () => {
    expect(readableCounterparty("BOTICA_PRUEBA")).toBe("Botica Prueba");
    expect(readableCounterparty("MUÑOZ ÁVILA J.")).toBe("Muñoz Ávila J.");
    expect(readableCounterparty("PagoEfectivo")).toBe("PagoEfectivo");
  });
});
