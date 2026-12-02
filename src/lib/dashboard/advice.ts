import type { AdviceKind } from "@prisma/client";
import { COLOURS, LIFESTYLE, PILE_HEIGHTS, RUG_MATERIALS, RUG_ROOMS, labelFor, labelsFor } from "@/lib/constants";
import { sizeLabel } from "@/lib/format";

export const ADVICE_LABELS: Record<AdviceKind, { title: string; hint: string }> = {
  WHERE_IT_WORKS: { title: "Where it works", hint: "Which rooms suit it, and why." },
  CHOOSING_SIZE: { title: "Choosing a size", hint: "Which size fits which room." },
  COLOUR_PAIRING: { title: "Colour pairing", hint: "How it works with common palettes and floors." },
  LIVING_WITH_IT: { title: "Living with it", hint: "Pets, kids, foot traffic — only where the data supports it." },
  CARE: { title: "Care", hint: "Cleaning and maintenance from verified information." },
};

type Facts = {
  name: string;
  rooms: string[];
  colours: string[];
  material: string | null;
  pileHeight: string | null;
  lifestyle: string[];
  care: string | null;
  variants: { widthCm: number; lengthCm: number; label: string | null }[];
};

/**
 * Drafts advice strictly from recorded facts (blueprint §6: "written from
 * those facts … if a fact isn't recorded, the block says 'ask us'"). Staff
 * edit and approve before anything goes live. The phase-3 assistant can
 * replace this with richer drafts using the same approval flow.
 */
export function draftAdvice(p: Facts): Partial<Record<AdviceKind, string>> {
  const out: Partial<Record<AdviceKind, string>> = {};
  if (p.rooms.length) {
    const pile = p.pileHeight ? ` The ${labelFor(PILE_HEIGHTS, p.pileHeight).toLowerCase()}` : "";
    out.WHERE_IT_WORKS = `Suits ${labelsFor(RUG_ROOMS, p.rooms).join(", ").toLowerCase()}.${pile ? `${pile} sits comfortably under furniture.` : ""}`;
  }
  if (p.variants.length) {
    const sizes = p.variants.map((v) => sizeLabel(v)).join(", ");
    out.CHOOSING_SIZE = `Available in ${sizes}. See our sizing guide, or bring your room measurements in and we'll help you choose.`;
  }
  if (p.colours.length) {
    out.COLOUR_PAIRING = `${labelsFor(COLOURS, p.colours).join(" and ")} tones. Colours can look different under your lighting — bring a photo of your room or a paint swatch to compare in store.`;
  }
  if (p.lifestyle.length) {
    out.LIVING_WITH_IT = `${labelsFor(LIFESTYLE, p.lifestyle).join(". ")}.${p.material ? ` ${labelFor(RUG_MATERIALS, p.material)} construction.` : ""}`;
  }
  if (p.care) out.CARE = p.care;
  return out;
}
