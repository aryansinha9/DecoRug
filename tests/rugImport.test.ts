import { describe, expect, it } from "vitest";
import { buildRugImport, decodeSpreadsheet, importable, parseCsv, rugImportTemplate } from "@/lib/catalogue/rugImport";

const HEAD = "Rug name,Colours,Material,Rooms,Width (cm),Length (cm),Product code,In stock,Price ($)";
const build = (...lines: string[]) => buildRugImport(parseCsv([HEAD, ...lines].join("\n")));

describe("parseCsv", () => {
  it("handles quotes, doubled quotes, embedded commas and newlines, and CRLF", () => {
    expect(parseCsv('a,"b, c","say ""hi""","two\nlines"\r\n1,2,3,4\r\n')).toEqual([
      ["a", "b, c", 'say "hi"', "two\nlines"],
      ["1", "2", "3", "4"],
    ]);
  });
  it("detects semicolon and tab separated files", () => {
    expect(parseCsv("a;b;c\n1;2;3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("decodes UTF-8 with a BOM, and older Excel (Windows-1252) files", () => {
    expect(decodeSpreadsheet(new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0xc3, 0x97]))).toBe("a×");
    expect(decodeSpreadsheet(new Uint8Array([0x61, 0xd7]))).toBe("a×");
  });
});

describe("buildRugImport", () => {
  it("groups sizes into rugs by name, or by a blank name under a rug", () => {
    const r = build(
      "Atlas,Beige; Cream,Wool,Living room,160,230,at-160,3,$899",
      ",,,,200,300,AT-200,1,1299",
      "atlas,,,,240,330,AT-240,,",
      "Runner,Grey,synthetic,hallway,80,300cm,RN-80,5,",
    );
    expect(r.fileErrors).toEqual([]);
    expect(r.rugs).toHaveLength(2);
    const [atlas, runner] = r.rugs;
    expect(atlas.sizes.map((s) => s.sku)).toEqual(["AT-160", "AT-200", "AT-240"]);
    expect(atlas.sizes[0]).toMatchObject({ widthCm: 160, lengthCm: 230, stock: 3, priceCents: 89900 });
    expect(atlas.sizes[2]).toMatchObject({ stock: 0, priceCents: null });
    expect(atlas).toMatchObject({ colours: ["beige", "cream"], material: "wool", rooms: ["living"] });
    expect(runner).toMatchObject({ material: "synthetic", rooms: ["hallway"] });
    expect(runner.sizes[0].lengthCm).toBe(300);
    expect(r.rugs.every(importable)).toBe(true);
  });

  it("accepts the template as-is", () => {
    const r = buildRugImport(parseCsv(rugImportTemplate()));
    expect(r.fileErrors).toEqual([]);
    expect(r.ignoredColumns).toEqual([]);
    expect(r.rugs.map((x) => [x.name, x.sizes.length, importable(x)])).toEqual([
      ["Atlas Natural", 2, true],
      ["Hallway Runner Grey", 1, true],
    ]);
    expect(r.rugs[0]).toMatchObject({ pileHeight: "LOW", shape: "RECTANGLE", tone: "light", patterned: false, naturalLook: true, lifestyle: ["soft-underfoot"] });
  });

  it("reports bad values with the row number and the allowed words", () => {
    const [rug] = build("Atlas,Beige; Teal,Silk,Living room,abc,230,,x,1,000.5.5").rugs;
    expect(importable(rug)).toBe(false);
    expect(rug.errors.join(" ")).toMatch(/Row 2: Colours “Teal” isn't one of/);
    expect(rug.errors.join(" ")).toMatch(/Material “Silk”/);
    expect(rug.errors.join(" ")).toMatch(/width “abc”.*no product code.*stock “x”/);
  });

  it("catches duplicate codes and two different rugs sharing a name", () => {
    const r = build("Atlas,Beige,Wool,,160,230,AT-1,1,", "Atlas,Beige,Jute,,200,300,AT-1,1,");
    expect(r.rugs[0].errors.join(" ")).toMatch(/Material is “Jute” but row 2 says “Wool”/);
    expect(r.rugs[0].errors.join(" ")).toMatch(/AT-1 is also on row 2/);
  });

  it("refuses files without the required columns or with orphan rows", () => {
    expect(buildRugImport(parseCsv("Name,Colour\nAtlas,Beige")).fileErrors.join(" ")).toMatch(/Width \(cm\).*Length \(cm\).*Product code/);
    expect(build(",,,,160,230,X-1,1,").fileErrors[0]).toMatch(/Row 2: no rug name/);
    expect(buildRugImport([]).fileErrors).toEqual(["The file is empty."]);
  });

  it("skips blank rows and reports unknown columns", () => {
    const r = buildRugImport(parseCsv("Rug name,Width,Length,Code,Supplier notes\n\nAtlas,160,230,A-1,call Bob\n,,,,\n"));
    expect(r.ignoredColumns).toEqual(["Supplier notes"]);
    expect(r.rugs).toHaveLength(1);
    expect(r.rugs[0].sizes[0].row).toBe(3);
  });
});
