/**
 * Rug Finder matching (blueprint §7.1). Results come only from published rugs,
 * best match first. Each result explains what it matched. If nothing fits
 * every answer, the closest matches are returned with the preference relaxed.
 */
import { COLOURS, RUG_ROOMS, labelFor } from "@/lib/constants";
import { sizeMatches } from "@/lib/sizing";
import type { RugSummary } from "@/lib/catalogue/types";

export type FinderAnswers = {
  room?: string | null; // living | bedroom | … | other
  sizes?: string[]; // ["200x300", "runner"]
  style?: string | null; // modern | minimalist | traditional | neutral | bold | textured | not-sure
  colours?: string[];
  materials?: string[]; // wool | synthetic | cotton | jute | blend (empty = no preference)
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

/** Colour choices: the filter colours, with the shades each one covers and a swatch. */
export const FINDER_COLOURS: { value: string; label: string; shades: string; swatch: string }[] = [
  { value: "cream", label: "Cream", shades: "ivory, bone, off-white", swatch: "#efe6d2" },
  { value: "white", label: "White", shades: "snow, optic white", swatch: "#fbfbf8" },
  { value: "beige", label: "Beige", shades: "sand, taupe, oatmeal", swatch: "#d6c3a3" },
  { value: "natural", label: "Natural", shades: "undyed, jute tones", swatch: "#c9a978" },
  { value: "brown", label: "Brown", shades: "mink, chocolate, tan", swatch: "#7a5a43" },
  { value: "grey", label: "Grey", shades: "silver, charcoal, slate", swatch: "#9a9a98" },
  { value: "black", label: "Black", shades: "ebony, onyx", swatch: "#222222" },
  { value: "blue", label: "Blue", shades: "navy, denim, teal", swatch: "#3f5f8c" },
  { value: "green", label: "Green", shades: "sage, olive, emerald", swatch: "#6f8a62" },
  { value: "orange", label: "Orange & rust", shades: "terracotta, copper", swatch: "#b8613a" },
  { value: "red", label: "Red", shades: "burgundy, wine", swatch: "#8e2f35" },
  { value: "pink", label: "Pink", shades: "blush, rose", swatch: "#e2aeb0" },
  { value: "yellow", label: "Yellow & gold", shades: "mustard, ochre", swatch: "#d4a537" },
  { value: "purple", label: "Purple", shades: "plum, lilac", swatch: "#6d4c7d" },
  { value: "multi", label: "Multi-coloured", shades: "several colours together", swatch: "conic-gradient(#b8613a, #d4a537, #6f8a62, #3f5f8c, #8e2f35, #b8613a)" },
];

/** Material choices, described plainly (no performance claims). */
export const FINDER_MATERIALS = [
  { value: "wool", label: "Wool", detail: "A natural fibre with a soft, springy feel" },
  { value: "synthetic", label: "Synthetic", detail: "Polypropylene, polyester, nylon or viscose" },
  { value: "blend", label: "Blend", detail: "A mix of fibres, such as wool and nylon" },
  { value: "cotton", label: "Cotton", detail: "Lighter rugs, often flatwoven" },
  { value: "jute", label: "Jute & natural fibres", detail: "Jute, sisal and seagrass: textured and earthy" },
];

const NEUTRALS = ["cream", "beige", "grey", "white", "natural", "brown"];

type Criterion = "room" | "size" | "style" | "colour" | "material";

const CRITERION_LABEL: Record<Criterion, string> = {
  room: "room",
  size: "size",
  style: "style",
  colour: "colour",
  material: "material",
};

export type FinderMatch = {
  rug: RugSummary;
  score: number;
  matched: string[]; // human labels, e.g. ["neutral", "living room", "easy care"]
  missed: Criterion[];
  matchingSizes: string[]; // variant ids that satisfy the size answer
};

export type FinderResult = {
  matches: FinderMatch[];
  /** Every result matches every answer. */
  exact: boolean;
  /** How many of the results (listed first) match every answer. */
  exactCount: number;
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

  const sizeOk = (v: RugSummary["variants"][number]) =>
    !a.sizes?.length || a.sizes.some((s) => sizeMatches({ widthCm: v.widthCm, lengthCm: v.lengthCm, shape: r.shape }, s));
  const bySize = r.variants.filter(sizeOk);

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

  // Material: only the recorded material counts; a rug without one doesn't match.
  if (a.materials?.length) {
    if (r.material && a.materials.includes(r.material)) {
      score += 2;
      matched.push(labelFor(FINDER_MATERIALS, r.material).toLowerCase());
    } else missed.push("material");
  }

  // Prefer rugs people can actually come and see.
  const best = (bySize.length ? bySize : r.variants).map((v) => v.status);
  if (best.includes("IN_STOCK")) score += 1;
  if (best.every((s) => s === "OUT_OF_STOCK")) score -= 3;

  return {
    rug: r,
    score,
    matched: Array.from(new Set(matched)),
    missed,
    matchingSizes: bySize.map((v) => v.id),
  };
}

export function findRugs(rugs: RugSummary[], answers: FinderAnswers, limit = 6): FinderResult {
  const scored = rugs
    .map((r) => scoreRug(r, answers))
    .sort((a, b) => b.score - a.score || Number(b.rug.featured) - Number(a.rug.featured));

  const exact = scored.filter((m) => m.missed.length === 0);
  if (exact.length >= 3 || (exact.length > 0 && exact.length === scored.filter((m) => m.score > 0).length)) {
    const matches = exact.slice(0, limit);
    return { matches, exact: true, exactCount: matches.length, relaxed: [] };
  }

  // Closest matches: top-scoring rugs, then report which preferences most of
  // them don't meet so the customer knows what we relaxed.
  const closest = [...exact, ...scored.filter((m) => m.missed.length > 0 && m.score > 0)].slice(0, limit);
  const fallback = closest.length ? closest : scored.slice(0, limit);
  const missCounts = new Map<Criterion, number>();
  const alternatives = fallback.filter((m) => m.missed.length > 0);
  for (const m of alternatives) for (const c of m.missed) missCounts.set(c, (missCounts.get(c) ?? 0) + 1);
  const relaxed = [...missCounts.entries()]
    .filter(([, n]) => n >= Math.ceil(alternatives.length / 2))
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => CRITERION_LABEL[c]);

  return { matches: fallback, exact: false, exactCount: fallback.filter((m) => m.missed.length === 0).length, relaxed };
}

