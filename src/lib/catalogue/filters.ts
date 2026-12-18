/**
 * All Rugs filtering, faceting and sorting (blueprint §5). Pure functions so
 * the catalogue, collections, the Finder and tests share one implementation.
 */
import {
  COLOURS,
  LIFESTYLE,
  PILE_HEIGHTS,
  RUG_MATERIALS,
  RUG_ROOMS,
  RUG_SHAPES,
  RUG_STYLES,
  TONES,
  type Option,
} from "@/lib/constants";
import { sizeKeyLabel } from "@/lib/format";
import { SIZE_GROUPS } from "@/lib/sizing";
import { AVAILABILITY_FILTER_LABELS, type StockStatus } from "@/lib/stock";
import type { PublicVariant, RugSummary } from "./types";

export const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "size", label: "Size" },
] as const;
export type SortKey = (typeof SORTS)[number]["value"];

export type RugFilters = {
  q: string;
  room: string[];
  size: string[]; // "200x300" | "runner" | "round"
  colour: string[];
  style: string[];
  availability: StockStatus[];
  priceMin: number | null; // dollars
  priceMax: number | null;
  material: string[];
  shape: string[];
  pile: string[];
  pattern: string[]; // "plain" | "patterned"
  tone: string[];
  natural: boolean;
  lifestyle: string[]; // every selected claim must be supported
  sort: SortKey;
};

export const EMPTY_FILTERS: RugFilters = {
  q: "",
  room: [],
  size: [],
  colour: [],
  style: [],
  availability: [],
  priceMin: null,
  priceMax: null,
  material: [],
  shape: [],
  pile: [],
  pattern: [],
  tone: [],
  natural: false,
  lifestyle: [],
  sort: "featured",
};

const LIST_KEYS = [
  "room",
  "size",
  "colour",
  "style",
  "availability",
  "material",
  "shape",
  "pile",
  "pattern",
  "tone",
  "lifestyle",
] as const;
export type ListFilterKey = (typeof LIST_KEYS)[number];

const STATUSES: StockStatus[] = ["IN_STOCK", "LIMITED", "ENQUIRE", "OUT_OF_STOCK"];

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

function getAll(source: ParamSource, key: string): string[] {
  const raw =
    source instanceof URLSearchParams
      ? source.getAll(key)
      : ([] as string[]).concat(source[key] ?? []);
  return raw
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 30);
}

function getOne(source: ParamSource, key: string) {
  return getAll(source, key)[0] ?? "";
}

