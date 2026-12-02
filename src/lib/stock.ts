/**
 * Public stock labels (blueprint §5). The public never sees an exact count —
 * the label is derived from the count, how recently it was checked, and the
 * thresholds staff control in Settings.
 */

export type StockStatus = "IN_STOCK" | "LIMITED" | "ENQUIRE" | "OUT_OF_STOCK";

export type StockRules = {
  inStockThreshold: number; // default 3
  staleStockDays: number; // default 14
};

export type StockInput = {
  stock: number;
  madeToOrder: boolean;
  stockCheckedAt: Date;
};

export const STOCK_LABELS: Record<StockStatus, string> = {
  IN_STOCK: "In stock at Castle Hill",
  LIMITED: "Limited availability",
  ENQUIRE: "Enquire about availability",
  OUT_OF_STOCK: "Out of stock",
};

/** Shorter labels for filters. */
export const AVAILABILITY_FILTER_LABELS: Record<StockStatus, string> = {
  IN_STOCK: "In stock",
  LIMITED: "Limited",
  ENQUIRE: "Enquire",
  OUT_OF_STOCK: "Out of stock",
};

/** Best first: used to pick a product-level status from its sizes. */
export const STOCK_RANK: Record<StockStatus, number> = {
  IN_STOCK: 0,
  LIMITED: 1,
  ENQUIRE: 2,
  OUT_OF_STOCK: 3,
};

export function isStale(checkedAt: Date, rules: StockRules, now = new Date()) {
  return now.getTime() - checkedAt.getTime() > rules.staleStockDays * 86_400_000;
}

export function stockStatus(v: StockInput, rules: StockRules, now = new Date()): StockStatus {
  if (v.madeToOrder) return "ENQUIRE";
  // A count nobody has checked recently can't be trusted either way:
  // "Enquire" avoids a wasted trip and still collects the enquiry.
  if (isStale(v.stockCheckedAt, rules, now)) return "ENQUIRE";
  if (v.stock <= 0) return "OUT_OF_STOCK";
  if (v.stock >= rules.inStockThreshold) return "IN_STOCK";
  return "LIMITED";
}

export function bestStatus(statuses: StockStatus[]): StockStatus {
  if (statuses.length === 0) return "ENQUIRE";
  return statuses.reduce((best, s) => (STOCK_RANK[s] < STOCK_RANK[best] ? s : best));
}

export function isBuyableStatus(s: StockStatus) {
  return s !== "OUT_OF_STOCK";
}
