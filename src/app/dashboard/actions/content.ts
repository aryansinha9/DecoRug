"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FaqTopic, GuideSection, ProductCategory } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { formBool, formInt, formList, formOptional, formString, guarded, UserError, type ActionState } from "@/lib/dashboard/action";
import { slugify } from "@/lib/format";

/**
 * Guides, FAQs, policy pages, reviews, gallery, collections and product
 * types. These also feed the phase-3 assistant, so they're written once here.
 */

const refresh = () => revalidatePath("/", "layout");
const req = (fd: FormData, key: string, label: string) => {
  const v = formString(fd, key);
  if (!v) throw new UserError(`${label} is required.`, { [key]: "Required" });
  return v;
};

async function slugFor(model: "guide" | "page" | "collection", wanted: string, excludeId?: string) {
  const base = slugify(wanted) || "page";
  let slug = base;
  for (let n = 2; ; n++) {
    const where = { slug, ...(excludeId && { id: { not: excludeId } }) };
    const clash =
      model === "guide" ? await db.guide.findFirst({ where }) : model === "page" ? await db.page.findFirst({ where }) : await db.collection.findFirst({ where });
    if (!clash) return slug;
    slug = `${base}-${n}`;
  }
}

/** Shared create-or-update flow: id "new" creates, then redirects to the editor. */
async function save(kind: string, id: string, run: (userId: string) => Promise<{ id: string; label: string }>, listPath: string): Promise<ActionState> {
  let created: string | null = null;
  const result = await guarded("content.edit", async (user) => {
    const r = await run(user.id);
    await audit({ userId: user.id, action: `${kind}.${id === "new" ? "create" : "update"}`, entityType: kind, entityId: r.id, summary: `${id === "new" ? "Created" : "Updated"} ${kind} “${r.label}”` });
    if (id === "new") created = r.id;
    refresh();
  });
  if (result.ok && created) redirect(`${listPath}/${created}?saved=1`);
  return result;
}

async function remove(kind: string, run: () => Promise<string>, listPath: string): Promise<ActionState> {
  const result = await guarded("content.edit", async (user) => {
    const label = await run();
    await audit({ userId: user.id, action: `${kind}.delete`, entityType: kind, summary: `Deleted ${kind} “${label}”` });
    refresh();
  });
  if (result.ok) redirect(listPath);
  return result;
}

// ── Guides ──────────────────────────────────────────────────────────────────

export async function saveGuide(id: string, _: ActionState, fd: FormData) {
  return save(
    "Guide",
    id,
    async () => {
      const title = req(fd, "title", "Title");
      const data = {
        title,
        slug: await slugFor("guide", formString(fd, "slug") || title, id === "new" ? undefined : id),
        section: formString(fd, "section") as GuideSection,
        summary: formOptional(fd, "summary"),
        body: req(fd, "body", "Body"),
        heroImageUrl: formOptional(fd, "heroImageUrl"),
        published: formBool(fd, "published"),
        sortOrder: formInt(fd, "sortOrder"),
        seoTitle: formOptional(fd, "seoTitle"),
        seoDescription: formOptional(fd, "seoDescription"),
      };
      const g = id === "new" ? await db.guide.create({ data }) : await db.guide.update({ where: { id }, data });
      return { id: g.id, label: g.title };
    },
    "/dashboard/content/guides",
  );
}
export async function deleteGuide(id: string) {
  return remove("Guide", async () => (await db.guide.delete({ where: { id } })).title, "/dashboard/content/guides");
}

// ── FAQs ────────────────────────────────────────────────────────────────────

export async function saveFaq(id: string, _: ActionState, fd: FormData) {
  return save(
    "FAQ",
    id,
    async () => {
      const data = {
        question: req(fd, "question", "Question"),
        answer: req(fd, "answer", "Answer"),
        topic: formString(fd, "topic") as FaqTopic,
        typeId: formOptional(fd, "typeId"),
        productId: formOptional(fd, "productId"),
        showOnHome: formBool(fd, "showOnHome"),
        published: formBool(fd, "published"),
        sortOrder: formInt(fd, "sortOrder"),
      };
      const f = id === "new" ? await db.faq.create({ data }) : await db.faq.update({ where: { id }, data });
      return { id: f.id, label: f.question };
    },
    "/dashboard/content/faqs",
  );
}
export async function deleteFaq(id: string) {
  return remove("FAQ", async () => (await db.faq.delete({ where: { id } })).question, "/dashboard/content/faqs");
}

// ── Pages (policies) ─────────────────────────────────────────────────────────

export async function savePage(id: string, _: ActionState, fd: FormData) {
  return save(
    "Page",
    id,
    async () => {
      const title = req(fd, "title", "Title");
      const data = {
        title,
        slug: await slugFor("page", formString(fd, "slug") || title, id === "new" ? undefined : id),
        body: req(fd, "body", "Body"),
        published: formBool(fd, "published"),
        seoDescription: formOptional(fd, "seoDescription"),
      };
      const p = id === "new" ? await db.page.create({ data }) : await db.page.update({ where: { id }, data });
      return { id: p.id, label: p.title };
    },
    "/dashboard/content/pages",
  );
}
export async function deletePage(id: string) {
  return remove("Page", async () => (await db.page.delete({ where: { id } })).title, "/dashboard/content/pages");
}

// ── Reviews (real ones only) ────────────────────────────────────────────────

