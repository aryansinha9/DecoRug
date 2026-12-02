import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { can } from "@/lib/auth/permissions";
import { dayRange, zonedDateTime } from "@/lib/dates";
import { contactSchema, quoteSchema } from "@/lib/enquiries/schemas";
import { formatPrice, normalisePhone, parsePriceToCents, slugify } from "@/lib/format";
import { draftAdvice } from "@/lib/dashboard/advice";

describe("format", () => {
  it("prices", () => {
    expect(formatPrice(129900)).toBe("$1,299");
    expect(formatPrice(79950, { from: true })).toBe("from $799.50");
    expect(parsePriceToCents("$1,299.50")).toBe(129950);
    expect(parsePriceToCents("")).toBeNull();
  });
  it("phones and slugs", () => {
    expect(normalisePhone("+61 400 000 000")).toBe("0400000000");
    expect(slugify("Atlas Natural & Co.")).toBe("atlas-natural-and-co");
  });
});

describe("passwords", () => {
  it("hash and verify", async () => {
    const h = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
    expect(passwordProblem("short")).not.toBeNull();
  });
});

describe("roles (§13)", () => {
  it("content helpers can't touch stock or enquiries", () => {
    expect(can("CONTENT", "stock.adjust")).toBe(false);
    expect(can("CONTENT", "enquiries.manage")).toBe(false);
    expect(can("CONTENT", "products.describe")).toBe(true);
  });
  it("only owners manage settings and staff", () => {
    expect(can("SALES", "settings.manage")).toBe(false);
    expect(can("OWNER", "staff.manage")).toBe(true);
  });
});

describe("dates in the store timezone", () => {
  it("day boundaries follow Sydney, not UTC", () => {
    const { start, end, today } = dayRange("Australia/Sydney", new Date("2026-12-01T20:00:00Z")); // 7am 2 Dec in Sydney
    expect(today).toBe("2026-12-02");
    expect(start.toISOString()).toBe("2026-12-01T13:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-02T13:00:00.000Z");
  });
  it("task times", () => {
    expect(zonedDateTime("2026-06-15", "10:00", "Australia/Sydney").toISOString()).toBe("2026-06-15T00:00:00.000Z"); // AEST +10
  });
});

describe("form validation (§10: only name + phone-or-email required)", () => {
  it("accepts a minimal enquiry", () => {
    expect(contactSchema.safeParse({ name: "Sarah", phone: "0400 000 000" }).success).toBe(true);
  });
  it("needs a phone or email", () => {
    const r = contactSchema.safeParse({ name: "Sarah", email: "", phone: "" });
    expect(r.success).toBe(false);
  });
  it("quote answers are optional except interest", () => {
    expect(quoteSchema.safeParse({ interest: "flooring", rooms: [] }).success).toBe(true);
    expect(quoteSchema.safeParse({ interest: "", rooms: [] }).success).toBe(false);
    expect(quoteSchema.parse({ interest: "carpet", budget: "nonsense" }).budget).toBeUndefined();
  });
});

describe("advice drafts use recorded facts only", () => {
  it("omits blocks without facts", () => {
    const d = draftAdvice({ name: "X", rooms: [], colours: ["beige"], material: null, pileHeight: null, lifestyle: [], care: null, variants: [] });
    expect(d.WHERE_IT_WORKS).toBeUndefined();
    expect(d.LIVING_WITH_IT).toBeUndefined();
    expect(d.COLOUR_PAIRING).toContain("Beige");
  });
});
