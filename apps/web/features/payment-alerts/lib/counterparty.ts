import { type PaymentAlertProvider } from "@/features/payment-alerts/types/payment-alert-types";

// Banks cut long surnames ("Jaco", "O."). Shorter cuts match too many people.
const MIN_PREFIX_LENGTH = 3;

const PROVIDER_LABELS: Record<PaymentAlertProvider, string> = {
  bcp: "BCP",
  yape: "Yape",
  interbank: "Interbank",
  prexpe: "Prexpe",
};

export function providerLabel(provider: PaymentAlertProvider): string {
  return PROVIDER_LABELS[provider];
}

function nameTokens(name: string): string[] {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * True when the receiver looks like the account owner. The first name is
 * required: a shared surname alone is usually a relative.
 */
export function isOwnName(counterparty: string, fullName: string): boolean {
  const [firstName, ...otherNames] = nameTokens(fullName);
  if (!firstName || otherNames.length === 0) return false;

  const tokens = nameTokens(counterparty);
  if (!tokens.includes(firstName)) return false;

  return otherNames.some((name) =>
    tokens.some(
      (token) =>
        token === name ||
        (token.length >= MIN_PREFIX_LENGTH && name.startsWith(token)),
    ),
  );
}

/** "SALUD_FARMA" → "Salud Farma". Names with lowercase letters stay as they are. */
export function readableCounterparty(counterparty: string): string {
  const name = counterparty.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  if (name !== name.toUpperCase()) return name;
  return name
    .toLowerCase()
    .replace(/(^|[\s.-])(\p{L})/gu, (match) => match.toUpperCase());
}
