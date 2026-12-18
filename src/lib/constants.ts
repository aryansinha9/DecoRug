/**
 * Controlled vocabularies used by filters, the Rug Finder, product forms and
 * (later) the assistant. Values are stored in the database; labels are shown.
 * Keep values lowercase-kebab so URLs stay tidy (?colour=beige&room=living).
 */

export type Option = { value: string; label: string };

const opts = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

export const RUG_ROOMS = opts([
  ["living", "Living room"],
  ["bedroom", "Bedroom"],
  ["dining", "Dining"],
  ["hallway", "Hallway"],
  ["office", "Office"],
  ["outdoor", "Outdoor"],
]);

export const COLOURS = opts([
  ["cream", "Cream"],
  ["beige", "Beige"],
  ["grey", "Grey"],
  ["brown", "Brown"],
  ["black", "Black"],
  ["blue", "Blue"],
  ["green", "Green"],
  ["multi", "Multi"],
  ["white", "White"],
  ["natural", "Natural"],
  ["orange", "Orange & rust"],
  ["red", "Red"],
  ["pink", "Pink"],
  ["yellow", "Yellow & gold"],
  ["purple", "Purple"],
]);

export const RUG_STYLES = opts([
  ["contemporary", "Contemporary"],
  ["modern", "Modern"],
  ["traditional", "Traditional"],
  ["minimalist", "Minimalist"],
  ["textured", "Textured"],
  ["abstract", "Abstract"],
]);

export const RUG_MATERIALS = opts([
  ["wool", "Wool"],
  ["synthetic", "Synthetic"],
  ["cotton", "Cotton"],
  ["blend", "Blend"],
  ["jute", "Jute"],
]);

export const RUG_SHAPES = opts([
  ["RECTANGLE", "Rectangle"],
  ["ROUND", "Round"],
  ["RUNNER", "Runner"],
  ["OTHER", "Other"],
]);

export const PILE_HEIGHTS = opts([
  ["LOW", "Low pile"],
  ["MEDIUM", "Medium pile"],
  ["HIGH", "High pile"],
]);

export const TONES = opts([
  ["light", "Light"],
  ["mid", "Mid"],
  ["dark", "Dark"],
]);

/** Lifestyle claims. Only shown where the product data supports them. */
export const LIFESTYLE = opts([
  ["easy-care", "Easy care"],
  ["pets", "Suits pets"],
  ["kids", "Family friendly"],
  ["high-traffic", "High traffic"],
  ["soft-underfoot", "Soft underfoot"],
]);

export const FLOORING_ROOMS = opts([
  ["kitchen", "Kitchen"],
  ["living", "Living areas"],
  ["bedroom", "Bedrooms"],
  ["wet-areas", "Bathrooms & laundry"],
  ["whole-house", "Whole house"],
]);

export const CARPET_ROOMS = opts([
  ["bedroom", "Bedrooms"],
  ["living", "Living areas"],
  ["stairs-hallways", "Stairs & hallways"],
  ["rental", "Rentals & investment"],
]);

export const CARPET_LIFESTYLE = opts([
  ["kids", "Kids"],
  ["pets", "Pets"],
  ["high-traffic", "Busy households"],
  ["easy-care", "Low maintenance"],
  ["soft-underfoot", "Luxury softness"],
]);

export const PRICE_BANDS = opts([
  ["BUDGET", "$"],
  ["MID", "$$"],
  ["PREMIUM", "$$$"],
]);

export const PRICE_BAND_DESCRIPTIONS: Record<string, string> = {
  BUDGET: "Budget-friendly",
  MID: "Mid-range",
  PREMIUM: "Premium",
};

export const labelFor = (list: Option[], value: string | null | undefined) =>
  list.find((o) => o.value === value)?.label ?? value ?? "";

export const labelsFor = (list: Option[], values: string[] | null | undefined) =>
  (values ?? []).map((v) => labelFor(list, v));

/** Rug slugs that would collide with static routes under /rugs. */
export const RESERVED_RUG_SLUGS = new Set([
  "collections",
  "finder",
  "compare",
  "request-delivery",
  "sizing-guide",
  "search",
]);
