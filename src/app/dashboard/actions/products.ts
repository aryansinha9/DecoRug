"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdviceKind, ImageKind, PileHeight, PriceBand, Prisma, ProductCategory, ProductStatus, RugShape, StockReason } from "@prisma/client";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import { specFieldsFor } from "@/lib/catalogue/specs";
import { RESERVED_RUG_SLUGS } from "@/lib/constants";
import { db } from "@/lib/db";
import { adjustStock } from "@/lib/dashboard/stock";
import { formBool, formInt, formList, formOptional, formString, guarded, UserError, type ActionState } from "@/lib/dashboard/action";
import { parsePriceToCents, slugify } from "@/lib/format";
import { deleteObject } from "@/lib/storage";

const STATUSES: ProductStatus[] = ["DRAFT", "PUBLISHED", "HIDDEN", "DISCONTINUED"];
const ADVICE_KINDS: AdviceKind[] = ["WHERE_IT_WORKS", "CHOOSING_SIZE", "COLOUR_PAIRING", "LIVING_WITH_IT", "CARE"];

function revalidateProduct(p: { category: ProductCategory; slug: string }) {
  // Everything is rendered per request; this clears any client router cache.
  revalidatePath("/", "layout");
  void p;
}

async function uniqueSlug(category: ProductCategory, wanted: string, excludeId?: string) {
  let base = slugify(wanted) || "product";
  if (category === "RUG" && RESERVED_RUG_SLUGS.has(base)) base = `${base}-rug`;
  let slug = base;
  for (let n = 2; ; n++) {
    const clash = await db.product.findFirst({ where: { category, slug, ...(excludeId && { id: { not: excludeId } }) }, select: { id: true } });
    if (!clash) return slug;
    slug = `${base}-${n}`;
  }
}

// ── Create (guided "Adding a rug" form, also used for flooring & carpet) ──────

const newProductSchema = z.object({
  category: z.enum(["RUG", "FLOORING", "CARPET"]),
  name: z.string().trim().min(2, "Give it a name.").max(120),
});

export async function createProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  let createdId = "";
  const result = await guarded("products.edit", async (user) => {
    const { category, name } = newProductSchema.parse({ category: formString(fd, "category"), name: formString(fd, "name") });
    const slug = await uniqueSlug(category, formString(fd, "slug") || name);
    const typeId = formOptional(fd, "typeId");
    if (category !== "RUG" && !typeId) throw new UserError("Choose a type.", { typeId: "Flooring and carpet products need a type." });

    // Sizes from the guided form: rows of width/length/code/stock/price
    const widths = fd.getAll("size_width").map(String);
    const sizes = widths
      .map((w, i) => ({
        widthCm: Number(w),
        lengthCm: Number(fd.getAll("size_length")[i]),
        sku: String(fd.getAll("size_sku")[i] ?? "").trim().toUpperCase(),
        stock: Math.max(0, Number(fd.getAll("size_stock")[i]) || 0),
        priceCents: parsePriceToCents(String(fd.getAll("size_price")[i] ?? "")),
      }))
      .filter((s) => s.widthCm > 0 && s.lengthCm > 0);
    if (category === "RUG") {
      if (!sizes.length) throw new UserError("Add at least one size.", { sizes: "Add at least one size with a width and length." });
      const missing = sizes.find((s) => !s.sku);
      if (missing) throw new UserError("Every size needs a product code.", { sizes: "Every size needs its own product code." });
      const dupes = await db.productVariant.findMany({ where: { sku: { in: sizes.map((s) => s.sku) } }, select: { sku: true } });
      if (dupes.length) throw new UserError(`Code already used: ${dupes.map((d) => d.sku).join(", ")}`, { sizes: "Product codes must be unique." });
    }

    const product = await db.product.create({
      data: {
        category,
        name,
        slug,
        brand: formOptional(fd, "brand"),
        range: formOptional(fd, "range"),
        description: formOptional(fd, "description"),
        styles: formList(fd, "styles"),
        colours: formList(fd, "colours"),
        rooms: formList(fd, "rooms"),
        material: formOptional(fd, "material"),
        construction: formOptional(fd, "construction"),
        pileHeight: (formOptional(fd, "pileHeight") as PileHeight | null) ?? undefined,
        shape: (formOptional(fd, "shape") as RugShape | null) ?? undefined,
        care: formOptional(fd, "care"),
        typeId: category === "RUG" ? null : typeId,
        colourName: formOptional(fd, "colourName"),
        status: "DRAFT",
        variants: category === "RUG" ? { create: sizes.map((s, i) => ({ ...s, sortOrder: i })) } : undefined,
      },
    });
    // Opening stock counts as a movement so the history starts complete.
    if (category === "RUG") {
      const variants = await db.productVariant.findMany({ where: { productId: product.id } });
      await db.stockMovement.createMany({
        data: variants.map((v) => ({ variantId: v.id, oldQty: 0, newQty: v.stock, reason: "DELIVERY_RECEIVED" as StockReason, note: "Opening stock", userId: user.id })),
      });
    }
    await audit({ userId: user.id, action: "product.create", entityType: "Product", entityId: product.id, summary: `Created ${category.toLowerCase()} “${name}” (draft)` });
    createdId = product.id;
  });
  if (result.ok && createdId) redirect(`/dashboard/products/${createdId}?created=1`);
  return result;
}

