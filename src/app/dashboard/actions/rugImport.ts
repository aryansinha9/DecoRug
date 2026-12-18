"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { can } from "@/lib/auth/permissions";
import { buildRugImport, decodeSpreadsheet, importable, parseCsv, type ImportedRug } from "@/lib/catalogue/rugImport";
import { RESERVED_RUG_SLUGS } from "@/lib/constants";
import { db } from "@/lib/db";
import { guarded, UserError, type ActionState } from "@/lib/dashboard/action";
import { slugify } from "@/lib/format";

const MAX_FILE_BYTES = 1_000_000;

export type PreviewRug = {
  row: number;
  name: string;
  sizes: { label: string; sku: string; stock: number; price: number | null }[];
  status: "ready" | "exists" | "error";
  errors: string[];
  notes: string[];
};

export type RugImportState = ActionState & {
  stage?: "preview" | "done";
  csv?: string;
  fileName?: string;
  fileErrors?: string[];
  ignoredColumns?: string[];
  rugs?: PreviewRug[];
  created?: { id: string; name: string }[];
};

type Analysis = {
  fileErrors: string[];
  ignoredColumns: string[];
  rugs: (ImportedRug & { status: PreviewRug["status"] })[];
};

/** Parse and check the file, including against what's already in the dashboard. Writes nothing. */
async function analyse(csv: string): Promise<Analysis> {
  const { rugs, fileErrors, ignoredColumns } = buildRugImport(parseCsv(csv));
  if (fileErrors.length) return { fileErrors, ignoredColumns, rugs: [] };

  const [existingRugs, takenCodes] = await Promise.all([
    db.product.findMany({ where: { category: "RUG" }, select: { name: true } }),
    db.productVariant.findMany({
      where: { sku: { in: rugs.flatMap((r) => r.sizes.map((s) => s.sku)) } },
      select: { sku: true, product: { select: { name: true } } },
    }),
  ]);
  const existingNames = new Set(existingRugs.map((r) => r.name.trim().toLowerCase()));
  const codeOwner = new Map(takenCodes.map((v) => [v.sku, v.product.name]));

  return {
    fileErrors,
    ignoredColumns,
    rugs: rugs.map((rug) => {
      // Already imported (or added by hand): skip it, so the same file can be re-run safely.
      if (existingNames.has(rug.name.toLowerCase())) return { ...rug, status: "exists" as const };
      const clashes = rug.sizes.filter((s) => codeOwner.has(s.sku)).map((s) => `Row ${s.row}: product code ${s.sku} is already used by “${codeOwner.get(s.sku)}”.`);
      const errors = [...rug.errors, ...clashes];
      return { ...rug, errors, status: importable({ ...rug, errors }) ? ("ready" as const) : ("error" as const) };
    }),
  };
}

function toPreview(a: Analysis): Pick<RugImportState, "fileErrors" | "ignoredColumns" | "rugs"> {
  return {
    fileErrors: a.fileErrors,
    ignoredColumns: a.ignoredColumns,
    rugs: a.rugs.map((r) => ({
      row: r.row,
      name: r.name,
      status: r.status,
      errors: r.errors.length || r.sizes.length ? r.errors : [`Row ${r.row}: no usable sizes.`],
      notes: r.status === "exists" ? [] : r.notes,
      sizes: r.sizes.map((s) => ({ label: `${s.widthCm} × ${s.lengthCm} cm`, sku: s.sku, stock: s.stock, price: s.priceCents })),
    })),
  };
}

/** Step 1: read the uploaded file and show what would happen. */
export async function previewRugImport(_: RugImportState, fd: FormData): Promise<RugImportState> {
  const result = await guarded("products.edit", async () => {
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("Choose a CSV file first.");
    if (file.size > MAX_FILE_BYTES) throw new UserError("That file is over 1 MB. Split it into smaller files.");
    if (/\.(xlsx|xls|numbers)$/i.test(file.name)) {
      throw new UserError("That's a spreadsheet file, not a CSV. In Excel use File → Save As → CSV UTF-8; in Google Sheets use File → Download → CSV; in Numbers use File → Export To → CSV.");
    }
    const csv = decodeSpreadsheet(new Uint8Array(await file.arrayBuffer()));
    const analysis = await analyse(csv);
    const state: RugImportState = { ok: true, stage: "preview", csv, fileName: file.name, message: undefined, ...toPreview(analysis) };
    return state;
  });
  return result as RugImportState;
}

