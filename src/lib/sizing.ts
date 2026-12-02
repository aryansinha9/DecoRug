/**
 * Rug size suggestions (Rug Finder step 2, the sizing guide and later the
 * assistant). Pure and deliberately conservative: it suggests standard sizes
 * and explains why, rather than pretending to be precise.
 */

export type SizeOption = { key: string; widthCm: number; lengthCm: number };

export const STANDARD_SIZES: SizeOption[] = [
  { key: "120x170", widthCm: 120, lengthCm: 170 },
  { key: "160x230", widthCm: 160, lengthCm: 230 },
  { key: "200x290", widthCm: 200, lengthCm: 290 },
  { key: "200x300", widthCm: 200, lengthCm: 300 },
  { key: "240x330", widthCm: 240, lengthCm: 330 },
  { key: "240x340", widthCm: 240, lengthCm: 340 },
  { key: "300x400", widthCm: 300, lengthCm: 400 },
];

export type RoomKind = "living" | "bedroom" | "dining" | "hallway" | "office" | "outdoor" | "other";

/** "Help me choose" presets shown as simple diagrams in the Finder. */
export const SIZE_PRESETS: Record<RoomKind, { id: string; label: string; detail: string; sizes: string[] }[]> = {
  living: [
    { id: "front-legs", label: "Front legs on", detail: "Rug sits under the front legs of the sofa", sizes: ["160x230", "200x290", "200x300"] },
    { id: "all-on", label: "All furniture on", detail: "Sofa and chairs fully on the rug", sizes: ["240x330", "240x340", "300x400"] },
    { id: "coffee-table", label: "Just the coffee table", detail: "A smaller rug floating in the middle", sizes: ["120x170", "160x230"] },
  ],
  bedroom: [
    { id: "queen", label: "Queen bed", detail: "Rug under the lower two-thirds of the bed", sizes: ["200x290", "200x300"] },
    { id: "king", label: "King bed", detail: "Rug under the lower two-thirds of the bed", sizes: ["240x330", "240x340"] },
    { id: "bedside", label: "Beside the bed", detail: "A runner or small rug on one side", sizes: ["runner", "120x170"] },
  ],
  dining: [
    { id: "4-seater", label: "4-seat table", detail: "Chairs stay on the rug when pulled out", sizes: ["200x290", "200x300"] },
    { id: "6-seater", label: "6–8 seat table", detail: "Chairs stay on the rug when pulled out", sizes: ["240x330", "240x340", "300x400"] },
    { id: "round-table", label: "Round table", detail: "A round rug about 120 cm wider than the table", sizes: ["round"] },
  ],
  hallway: [{ id: "runner", label: "Hallway runner", detail: "Leave 10–15 cm of floor on each side", sizes: ["runner"] }],
  office: [
    { id: "desk", label: "Under the desk", detail: "Chair stays on the rug when pushed back", sizes: ["160x230", "200x290"] },
  ],
  outdoor: [
    { id: "small", label: "Small balcony", detail: "", sizes: ["120x170", "160x230"] },
    { id: "large", label: "Alfresco or deck", detail: "", sizes: ["200x290", "200x300", "240x330"] },
  ],
  other: [
    { id: "small", label: "Small", detail: "Up to about 160 × 230", sizes: ["120x170", "160x230"] },
    { id: "medium", label: "Medium", detail: "Around 200 × 300", sizes: ["200x290", "200x300"] },
    { id: "large", label: "Large", detail: "240 × 330 and up", sizes: ["240x330", "240x340", "300x400"] },
  ],
};

/**
 * Turn room measurements (metres) into a suggested size. Living and dining
 * rooms keep roughly 30–60 cm of floor showing on each side; bedrooms
 * aim for the rug to extend beyond the bed rather than fill the room.
 */
export function suggestFromMeasurements(room: RoomKind, widthM: number, lengthM: number) {
  if (!(widthM > 0 && lengthM > 0)) return null;
  const shortSide = Math.min(widthM, lengthM) * 100;
  const longSide = Math.max(widthM, lengthM) * 100;

  if (room === "hallway") {
    return {
      sizes: ["runner"],
      explanation: `For a ${shortSide / 100} m wide hallway, a runner about ${Math.max(60, Math.round(shortSide - 30))} cm wide leaves floor showing each side.`,
    };
  }

  const perSide = room === "bedroom" ? 60 : 45; // cm of floor showing on each side
  const maxW = shortSide - 2 * perSide;
  const maxL = longSide - 2 * perSide;
  const fitting = STANDARD_SIZES.filter((s) => s.widthCm <= maxW && s.lengthCm <= maxL);
  if (!fitting.length) {
    return {
      sizes: ["120x170"],
      explanation: "This is a compact space, so a small rug or a runner will work best. Bring your measurements in and we'll help.",
    };
  }
  const best = fitting[fitting.length - 1];
  const next = fitting.length > 1 ? fitting[fitting.length - 2] : null;
  return {
    sizes: next ? [best.key, next.key] : [best.key],
    explanation: `In a ${widthM} × ${lengthM} m room, ${best.widthCm} × ${best.lengthCm} cm leaves a border of floor around the rug${
      next ? `; ${next.widthCm} × ${next.lengthCm} cm is a smaller option` : ""
    }.`,
  };
}

/** Does a rug size match a requested size key, allowing near-standard variations (±10 cm)? */
export function sizeMatches(
  rug: { widthCm: number; lengthCm: number; shape: string | null },
  requested: string,
): boolean {
  if (requested === "runner") return rug.shape === "RUNNER";
  if (requested === "round") return rug.shape === "ROUND";
  const [w, l] = requested.split("x").map(Number);
  return Math.abs(rug.widthCm - w) <= 10 && Math.abs(rug.lengthCm - l) <= 10;
}
