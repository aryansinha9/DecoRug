/** Day boundaries in the store's timezone (staff think in Sydney days, servers run in UTC). */

function offsetMinutes(at: Date, timeZone: string) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value; // "GMT+11:00"
  const m = part?.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

export function localDateString(at: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** The UTC instant of local midnight at the start of `isoDate` in `timeZone`. */
export function zonedMidnight(isoDate: string, timeZone: string) {
  const guess = new Date(`${isoDate}T00:00:00Z`);
  const offset = offsetMinutes(guess, timeZone);
  const result = new Date(guess.getTime() - offset * 60_000);
  // Correct across a DST change on that date.
  const offset2 = offsetMinutes(result, timeZone);
  return offset2 === offset ? result : new Date(guess.getTime() - offset2 * 60_000);
}

export function dayRange(timeZone: string, now = new Date()) {
  const today = localDateString(now, timeZone);
  const start = zonedMidnight(today, timeZone);
  const tomorrow = new Date(new Date(`${today}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
  return { start, end: zonedMidnight(tomorrow, timeZone), today };
}

/** "2026-12-04" + "14:30" in the store's timezone → UTC Date. */
export function zonedDateTime(isoDate: string, time: string, timeZone: string) {
  const [h, m] = (time || "09:00").split(":").map(Number);
  return new Date(zonedMidnight(isoDate, timeZone).getTime() + (h * 60 + m) * 60_000);
}

/** Time helpers kept out of component bodies (React's purity lint rule). */
export const nowMs = () => Date.now();
export const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