// ── Basics & details ────────────────────────────────────────────────────────

export async function updateProduct(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("products.edit", async (user) => {
    const existing = await db.product.findUniqueOrThrow({ where: { id } });
    const name = formString(fd, "name");
    if (name.length < 2) throw new UserError("Name is required.", { name: "Give it a name." });
    const status = formString(fd, "status") as ProductStatus;
    if (!STATUSES.includes(status)) throw new UserError("Choose a status.");
    const slug = await uniqueSlug(existing.category, formString(fd, "slug") || name, id);

    if (existing.category !== "RUG" && !formOptional(fd, "typeId")) throw new UserError("Choose a type.", { typeId: "Required" });

    if (status === "PUBLISHED" && existing.category === "RUG") {
      const sizeCount = await db.productVariant.count({ where: { productId: id, active: true } });
      if (!sizeCount) throw new UserError("Add at least one active size before publishing.");
    }

    const specs: Record<string, string> = {};
    for (const f of specFieldsFor(existing.category)) {
      const v = formString(fd, `spec_${f.key}`);
      if (v) specs[f.key] = v;
    }
    const tri = (k: string) => (formString(fd, k) === "" ? null : formString(fd, k) === "true");

    const data: Prisma.ProductUpdateInput = {
      name,
      slug,
      brand: formOptional(fd, "brand"),
      range: formOptional(fd, "range"),
      description: formOptional(fd, "description"),
      status,
      featured: formBool(fd, "featured"),
      sortOrder: formInt(fd, "sortOrder"),
      styles: formList(fd, "styles"),
      colours: formList(fd, "colours"),
      rooms: formList(fd, "rooms"),
      lifestyle: formList(fd, "lifestyle"),
      material: formOptional(fd, "material"),
      construction: formOptional(fd, "construction"),
      origin: formOptional(fd, "origin"),
      care: formOptional(fd, "care"),
      seoTitle: formOptional(fd, "seoTitle"),
      seoDescription: formOptional(fd, "seoDescription"),
      publishedAt: status === "PUBLISHED" && !existing.publishedAt ? new Date() : existing.publishedAt,
    };
    if (existing.category === "RUG") {
      Object.assign(data, {
        shape: (formOptional(fd, "shape") as RugShape | null) ?? null,
        pileHeight: (formOptional(fd, "pileHeight") as PileHeight | null) ?? null,
        tone: formOptional(fd, "tone"),
        patterned: tri("patterned"),
        naturalLook: tri("naturalLook"),
      });
    } else {
      Object.assign(data, {
        type: { connect: { id: formString(fd, "typeId") } },
        colourName: formOptional(fd, "colourName"),
        bestFor: formOptional(fd, "bestFor"),
        feelsLike: formOptional(fd, "feelsLike"),
        priceBand: (formOptional(fd, "priceBand") as PriceBand | null) ?? null,
        priceFromCents: can(user.role, "prices.edit") ? parsePriceToCents(formString(fd, "priceFrom")) : existing.priceFromCents,
        priceUnit: formOptional(fd, "priceUnit"),
        sampleInStore: formBool(fd, "sampleInStore"),
        specs,
      });
    }
    const updated = await db.product.update({ where: { id }, data });
    const changes = [existing.status !== status && `status ${existing.status} → ${status}`, existing.featured !== updated.featured && (updated.featured ? "featured" : "unfeatured")].filter(Boolean);
    await audit({ userId: user.id, action: "product.update", entityType: "Product", entityId: id, summary: `Updated “${name}”${changes.length ? ` (${changes.join(", ")})` : ""}` });
    revalidateProduct(updated);
  });
}

