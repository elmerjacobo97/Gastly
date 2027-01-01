import "server-only";

import { createHash, randomBytes } from "crypto";

export function createPaymentAlertToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPaymentAlertToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
