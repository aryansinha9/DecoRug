import { describe, expect, it } from "vitest";
import { applyFilters, buildFacets, parseFilters } from "@/lib/catalogue/filters";
import { SIZE_GROUPS, sizeGroup } from "@/lib/sizing";
import { rug, variant } from "./fixtures";

const group = (w: number, l: number, shape?: string) => sizeGroup({ widthCm: w, lengthCm: l }, shape).key;

describe("the store's size groups", () => {
  it("puts near sizes with the nearest standard", () => {
    expect(group(160, 230)).toBe("160x230");
    expect(group(155, 225)).toBe("160x230");
    expect(group(170, 240)).toBe("160x230");
    expect(group(200, 290)).toBe("200x290");
    expect(group(200, 300)).toBe("200x290");
    expect(group(190, 280)).toBe("200x290");
    expect(group(240, 330)).toBe("240x330");
    expect(group(240, 340)).toBe("240x330");
    expect(group(250, 350)).toBe("240x330");
  });
  it("reads sizes written either way round", () => {
    expect(group(290, 200)).toBe("200x290");
  });
  it("groups everything else as smaller, larger, runner or round", () => {
    expect(group(120, 170)).toBe("smaller");
    expect(group(300, 400)).toBe("larger");
    expect(group(80, 300)).toBe("runner");
    expect(group(80, 300, "RUNNER")).toBe("runner");
    expect(group(200, 200)).toBe("round");
    expect(group(200, 200, "RECTANGLE")).not.toBe("round");
  });
  it("lists the standards first, in the store's order", () => {
    expect(SIZE_GROUPS.slice(0, 3).map((g) => g.label)).toEqual(["160 × 230", "200 × 290", "240 × 330"]);
  });
});

describe("website size filter uses the groups", () => {
  const a = rug({ name: "Exact", variants: [variant({ widthCm: 200, lengthCm: 290 })] });
  const b = rug({ name: "Near", variants: [variant({ widthCm: 200, lengthCm: 300 })] });
  const c = rug({ name: "Small", variants: [variant({ widthCm: 160, lengthCm: 230 })] });

  it("200 × 290 finds 200 × 300 rugs too", () => {
    expect(applyFilters([a, b, c], parseFilters({ size: "200x290" })).map((r) => r.name).sort()).toEqual(["Exact", "Near"]);
  });
  it("offers one option per group, in order", () => {
    const size = buildFacets([a, b, c], parseFilters({})).find((f) => f.key === "size")!;
    expect(size.options.map((o) => [o.label, o.count])).toEqual([
      ["160 × 230", 1],
      ["200 × 290", 2],
    ]);
  });
});
