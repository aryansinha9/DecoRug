/**
 * Rug Finder matching (blueprint §7.1). Results come only from published rugs,
 * best match first. Each result explains what it matched. If nothing fits
 * every answer, the closest matches are returned with the preference relaxed.
 */
import { COLOURS, LIFESTYLE, RUG_ROOMS, labelFor } from "@/lib/constants";
import { sizeMatches } from "@/lib/sizing";
import type { RugSummary } from "@/lib/catalogue/types";

export type FinderAnswers = {
  room?: string | null; // living | bedroom | … | other
  sizes?: string[]; // ["200x300", "runner"]
  style?: string | null; // modern | minimalist | traditional | neutral | bold | textured | not-sure
  colours?: string[];
  uses?: string[]; // pets | kids | high-traffic | easy-care | soft-underfoot | decorative
  budget?: { min: number | null; max: number | null } | null; // dollars
};

export const FINDER_STYLES = [
  { value: "modern", label: "Modern" },
  { value: "minimalist", label: "Minimalist" },
  { value: "traditional", label: "Traditional" },
  { value: "neutral", label: "Neutral" },
  { value: "bold", label: "Bold" },
  { value: "textured", label: "Textured" },
  { value: "not-sure", label: "Not sure" },
];

export const FINDER_USES = [
  { value: "pets", label: "Pets" },
  { value: "kids", label: "Children" },
  { value: "high-traffic", label: "High traffic" },
  { value: "easy-care", label: "Easy care" },
  { value: "soft-underfoot", label: "Soft underfoot" },
  { value: "decorative", label: "Mostly decorative" },
];

export const FINDER_BUDGETS = [
  { value: "0-500", label: "Under $500", min: null, max: 500 },
  { value: "500-1000", label: "$500–$1,000", min: 500, max: 1000 },
  { value: "1000-2000", label: "$1,000–$2,000", min: 1000, max: 2000 },
  { value: "2000-", label: "$2,000+", min: 2000, max: null },
];

const NEUTRALS = ["cream", "beige", "grey", "white", "natural", "brown"];

type Criterion = "room" | "size" | "style" | "colour" | "use" | "budget";

const CRITERION_LABEL: Record<Criterion, string> = {
  room: "room",
  size: "size",
  style: "style",
  colour: "colour",
  use: "how it will be used",
  budget: "budget",
};

export type FinderMatch = {
  rug: RugSummary;
  score: number;
  matched: string[]; // human labels, e.g. ["neutral", "living room", "easy care"]
  missed: Criterion[];
  matchingSizes: string[]; // variant ids that satisfy size + budget
};

export type FinderResult = {
  matches: FinderMatch[];
  exact: boolean;
  relaxed: string[]; // human labels of the preferences relaxed
};

function styleMatches(r: RugSummary, style: string) {
  switch (style) {
    case "neutral":
      return r.colours.length > 0 && r.colours.every((c) => NEUTRALS.includes(c));
    case "bold":
      return r.patterned === true || r.colours.some((c) => !NEUTRALS.includes(c)) || r.styles.includes("abstract");
    default:
      return r.styles.includes(style);
  }
}

export function scoreRug(r: RugSummary, a: FinderAnswers): FinderMatch {
  let score = 0;
  const matched: string[] = [];
  const missed: Criterion[] = [];

  // Variants that satisfy the size and budget answers together.
  const budget = a.budget && (a.budget.min != null || a.budget.max != null) ? a.budget : null;
  const sizeOk = (v: RugSummary["variants"][number]) =>
    !a.sizes?.length || a.sizes.some((s) => sizeMatches({ widthCm: v.widthCm, lengthCm: v.lengthCm, shape: r.shape }, s));
  const budgetOk = (v: RugSummary["variants"][number]) =>
    !budget ||
    (v.priceCents != null &&
      (budget.min == null || v.priceCents >= budget.min * 100) &&
      (budget.max == null || v.priceCents <= budget.max * 100));

  const bySize = r.variants.filter(sizeOk);
  const byBoth = bySize.filter(budgetOk);

  if (a.room && a.room !== "other") {
    if (r.rooms.includes(a.room)) {
      score += 3;
      matched.push(labelFor(RUG_ROOMS, a.room).toLowerCase());
    } else missed.push("room");
  }

  if (a.sizes?.length) {
    if (bySize.length) {
      score += 4;
      matched.push(bySize[0].label.replace(" cm", ""));
    } else missed.push("size");
  }

  if (a.style && a.style !== "not-sure") {
    if (styleMatches(r, a.style)) {
      score += 3;
      matched.push(labelFor(FINDER_STYLES, a.style).toLowerCase());
    } else missed.push("style");
  }

  if (a.colours?.length) {
    const hits = r.colours.filter((c) => a.colours!.includes(c));
    if (hits.length) {
      score += 2 + Math.min(hits.length - 1, 2);
      matched.push(...hits.map((c) => labelFor(COLOURS, c).toLowerCase()));
    } else missed.push("colour");
  }

  // Only verified lifestyle attributes count — never inferred.
  const uses = (a.uses ?? []).filter((u) => u !== "decorative");
  if (uses.length) {
    const hits = uses.filter((u) => r.lifestyle.includes(u));
    score += hits.length * 2;
    matched.push(...hits.map((u) => labelFor(LIFESTYLE, u).toLowerCase()));
    if (hits.length < uses.length) missed.push("use");
  }

  if (budget) {
    if (byBoth.length) score += 2;
    else missed.push("budget");
  }

  // Prefer rugs people can actually come and see.
  const best = (byBoth.length ? byBoth : bySize.length ? bySize : r.variants).map((v) => v.status);
  if (best.includes("IN_STOCK")) score += 1;
  if (best.every((s) => s === "OUT_OF_STOCK")) score -= 3;

  return {
    rug: r,
    score,
    matched: Array.from(new Set(matched)),
    missed,
    matchingSizes: (byBoth.length ? byBoth : bySize).map((v) => v.id),
  };
}

