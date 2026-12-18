/**
 * Spreadsheet (CSV) import for rugs: one row per size, rows with the same rug
 * name become one rug. Pure functions only (no database) so they can be tested;
 * the dashboard action adds the database checks and does the writing.
 */
import type { PileHeight, RugShape } from "@prisma/client";
import { COLOURS, LIFESTYLE, PILE_HEIGHTS, RUG_MATERIALS, RUG_ROOMS, RUG_SHAPES, RUG_STYLES, TONES, type Option } from "@/lib/constants";
import { parsePriceToCents, slugify } from "@/lib/format";

export const MAX_IMPORT_ROWS = 2000;

// ── CSV ──────────────────────────────────────────────────────────────────────

/** Turn uploaded bytes into text: UTF-8 if valid, otherwise Windows-1252 (older Excel "CSV"). */
export function decodeSpreadsheet(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  return text.replace(/^﻿/, "");
}

/** Comma, semicolon (some Excel locales) or tab (pasted from a sheet), whichever the header uses most. */
function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const unquoted = firstLine.replace(/"[^"]*"/g, "");
  const counts = [",", ";", "\t"].map((d) => [d, unquoted.split(d).length - 1] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function csvCell(value: string) {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

// ── Columns ──────────────────────────────────────────────────────────────────

type ColumnKey =
  | "name" | "brand" | "range" | "styles" | "colours" | "description" | "material" | "construction" | "origin"
  | "pile" | "shape" | "tone" | "pattern" | "natural" | "rooms" | "lifestyle" | "care"
  | "width" | "length" | "sku" | "stock" | "price" | "madeToOrder" | "label";

export type ImportColumn = {
  key: ColumnKey;
  header: string;
  /** Applies to the whole rug (repeat or leave blank on its other size rows), or to one size. */
  level: "rug" | "size";
  required?: boolean;
  help: string;
  /** For list columns: the accepted values. */
  options?: Option[];
  multiple?: boolean;
  aliases?: string[];
};

const YES_NO: Option[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export const RUG_IMPORT_COLUMNS: ImportColumn[] = [
  { key: "name", header: "Rug name", level: "rug", required: true, help: "Rows with the same name become one rug with several sizes. Leave blank to continue the rug in the row above.", aliases: ["name", "rug", "product name", "product"] },
  { key: "brand", header: "Brand", level: "rug", help: "Optional." },
  { key: "range", header: "Collection / range", level: "rug", help: "The supplier's range name. Optional.", aliases: ["range", "collection", "supplier range"] },
  { key: "styles", header: "Style", level: "rug", help: "One or more, separated by ;. Words like Shaggy, Oriental or Geometric are matched to the nearest style.", options: RUG_STYLES, multiple: true, aliases: ["styles"] },
  { key: "colours", header: "Colours", level: "rug", help: "One or more, separated by ;. Shades like Ivory, Mink, Charcoal or Light blue are matched to the nearest colour.", options: COLOURS, multiple: true, aliases: ["colour", "color", "colors"] },
  { key: "description", header: "Description", level: "rug", help: "Optional. Markdown works." },
  { key: "material", header: "Material", level: "rug", help: "Fibres as the supplier lists them, e.g. Polypropylene or Wool; Nylon. Synthetic fibres count as Synthetic, and a mix of fibre types counts as Blend.", options: RUG_MATERIALS, aliases: ["fibre", "fiber", "composition"] },
  { key: "construction", header: "Construction", level: "rug", help: "e.g. Hand-loomed, Machine-made." },
  { key: "origin", header: "Origin", level: "rug", help: "e.g. India. Optional.", aliases: ["made in", "country"] },
  { key: "pile", header: "Pile", level: "rug", help: "Low, Medium or High, or a height such as 11 mm (under 8 mm is low, under 20 mm medium).", options: PILE_HEIGHTS, aliases: ["pile height"] },
  { key: "shape", header: "Shape", level: "rug", help: "One of the listed values.", options: RUG_SHAPES },
  { key: "tone", header: "Light or dark", level: "rug", help: "One of the listed values.", options: TONES, aliases: ["tone"] },
  { key: "pattern", header: "Pattern", level: "rug", help: "Plain or Patterned.", options: [{ value: "plain", label: "Plain" }, { value: "patterned", label: "Patterned" }], aliases: ["patterned"] },
  { key: "natural", header: "Natural look", level: "rug", help: "Yes or No.", options: YES_NO },
  { key: "rooms", header: "Rooms", level: "rug", help: "One or more, separated by ;. Lounge, Entry, Study and similar are matched.", options: RUG_ROOMS, multiple: true, aliases: ["room", "room suitability"] },
  { key: "lifestyle", header: "Lifestyle", level: "rug", help: "Only claims you can back up. One or more, separated by ;", options: LIFESTYLE, multiple: true, aliases: ["lifestyle claims"] },
  { key: "care", header: "Care", level: "rug", help: "Verified care information only." },
  { key: "width", header: "Width (cm)", level: "size", required: true, help: "Whole centimetres.", aliases: ["width", "width cm"] },
  { key: "length", header: "Length (cm)", level: "size", required: true, help: "Whole centimetres. For round rugs, the same as the width.", aliases: ["length", "length cm"] },
  { key: "sku", header: "Product code", level: "size", help: "Your supplier's code, unique for every size. If blank, one is made from the rug name and size.", aliases: ["code", "sku", "product code sku"] },
  { key: "stock", header: "In stock", level: "size", help: "How many you have. Blank means 0.", aliases: ["stock", "qty", "quantity"] },
  { key: "price", header: "Price ($)", level: "size", help: "Optional. Blank means price on enquiry.", aliases: ["price", "rrp"] },
  { key: "madeToOrder", header: "Made to order", level: "size", help: "Yes or No. Blank means No.", options: YES_NO },
  { key: "label", header: "Size label", level: "size", help: "Optional, e.g. Runner 80 × 300 cm.", aliases: ["label", "custom label"] },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const HEADER_LOOKUP = new Map<string, ColumnKey>();
for (const c of RUG_IMPORT_COLUMNS) for (const h of [c.header, ...(c.aliases ?? [])]) HEADER_LOOKUP.set(norm(h), c.key);

/** A downloadable starting point: the headers plus two example rugs. */
export function rugImportTemplate(): string {
  const examples: Partial<Record<ColumnKey, string>>[] = [
    { name: "Atlas Natural", brand: "Example Brand", styles: "Contemporary; Textured", colours: "Beige; Cream", material: "Wool", construction: "Hand-loomed", pile: "Low pile", shape: "Rectangle", tone: "Light", pattern: "Plain", natural: "Yes", rooms: "Living room; Bedroom", lifestyle: "Soft underfoot", width: "160", length: "230", sku: "AT-NAT-160", stock: "3", price: "899" },
    { width: "200", length: "300", sku: "AT-NAT-200", stock: "1", price: "1299" },
    { name: "Hallway Runner Grey", colours: "Grey", material: "Synthetic", construction: "Machine-made", shape: "Runner", rooms: "Hallway", lifestyle: "Easy care; High traffic", width: "80", length: "300", sku: "HR-GRY-80", stock: "5", label: "Runner 80 × 300 cm" },
  ];
  const lines = [RUG_IMPORT_COLUMNS.map((c) => csvCell(c.header)).join(",")];
  for (const ex of examples) lines.push(RUG_IMPORT_COLUMNS.map((c) => csvCell(ex[c.key] ?? "")).join(","));
  return lines.join("\r\n") + "\r\n";
}

// ── Rows → rugs ──────────────────────────────────────────────────────────────

export type ImportedSize = {
  row: number;
  widthCm: number;
  lengthCm: number;
  sku: string;
  stock: number;
  priceCents: number | null;
  madeToOrder: boolean;
  label: string | null;
  /** True when the file had no code and one was made from the name and size. */
  generatedCode: boolean;
};

export type ImportedRug = {
  /** Spreadsheet row of the rug's first line (1 = header). */
  row: number;
  name: string;
  brand: string | null;
  range: string | null;
  styles: string[];
  colours: string[];
  description: string | null;
  material: string | null;
  construction: string | null;
  origin: string | null;
  pileHeight: PileHeight | null;
  shape: RugShape | null;
  tone: string | null;
  patterned: boolean | null;
  naturalLook: boolean | null;
  rooms: string[];
  lifestyle: string[];
  care: string | null;
  sizes: ImportedSize[];
  /** Problems that stop this rug being imported. */
  errors: string[];
  /** How words were read, and anything left out. Shown for checking; they don't block the import. */
  notes: string[];
};

export type RugImportResult = {
  rugs: ImportedRug[];
  /** Problems with the file itself (headers, size). Nothing can be imported while there are any. */
  fileErrors: string[];
  /** Columns in the file that aren't recognised, so they're ignored. */
  ignoredColumns: string[];
};

/**
 * Everyday and supplier words for each list, so real product data lands on the
 * website's filter options. Matching ignores capitals, spaces and punctuation.
 */
const SYNONYMS: Partial<Record<ColumnKey, Record<string, string[]>>> = {
  colours: {
    cream: ["ivory", "bone", "off white", "ecru", "vanilla", "linen", "alabaster", "pearl", "milk", "porcelain", "chalk", "oyster"],
    beige: ["sand", "taupe", "stone", "camel", "oatmeal", "wheat", "fawn", "biscuit", "latte", "mushroom", "putty", "khaki", "nude", "champagne", "cappuccino"],
    grey: ["gray", "charcoal", "silver", "steel", "slate", "ash", "graphite", "pewter", "smoke", "dove", "granite", "anthracite", "concrete", "cement", "platinum", "storm", "gunmetal"],
    brown: ["mink", "chocolate", "coffee", "mocha", "tan", "walnut", "espresso", "cocoa", "caramel", "cognac", "toffee", "bronze", "hazel", "chestnut", "umber", "truffle", "cinnamon brown"],
    black: ["ebony", "jet", "onyx", "noir"],
    blue: ["navy", "denim", "indigo", "aqua", "teal", "sky", "duck egg", "cobalt", "azure", "turquoise", "petrol", "sapphire", "cyan", "ocean", "marine", "midnight", "aquatic"],
    green: ["sage", "olive", "emerald", "mint", "forest", "moss", "jade", "pine", "lime", "eucalyptus", "seafoam", "khaki green"],
    multi: ["multicolour", "multicolor", "multicoloured", "multicolored", "rainbow", "mixed"],
    white: ["snow", "optic white", "pure white"],
    natural: ["undyed", "raw"],
    orange: ["rust", "terracotta", "copper", "apricot", "peach", "coral", "tangerine", "amber", "spice", "cinnamon", "brick", "clay", "paprika", "pumpkin"],
    red: ["burgundy", "wine", "maroon", "crimson", "scarlet", "cherry", "ruby", "oxblood", "claret", "merlot"],
    pink: ["blush", "rose", "fuchsia", "magenta", "salmon"],
    yellow: ["gold", "mustard", "ochre", "lemon", "saffron", "honey", "butter"],
    purple: ["plum", "lilac", "mauve", "violet", "lavender", "aubergine", "grape", "amethyst"],
  },
  rooms: {
    living: ["lounge", "family room", "living area", "sitting room", "lounge room"],
    bedroom: ["bed room", "nursery", "kids room", "childrens room", "guest room"],
    dining: ["dining room", "dining area"],
    hallway: ["hall", "entry", "entrance", "entryway", "foyer", "corridor"],
    office: ["study", "home office", "workspace"],
    outdoor: ["patio", "balcony", "deck", "alfresco", "verandah", "veranda", "indoor outdoor"],
  },
  styles: {
    contemporary: ["transitional", "current"],
    modern: ["geometric", "scandi", "scandinavian", "mid century", "retro"],
    traditional: ["classic", "oriental", "persian", "vintage", "heritage", "medallion", "tribal", "kilim"],
    minimalist: ["plain", "solid", "simple", "minimal"],
    textured: ["shag", "shaggy", "loop", "boucle", "high low", "carved", "chunky"],
    abstract: ["artistic", "painterly"],
  },
  shape: {
    RECTANGLE: ["rectangular", "oblong", "rect"],
    ROUND: ["circle", "circular"],
    RUNNER: ["hall runner", "hallway runner"],
    OTHER: ["oval", "square", "irregular", "organic"],
  },
  pile: {
    LOW: ["low", "short", "flat", "flatweave", "flat weave", "flatwoven", "flat woven"],
    MEDIUM: ["medium", "mid"],
    HIGH: ["high", "shag", "shaggy", "plush", "deep"],
  },
  tone: { light: ["pale"], mid: ["medium", "middle"], dark: ["deep"] },
  lifestyle: {
    "easy-care": ["easy clean", "stain resistant", "low maintenance", "washable"],
    pets: ["pet friendly", "pet"],
    kids: ["kid friendly", "child friendly", "kids", "family"],
    "high-traffic": ["durable", "hard wearing", "hardwearing", "heavy traffic"],
    "soft-underfoot": ["soft", "plush"],
  },
};

/** Shade words dropped when reading a colour: "Dark grey" is Grey, "Pale duck egg" is Blue. */
const COLOUR_MODIFIERS = new Set(["light", "dark", "pale", "deep", "soft", "warm", "cool", "rich", "bright", "muted", "dusty", "dusky", "burnt", "smoky", "smokey", "washed", "faded", "vintage", "antique", "mid", "medium", "ice", "baby"]);

function lookup(column: ImportColumn, phrase: string): string | null {
  const n = norm(phrase);
  if (!n) return null;
  const direct = column.options?.find((o) => norm(o.value) === n || norm(o.label) === n);
  if (direct) return direct.value;
  for (const [value, words] of Object.entries(SYNONYMS[column.key] ?? {})) {
    if (words.some((w) => norm(w) === n)) return value;
  }
  return null;
}

function matchWord(column: ImportColumn, raw: string): string | null {
  const hit = lookup(column, raw);
  if (hit || column.key !== "colours") return hit;
  const words = raw.toLowerCase().split(/[\s-]+/).filter(Boolean);
  while (words.length > 1 && COLOUR_MODIFIERS.has(words[0])) {
    words.shift();
    const h = lookup(column, words.join(" "));
    if (h) return h;
  }
  // "Duck egg blue", "Slate grey": the last word is usually the colour family.
  return words.length > 1 ? lookup(column, words[words.length - 1]) : null;
}

const isExact = (column: ImportColumn, raw: string, value: string) => {
  const n = norm(raw);
  return column.options?.some((o) => o.value === value && (norm(o.value) === n || norm(o.label) === n)) ?? false;
};

const labelOf = (column: ImportColumn, value: string) => column.options?.find((o) => o.value === value)?.label ?? value;

/** Fibre keywords for each material family. A mix of families is a Blend. */
const FIBRES: [string, string[]][] = [
  ["synthetic", ["polypropylene", "polyprop", "olefin", "nylon", "polyamide", "polyester", "pet", "viscose", "rayon", "acrylic", "microfibre", "microfiber", "synthetic", "art silk", "bamboo silk", "faux silk", "artificial silk", "triexta", "pp", "lurex"]],
  ["wool", ["wool", "merino"]],
  ["cotton", ["cotton", "chenille"]],
  ["jute", ["jute", "sisal", "seagrass", "hemp", "abaca", "coir"]],
  ["blend", ["blend", "mixed"]],
];

function readMaterial(raw: string): { value: string | null; unknown: string[] } {
  const parts = raw
    .toLowerCase()
    .split(/[;,|/&+]|\band\b/)
    .map((p) => p.replace(/\d+(\.\d+)?\s*%/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const families = new Set<string>();
  const unknown: string[] = [];
  for (const part of parts) {
    const family = FIBRES.find(([, words]) => words.some((w) => new RegExp(`\\b${w}\\b`).test(part)))?.[0];
    if (family) families.add(family);
    else unknown.push(part);
  }
  if (families.has("blend") || families.size + (families.size ? unknown.length : 0) > 1) return { value: "blend", unknown };
  return { value: [...families][0] ?? null, unknown };
}

/** "11 mm", "1.5 cm" → a pile band. Under 8 mm is low, under 20 mm medium, otherwise high. */
function pileFromHeight(raw: string): PileHeight | null {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*(mm|cm)\b/i);
  if (!m) return null;
  const mm = Number(m[1]) * (m[2].toLowerCase() === "cm" ? 10 : 1);
  return mm < 8 ? "LOW" : mm < 20 ? "MEDIUM" : "HIGH";
}

function parseYesNo(raw: string): boolean | null | "invalid" {
  const n = norm(raw);
  if (!n) return null;
  if (["yes", "y", "true", "1", "x"].includes(n)) return true;
  if (["no", "n", "false", "0"].includes(n)) return false;
  return "invalid";
}

function parseCm(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/\s*cm$/, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Math.round(Number(cleaned));
  return n > 0 && n <= 2000 ? n : null;
}

const RUG_FIELDS: ColumnKey[] = RUG_IMPORT_COLUMNS.filter((c) => c.level === "rug" && c.key !== "name").map((c) => c.key);

export function buildRugImport(table: string[][]): RugImportResult {
  const fileErrors: string[] = [];
  const nonEmpty = table.filter((r) => r.some((c) => c.trim() !== ""));
  if (!nonEmpty.length) return { rugs: [], fileErrors: ["The file is empty."], ignoredColumns: [] };

  // Header row: the first non-empty row.
  const headerIndex = table.indexOf(nonEmpty[0]);
  const header = table[headerIndex];
  const columnOf = new Map<ColumnKey, number>();
  const ignoredColumns: string[] = [];
  header.forEach((h, i) => {
    const key = HEADER_LOOKUP.get(norm(h));
    if (!h.trim()) return;
    if (!key) ignoredColumns.push(h.trim());
    else if (columnOf.has(key)) fileErrors.push(`The column “${h.trim()}” appears twice.`);
    else columnOf.set(key, i);
  });
  for (const c of RUG_IMPORT_COLUMNS) {
    if (c.required && !columnOf.has(c.key)) fileErrors.push(`Missing the “${c.header}” column. Start from the template so the headings match.`);
  }
  const dataRows = table.slice(headerIndex + 1);
  if (dataRows.filter((r) => r.some((c) => c.trim())).length > MAX_IMPORT_ROWS) {
    fileErrors.push(`That's more than ${MAX_IMPORT_ROWS} rows. Split it into smaller files.`);
  }
  if (fileErrors.length) return { rugs: [], fileErrors, ignoredColumns };

  const rugs: ImportedRug[] = [];
  const byName = new Map<string, ImportedRug>();
  const firstSet = new Map<ImportedRug, Map<ColumnKey, { value: string; row: number }>>();
  const skuRows = new Map<string, number>();
  let current: ImportedRug | null = null;

  dataRows.forEach((cells, i) => {
    const rowNumber = headerIndex + i + 2; // spreadsheet row number (1-based, header included)
    const get = (key: ColumnKey) => {
      const index = columnOf.get(key);
      return index === undefined ? "" : (cells[index] ?? "").trim();
    };
    if (!cells.some((c) => c.trim())) return;

    const name = get("name").replace(/\s+/g, " ");
    let rug: ImportedRug | null;
    if (name) {
      const key = name.toLowerCase();
      rug = byName.get(key) ?? null;
      if (!rug) {
        rug = {
          row: rowNumber, name, brand: null, range: null, styles: [], colours: [], description: null, material: null,
          construction: null, origin: null, pileHeight: null, shape: null, tone: null, patterned: null, naturalLook: null,
          rooms: [], lifestyle: [], care: null, sizes: [], errors: [], notes: [],
        };
        if (name.length < 2 || name.length > 120) rug.errors.push(`Row ${rowNumber}: the name must be 2–120 characters.`);
        byName.set(key, rug);
        rugs.push(rug);
        firstSet.set(rug, new Map());
      }
      current = rug;
    } else {
      rug = current;
      if (!rug) {
        fileErrors.push(`Row ${rowNumber}: no rug name, and there's no rug above it to belong to.`);
        return;
      }
    }

    // Rug-level details: take the first value given; a different value later means two rugs share a name.
    const seen = firstSet.get(rug)!;
    for (const key of RUG_FIELDS) {
      const raw = get(key);
      if (!raw) continue;
      const before = seen.get(key);
      if (before) {
        if (norm(before.value) !== norm(raw)) {
          const header = RUG_IMPORT_COLUMNS.find((c) => c.key === key)!.header;
          rug.errors.push(`Row ${rowNumber}: ${header} is “${raw}” but row ${before.row} says “${before.value}” for the same rug. If they're different rugs, give them different names.`);
        }
        continue;
      }
      seen.set(key, { value: raw, row: rowNumber });
      applyRugField(rug, key, raw, rowNumber);
    }

    // The size on this row.
    const sizeProblems: string[] = [];
    const widthCm = parseCm(get("width"));
    const lengthCm = parseCm(get("length"));
    if (widthCm == null) sizeProblems.push(get("width") ? `width “${get("width")}” isn't a number of centimetres` : "no width");
    if (lengthCm == null) sizeProblems.push(get("length") ? `length “${get("length")}” isn't a number of centimetres` : "no length");
    // Codes are kept as written (spaces included), just in capitals.
    let sku = get("sku").toUpperCase().replace(/\s+/g, " ");
    const generatedCode = !sku && widthCm != null && lengthCm != null;
    if (generatedCode) {
      const base = `${slugify(rug.name).toUpperCase().slice(0, 45)}-${widthCm}X${lengthCm}`;
      sku = base;
      for (let n = 2; skuRows.has(sku); n++) sku = `${base}-${n}`;
    }
    if (!sku) sizeProblems.push("no product code");
    else if (sku.length > 60) sizeProblems.push("the product code is too long");
    else if (skuRows.has(sku)) sizeProblems.push(`product code ${sku} is also on row ${skuRows.get(sku)}`);
    else skuRows.set(sku, rowNumber);
    const stockRaw = get("stock");
    const stock = stockRaw === "" ? 0 : /^\d+$/.test(stockRaw) ? Number(stockRaw) : NaN;
    if (!Number.isInteger(stock) || stock > 100000) sizeProblems.push(`stock “${stockRaw}” isn't a whole number`);
    const priceRaw = get("price");
    const priceCents = priceRaw ? parsePriceToCents(priceRaw) : null;
    if (priceRaw && (priceCents == null || !/\d/.test(priceRaw))) sizeProblems.push(`price “${priceRaw}” isn't an amount`);
    const mto = parseYesNo(get("madeToOrder"));
    if (mto === "invalid") sizeProblems.push(`Made to order should be Yes or No, not “${get("madeToOrder")}”`);
    const label = get("label");

    if (sizeProblems.length) {
      rug.errors.push(`Row ${rowNumber}: ${sizeProblems.join("; ")}.`);
      return;
    }
    if (generatedCode) rug.notes.push(`Row ${rowNumber}: no product code, so it was given ${sku}. You can change it later.`);
    rug.sizes.push({
      row: rowNumber,
      widthCm: widthCm!,
      lengthCm: lengthCm!,
      sku,
      stock,
      priceCents,
      madeToOrder: mto === true,
      label: label ? label.slice(0, 80) : null,
      generatedCode,
    });
  });

  return { rugs, fileErrors, ignoredColumns };
}

function applyRugField(rug: ImportedRug, key: ColumnKey, raw: string, row: number) {
  const column = RUG_IMPORT_COLUMNS.find((c) => c.key === key)!;
  // Words that aren't recognised are left out (and listed), rather than blocking the rug.
  const leftOut = (values: string[]) =>
    rug.notes.push(`Row ${row}: ${column.header} ${values.map((v) => `“${v}”`).join(", ")} ${values.length === 1 ? "isn't" : "aren't"} recognised, so ${values.length === 1 ? "it was" : "they were"} left out.`);
  const readAs = (labels: string[]) => rug.notes.push(`${column.header} “${raw}” read as ${labels.join(", ")}.`);

  const one = () => {
    const v = matchWord(column, raw);
    if (!v) leftOut([raw]);
    else if (!isExact(column, raw, v)) readAs([labelOf(column, v)]);
    return v;
  };
  const many = () => {
    const parts = raw.split(/[;,|/&+]/).map((p) => p.trim()).filter(Boolean);
    const values: string[] = [];
    const unknown: string[] = [];
    let interpreted = false;
    for (const part of parts) {
      const v = matchWord(column, part);
      if (!v) unknown.push(part);
      else {
        if (!isExact(column, part, v)) interpreted = true;
        if (!values.includes(v)) values.push(v);
      }
    }
    if (interpreted && values.length) readAs(values.map((v) => labelOf(column, v)));
    if (unknown.length) leftOut(unknown);
    return values;
  };
  const text = (max: number) => raw.slice(0, max);

  switch (key) {
    case "brand": rug.brand = text(120); break;
    case "range": rug.range = text(120); break;
    case "description": rug.description = text(5000); break;
    case "construction": rug.construction = text(120); break;
    case "origin": rug.origin = text(120); break;
    case "care": rug.care = text(2000); break;
    case "styles": rug.styles = many(); break;
    case "colours": rug.colours = many(); break;
    case "rooms": rug.rooms = many(); break;
    case "lifestyle": rug.lifestyle = many(); break;
    case "shape": rug.shape = one() as RugShape | null; break;
    case "tone": rug.tone = one(); break;
    case "material": {
      const { value, unknown } = readMaterial(raw);
      rug.material = value;
      if (!value) leftOut([raw]);
      else {
        if (!isExact(column, raw, value)) readAs([labelOf(column, value)]);
        if (unknown.length) leftOut(unknown);
      }
      break;
    }
    case "pile": {
      const byHeight = lookup(column, raw) ? null : pileFromHeight(raw);
      if (byHeight) {
        rug.pileHeight = byHeight;
        readAs([labelOf(column, byHeight)]);
      } else rug.pileHeight = one() as PileHeight | null;
      break;
    }
    case "pattern": {
      const yn = parseYesNo(raw);
      const v = lookup(column, raw) ?? (yn === true ? "patterned" : yn === false ? "plain" : null);
      if (!v) leftOut([raw]);
      rug.patterned = v == null ? null : v === "patterned";
      break;
    }
    case "natural": {
      const v = parseYesNo(raw);
      if (v === "invalid") leftOut([raw]);
      else rug.naturalLook = v;
      break;
    }
  }
}

/** A rug with at least one good size and no errors can be imported. */
export const importable = (rug: ImportedRug) => rug.errors.length === 0 && rug.sizes.length > 0;