/** Content helpers may edit only the description (§13 roles). */
export async function updateDescription(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("products.describe", async (user) => {
    const p = await db.product.update({ where: { id }, data: { description: formOptional(fd, "description") } });
    await audit({ userId: user.id, action: "product.describe", entityType: "Product", entityId: id, summary: `Edited description of “${p.name}”` });
    revalidateProduct(p);
  });
}

export async function quickStatus(id: string, status: ProductStatus) {
  return guarded("products.edit", async (user) => {
    if (!STATUSES.includes(status)) throw new UserError("Invalid status");
    const p = await db.product.update({
      where: { id },
      data: { status, ...(status === "PUBLISHED" && { publishedAt: new Date() }) },
    });
    await audit({ userId: user.id, action: "product.status", entityType: "Product", entityId: id, summary: `“${p.name}” → ${status}` });
    revalidateProduct(p);
  });
}

export async function toggleFeatured(id: string) {
  return guarded("products.edit", async (user) => {
    const p = await db.product.findUniqueOrThrow({ where: { id } });
    await db.product.update({ where: { id }, data: { featured: !p.featured } });
    await audit({ userId: user.id, action: "product.featured", entityType: "Product", entityId: id, summary: `“${p.name}” ${p.featured ? "unfeatured" : "featured"}` });
    revalidateProduct(p);
  });
}

export async function deleteProduct(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  void fd;
  const result = await guarded("products.edit", async (user) => {
    const p = await db.product.findUniqueOrThrow({ where: { id }, include: { images: true, documents: true, _count: { select: { enquiryItems: true } } } });
    if (p._count.enquiryItems > 0 || p.status === "PUBLISHED") {
      throw new UserError("This product has enquiries or is live. Mark it Discontinued or Hidden instead, so its history is kept.");
    }
    await db.product.delete({ where: { id } });
    for (const i of p.images) if (i.storageKey) await deleteObject(i.storageKey, "public");
    for (const d of p.documents) if (d.storageKey) await deleteObject(d.storageKey, "public");
    await audit({ userId: user.id, action: "product.delete", entityType: "Product", entityId: id, summary: `Deleted draft “${p.name}”` });
  });
  if (result.ok) redirect(`/dashboard/${(fd.get("category") as string) === "RUG" ? "rugs" : "catalogue"}`);
  return result;
}

// ── Sizes (rug variants) ───────────────────────────────────────────────────

const variantSchema = z.object({
  widthCm: z.coerce.number().int().min(20, "Width in cm").max(2000),
  lengthCm: z.coerce.number().int().min(20, "Length in cm").max(3000),
  sku: z.string().trim().min(2, "Product code is required").max(40).transform((v) => v.toUpperCase()),
  label: z.string().trim().max(60).optional(),
});

