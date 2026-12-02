import { describe, expect, it } from "vitest";
import { decodeAnswers, encodeAnswers, findRugs } from "@/lib/finder";
import { suggestFromMeasurements } from "@/lib/sizing";
import { rug, variant } from "./fixtures";

const neutral = rug({ name: "Neutral living", colours: ["beige", "cream"], rooms: ["living"], lifestyle: ["easy-care"], variants: [variant({ widthCm: 200, lengthCm: 300 })] });
const bold = rug({ name: "Bold bedroom", colours: ["blue", "multi"], rooms: ["bedroom"], patterned: true, variants: [variant({ widthCm: 160, lengthCm: 230 })] });
const runner = rug({ name: "Runner", shape: "RUNNER", rooms: ["hallway"], variants: [variant({ widthCm: 80, lengthCm: 300 })] });
const all = [neutral, bold, runner];

describe("findRugs (§7.1)", () => {
  it("ranks the best match first and explains why", () => {
    const r = findRugs(all, { room: "living", style: "neutral", colours: ["beige"], uses: ["easy-care"], sizes: ["200x300"] });
    expect(r.matches[0].rug.name).toBe("Neutral living");
    expect(r.matches[0].matched).toEqual(expect.arrayContaining(["living room", "neutral", "beige", "easy care"]));
  });
  it("never claims a lifestyle fit the data doesn't support", () => {
    const r = findRugs(all, { uses: ["pets"] });
    expect(r.matches.every((m) => !m.matched.includes("suits pets"))).toBe(true);
  });
  it("relaxes and says which preference when nothing fits everything", () => {
    const r = findRugs(all, { room: "living", colours: ["blue"] });
    expect(r.exact).toBe(false);
    expect(r.relaxed.length).toBeGreaterThan(0);
  });
  it("sizes allow near-standard variations", () => {
    const r = findRugs([rug({ name: "290", variants: [variant({ widthCm: 200, lengthCm: 290 })] })], { sizes: ["200x300"] });
    expect(r.exact).toBe(true);
  });
  it("answers survive a URL round trip", () => {
    const a = { room: "living", sizes: ["200x300", "runner"], style: "modern", colours: ["grey"], uses: ["pets"], budget: { min: 500, max: 1000 } };
    expect(decodeAnswers(Object.fromEntries(new URLSearchParams(encodeAnswers(a))))).toEqual(a);
  });
});

describe("suggestFromMeasurements", () => {
  it("leaves a border of floor in a living room", () => {
    const s = suggestFromMeasurements("living", 4, 5)!;
    expect(s.sizes[0]).toBe("300x400");
    expect(suggestFromMeasurements("living", 3, 4)!.sizes[0]).toBe("200x300");
  });
  it("suggests a runner for hallways", () => {
    expect(suggestFromMeasurements("hallway", 1.1, 5)!.sizes).toEqual(["runner"]);
  });
  it("rejects nonsense input", () => {
    expect(suggestFromMeasurements("living", 0, 5)).toBeNull();
  });
});
