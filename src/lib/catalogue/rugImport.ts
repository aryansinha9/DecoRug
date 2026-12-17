/**
 * Spreadsheet (CSV) import for rugs: one row per size, rows with the same rug
 * name become one rug. Pure functions only (no database) so they can be tested;
 * the dashboard action adds the database checks and does the writing.
 */
import type { PileHeight, RugShape } from "@prisma/client";
import { COLOURS, LIFESTYLE, PILE_HEIGHTS, RUG_MATERIALS, RUG_ROOMS, RUG_SHAPES, RUG_STYLES, TONES, type Option } from "@/lib/constants";
import { parsePriceToCents } from "@/lib/format";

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
  { key: "styles", header: "Style", level: "rug", help: "One or more, separated by ;", options: RUG_STYLES, multiple: true, aliases: ["styles"] },
  { key: "colours", header: "Colours", level: "rug", help: "One or more, separated by ;", options: COLOURS, multiple: true, aliases: ["colour", "color", "colors"] },
  { key: "description", header: "Description", level: "rug", help: "Optional. Markdown works." },
  { key: "material", header: "Material", level: "rug", help: "One of the listed values.", options: RUG_MATERIALS },
  { key: "construction", header: "Construction", level: "rug", help: "e.g. Hand-loomed, Machine-made." },
  { key: "origin", header: "Origin", level: "rug", help: "e.g. India. Optional.", aliases: ["made in", "country"] },
  { key: "pile", header: "Pile", level: "rug", help: "One of the listed values.", options: PILE_HEIGHTS, aliases: ["pile height"] },
  { key: "shape", header: "Shape", level: "rug", help: "One of the listed values.", options: RUG_SHAPES },
  { key: "tone", header: "Light or dark", level: "rug", help: "One of the listed values.", options: TONES, aliases: ["tone"] },
  { key: "pattern", header: "Pattern", level: "rug", help: "Plain or Patterned.", options: [{ value: "plain", label: "Plain" }, { value: "patterned", label: "Patterned" }], aliases: ["patterned"] },
  { key: "natural", header: "Natural look", level: "rug", help: "Yes or No.", options: YES_NO },
  { key: "rooms", header: "Rooms", level: "rug", help: "One or more, separated by ;", options: RUG_ROOMS, multiple: true, aliases: ["room", "room suitability"] },
  { key: "lifestyle", header: "Lifestyle", level: "rug", help: "Only claims you can back up. One or more, separated by ;", options: LIFESTYLE, multiple: true, aliases: ["lifestyle claims"] },
  { key: "care", header: "Care", level: "rug", help: "Verified care information only." },
  { key: "width", header: "Width (cm)", level: "size", required: true, help: "Whole centimetres.", aliases: ["width", "width cm"] },
  { key: "length", header: "Length (cm)", level: "size", required: true, help: "Whole centimetres. For round rugs, the same as the width.", aliases: ["length", "length cm"] },
  { key: "sku", header: "Product code", level: "size", required: true, help: "Unique for every size.", aliases: ["code", "sku", "product code sku"] },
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
  errors: string[];
};

export type RugImportResult = {
  rugs: ImportedRug[];
  /** Problems with the file itself (headers, size). Nothing can be imported while there are any. */
  fileErrors: string[];
  /** Columns in the file that aren't recognised, so they're ignored. */
  ignoredColumns: string[];
};

function matchOption(raw: string, options: Option[]): string | null {
  const n = norm(raw);
  return options.find((o) => norm(o.value) === n || norm(o.label) === n)?.value ?? null;
}

const allowed = (options: Option[]) => options.map((o) => o.label).join(", ");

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
          rooms: [], lifestyle: [], care: null, sizes: [], errors: [],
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
    const sku = get("sku").toUpperCase().replace(/\s+/g, "");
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
    rug.sizes.push({
      row: rowNumber,
      widthCm: widthCm!,
      lengthCm: lengthCm!,
      sku,
      stock,
      priceCents,
      madeToOrder: mto === true,
      label: label ? label.slice(0, 80) : null,
    });
  });

  return { rugs, fileErrors, ignoredColumns };
}

function applyRugField(rug: ImportedRug, key: ColumnKey, raw: string, row: number) {
  const column = RUG_IMPORT_COLUMNS.find((c) => c.key === key)!;
  const bad = (value: string) => rug.errors.push(`Row ${row}: ${column.header} “${value}” isn't one of: ${allowed(column.options!)}.`);
  const one = () => {
    const v = matchOption(raw, column.options!);
    if (!v) bad(raw);
    return v;
  };
  const many = () =>
    raw
      .split(/[;,|]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .flatMap((part) => {
        const v = matchOption(part, column.options!);
        if (!v) bad(part);
        return v ? [v] : [];
      })
      .filter((v, i, all) => all.indexOf(v) === i);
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
    case "material": rug.material = one(); break;
    case "pile": rug.pileHeight = one() as PileHeight | null; break;
    case "shape": rug.shape = one() as RugShape | null; break;
    case "tone": rug.tone = one(); break;
    case "pattern": {
      const v = matchOption(raw, column.options!) ?? (parseYesNo(raw) === true ? "patterned" : parseYesNo(raw) === false ? "plain" : null);
      if (!v) bad(raw);
      rug.patterned = v == null ? null : v === "patterned";
      break;
    }
    case "natural": {
      const v = parseYesNo(raw);
      if (v === "invalid") bad(raw);
      else rug.naturalLook = v;
      break;
    }
  }
}

/** A rug with at least one good size and no errors can be imported. */
export const importable = (rug: ImportedRug) => rug.errors.length === 0 && rug.sizes.length > 0;
