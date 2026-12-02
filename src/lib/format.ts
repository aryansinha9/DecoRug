export function formatPrice(cents: number | null | undefined, opts: { from?: boolean } = {}) {
  if (cents == null) return null;
  const dollars = cents / 100;
  const formatted = new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: Number.isInteger(dollars) ? 0 : 2,
    minimumFractionDigits: Number.isInteger(dollars) ? 0 : 2,
  }).format(dollars);
  return opts.from ? `from ${formatted}` : formatted;
}

/** Parse "1,299.50" / "$1299" into cents. Returns null for blank input. */
export function parsePriceToCents(input: string | null | undefined): number | null {
  if (input == null) return null;
  const cleaned = String(input).replace(/[^0-9.]/g, "");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

export function sizeLabel(v: { widthCm: number; lengthCm: number; label?: string | null }) {
  if (v.label) return v.label;
  if (v.widthCm === v.lengthCm) return `${v.widthCm} cm round`;
  return `${v.widthCm} × ${v.lengthCm} cm`;
}

/** Short form used in filters and chips: "200 × 300". */
export function sizeKey(v: { widthCm: number; lengthCm: number }) {
  return `${v.widthCm}x${v.lengthCm}`;
}

export function sizeKeyLabel(key: string) {
  const [w, l] = key.split("x");
  return w === l ? `${w} cm round` : `${w} × ${l}`;
}

const rtf = new Intl.RelativeTimeFormat("en-AU", { numeric: "auto" });

export function relativeDays(date: Date, now = new Date()) {
  const days = Math.round((date.getTime() - now.getTime()) / 86_400_000);
  if (days === 0) return "today";
  return rtf.format(days, "day");
}

export function relativeTime(date: Date, now = new Date()) {
  const diff = (date.getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "just now";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export function formatDate(date: Date | string, tz = "Australia/Sydney") {
  return new Intl.DateTimeFormat("en-AU", { dateStyle: "medium", timeZone: tz }).format(new Date(date));
}

export function formatDateTime(date: Date | string, tz = "Australia/Sydney") {
  return new Intl.DateTimeFormat("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(
    new Date(date),
  );
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function normalisePhone(phone: string | null | undefined) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("61") && digits.length === 11) digits = "0" + digits.slice(2);
  return digits || null;
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}

export function pluralise(count: number, singular: string, plural = singular + "s") {
  return `${count} ${count === 1 ? singular : plural}`;
}
