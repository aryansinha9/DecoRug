import { describe, expect, it } from "vitest";
import { applyFilters, buildFacets, filtersToQuery, parseFilters } from "@/lib/catalogue/filters";
import { collectionBase } from "@/lib/catalogue/collections";
import { rug, variant } from "./fixtures";

const beige = rug({ name: "Atlas", colours: ["beige"], styles: ["textured"], variants: [variant({ widthCm: 160, lengthCm: 230, priceCents: 79900 }), variant({ widthCm: 200, lengthCm: 300, priceCents: 129900, status: "LIMITED" })] });
const grey = rug({ name: "Hana", colours: ["grey"], rooms: ["bedroom"], lifestyle: ["pets", "easy-care"], variants: [variant({ widthCm: 200, lengthCm: 300, priceCents: 69900, status: "OUT_OF_STOCK" })] });
const runner = rug({ name: "Coastal", shape: "RUNNER", colours: ["blue"], rooms: ["hallway"], variants: [variant({ widthCm: 80, lengthCm: 300, priceCents: 29900 })] });
const all = [beige, grey, runner];

describe("parseFilters / filtersToQuery", () => {
  it("round-trips comma lists", () => {
    const f = parseFilters({ colour: "beige,grey", sort: "price-asc", priceMax: "1000" });
    expect(f.colour).toEqual(["beige", "grey"]);
    expect(filtersToQuery(f)).toBe("?colour=beige%2Cgrey&priceMax=1000&sort=price-asc");
  });
  it("ignores unknown availability values", () => {
    expect(parseFilters({ availability: "IN_STOCK,BOGUS" }).availability).toEqual(["IN_STOCK"]);
  });
});

describe("applyFilters", () => {
  it("OR within a group, AND across groups", () => {
    expect(applyFilters(all, parseFilters({ colour: "beige,grey" })).map((r) => r.name)).toEqual(expect.arrayContaining(["Atlas", "Hana"]));
    expect(applyFilters(all, parseFilters({ colour: "beige,grey", room: "bedroom" })).map((r) => r.name)).toEqual(["Hana"]);
  });
  it("size, availability and price must hold for the same size", () => {
    // Hana has 200×300 but it's out of stock
    expect(applyFilters(all, parseFilters({ size: "200x300", availability: "IN_STOCK,LIMITED" })).map((r) => r.name)).toEqual(["Atlas"]);
    // Atlas 160×230 is $799, its 200×300 is $1,299
    expect(applyFilters(all, parseFilters({ size: "200x300", priceMax: "1000" })).map((r) => r.name)).toEqual(["Hana"]);
  });
  it("runner matches by shape", () => {
    expect(applyFilters(all, parseFilters({ size: "runner" })).map((r) => r.name)).toEqual(["Coastal"]);
  });
  it("lifestyle needs every selected claim", () => {
    expect(applyFilters(all, parseFilters({ lifestyle: "pets,easy-care" }))).toHaveLength(1);
    expect(applyFilters(all, parseFilters({ lifestyle: "pets,kids" }))).toHaveLength(0);
  });
  it("text search covers names and codes", () => {
    expect(applyFilters(all, parseFilters({ q: "atlas" })).map((r) => r.name)).toEqual(["Atlas"]);
    expect(applyFilters(all, parseFilters({ q: runner.variants[0].sku })).map((r) => r.name)).toEqual(["Coastal"]);
  });
  it("price sort puts unpriced rugs last", () => {
    const unpriced = rug({ name: "POA", variants: [variant({ priceCents: null })] });
    expect(applyFilters([...all, unpriced], parseFilters({ sort: "price-asc" })).map((r) => r.name)).toEqual(["Coastal", "Hana", "Atlas", "POA"]);
  });
});

describe("buildFacets", () => {
  it("only offers options that would return results", () => {
    const facets = buildFacets(all, parseFilters({ room: "hallway" }));
    const colour = facets.find((f) => f.key === "colour")!;
    expect(colour.options.map((o) => o.value)).toEqual(["blue"]);
  });
  it("counts each option with the other filters applied", () => {
    const facets = buildFacets(all, parseFilters({ colour: "beige" }));
    const room = facets.find((f) => f.key === "room")!;
    expect(room.options.find((o) => o.value === "living")?.count).toBe(1);
  });
});

describe("collections", () => {
  it("turns stored filters into base filters", () => {
    const base = collectionBase({ colour: ["cream", "beige"], natural: true });
    expect(base.colour).toEqual(["cream", "beige"]);
    expect(base.natural).toBe(true);
    expect(applyFilters(all, parseFilters({}, { colour: ["beige"] }))).toHaveLength(1);
  });
});
