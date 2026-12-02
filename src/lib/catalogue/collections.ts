import { parseFilters, type RugFilters } from "./filters";

/** Collection filters are stored in the same shape as URL filters. */
export function collectionBase(filters: unknown): Partial<RugFilters> {
  const sp: Record<string, string> = {};
  if (filters && typeof filters === "object") {
    for (const [k, v] of Object.entries(filters as Record<string, unknown>)) {
      if (Array.isArray(v)) sp[k] = v.join(",");
      else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") sp[k] = String(v === true ? 1 : v);
    }
  }
  const parsed = parseFilters(sp);
  return Object.fromEntries(
    Object.entries(parsed).filter(([k, v]) => k !== "sort" && (Array.isArray(v) ? v.length > 0 : v !== null && v !== "" && v !== false)),
  ) as Partial<RugFilters>;
}