function freeSlug(name: string, taken: Set<string>) {
  let base = slugify(name) || "rug";
  if (RESERVED_RUG_SLUGS.has(base)) base = `${base}-rug`;
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  taken.add(slug);
  return slug;
}

/** Step 2: import every rug that passed the checks, as drafts, in one go. */
export async function runRugImport(_: RugImportState, fd: FormData): Promise<RugImportState> {
  const result = await guarded("products.edit", async (user) => {
    const csv = String(fd.get("csv") ?? "");
    if (!csv) throw new UserError("Upload the file again.");
    // Check again: the dashboard may have changed since the preview.
    const analysis = await analyse(csv);
    const ready = analysis.rugs.filter((r) => r.status === "ready");
    if (analysis.fileErrors.length || !ready.length) {
      const state: RugImportState = { ok: false, stage: "preview", csv, message: "Nothing to import. Check the problems below.", ...toPreview(analysis) };
      return state;
    }
    if (!can(user.role, "prices.edit") && ready.some((r) => r.sizes.some((s) => s.priceCents != null))) {
      throw new UserError("You don't have permission to set prices. Clear the Price column and try again.");
    }

    let created: { id: string; name: string }[] = [];
    try {
      created = await db.$transaction(
        async (tx) => {
          const taken = new Set((await tx.product.findMany({ where: { category: "RUG" }, select: { slug: true } })).map((p) => p.slug));
          const withSlugs = ready.map((r) => ({ rug: r, slug: freeSlug(r.name, taken) }));
          const products = await tx.product.createManyAndReturn({
            data: withSlugs.map(({ rug, slug }) => ({
              category: "RUG" as const,
              status: "DRAFT" as const,
              slug,
              name: rug.name,
              brand: rug.brand,
              range: rug.range,
              description: rug.description,
              styles: rug.styles,
              colours: rug.colours,
              rooms: rug.rooms,
              lifestyle: rug.lifestyle,
              material: rug.material,
              construction: rug.construction,
              origin: rug.origin,
              care: rug.care,
              pileHeight: rug.pileHeight,
              shape: rug.shape,
              tone: rug.tone,
              patterned: rug.patterned,
              naturalLook: rug.naturalLook,
            })),
            select: { id: true, slug: true, name: true },
          });
          const idBySlug = new Map(products.map((p) => [p.slug, p.id]));
          const variants = await tx.productVariant.createManyAndReturn({
            data: withSlugs.flatMap(({ rug, slug }) =>
              rug.sizes.map((s, i) => ({
                productId: idBySlug.get(slug)!,
                sku: s.sku,
                widthCm: s.widthCm,
                lengthCm: s.lengthCm,
                stock: s.stock,
                priceCents: s.priceCents,
                madeToOrder: s.madeToOrder,
                label: s.label,
                sortOrder: i,
              })),
            ),
            select: { id: true, stock: true },
          });
          // Opening stock counts as a movement so each size's history starts complete.
          await tx.stockMovement.createMany({
            data: variants.map((v) => ({ variantId: v.id, oldQty: 0, newQty: v.stock, reason: "DELIVERY_RECEIVED" as const, note: "Opening stock (spreadsheet import)", userId: user.id })),
          });
          await tx.auditLog.createMany({
            data: products.map((p) => ({ userId: user.id, action: "product.import", entityType: "Product", entityId: p.id, summary: `Imported rug “${p.name}” (draft) from a spreadsheet` })),
          });
          return products.map((p) => ({ id: p.id, name: p.name }));
        },
        { timeout: 60_000, maxWait: 15_000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new UserError("A product code was used by someone else while importing, so nothing was imported. Check the file again.");
      }
      throw error;
    }

    revalidatePath("/", "layout");
    created.sort((a, b) => a.name.localeCompare(b.name));
    const sizes = ready.reduce((n, r) => n + r.sizes.length, 0);
    const state: RugImportState = {
      ok: true,
      stage: "done",
      created,
      message: `Imported ${created.length} ${created.length === 1 ? "rug" : "rugs"} (${sizes} ${sizes === 1 ? "size" : "sizes"}) as drafts.`,
    };
    return state;
  });
  return result as RugImportState;
}