/** Compact, URL-safe encoding so Finder results can be shared and revisited. */
export function encodeAnswers(a: FinderAnswers) {
  const p = new URLSearchParams();
  if (a.room) p.set("room", a.room);
  if (a.sizes?.length) p.set("sizes", a.sizes.join(","));
  if (a.style) p.set("style", a.style);
  if (a.colours?.length) p.set("colours", a.colours.join(","));
  if (a.materials?.length) p.set("materials", a.materials.join(","));
  return p.toString();
}

export function decodeAnswers(sp: Record<string, string | string[] | undefined>): FinderAnswers {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const list = (k: string) => one(k).split(",").filter(Boolean).slice(0, 12);
  return {
    room: one("room") || null,
    sizes: list("sizes"),
    style: one("style") || null,
    colours: list("colours"),
    materials: list("materials").filter((m) => FINDER_MATERIALS.some((x) => x.value === m)),
  };
}

export function describeAnswers(a: FinderAnswers): string[] {
  const out: string[] = [];
  if (a.room) out.push(`Room: ${labelFor(RUG_ROOMS, a.room) || a.room}`);
  if (a.sizes?.length) out.push(`Size: ${a.sizes.map((s) => s.replace("x", " × ")).join(", ")}`);
  if (a.style) out.push(`Style: ${labelFor(FINDER_STYLES, a.style)}`);
  if (a.colours?.length) out.push(`Colours: ${a.colours.map((c) => labelFor(COLOURS, c)).join(", ")}`);
  if (a.materials?.length) out.push(`Material: ${a.materials.map((m) => labelFor(FINDER_MATERIALS, m)).join(", ")}`);
  return out;
}