export async function addVariant(productId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("products.edit", async (user) => {
    const v = variantSchema.parse({ widthCm: formString(fd, "widthCm"), lengthCm: formString(fd, "lengthCm"), sku: formString(fd, "sku"), label: formString(fd, "label") || undefined });
    if (await db.productVariant.findUnique({ where: { sku: v.sku } })) throw new UserError("That code is already used.", { sku: "Already used by another size." });
    const stock = Math.max(0, formInt(fd, "stock"));
    const count = await db.productVariant.count({ where: { productId } });
    const created = await db.productVariant.create({
      data: {
        productId,
        ...v,
        label: v.label || null,
        stock,
        priceCents: can(user.role, "prices.edit") ? parsePriceToCents(formString(fd, "price")) : null,
        madeToOrder: formBool(fd, "madeToOrder"),
        sortOrder: count,
      },
    });
    await db.stockMovement.create({ data: { variantId: created.id, oldQty: 0, newQty: stock, reason: "DELIVERY_RECEIVED", note: "Opening stock", userId: user.id } });
    await audit({ userId: user.id, action: "variant.create", entityType: "Product", entityId: productId, summary: `Added size ${v.widthCm} × ${v.lengthCm} (${v.sku})` });
    revalidatePath("/", "layout");
  });
}

export async function updateVariant(variantId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("products.edit", async (user) => {
    const existing = await db.productVariant.findUniqueOrThrow({ where: { id: variantId } });
    const v = variantSchema.parse({ widthCm: formString(fd, "widthCm"), lengthCm: formString(fd, "lengthCm"), sku: formString(fd, "sku"), label: formString(fd, "label") || undefined });
    const clash = await db.productVariant.findFirst({ where: { sku: v.sku, id: { not: variantId } } });
    if (clash) throw new UserError("That code is already used.", { sku: "Already used by another size." });
    const priceCents = can(user.role, "prices.edit") ? parsePriceToCents(formString(fd, "price")) : existing.priceCents;
    await db.productVariant.update({
      where: { id: variantId },
      data: { ...v, label: v.label || null, priceCents, madeToOrder: formBool(fd, "madeToOrder"), active: formBool(fd, "active") },
    });
    const priceNote = priceCents !== existing.priceCents ? ` price ${existing.priceCents ?? "—"} → ${priceCents ?? "—"}` : "";
    await audit({ userId: user.id, action: "variant.update", entityType: "Product", entityId: existing.productId, summary: `Updated size ${v.sku}${priceNote}` });
    revalidatePath("/", "layout");
  });
}

export async function deleteVariant(variantId: string) {
  return guarded("products.edit", async (user) => {
    const v = await db.productVariant.findUniqueOrThrow({ where: { id: variantId }, include: { _count: { select: { enquiryItems: true, movements: true } } } });
    if (v._count.enquiryItems > 0 || v._count.movements > 1) {
      await db.productVariant.update({ where: { id: variantId }, data: { active: false } });
      await audit({ userId: user.id, action: "variant.deactivate", entityType: "Product", entityId: v.productId, summary: `Hid size ${v.sku} (has history)` });
      return { ok: true, message: "Size hidden (it has history, so it's kept for records)" };
    }
    await db.productVariant.delete({ where: { id: variantId } });
    await audit({ userId: user.id, action: "variant.delete", entityType: "Product", entityId: v.productId, summary: `Deleted size ${v.sku}` });
    revalidatePath("/", "layout");
  });
}

// ── Stock: one action, not a form ─────────────────────────────────────────

const REASONS: StockReason[] = ["SOLD_IN_STORE", "SOLD_ONLINE", "DELIVERY_RECEIVED", "RESERVED", "DAMAGED", "COUNT_CORRECTION", "STOCK_CHECK"];

export async function changeStock(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("stock.adjust", async (user) => {
    const variantId = formString(fd, "variantId");
    const reason = formString(fd, "reason") as StockReason;
    if (!REASONS.includes(reason)) throw new UserError("Choose a reason.");
    const mode = formString(fd, "mode");
    const amount = formInt(fd, "amount", NaN);
    if (mode !== "check" && !Number.isFinite(amount)) throw new UserError("Enter a number.");
    const { oldQty, newQty } = await adjustStock({
      variantId,
      reason: mode === "check" ? "STOCK_CHECK" : reason,
      delta: mode === "delta" ? amount : undefined,
      set: mode === "set" ? amount : undefined,
      note: formOptional(fd, "note"),
      userId: user.id,
    });
    revalidatePath("/", "layout");
    return { ok: true, message: mode === "check" ? `Checked: ${newQty} in stock` : `${oldQty} → ${newQty}` };
  });
}

