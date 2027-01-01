import { dateInTimeZone } from "@/lib/ics";

// The banks report every payment in Peru time.
const BANK_TIME_ZONE = "America/Lima";

const timeFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: BANK_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function bankDateAndTime(occurredAt: string) {
  const date = new Date(occurredAt);
  return {
    occurredOn: dateInTimeZone(date, BANK_TIME_ZONE),
    occurredTime: timeFormatter.format(date),
  };
}
