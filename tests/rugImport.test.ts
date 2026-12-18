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

  it("blocks only real problems, and notes words it couldn't place", () => {
    const [rug] = build("Atlas,Beige; Zebra,Silk,Living room,abc,230,,x,1,000.5.5").rugs;
    expect(importable(rug)).toBe(false);
    expect(rug.errors.join(" ")).toMatch(/Row 2: width “abc”.*no product code.*stock “x”/);
    expect(rug.errors.join(" ")).not.toMatch(/Zebra|Silk/);
    expect(rug.notes.join(" ")).toMatch(/Colours “Zebra” isn't recognised/);
    expect(rug.notes.join(" ")).toMatch(/Material “Silk” isn't recognised/);
    expect(rug).toMatchObject({ colours: ["beige"], material: null });
  });

  it("reads supplier colours, fibres and pile heights", () => {
    const r = buildRugImport(
      parseCsv(
        [
          "Rug name,Colours,Material,Pile,Rooms,Style,Width (cm),Length (cm),Product code",
          "Mughal Ivory,Ivory,Wool; Nylon,,Lounge; Entry,Oriental,160,230,MUG160IVO",
          "Simplicity Mink,Mink; Cream,Polypropylene,,,,160,230,DL3A0225A_HSA56_160X0230 R",
          "Simplicity Blues,Light blue; Dark blue,Polypropylene; Polyester,,,,160,230,DL3-B",
          "Dawn Rust,Rust; Charcoal; Duck egg blue,80% wool / 20% cotton,11 mm,,,160,230,DAW-R",
          "Eclipse 63379 Botanica,,Polypropylene,25mm,,Shaggy,160,230,",
        ].join("\n"),
      ),
    );
    expect(r.rugs.every(importable)).toBe(true);
    const [mughal, mink, blues, dawn, eclipse] = r.rugs;
    expect(mughal).toMatchObject({ colours: ["cream"], material: "blend", rooms: ["living", "hallway"], styles: ["traditional"] });
    expect(mink).toMatchObject({ colours: ["brown", "cream"], material: "synthetic" });
    expect(mink.sizes[0].sku).toBe("DL3A0225A_HSA56_160X0230 R");
    expect(blues).toMatchObject({ colours: ["blue"], material: "synthetic" });
    expect(dawn).toMatchObject({ colours: ["orange", "grey", "blue"], material: "blend", pileHeight: "MEDIUM" });
    expect(eclipse).toMatchObject({ pileHeight: "HIGH", styles: ["textured"] });
    expect(eclipse.sizes[0]).toMatchObject({ sku: "ECLIPSE-63379-BOTANICA-160X230", generatedCode: true });
    expect(mink.notes.join(" ")).toMatch(/Colours “Mink; Cream” read as Brown, Cream/);
    expect(dawn.notes.join(" ")).toMatch(/Pile “11 mm” read as Medium pile/);
    expect(eclipse.notes.join(" ")).toMatch(/no product code, so it was given ECLIPSE-63379-BOTANICA-160X230/);
  });

  it("catches duplicate codes and two different rugs sharing a name", () => {
    const r = build("Atlas,Beige,Wool,,160,230,AT-1,1,", "Atlas,Beige,Jute,,200,300,AT-1,1,");
    expect(r.rugs[0].errors.join(" ")).toMatch(/Material is “Jute” but row 2 says “Wool”/);
    expect(r.rugs[0].errors.join(" ")).toMatch(/AT-1 is also on row 2/);
  });

  it("refuses files without the required columns or with orphan rows", () => {
    expect(buildRugImport(parseCsv("Name,Colour\nAtlas,Beige")).fileErrors.join(" ")).toMatch(/Width \(cm\).*Length \(cm\)/);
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