function num(v: string) {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function parseFilters(source: ParamSource, base: Partial<RugFilters> = {}): RugFilters {
  const f: RugFilters = { ...EMPTY_FILTERS, ...base };
  for (const key of LIST_KEYS) {
    const values = getAll(source, key);
    if (values.length) (f[key] as string[]) = Array.from(new Set(values));
  }
  f.availability = f.availability.filter((s): s is StockStatus => STATUSES.includes(s as StockStatus));
  const q = getOne(source, "q");
  if (q) f.q = q.slice(0, 100);
  const min = num(getOne(source, "priceMin"));
  const max = num(getOne(source, "priceMax"));
  if (min !== null) f.priceMin = min;
  if (max !== null) f.priceMax = max;
  if (getOne(source, "natural") === "1") f.natural = true;
  const sort = getOne(source, "sort");
  if (SORTS.some((s) => s.value === sort)) f.sort = sort as SortKey;
  return f;
}

/** Serialise filters back to a query string, omitting anything equal to `base`. */
export function filtersToQuery(f: RugFilters, base: Partial<RugFilters> = {}): string {
  const p = new URLSearchParams();
  const b = { ...EMPTY_FILTERS, ...base };
  if (f.q && f.q !== b.q) p.set("q", f.q);
  for (const key of LIST_KEYS) {
    const values = f[key] as string[];
    if (values.length && values.join(",") !== (b[key] as string[]).join(",")) p.set(key, values.join(","));
  }
  if (f.priceMin != null && f.priceMin !== b.priceMin) p.set("priceMin", String(f.priceMin));
  if (f.priceMax != null && f.priceMax !== b.priceMax) p.set("priceMax", String(f.priceMax));
  if (f.natural && !b.natural) p.set("natural", "1");
  if (f.sort !== b.sort) p.set("sort", f.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

const overlaps = (a: string[], b: string[]) => b.length === 0 || a.some((x) => b.includes(x));

function textMatches(r: RugSummary, q: string) {
  if (!q) return true;
  const haystack = [
    r.name,
    r.brand,
    r.range,
    r.material,
    r.construction,
    r.description,
    ...r.styles,
    ...r.colours,
    ...r.rooms,
    ...r.variants.map((v) => v.sku),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term) || haystack.includes(term.replace(/s$/, "")));
}

function variantMatches(r: RugSummary, v: PublicVariant, f: RugFilters) {
  if (f.size.length) {
    // Sizes filter by the store's size groups (200 × 300 counts as 200 × 290);
    // an exact size from an older link still works.
    const sizeOk =
      f.size.includes(v.sizeGroup) ||
      f.size.includes(v.key) ||
      (f.size.includes("runner") && r.shape === "RUNNER") ||
      (f.size.includes("round") && r.shape === "ROUND");
    if (!sizeOk) return false;
  }
  if (f.availability.length && !f.availability.includes(v.status)) return false;
  if (f.priceMin != null || f.priceMax != null) {
    if (v.priceCents == null) return false;
    if (f.priceMin != null && v.priceCents < f.priceMin * 100) return false;
    if (f.priceMax != null && v.priceCents > f.priceMax * 100) return false;
  }
  return true;
}

/** Sizes of this rug that satisfy the size / availability / price filters. */
export function matchingVariants(r: RugSummary, f: RugFilters) {
  return r.variants.filter((v) => variantMatches(r, v, f));
}

export function rugMatches(r: RugSummary, f: RugFilters): boolean {
  if (!overlaps(r.rooms, f.room)) return false;
  if (!overlaps(r.colours, f.colour)) return false;
  if (!overlaps(r.styles, f.style)) return false;
  if (f.material.length && !(r.material && f.material.includes(r.material))) return false;
  if (f.shape.length && !(r.shape && f.shape.includes(r.shape))) return false;
  if (f.pile.length && !(r.pileHeight && f.pile.includes(r.pileHeight))) return false;
  if (f.tone.length && !(r.tone && f.tone.includes(r.tone))) return false;
  if (f.pattern.length) {
    if (r.patterned == null) return false;
    if (!f.pattern.includes(r.patterned ? "patterned" : "plain")) return false;
  }
  if (f.natural && r.naturalLook !== true) return false;
  if (!f.lifestyle.every((l) => r.lifestyle.includes(l))) return false;
  if (!textMatches(r, f.q)) return false;
  return matchingVariants(r, f).length > 0;
}

function area(v: PublicVariant) {
  return v.widthCm * v.lengthCm;
}

export function sortRugs(rugs: RugSummary[], f: RugFilters): RugSummary[] {
  const minPrice = (r: RugSummary) => {
    const prices = matchingVariants(r, f)
      .map((v) => v.priceCents)
      .filter((p): p is number => p != null);
    return prices.length ? Math.min(...prices) : null;
  };
  const published = (r: RugSummary) => (r.publishedAt ? Date.parse(r.publishedAt) : 0);
  const byFeatured = (a: RugSummary, b: RugSummary) =>
    Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder || published(b) - published(a);

  const copy = [...rugs];
  switch (f.sort) {
    case "newest":
      return copy.sort((a, b) => published(b) - published(a));
    case "price-asc":
    case "price-desc": {
      const dir = f.sort === "price-asc" ? 1 : -1;
      return copy.sort((a, b) => {
        const pa = minPrice(a);
        const pb = minPrice(b);
        if (pa == null && pb == null) return byFeatured(a, b);
        if (pa == null) return 1; // unpriced always last
        if (pb == null) return -1;
        return (pa - pb) * dir;
      });
    }
    case "size": {
      const smallest = (r: RugSummary) => Math.min(...matchingVariants(r, f).map(area));
      return copy.sort((a, b) => smallest(a) - smallest(b) || byFeatured(a, b));
    }
    default:
      return copy.sort(byFeatured);
  }
}

export function applyFilters(rugs: RugSummary[], f: RugFilters) {
  return sortRugs(
    rugs.filter((r) => rugMatches(r, f)),
    f,
  );
}

// ── Facets ──────────────────────────────────────────────────────────────────

export type FacetOption = Option & { count: number; selected: boolean };
export type Facet = { key: ListFilterKey; label: string; options: FacetOption[]; primary: boolean };

function count(rugs: RugSummary[], f: RugFilters) {
  let n = 0;
  for (const r of rugs) if (rugMatches(r, f)) n++;
  return n;
}

/**
 * Builds the filter bar. Each option's count is "results if you pick this",
 * with every other filter applied. Options with no matches are dropped (unless
 * already selected) so nobody hits a dead end.
 */
export function buildFacets(rugs: RugSummary[], f: RugFilters): Facet[] {
  // One option per size group that has rugs, in the store's order (160 × 230, 200 × 290, 240 × 330, …).
  const present = new Set<string>();
  for (const r of rugs) {
    if (r.shape === "RUNNER") present.add("runner");
    if (r.shape === "ROUND") present.add("round");
    for (const v of r.variants) present.add(v.sizeGroup);
  }
  const sizeOptions: Option[] = SIZE_GROUPS.filter((g) => present.has(g.key)).map((g) => ({ value: g.key, label: g.label }));
  // Keep an exact size from an older link selectable, so it can be removed.
  for (const value of f.size) {
    if (!sizeOptions.some((o) => o.value === value)) sizeOptions.push({ value, label: sizeKeyLabel(value) });
  }

  const defs: { key: ListFilterKey; label: string; options: Option[]; primary: boolean; and?: boolean }[] = [
    { key: "room", label: "Room", options: RUG_ROOMS, primary: true },
    { key: "size", label: "Size", options: sizeOptions, primary: true },
    { key: "colour", label: "Colour", options: COLOURS, primary: true },
    { key: "style", label: "Style", options: RUG_STYLES, primary: true },
    {
      key: "availability",
      label: "Availability",
      options: STATUSES.map((s) => ({ value: s, label: AVAILABILITY_FILTER_LABELS[s] })),
      primary: true,
    },
    { key: "material", label: "Material", options: RUG_MATERIALS, primary: false },
    { key: "shape", label: "Shape", options: RUG_SHAPES, primary: false },
    { key: "pile", label: "Pile", options: PILE_HEIGHTS, primary: false },
    {
      key: "pattern",
      label: "Pattern",
      options: [
        { value: "plain", label: "Plain" },
        { value: "patterned", label: "Patterned" },
      ],
      primary: false,
    },
    { key: "tone", label: "Light or dark", options: TONES, primary: false },
    { key: "lifestyle", label: "Lifestyle", options: LIFESTYLE, primary: false, and: true },
  ];

  return defs
    .map((d) => {
      const current = f[d.key] as string[];
      const options = d.options
        .map((o) => {
          const selected = current.includes(o.value);
          const next = d.and
            ? { ...f, [d.key]: selected ? current : [...current, o.value] }
            : { ...f, [d.key]: [o.value] };
          return { ...o, selected, count: count(rugs, next as RugFilters) };
        })
        .filter((o) => o.count > 0 || o.selected);
      return { key: d.key, label: d.label, options, primary: d.primary };
    })
    .filter((d) => d.options.length > 0);
}

export function priceBounds(rugs: RugSummary[]) {
  const prices = rugs.flatMap((r) => r.variants.map((v) => v.priceCents)).filter((p): p is number => p != null);
  if (!prices.length) return null;
  return { min: Math.floor(Math.min(...prices) / 100), max: Math.ceil(Math.max(...prices) / 100) };
}

/** Human chips for active filters, each with the query that removes it. */
export function activeChips(f: RugFilters, facets: Facet[], base: Partial<RugFilters> = {}) {
  const chips: { label: string; removeQuery: string }[] = [];
  const labelOf = (key: ListFilterKey, value: string) =>
    facets.find((x) => x.key === key)?.options.find((o) => o.value === value)?.label ?? sizeKeyLabel(value);
  for (const key of LIST_KEYS) {
    for (const value of f[key] as string[]) {
      if ((({ ...EMPTY_FILTERS, ...base })[key] as string[]).includes(value)) continue;
      const next = { ...f, [key]: (f[key] as string[]).filter((v) => v !== value) };
      chips.push({ label: labelOf(key, value), removeQuery: filtersToQuery(next as RugFilters, base) });
    }
  }
  if (f.q) chips.push({ label: `“${f.q}”`, removeQuery: filtersToQuery({ ...f, q: "" }, base) });
  if (f.priceMin != null || f.priceMax != null) {
    chips.push({
      label: `$${f.priceMin ?? 0}–${f.priceMax != null ? `$${f.priceMax}` : "any"}`,
      removeQuery: filtersToQuery({ ...f, priceMin: null, priceMax: null }, base),
    });
  }
  if (f.natural) chips.push({ label: "Natural look", removeQuery: filtersToQuery({ ...f, natural: false }, base) });
  return chips;
}

/** The query that removes only the most recently meaningful filter (used by "No results"). */
export function removeLastFilterQuery(f: RugFilters, base: Partial<RugFilters> = {}) {
  const chips = activeChips(f, [], base);
  return chips.length ? chips[chips.length - 1].removeQuery : "";
}
