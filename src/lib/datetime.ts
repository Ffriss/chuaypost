// Date/time helpers. Everything is stored as UTC (timestamptz) and shown in
// Thai time. (Imported with a .ts extension by tests run with Node's type stripping.)

export const SHOP_TIME_ZONE = "Asia/Bangkok";
const BANGKOK_OFFSET = "+07:00"; // Thailand has no daylight saving time

/** "2026-11-28T21:00" (from <input type="datetime-local">) → Date in Bangkok time. */
export function parseBangkokLocal(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00${BANGKOK_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date → "2026-11-28T21:00" for a datetime-local input, in Bangkok time. */
export function toBangkokLocalInput(date: Date): string {
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

/**
 * Thai caption format, Buddhist-era year:
 * "ศ. 28 พ.ย. 69 เวลา 21:00 น."
 */
export function formatThaiDateTime(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    timeZone: SHOP_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")} เวลา ${get("hour")}:${get("minute")} น.`;
}
