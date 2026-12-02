/**
 * Spec sheets for flooring and carpet. Stored as JSON on Product.specs so the
 * range can grow without migrations; the field list here drives both the
 * dashboard form and the technical half of the product page.
 */

export type SpecField = { key: string; label: string; hint?: string; multiline?: boolean };

export const FLOORING_SPECS: SpecField[] = [
  { key: "thickness", label: "Thickness", hint: "e.g. 9 mm" },
  { key: "wearLayer", label: "Wear layer", hint: "e.g. 0.55 mm" },
  { key: "boardSize", label: "Board size", hint: "e.g. 1800 × 228 mm" },
  { key: "finish", label: "Finish" },
  { key: "installMethod", label: "Installation method", hint: "e.g. Floating, click-lock" },
  { key: "subfloor", label: "Subfloor needs", multiline: true },
  { key: "waterRating", label: "Water and moisture rating" },
  { key: "acousticRating", label: "Acoustic rating" },
  { key: "warranty", label: "Warranty summary", multiline: true },
  { key: "care", label: "Care and maintenance", multiline: true },
];

export const CARPET_SPECS: SpecField[] = [
  { key: "fibre", label: "Fibre composition", hint: "e.g. 100% solution-dyed nylon" },
  { key: "construction", label: "Construction", hint: "e.g. Tufted" },
  { key: "pileType", label: "Pile type", hint: "e.g. Cut pile, loop, textured" },
  { key: "pileWeight", label: "Pile weight", hint: "e.g. 50 oz" },
  { key: "durability", label: "Durability or wear rating", hint: "Only where supplied" },
  { key: "stainFade", label: "Stain and fade information", hint: "Only where verified", multiline: true },
  { key: "warranty", label: "Warranty summary", multiline: true },
  { key: "care", label: "Care instructions", multiline: true },
  { key: "underlay", label: "Suitable underlay", multiline: true },
];

export function specFieldsFor(category: "FLOORING" | "CARPET" | "RUG") {
  return category === "CARPET" ? CARPET_SPECS : category === "FLOORING" ? FLOORING_SPECS : [];
}

export function readSpecs(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== "",
    ),
  );
}