export function findRugs(rugs: RugSummary[], answers: FinderAnswers, limit = 6): FinderResult {
  const scored = rugs
    .map((r) => scoreRug(r, answers))
    .sort((a, b) => b.score - a.score || Number(b.rug.featured) - Number(a.rug.featured));

  const exact = scored.filter((m) => m.missed.length === 0);
  if (exact.length >= 3 || (exact.length > 0 && exact.length === scored.filter((m) => m.score > 0).length)) {
    return { matches: exact.slice(0, limit), exact: true, relaxed: [] };
  }

  // Closest matches: top-scoring rugs, then report which preferences most of
  // them don't meet so the customer knows what we relaxed.
  const closest = [...exact, ...scored.filter((m) => m.missed.length > 0 && m.score > 0)].slice(0, limit);
  const fallback = closest.length ? closest : scored.slice(0, limit);
  const missCounts = new Map<Criterion, number>();
  for (const m of fallback) for (const c of m.missed) missCounts.set(c, (missCounts.get(c) ?? 0) + 1);
  const relaxed = [...missCounts.entries()]
    .filter(([, n]) => n >= Math.ceil(fallback.length / 2))
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => CRITERION_LABEL[c]);

  return { matches: fallback, exact: false, relaxed };
}

/** Compact, URL-safe encoding so Finder results can be shared and revisited. */
export function encodeAnswers(a: FinderAnswers) {
  const p = new URLSearchParams();
  if (a.room) p.set("room", a.room);
  if (a.sizes?.length) p.set("sizes", a.sizes.join(","));
  if (a.style) p.set("style", a.style);
  if (a.colours?.length) p.set("colours", a.colours.join(","));
  if (a.uses?.length) p.set("uses", a.uses.join(","));
  if (a.budget) p.set("budget", `${a.budget.min ?? ""}-${a.budget.max ?? ""}`);
  return p.toString();
}

export function decodeAnswers(sp: Record<string, string | string[] | undefined>): FinderAnswers {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const list = (k: string) => one(k).split(",").filter(Boolean).slice(0, 12);
  const budgetRaw = one("budget");
  let budget: FinderAnswers["budget"] = null;
  if (budgetRaw.includes("-")) {
    const [min, max] = budgetRaw.split("-").map((x) => (x === "" ? null : Number(x)));
    budget = {
      min: min != null && Number.isFinite(min) ? min : null,
      max: max != null && Number.isFinite(max) ? max : null,
    };
  }
  return {
    room: one("room") || null,
    sizes: list("sizes"),
    style: one("style") || null,
    colours: list("colours"),
    uses: list("uses"),
    budget,
  };
}

export function describeAnswers(a: FinderAnswers): string[] {
  const out: string[] = [];
  if (a.room) out.push(`Room: ${labelFor(RUG_ROOMS, a.room) || a.room}`);
  if (a.sizes?.length) out.push(`Size: ${a.sizes.map((s) => s.replace("x", " × ")).join(", ")}`);
  if (a.style) out.push(`Style: ${labelFor(FINDER_STYLES, a.style)}`);
  if (a.colours?.length) out.push(`Colours: ${a.colours.map((c) => labelFor(COLOURS, c)).join(", ")}`);
  if (a.uses?.length) out.push(`Use: ${a.uses.map((u) => labelFor(FINDER_USES, u)).join(", ")}`);
  if (a.budget) out.push(`Budget: $${a.budget.min ?? 0}–${a.budget.max != null ? `$${a.budget.max}` : "any"}`);
  return out;
}