export async function saveReview(id: string, _: ActionState, fd: FormData) {
  return save(
    "Review",
    id,
    async () => {
      const rating = formInt(fd, "rating", 5);
      if (rating < 1 || rating > 5) throw new UserError("Rating must be 1–5.", { rating: "1–5" });
      const date = formString(fd, "reviewedAt");
      const data = {
        author: req(fd, "author", "Author"),
        body: req(fd, "body", "Review text"),
        rating,
        source: formString(fd, "source") || "Google",
        sourceUrl: formOptional(fd, "sourceUrl"),
        reviewedAt: date ? new Date(date) : null,
        published: formBool(fd, "published"),
        sortOrder: formInt(fd, "sortOrder"),
      };
      const r = id === "new" ? await db.review.create({ data }) : await db.review.update({ where: { id }, data });
      return { id: r.id, label: r.author };
    },
    "/dashboard/content/reviews",
  );
}
export async function deleteReview(id: string) {
  return remove("Review", async () => (await db.review.delete({ where: { id } })).author, "/dashboard/content/reviews");
}

// ── Gallery ─────────────────────────────────────────────────────────────────

export async function saveGalleryProject(id: string, _: ActionState, fd: FormData) {
  return save(
    "Gallery project",
    id,
    async () => {
      const urls = formList(fd, "imageUrl");
      const alts = fd.getAll("imageAlt").map(String);
      const data = {
        title: req(fd, "title", "Title"),
        category: formString(fd, "category") as ProductCategory,
        suburb: formOptional(fd, "suburb"),
        description: formOptional(fd, "description"),
        images: urls.map((url, i) => ({ url, alt: alts[i] || "" })),
        productIds: formList(fd, "productIds"),
        published: formBool(fd, "published"),
        sortOrder: formInt(fd, "sortOrder"),
      };
      const g = id === "new" ? await db.galleryProject.create({ data }) : await db.galleryProject.update({ where: { id }, data });
      return { id: g.id, label: g.title };
    },
    "/dashboard/content/gallery",
  );
}
export async function deleteGalleryProject(id: string) {
  return remove("Gallery project", async () => (await db.galleryProject.delete({ where: { id } })).title, "/dashboard/content/gallery");
}

// ── Rug collections (saved filter views) ───────────────────────────────────

const COLLECTION_FILTER_KEYS = ["room", "size", "colour", "style", "material", "shape", "pile", "pattern", "tone", "lifestyle"] as const;

export async function saveCollection(id: string, _: ActionState, fd: FormData) {
  return save(
    "Collection",
    id,
    async () => {
      const name = req(fd, "name", "Name");
      const filters: Record<string, string[] | boolean> = {};
      for (const k of COLLECTION_FILTER_KEYS) {
        const v = formList(fd, `filter_${k}`);
        if (v.length) filters[k] = v;
      }
      if (formBool(fd, "filter_natural")) filters.natural = true;
      if (!Object.keys(filters).length) throw new UserError("Choose at least one filter for the collection.");
      const data = {
        name,
        slug: await slugFor("collection", formString(fd, "slug") || name, id === "new" ? undefined : id),
        intro: formOptional(fd, "intro"),
        imageUrl: formOptional(fd, "imageUrl"),
        filters,
        published: formBool(fd, "published"),
        showInMenu: formBool(fd, "showInMenu"),
        sortOrder: formInt(fd, "sortOrder"),
        seoTitle: formOptional(fd, "seoTitle"),
        seoDescription: formOptional(fd, "seoDescription"),
      };
      const c = id === "new" ? await db.collection.create({ data }) : await db.collection.update({ where: { id }, data });
      return { id: c.id, label: c.name };
    },
    "/dashboard/collections",
  );
}
export async function deleteCollection(id: string) {
  return remove("Collection", async () => (await db.collection.delete({ where: { id } })).name, "/dashboard/collections");
}

// ── Flooring / carpet types (type pages) ───────────────────────────────────

export async function saveProductType(id: string, _: ActionState, fd: FormData) {
  return save(
    "Product type",
    id,
    async () => {
      const name = req(fd, "name", "Name");
      const category = formString(fd, "category") as ProductCategory;
      if (category !== "FLOORING" && category !== "CARPET") throw new UserError("Choose flooring or carpet.");
      let slug = slugify(formString(fd, "slug") || name);
      const clash = await db.productType.findFirst({ where: { category, slug, ...(id !== "new" && { id: { not: id } }) } });
      if (clash) slug = `${slug}-2`;
      const data = {
        category,
        name,
        slug,
        tagline: formOptional(fd, "tagline"),
        heroImageUrl: formOptional(fd, "heroImageUrl"),
        whatIsIt: formOptional(fd, "whatIsIt"),
        benefits: formOptional(fd, "benefits"),
        considerations: formOptional(fd, "considerations"),
        whereItSuits: formOptional(fd, "whereItSuits"),
        feelsLike: formOptional(fd, "feelsLike"),
        compareLook: formOptional(fd, "compareLook"),
        compareFeel: formOptional(fd, "compareFeel"),
        compareWater: formOptional(fd, "compareWater"),
        compareComfort: formOptional(fd, "compareComfort"),
        comparePrice: formOptional(fd, "comparePrice"),
        compareRooms: formOptional(fd, "compareRooms"),
        published: formBool(fd, "published"),
        sortOrder: formInt(fd, "sortOrder"),
        seoTitle: formOptional(fd, "seoTitle"),
        seoDescription: formOptional(fd, "seoDescription"),
      };
      const t = id === "new" ? await db.productType.create({ data }) : await db.productType.update({ where: { id }, data });
      return { id: t.id, label: t.name };
    },
    "/dashboard/catalogue/types",
  );
}
export async function deleteProductType(id: string) {
  return remove(
    "Product type",
    async () => {
      const count = await db.product.count({ where: { typeId: id } });
      if (count) throw new UserError(`${count} products use this type. Move them first, or unpublish the type instead.`);
      return (await db.productType.delete({ where: { id } })).name;
    },
    "/dashboard/catalogue/types",
  );
}
