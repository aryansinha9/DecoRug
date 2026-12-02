import { describe, expect, it } from "vitest";
import { bestStatus, stockStatus } from "@/lib/stock";

const rules = { inStockThreshold: 3, staleStockDays: 14 };
const now = new Date("2026-12-01T00:00:00Z");
const fresh = new Date("2026-11-30T00:00:00Z");
const stale = new Date("2026-11-01T00:00:00Z");

describe("stockStatus (blueprint §5 labels)", () => {
  it("3 or more, checked recently → In stock", () => {
    expect(stockStatus({ stock: 3, madeToOrder: false, stockCheckedAt: fresh }, rules, now)).toBe("IN_STOCK");
    expect(stockStatus({ stock: 12, madeToOrder: false, stockCheckedAt: fresh }, rules, now)).toBe("IN_STOCK");
  });
  it("1–2 left → Limited", () => {
    expect(stockStatus({ stock: 1, madeToOrder: false, stockCheckedAt: fresh }, rules, now)).toBe("LIMITED");
    expect(stockStatus({ stock: 2, madeToOrder: false, stockCheckedAt: fresh }, rules, now)).toBe("LIMITED");
  });
  it("0 left → Out of stock", () => {
    expect(stockStatus({ stock: 0, madeToOrder: false, stockCheckedAt: fresh }, rules, now)).toBe("OUT_OF_STOCK");
  });
  it("not checked for the set number of days → Enquire, whatever the count", () => {
    expect(stockStatus({ stock: 10, madeToOrder: false, stockCheckedAt: stale }, rules, now)).toBe("ENQUIRE");
    expect(stockStatus({ stock: 0, madeToOrder: false, stockCheckedAt: stale }, rules, now)).toBe("ENQUIRE");
  });
  it("made to order → Enquire", () => {
    expect(stockStatus({ stock: 0, madeToOrder: true, stockCheckedAt: fresh }, rules, now)).toBe("ENQUIRE");
  });
  it("thresholds are configurable", () => {
    expect(stockStatus({ stock: 3, madeToOrder: false, stockCheckedAt: fresh }, { ...rules, inStockThreshold: 5 }, now)).toBe("LIMITED");
  });
  it("product-level status is the best of its sizes", () => {
    expect(bestStatus(["OUT_OF_STOCK", "LIMITED", "ENQUIRE"])).toBe("LIMITED");
    expect(bestStatus([])).toBe("ENQUIRE");
  });
});