// ── Advice blocks (drafted from facts, approved by staff) ────────────────────

export async function saveAdvice(productId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("products.describe", async (user) => {
    const mayApprove = can(user.role, "products.approveAdvice");
    const existing = await db.adviceBlock.findMany({ where: { productId } });
    for (const kind of ADVICE_KINDS) {
      const body = formString(fd, `advice_${kind}`);
      const prev = existing.find((a) => a.kind === kind);
      const wantsApproved = formBool(fd, `approved_${kind}`);
      if (!body) {
        if (prev) await db.adviceBlock.delete({ where: { id: prev.id } });
        continue;
      }
      const changed = !prev || prev.body !== body;
      // Editing text un-approves it unless an approver saves it approved.
      const approved = mayApprove ? wantsApproved : changed ? false : (prev?.approved ?? false);
      await db.adviceBlock.upsert({
        where: { productId_kind: { productId, kind } },
        create: { productId, kind, body, approved, approvedById: approved ? user.id : null, approvedAt: approved ? new Date() : null },
        update: {
          body,
          approved,
          ...(approved && (!prev?.approved || changed) && { approvedById: user.id, approvedAt: new Date() }),
          ...(!approved && { approvedById: null, approvedAt: null }),
        },
      });
    }
    await audit({ userId: user.id, action: "product.advice", entityType: "Product", entityId: productId, summary: "Updated advice blocks" });
    revalidatePath("/", "layout");
  });
}

// ── Photos & documents ─────────────────────────────────────────────────────

export async function updateImage(imageId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(["products.edit", "products.describe"], async () => {
    const kind = formString(fd, "kind") as ImageKind;
    await db.productImage.update({ where: { id: imageId }, data: { alt: formOptional(fd, "alt"), kind } });
    revalidatePath("/", "layout");
  });
}

export async function moveImage(imageId: string, direction: -1 | 1) {
  return guarded("products.edit", async () => {
    const img = await db.productImage.findUniqueOrThrow({ where: { id: imageId } });
    const all = await db.productImage.findMany({ where: { productId: img.productId }, orderBy: { sortOrder: "asc" } });
    const idx = all.findIndex((i) => i.id === imageId);
    const swap = all[idx + direction];
    if (!swap) return;
    const order = all.map((i) => i.id);
    [order[idx], order[idx + direction]] = [order[idx + direction], order[idx]];
    await db.$transaction(order.map((id, n) => db.productImage.update({ where: { id }, data: { sortOrder: n } })));
    revalidatePath("/", "layout");
  });
}

export async function reorderImages(productId: string, ids: string[]) {
  return guarded("products.edit", async () => {
    const owned = await db.productImage.findMany({ where: { productId }, select: { id: true } });
    const valid = ids.filter((id) => owned.some((o) => o.id === id));
    await db.$transaction(valid.map((id, n) => db.productImage.update({ where: { id }, data: { sortOrder: n } })));
    revalidatePath("/", "layout");
  });
}

export async function deleteImage(imageId: string) {
  return guarded("products.edit", async (user) => {
    const img = await db.productImage.delete({ where: { id: imageId } });
    if (img.storageKey) await deleteObject(img.storageKey, "public");
    await audit({ userId: user.id, action: "product.image.delete", entityType: "Product", entityId: img.productId, summary: "Removed a photo" });
    revalidatePath("/", "layout");
  });
}

export async function deleteDocument(docId: string) {
  return guarded("products.edit", async (user) => {
    const d = await db.productDocument.delete({ where: { id: docId } });
    if (d.storageKey) await deleteObject(d.storageKey, "public");
    await audit({ userId: user.id, action: "product.document.delete", entityType: "Product", entityId: d.productId, summary: `Removed document “${d.title}”` });
    revalidatePath("/", "layout");
  });
}
