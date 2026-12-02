/**
 * Example data for development and demos. EVERYTHING here is placeholder:
 * replace with the store's real range, details and policies before launch
 * (blueprint §17 "What we need from the store").
 *
 * Run: npm run db:seed   (safe to re-run; it resets catalogue + content tables)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, type AdviceKind, type ImageKind, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const db = new PrismaClient();
const PLACEHOLDER_DIR = path.join(process.cwd(), "public", "placeholders");

const PALETTE: Record<string, string> = {
  cream: "#efe6d2",
  beige: "#d9c4a3",
  grey: "#9a9a9a",
  brown: "#7a5a3c",
  black: "#2b2b2b",
  blue: "#3e5f8a",
  green: "#5d7a5a",
  multi: "#b0705a",
  white: "#f6f4ef",
  natural: "#cdb68f",
};

function placeholder(slug: string, n: number, colour: string, label: string, pattern: boolean) {
  mkdirSync(PLACEHOLDER_DIR, { recursive: true });
  const file = `${slug}-${n}.svg`;
  const fill = PALETTE[colour] ?? "#cccccc";
  const stripes = pattern
    ? `<g opacity="0.25">${Array.from({ length: 12 }, (_, i) => `<rect x="${i * 70}" y="0" width="30" height="600" fill="#fff"/>`).join("")}</g>`
    : "";
  writeFileSync(
    path.join(PLACEHOLDER_DIR, file),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><rect width="800" height="600" fill="${fill}"/>${stripes}<rect x="20" y="20" width="760" height="560" fill="none" stroke="#00000022" stroke-width="4"/><text x="400" y="290" font-family="Arial" font-size="34" text-anchor="middle" fill="#00000099">${label}</text><text x="400" y="335" font-family="Arial" font-size="20" text-anchor="middle" fill="#00000066">Placeholder photo ${n}</text></svg>`,
  );
  return `/placeholders/${file}`;
}

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

type RugSeed = {
  name: string;
  slug: string;
  brand?: string;
  styles: string[];
  colours: string[];
  rooms: string[];
  material: string;
  construction: string;
  shape: "RECTANGLE" | "ROUND" | "RUNNER";
  pile: "LOW" | "MEDIUM" | "HIGH";
  patterned: boolean;
  tone: "light" | "mid" | "dark";
  natural?: boolean;
  lifestyle: string[];
  featured?: boolean;
  description: string;
  care: string;
  origin?: string;
  sizes: [w: number, l: number, stock: number, price: number | null, checkedDaysAgo?: number, madeToOrder?: boolean][];
  advice?: Partial<Record<AdviceKind, string>>;
};

const RUG_SIZES_CODE = (slug: string, w: number) =>
  `${slug
    .split("-")
    .map((p) => p.slice(0, 3).toUpperCase())
    .join("-")}-${w}`;

const RUGS: RugSeed[] = [
  {
    name: "Atlas Natural",
    slug: "atlas-natural",
    brand: "Example Weavers",
    styles: ["textured", "contemporary"],
    colours: ["beige", "cream", "natural"],
    rooms: ["living", "bedroom"],
    material: "wool",
    construction: "Hand-loomed",
    shape: "RECTANGLE",
    pile: "LOW",
    patterned: false,
    tone: "light",
    natural: true,
    lifestyle: ["easy-care"],
    featured: true,
    origin: "India",
    description: "A softly textured wool rug in warm natural tones. Example product — replace with real data.",
    care: "Vacuum regularly without a beater bar. Blot spills straight away. Professional clean every 12–18 months.",
    sizes: [
      [160, 230, 3, 79900],
      [200, 300, 2, 129900],
      [240, 330, 1, 169900],
      [300, 400, 0, 249900],
    ],
    advice: {
      WHERE_IT_WORKS: "Suits living rooms and bedrooms. The low pile sits well under a coffee table and won't catch door edges.",
      CHOOSING_SIZE: "200 × 300 suits most 3-seater sofa layouts with the front legs on the rug. Go up to 240 × 330 if you want chairs on too.",
      COLOUR_PAIRING: "Warm beige works with oak and light timber. On grey tiles it reads cooler.",
      LIVING_WITH_IT: "Tight weave: easier to vacuum. Ask us about pets with claws.",
      CARE: "Vacuum weekly without a beater bar, blot spills straight away, and book a professional clean every 12–18 months.",
    },
  },
  {
    name: "Hana Grey",
    slug: "hana-grey",
    styles: ["minimalist", "modern"],
    colours: ["grey"],
    rooms: ["living", "bedroom", "office"],
    material: "synthetic",
    construction: "Machine-made",
    shape: "RECTANGLE",
    pile: "MEDIUM",
    patterned: false,
    tone: "mid",
    lifestyle: ["easy-care", "kids", "high-traffic"],
    featured: true,
    description: "A clean, mid-grey rug with a soft finish. Example product.",
    care: "Vacuum regularly. Spot clean with mild detergent and water.",
    sizes: [
      [160, 230, 5, 49900],
      [200, 290, 4, 69900],
      [240, 330, 3, 89900],
    ],
    advice: {
      WHERE_IT_WORKS: "A calm base for living rooms and home offices.",
      LIVING_WITH_IT: "Synthetic fibre that's easy to spot clean, which helps in busy family rooms.",
    },
  },
  {
    name: "Marrakesh Ivory",
    slug: "marrakesh-ivory",
    styles: ["traditional", "textured"],
    colours: ["cream", "black"],
    rooms: ["living", "bedroom", "dining"],
    material: "wool",
    construction: "Hand-knotted",
    shape: "RECTANGLE",
    pile: "HIGH",
    patterned: true,
    tone: "light",
    lifestyle: ["soft-underfoot"],
    featured: true,
    origin: "Morocco",
    description: "A plush, patterned wool rug with a hand-knotted finish. Example product.",
    care: "Shake or vacuum gently. Professional clean recommended.",
    sizes: [
      [200, 300, 1, 219900],
      [240, 340, 2, 289900],
    ],
  },
  {
    name: "Coastal Stripe Runner",
    slug: "coastal-stripe-runner",
    styles: ["contemporary"],
    colours: ["blue", "cream"],
    rooms: ["hallway"],
    material: "cotton",
    construction: "Flat-weave",
    shape: "RUNNER",
    pile: "LOW",
    patterned: true,
    tone: "light",
    lifestyle: ["easy-care", "high-traffic"],
    featured: true,
    description: "A striped flat-weave runner for halls and kitchens. Example product.",
    care: "Vacuum both sides. Spot clean.",
    sizes: [
      [80, 300, 6, 29900],
      [80, 400, 3, 39900],
    ],
  },
  {
    name: "Orbit Round",
    slug: "orbit-round",
    styles: ["modern", "abstract"],
    colours: ["multi", "green"],
    rooms: ["living", "bedroom"],
    material: "blend",
    construction: "Hand-tufted",
    shape: "ROUND",
    pile: "MEDIUM",
    patterned: true,
    tone: "mid",
    lifestyle: [],
    featured: true,
    description: "A round abstract rug in greens and terracotta. Example product.",
    care: "Vacuum regularly. Professional clean recommended.",
    sizes: [
      [150, 150, 2, 59900],
      [200, 200, 3, 89900],
    ],
  },
  {
    name: "Nordic Charcoal",
    slug: "nordic-charcoal",
    styles: ["minimalist", "contemporary"],
    colours: ["black", "grey"],
    rooms: ["living", "office"],
    material: "wool",
    construction: "Hand-loomed",
    shape: "RECTANGLE",
    pile: "LOW",
    patterned: false,
    tone: "dark",
    lifestyle: ["high-traffic"],
    featured: true,
    description: "A deep charcoal wool rug with a subtle loop texture. Example product.",
    care: "Vacuum regularly without a beater bar.",
    sizes: [
      [160, 230, 0, 89900],
      [200, 300, 4, 139900],
      [240, 330, 2, 179900],
    ],
  },
  {
    name: "Persia Heritage Red",
    slug: "persia-heritage-red",
    styles: ["traditional"],
    colours: ["multi", "brown"],
    rooms: ["living", "dining"],
    material: "synthetic",
    construction: "Machine-woven",
    shape: "RECTANGLE",
    pile: "LOW",
    patterned: true,
    tone: "dark",
    lifestyle: ["kids", "easy-care"],
    description: "A traditional medallion design in warm reds. Example product.",
    care: "Vacuum regularly. Spot clean.",
    sizes: [
      [160, 230, 3, 39900],
      [200, 290, 3, 59900],
      [240, 330, 1, 79900],
    ],
  },
  {
    name: "Jute Weave Natural",
    slug: "jute-weave-natural",
    styles: ["textured", "minimalist"],
    colours: ["natural", "beige"],
    rooms: ["living", "dining", "bedroom"],
    material: "jute",
    construction: "Hand-woven",
    shape: "RECTANGLE",
    pile: "LOW",
    patterned: false,
    tone: "light",
    natural: true,
    lifestyle: [],
    description: "A chunky hand-woven jute rug. Example product. Not suited to damp areas.",
    care: "Vacuum regularly. Keep dry; blot spills immediately.",
    sizes: [
      [160, 230, 4, 44900, 30],
      [200, 300, 2, 69900, 30],
    ],
  },
  {
    name: "Seaside Outdoor",
    slug: "seaside-outdoor",
    styles: ["contemporary"],
    colours: ["blue", "white"],
    rooms: ["outdoor"],
    material: "synthetic",
    construction: "Flat-woven polypropylene",
    shape: "RECTANGLE",
    pile: "LOW",
    patterned: true,
    tone: "light",
    lifestyle: ["easy-care", "high-traffic"],
    description: "An indoor–outdoor rug for covered alfresco areas. Example product.",
    care: "Hose down and dry flat in the shade.",
    sizes: [
      [160, 230, 0, 29900, 1, true],
      [200, 290, 0, 44900, 1, true],
    ],
  },
  {
    name: "Velvet Cloud",
    slug: "velvet-cloud",
    styles: ["modern"],
    colours: ["cream", "white"],
    rooms: ["bedroom"],
    material: "synthetic",
    construction: "Shag",
    shape: "RECTANGLE",
    pile: "HIGH",
    patterned: false,
    tone: "light",
    lifestyle: ["soft-underfoot"],
    description: "A deep, soft shag for bedrooms. Example product.",
    care: "Shake out and vacuum on a high setting.",
    sizes: [
      [160, 230, 3, 54900],
      [200, 290, 3, 74900],
    ],
  },
  {
    name: "Terra Abstract",
    slug: "terra-abstract",
    styles: ["abstract", "modern"],
    colours: ["brown", "beige", "multi"],
    rooms: ["living", "office"],
    material: "wool",
    construction: "Hand-tufted",
    shape: "RECTANGLE",
    pile: "MEDIUM",
    patterned: true,
    tone: "mid",
    lifestyle: [],
    description: "Earthy abstract shapes in a hand-tufted wool. Example product.",
    care: "Vacuum regularly. Professional clean recommended.",
    sizes: [
      [200, 300, 2, null],
      [240, 330, 1, null],
    ],
  },
  {
    name: "Sage Linear",
    slug: "sage-linear",
    styles: ["contemporary", "minimalist"],
    colours: ["green", "cream"],
    rooms: ["living", "bedroom", "dining"],
    material: "blend",
    construction: "Hand-loomed",
    shape: "RECTANGLE",
    pile: "LOW",
    patterned: true,
    tone: "mid",
    lifestyle: ["easy-care"],
    description: "Quiet sage lines on a cream base. Example product.",
    care: "Vacuum regularly. Spot clean.",
    sizes: [
      [160, 230, 4, 64900],
      [200, 290, 4, 94900],
      [240, 340, 2, 129900],
    ],
  },
];

type SurfaceSeed = {
  name: string;
  slug: string;
  type: string;
  brand: string;
  colourName: string;
  colours: string[];
  rooms: string[];
  lifestyle?: string[];
  material?: string;
  construction?: string;
  bestFor: string;
  feelsLike?: string;
  band: "BUDGET" | "MID" | "PREMIUM";
  featured?: boolean;
  specs: Record<string, string>;
};

const FLOORING_TYPES = [
  {
    slug: "hybrid",
    name: "Hybrid",
    tagline: "The look of timber with a water-resistant core.",
    whatIsIt:
      "Hybrid flooring layers a rigid core under a printed timber-look surface and a protective wear layer. Boards click together and usually float over the subfloor.",
    benefits:
      "- Water-resistant surface and core on many products (check each product's rating)\n- Realistic timber looks\n- Quick to install over most flat subfloors",
    considerations:
      "- Subfloor must be flat; uneven floors need preparation\n- Acoustic underlay may be required in apartments\n- Warranties differ between products and installation areas",
    whereItSuits: "Living areas, kitchens and whole-house projects, subject to each product's specs.",
    compare: ["Timber look", "Firm", "High on most products", "Medium", "$$", "Living, kitchens, whole house"],
  },
  {
    slug: "laminate",
    name: "Laminate",
    tagline: "Durable, affordable timber looks.",
    whatIsIt: "Laminate uses a high-density fibreboard core with a printed décor layer and a tough overlay.",
    benefits: "- Hard-wearing surface\n- Wide range of looks\n- Budget-friendly",
    considerations: "- Most laminates don't suit wet areas\n- Can sound hollow without good underlay",
    whereItSuits: "Living areas and bedrooms.",
    compare: ["Timber look", "Firm", "Low–medium", "Medium", "$", "Living, bedrooms"],
  },
  {
    slug: "vinyl",
    name: "Vinyl",
    tagline: "Soft, quiet and practical.",
    whatIsIt: "Vinyl planks and tiles are flexible PVC-based floors, glued down or loose-laid.",
    benefits: "- Comfortable and quiet underfoot\n- Many products suit wet areas",
    considerations: "- Needs a very smooth subfloor\n- Heavy furniture can mark softer products",
    whereItSuits: "Kitchens, laundries and bathrooms, subject to product specs.",
    compare: ["Timber or stone look", "Soft", "High", "High", "$–$$", "Kitchens, wet areas"],
  },
  {
    slug: "engineered-timber",
    name: "Engineered timber",
    tagline: "Real timber on a stable base.",
    whatIsIt: "A real timber top layer bonded to a stable multi-layer base.",
    benefits: "- Genuine timber surface\n- More stable than solid timber",
    considerations: "- Not for wet areas\n- Can scratch and dent like any timber",
    whereItSuits: "Living areas and bedrooms.",
    compare: ["Real timber", "Firm, warm", "Low", "Medium", "$$$", "Living, bedrooms"],
  },
];

const CARPET_TYPES = [
  {
    slug: "wool",
    name: "Wool",
    tagline: "Natural, warm and resilient.",
    feelsLike: "Soft, warm and springy.",
    whatIsIt: "Wool carpet is made from natural sheep's wool fibre.",
    benefits: "- Naturally resilient\n- Warm and comfortable",
    considerations: "- Usually a higher price point\n- Some stains need prompt attention",
    whereItSuits: "Bedrooms and living areas.",
  },
  {
    slug: "nylon",
    name: "Nylon",
    tagline: "Tough and easy to live with.",
    feelsLike: "Soft with good bounce-back.",
    whatIsIt: "Nylon is a durable synthetic fibre widely used in busy homes.",
    benefits: "- Good resilience in busy areas\n- Many products are solution-dyed",
    considerations: "- Check each product's stain information",
    whereItSuits: "Living areas, stairs and hallways.",
  },
  {
    slug: "polyester",
    name: "Polyester",
    tagline: "Soft feel, great value.",
    feelsLike: "Very soft and plush.",
    whatIsIt: "Polyester carpets are soft synthetic carpets with vibrant colour.",
    benefits: "- Very soft\n- Good value",
    considerations: "- Can flatten in heavy traffic",
    whereItSuits: "Bedrooms and rentals.",
  },
];

const FLOORING: SurfaceSeed[] = [
  { name: "Coastal Oak", slug: "coastal-oak-hybrid", type: "hybrid", brand: "Example Floors", colourName: "Coastal Oak", colours: ["beige", "natural"], rooms: ["kitchen", "living", "whole-house"], bestFor: "Open-plan living and kitchens", band: "MID", featured: true, specs: { thickness: "9 mm", wearLayer: "0.55 mm", boardSize: "1830 × 228 mm", installMethod: "Floating, click-lock", waterRating: "Water-resistant surface (see warranty)", warranty: "Example: residential warranty — confirm with supplier documents." } },
  { name: "Smoked Ash", slug: "smoked-ash-hybrid", type: "hybrid", brand: "Example Floors", colourName: "Smoked Ash", colours: ["grey", "brown"], rooms: ["living", "whole-house"], bestFor: "Contemporary living areas", band: "MID", featured: true, specs: { thickness: "8.5 mm", wearLayer: "0.5 mm", installMethod: "Floating, click-lock" } },
  { name: "Blackbutt Natural", slug: "blackbutt-natural-hybrid", type: "hybrid", brand: "Example Floors", colourName: "Blackbutt", colours: ["natural", "beige"], rooms: ["living", "kitchen", "bedroom"], bestFor: "Whole-house projects", band: "PREMIUM", specs: { thickness: "10 mm", wearLayer: "0.7 mm" } },
  { name: "Harbour Grey", slug: "harbour-grey-laminate", type: "laminate", brand: "Example Laminates", colourName: "Harbour Grey", colours: ["grey"], rooms: ["living", "bedroom"], bestFor: "Bedrooms and living areas on a budget", band: "BUDGET", featured: true, specs: { thickness: "8 mm", installMethod: "Floating" } },
  { name: "Classic Spotted Gum", slug: "classic-spotted-gum-laminate", type: "laminate", brand: "Example Laminates", colourName: "Spotted Gum", colours: ["brown"], rooms: ["living", "bedroom"], bestFor: "Warm traditional looks", band: "BUDGET", specs: { thickness: "12 mm" } },
  { name: "Stone Grey Tile", slug: "stone-grey-vinyl", type: "vinyl", brand: "Example Vinyl", colourName: "Stone Grey", colours: ["grey"], rooms: ["kitchen", "wet-areas"], bestFor: "Laundries and bathrooms", band: "BUDGET", featured: true, specs: { thickness: "5 mm", installMethod: "Glue-down", waterRating: "Suitable for wet areas when installed to specification" } },
  { name: "French Oak Chevron", slug: "french-oak-chevron", type: "engineered-timber", brand: "Example Timber", colourName: "French Oak", colours: ["beige", "natural"], rooms: ["living", "bedroom"], bestFor: "Statement living spaces", band: "PREMIUM", featured: true, specs: { thickness: "14 mm", wearLayer: "3 mm oak", finish: "Matt lacquer" } },
];

const CARPETS: SurfaceSeed[] = [
  { name: "Highland Twist", slug: "highland-twist", type: "wool", brand: "Example Carpets", colourName: "Oatmeal", colours: ["beige"], rooms: ["bedroom", "living"], lifestyle: ["soft-underfoot"], material: "Wool", construction: "Cut pile", bestFor: "Bedrooms and formal living", feelsLike: "Soft and plush", band: "PREMIUM", featured: true, specs: { fibre: "100% wool", construction: "Tufted", pileType: "Cut pile", warranty: "Example — confirm with supplier." } },
  { name: "Village Loop", slug: "village-loop", type: "wool", brand: "Example Carpets", colourName: "Pebble", colours: ["grey"], rooms: ["living", "stairs-hallways"], lifestyle: [], material: "Wool", construction: "Loop", bestFor: "Living areas", feelsLike: "Firm and textured", band: "PREMIUM", specs: { fibre: "100% wool", pileType: "Loop" } },
  { name: "Family Tough", slug: "family-tough", type: "nylon", brand: "Example Carpets", colourName: "Driftwood", colours: ["beige", "brown"], rooms: ["living", "stairs-hallways", "bedroom"], lifestyle: ["kids", "pets", "high-traffic"], material: "Nylon", construction: "Cut pile", bestFor: "Busy family homes", feelsLike: "Soft and hard-wearing", band: "MID", featured: true, specs: { fibre: "100% solution-dyed nylon", pileType: "Cut pile", stainFade: "Example: stain-resistance details per supplier documentation." } },
  { name: "Metro Nylon", slug: "metro-nylon", type: "nylon", brand: "Example Carpets", colourName: "Charcoal", colours: ["grey", "black"], rooms: ["stairs-hallways", "rental"], lifestyle: ["high-traffic", "easy-care"], material: "Nylon", construction: "Textured", bestFor: "Stairs, hallways and rentals", feelsLike: "Firm and hard-wearing", band: "MID", specs: { fibre: "Nylon", pileType: "Textured" } },
  { name: "Cloud Nine", slug: "cloud-nine", type: "polyester", brand: "Example Carpets", colourName: "Ivory", colours: ["cream"], rooms: ["bedroom"], lifestyle: ["soft-underfoot"], material: "Polyester", construction: "Cut pile", bestFor: "Bedrooms", feelsLike: "Very soft and plush", band: "BUDGET", featured: true, specs: { fibre: "Polyester", pileType: "Cut pile" } },
  { name: "Investor Choice", slug: "investor-choice", type: "polyester", brand: "Example Carpets", colourName: "Stone", colours: ["grey", "beige"], rooms: ["rental", "bedroom"], lifestyle: ["easy-care"], material: "Polyester", construction: "Cut pile", bestFor: "Rentals and investment properties", feelsLike: "Soft", band: "BUDGET", specs: { fibre: "Polyester" } },
];

const GUIDES: { slug: string; title: string; section: "RUGS" | "FLOORING" | "CARPET" | "GENERAL"; summary: string; body: string }[] = [
  {
    slug: "rug-sizing-guide",
    title: "Rug sizing and buying guide",
    section: "RUGS",
    summary: "How to choose the right rug size for living rooms, bedrooms, dining rooms and hallways.",
    body: `## Start with the room, not the rug

Measure the area you want the rug to define, not the whole room. Leave a border of floor showing — usually 30–60 cm in living and dining rooms.

## Living rooms

| Layout | Typical size |
| --- | --- |
| Coffee table only | 120 × 170 or 160 × 230 |
| Front legs of the sofa on the rug | 200 × 290 or 200 × 300 |
| All furniture on the rug | 240 × 330 and up |

## Bedrooms

For a queen bed, 200 × 290 or 200 × 300 under the lower two-thirds of the bed. For a king, 240 × 330.

## Dining rooms

Chairs should stay on the rug when pulled out — add about 60 cm on every side of the table.

## Hallways

Choose a runner that leaves 10–15 cm of floor showing on each side.

## Not sure?

Bring your room measurements and a few photos to the showroom and we'll help you choose.`,
  },
  {
    slug: "hybrid-vs-laminate-vs-vinyl-vs-timber",
    title: "Hybrid vs laminate vs vinyl vs engineered timber: which is right for you?",
    section: "FLOORING",
    summary: "A plain-English comparison of the four most popular floor types.",
    body: `Every floor type has strengths. The right one depends on your rooms, your household and your budget. This is a general guide — always check each product's specifications.

## At a glance

| | Hybrid | Laminate | Vinyl | Engineered timber |
| --- | --- | --- | --- | --- |
| Look | Timber | Timber | Timber or stone | Real timber |
| Feel | Firm | Firm | Softer | Firm, warm |
| Water tolerance | High on many products | Lower | High on many products | Low |
| Price band | $$ | $ | $–$$ | $$$ |

## Talk to us

Bring your plans to the showroom and see the samples side by side.`,
  },
  { slug: "choosing-flooring-room-by-room", title: "Choosing flooring room by room", section: "FLOORING", summary: "What matters in kitchens, living areas, bedrooms and wet areas.", body: "## Kitchens\n\nLook for water tolerance and easy cleaning.\n\n## Living areas\n\nComfort and durability matter most.\n\n## Bedrooms\n\nWarmth and quiet underfoot.\n\n## Bathrooms and laundries\n\nOnly choose products rated for wet areas." },
  { slug: "flooring-project-cost", title: "What affects the cost of a flooring project?", section: "FLOORING", summary: "The main things that change a flooring quote.", body: "- The product you choose\n- The area, including wastage\n- Subfloor preparation\n- Removal of old flooring\n- Trims, scotias and stair nosings\n- Access and furniture moving\n\nA professional measure gives you a firm quote." },
  { slug: "subfloors-explained", title: "Subfloors and preparation, explained simply", section: "FLOORING", summary: "Why the floor under your floor matters.", body: "Most floating floors need a flat, dry, sound subfloor. Concrete may need levelling; timber subfloors may need sheeting. We'll check this when we measure." },
  { slug: "how-to-measure-for-a-quote", title: "How to measure a room for a quote", section: "GENERAL", summary: "Rough measurements help us give you an early idea of cost.", body: "1. Measure the length and width of each room in metres.\n2. Multiply to get the area in m².\n3. Add hallways, robes and stairs separately.\n4. Note doorways and where floors change.\n\n**Your final quote always needs a professional measure.** Rough measurements just help us get started." },
  { slug: "caring-for-your-floor", title: "Caring for your new floor", section: "FLOORING", summary: "Simple habits that keep floors looking their best.", body: "- Use felt pads under furniture\n- Sweep or vacuum regularly\n- Wipe spills promptly\n- Follow the manufacturer's care guide" },
  { slug: "choosing-carpet-by-room", title: "Choosing carpet for bedrooms, living areas and stairs", section: "CARPET", summary: "Match the carpet to how each room is used.", body: "## Bedrooms\n\nSoftness first.\n\n## Living areas\n\nBalance softness and durability.\n\n## Stairs and hallways\n\nChoose a hard-wearing construction." },
  { slug: "carpet-with-kids-and-pets", title: "Carpet with kids and pets: what actually matters", section: "CARPET", summary: "Fibre, construction and colour choices for busy homes.", body: "Look at fibre, construction and colour together. Loop piles can snag on claws. Mid-tones hide everyday marks. Check each product's verified stain information." },
  { slug: "wool-vs-synthetic", title: "Wool vs synthetic, explained honestly", section: "CARPET", summary: "The real differences between wool and synthetic carpets.", body: "Both have strengths. Wool is natural and resilient; synthetics are often easier to clean and lower in price. Come in and feel them side by side." },
  { slug: "why-underlay-matters", title: "Why underlay matters", section: "CARPET", summary: "Underlay changes comfort, warmth and how long carpet lasts.", body: "Good underlay adds comfort, warmth and sound insulation, and helps carpet last. Ask us which underlay suits your carpet." },
  { slug: "how-to-measure-for-carpet", title: "How to measure for a carpet quote", section: "CARPET", summary: "Rough room measurements for an early estimate.", body: "Measure each room's length and width and count the stairs. Carpet comes in roll widths, so the final quote needs a professional measure." },
  { slug: "caring-for-your-carpet", title: "Caring for your carpet", section: "CARPET", summary: "Keep carpet looking good for longer.", body: "Vacuum regularly, blot spills (don't rub), and have it professionally cleaned as the manufacturer recommends." },
];

const FAQS: { q: string; a: string; topic: Prisma.FaqCreateInput["topic"]; home?: boolean; type?: string }[] = [
  { q: "Do you deliver rugs?", a: "Yes. Use **Request delivery** on any rug page. We confirm stock, price and delivery cost before you pay. *(Delivery area to be confirmed by the store.)*", topic: "DELIVERY", home: true },
  { q: "Can I see rugs before buying?", a: "Absolutely — every rug on the website can be seen at our Castle Hill showroom. Send us your shortlist and we'll have them ready.", topic: "RUGS", home: true },
  { q: "Do I need an account to save rugs?", a: "No. Your shortlist is saved on your device. Send it to us whenever you're ready.", topic: "RUGS" },
  { q: "How do I get a flooring or carpet quote?", a: "Use **Get a Quote**. Tell us about your project, upload photos or plans if you have them, and we'll be in touch.", topic: "QUOTES", home: true },
  { q: "I don't know my measurements. Can I still ask for a quote?", a: "Yes. Every measurement question is optional, and the final quote needs a professional measure anyway.", topic: "QUOTES", home: true },
  { q: "What should I bring to the showroom?", a: "Room measurements, photos of the space and furniture, floor plans, paint swatches and your budget if you know it.", topic: "SHOWROOM", home: true },
  { q: "Do you install flooring and carpet?", a: "*To be confirmed by the store (decision #6).*", topic: "FLOORING" },
  { q: "Is hybrid flooring waterproof?", a: "Many hybrid products are water-resistant, but ratings and warranties differ. Check each product's specifications or ask us.", topic: "FLOORING", type: "hybrid" },
  { q: "Can hybrid go in a laundry?", a: "Some products are rated for wet areas and some aren't. Ask us about the specific product.", topic: "FLOORING", type: "hybrid" },
  { q: "Is underlay included with carpet?", a: "*To be confirmed by the store.*", topic: "CARPET" },
  { q: "Which carpet is best with pets?", a: "It depends on the fibre and construction. Loop piles can snag on claws. Our team can show you options in store.", topic: "CARPET" },
];

async function main() {
  console.log("Seeding example data…");

  // Reset catalogue and content (keeps staff, enquiries and settings unless absent)
  await db.$transaction([
    db.stockMovement.deleteMany(),
    db.enquiryItem.deleteMany(),
    db.adviceBlock.deleteMany(),
    db.productImage.deleteMany(),
    db.productDocument.deleteMany(),
    db.faq.deleteMany(),
    db.productVariant.deleteMany(),
    db.product.deleteMany(),
    db.productType.deleteMany(),
    db.collection.deleteMany(),
    db.guide.deleteMany(),
    db.page.deleteMany(),
  ]);

  // ── Settings ──
  await db.storeSettings.upsert({
    where: { id: "store" },
    update: {},
    create: {
      id: "store",
      storeName: "Decorug Castle Hill",
      phone: "(02) 9000 0000",
      email: "castlehill@example.com",
      streetAddress: "1 Example Street",
      suburb: "Castle Hill",
      state: "NSW",
      postcode: "2154",
      parking: "Free customer parking (to confirm).",
      publicTransport: "Buses and Castle Hill Metro station nearby (to confirm).",
      accessibility: "Step-free entry (to confirm).",
      openingHours: {
        mon: { open: "09:00", close: "17:00" },
        tue: { open: "09:00", close: "17:00" },
        wed: { open: "09:00", close: "17:00" },
        thu: { open: "09:00", close: "19:00" },
        fri: { open: "09:00", close: "17:00" },
        sat: { open: "09:00", close: "17:00" },
        sun: { open: "10:00", close: "16:00" },
      },
      specialHours: [
        { date: "2026-12-25", closed: true, note: "Christmas Day" },
        { date: "2026-12-26", closed: true, note: "Boxing Day" },
        { date: "2027-01-01", closed: true, note: "New Year's Day" },
      ],
      holidayNote: "Hours may change on public holidays.",
      responseTime: "within one business day",
      whyVisitLine: "See real colours, feel the materials and get personal advice.",
      deliveryAreas: "Sydney metro (quoted per delivery) — to confirm.",
      priceDisplay: "ALL",
      notificationEmails: ["castlehill@example.com"],
      socials: { instagram: "", facebook: "" },
    },
  });

  // ── Staff ──
  const password = process.env.SEED_STAFF_PASSWORD || "decorug-dev-password";
  const passwordHash = await hashPassword(password);
  const staff = [
    { email: "owner@decorug.test", name: "Owner (example)", role: "OWNER" as const },
    { email: "sales@decorug.test", name: "Sales (example)", role: "SALES" as const },
    { email: "content@decorug.test", name: "Content (example)", role: "CONTENT" as const },
  ];
  for (const s of staff) {
    await db.user.upsert({ where: { email: s.email }, update: {}, create: { ...s, passwordHash } });
  }
  const owner = await db.user.findUniqueOrThrow({ where: { email: "owner@decorug.test" } });

  // ── Rugs ──
  const kinds: ImageKind[] = ["FULL", "DETAIL", "EDGE", "ROOM", "SCALE"];
  for (const [i, r] of RUGS.entries()) {
    await db.product.create({
      data: {
        category: "RUG",
        slug: r.slug,
        name: r.name,
        brand: r.brand,
        status: "PUBLISHED",
        featured: r.featured ?? false,
        sortOrder: i,
        description: r.description,
        styles: r.styles,
        colours: r.colours,
        rooms: r.rooms,
        material: r.material,
        construction: r.construction,
        origin: r.origin,
        care: r.care,
        shape: r.shape,
        pileHeight: r.pile,
        patterned: r.patterned,
        tone: r.tone,
        naturalLook: r.natural ?? null,
        lifestyle: r.lifestyle,
        publishedAt: daysAgo(60 - i * 3),
        variants: {
          create: r.sizes.map(([w, l, stock, price, checked = 2, mto = false], n) => ({
            sku: RUG_SIZES_CODE(r.slug, w) + (r.sizes.filter(([w2]) => w2 === w).length > 1 ? `-${l}` : ""),
            widthCm: w,
            lengthCm: l,
            label: r.shape === "RUNNER" ? `Runner ${w} × ${l} cm` : null,
            stock,
            priceCents: price,
            madeToOrder: mto,
            stockCheckedAt: daysAgo(checked),
            sortOrder: n,
          })),
        },
        images: {
          create: kinds.map((kind, n) => ({
            url: placeholder(r.slug, n + 1, r.colours[0], `${r.name} · ${kind.toLowerCase()}`, r.patterned),
            alt: `${r.name} rug — ${kind.toLowerCase()} view`,
            kind,
            sortOrder: n,
          })),
        },
        advice: r.advice
          ? {
              create: Object.entries(r.advice).map(([kind, body]) => ({
                kind: kind as AdviceKind,
                body,
                approved: true,
                approvedById: owner.id,
                approvedAt: new Date(),
              })),
            }
          : undefined,
      },
    });
  }

  // ── Collections ──
  const collections = [
    { slug: "neutral-rugs", name: "Neutral rugs", intro: "Creams, beiges and naturals that work with almost any room.", filters: { colour: ["cream", "beige", "natural"] } },
    { slug: "runners", name: "Runners", intro: "Hallway and kitchen runners.", filters: { size: ["runner"] } },
    { slug: "living-room-rugs", name: "Living room rugs", intro: "Rugs that anchor a living room.", filters: { room: ["living"] } },
    { slug: "wool-rugs", name: "Wool rugs", intro: "Natural wool rugs.", filters: { material: ["wool"] } },
    { slug: "round-rugs", name: "Round rugs", intro: "Round rugs for dining tables, reading corners and entries.", filters: { shape: ["ROUND"] } },
  ];
  for (const [i, c] of collections.entries()) {
    await db.collection.create({ data: { ...c, sortOrder: i, seoTitle: `${c.name} in Sydney | Decorug Castle Hill` } });
  }

  // ── Flooring & carpet ──
  const typeIds = new Map<string, string>();
  for (const [i, t] of FLOORING_TYPES.entries()) {
    const [look, feel, water, comfort, price, rooms] = t.compare;
    const row = await db.productType.create({
      data: {
        category: "FLOORING",
        slug: t.slug,
        name: t.name,
        tagline: t.tagline,
        whatIsIt: t.whatIsIt,
        benefits: t.benefits,
        considerations: t.considerations,
        whereItSuits: t.whereItSuits,
        compareLook: look,
        compareFeel: feel,
        compareWater: water,
        compareComfort: comfort,
        comparePrice: price,
        compareRooms: rooms,
        sortOrder: i,
      },
    });
    typeIds.set(`FLOORING:${t.slug}`, row.id);
  }
  for (const [i, t] of CARPET_TYPES.entries()) {
    const row = await db.productType.create({
      data: { category: "CARPET", ...t, sortOrder: i },
    });
    typeIds.set(`CARPET:${t.slug}`, row.id);
  }

  const surfaces: [("FLOORING" | "CARPET"), SurfaceSeed][] = [
    ...FLOORING.map((p) => ["FLOORING", p] as ["FLOORING", SurfaceSeed]),
    ...CARPETS.map((p) => ["CARPET", p] as ["CARPET", SurfaceSeed]),
  ];
  for (const [i, [category, p]] of surfaces.entries()) {
    const imageKinds: ImageKind[] = category === "FLOORING" ? ["INSTALLED", "SAMPLE", "DETAIL"] : ["DETAIL", "ROOM", "SAMPLE"];
    await db.product.create({
      data: {
        category,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        status: "PUBLISHED",
        featured: p.featured ?? false,
        sortOrder: i,
        typeId: typeIds.get(`${category}:${p.type}`),
        colourName: p.colourName,
        colours: p.colours,
        rooms: p.rooms,
        lifestyle: p.lifestyle ?? [],
        material: p.material,
        construction: p.construction,
        bestFor: p.bestFor,
        feelsLike: p.feelsLike,
        priceBand: p.band,
        specs: p.specs,
        description: `${p.name} in ${p.colourName}. Example product — replace with the real range.`,
        publishedAt: daysAgo(30),
        styles: [],
        images: {
          create: imageKinds.map((kind, n) => ({
            url: placeholder(p.slug, n + 1, p.colours[0], `${p.name} · ${kind.toLowerCase()}`, false),
            alt: `${p.name} — ${kind.toLowerCase()}`,
            kind,
            sortOrder: n,
          })),
        },
      },
    });
  }

  // ── Guides, FAQs, pages ──
  for (const [i, g] of GUIDES.entries()) {
    await db.guide.create({ data: { ...g, published: true, sortOrder: i } });
  }
  for (const [i, f] of FAQS.entries()) {
    await db.faq.create({
      data: {
        question: f.q,
        answer: f.a,
        topic: f.topic,
        showOnHome: f.home ?? false,
        sortOrder: i,
        typeId: f.type ? typeIds.get(`FLOORING:${f.type}`) : undefined,
      },
    });
  }
  const policies = [
    ["privacy", "Privacy policy"],
    ["delivery", "Delivery policy"],
    ["returns", "Returns and change of mind"],
    ["terms", "Terms of use"],
  ];
  for (const [slug, title] of policies) {
    await db.page.create({
      data: {
        slug,
        title,
        published: true,
        body: `> **Draft placeholder.** The store needs to supply this policy before launch (blueprint §17, decision #5).\n\n## ${title}\n\nTo be written.`,
      },
    });
  }

  console.log(`Seeded ${RUGS.length} rugs, ${FLOORING.length} flooring and ${CARPETS.length} carpet products.`);
  console.log(`Staff logins (password "${password}"): ${staff.map((s) => s.email).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
