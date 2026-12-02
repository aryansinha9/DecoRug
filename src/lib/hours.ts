/**
 * Opening hours in the store's timezone. Pure functions, so they're testable
 * and usable on both server and client.
 */

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export type DayHours = { open: string; close: string } | null; // "09:00" 24h, null = closed
export type OpeningHours = Record<Weekday, DayHours>;
export type SpecialHours = { date: string; closed?: boolean; open?: string; close?: string; note?: string };

export const DEFAULT_HOURS: OpeningHours = {
  mon: { open: "09:00", close: "17:00" },
  tue: { open: "09:00", close: "17:00" },
  wed: { open: "09:00", close: "17:00" },
  thu: { open: "09:00", close: "17:00" },
  fri: { open: "09:00", close: "17:00" },
  sat: { open: "09:00", close: "16:00" },
  sun: { open: "10:00", close: "16:00" },
};

export function parseOpeningHours(value: unknown): OpeningHours {
  const out = { ...DEFAULT_HOURS };
  if (value && typeof value === "object") {
    for (const d of WEEKDAYS) {
      const v = (value as Record<string, unknown>)[d];
      if (v === null) out[d] = null;
      else if (v && typeof v === "object" && "open" in v && "close" in v) {
        const { open, close } = v as { open: unknown; close: unknown };
        if (isTime(open) && isTime(close)) out[d] = { open, close };
      }
    }
  }
  return out;
}

export function parseSpecialHours(value: unknown): SpecialHours[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is SpecialHours => !!v && typeof v === "object" && typeof (v as SpecialHours).date === "string",
  );
}

export function isTime(v: unknown): v is string {
  return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

/** Local wall-clock parts for `now` in a timezone. */
export function zonedParts(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = get("weekday").toLowerCase().slice(0, 3) as Weekday;
  return {
    weekday,
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}

export function formatDayHours(h: DayHours) {
  return h ? `${formatTime(h.open)}–${formatTime(h.close)}` : "Closed";
}

function addDays(isoDate: string, days: number) {
  const d = new Date(isoDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function weekdayOf(isoDate: string): Weekday {
  const idx = new Date(isoDate + "T12:00:00Z").getUTCDay(); // 0 = Sunday
  return WEEKDAYS[(idx + 6) % 7];
}

/** Hours for a specific local date, taking public-holiday overrides into account. */
export function hoursForDate(isoDate: string, hours: OpeningHours, special: SpecialHours[]) {
  const override = special.find((s) => s.date === isoDate);
  if (override) {
    if (override.closed) return { hours: null as DayHours, note: override.note };
    if (isTime(override.open) && isTime(override.close)) {
      return { hours: { open: override.open, close: override.close } as DayHours, note: override.note };
    }
  }
  return { hours: hours[weekdayOf(isoDate)], note: undefined as string | undefined };
}

export type OpenState = {
  isOpen: boolean;
  today: DayHours;
  todayNote?: string;
  /** Human sentence such as "Open today until 5pm" or "Closed now · opens Saturday 9am". */
  summary: string;
};

export function openState(
  hours: OpeningHours,
  special: SpecialHours[],
  timeZone: string,
  now = new Date(),
): OpenState {
  const { date, minutes } = zonedParts(now, timeZone);
  const { hours: today, note } = hoursForDate(date, hours, special);

  if (today) {
    const open = toMinutes(today.open);
    const close = toMinutes(today.close);
    if (minutes >= open && minutes < close) {
      return { isOpen: true, today, todayNote: note, summary: `Open today until ${formatTime(today.close)}` };
    }
    if (minutes < open) {
      return { isOpen: false, today, todayNote: note, summary: `Opens today at ${formatTime(today.open)}` };
    }
  }

  for (let i = 1; i <= 14; i++) {
    const nextDate = addDays(date, i);
    const next = hoursForDate(nextDate, hours, special).hours;
    if (next) {
      const day = i === 1 ? "tomorrow" : WEEKDAY_LABELS[weekdayOf(nextDate)];
      return {
        isOpen: false,
        today,
        todayNote: note,
        summary: `Closed now · opens ${day} at ${formatTime(next.open)}`,
      };
    }
  }
  return { isOpen: false, today, todayNote: note, summary: "Closed now" };
}

/** schema.org openingHoursSpecification for LocalBusiness JSON-LD. */
export function hoursToSchema(hours: OpeningHours) {
  const map: Record<Weekday, string> = {
    mon: "Monday",
    tue: "Tuesday",
    wed: "Wednesday",
    thu: "Thursday",
    fri: "Friday",
    sat: "Saturday",
    sun: "Sunday",
  };
  return WEEKDAYS.filter((d) => hours[d]).map((d) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: `https://schema.org/${map[d]}`,
    opens: hours[d]!.open,
    closes: hours[d]!.close,
  }));
}
