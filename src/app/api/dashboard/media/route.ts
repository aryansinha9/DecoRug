import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { MEDIA_MAX_BYTES, MEDIA_TYPES, newKey, publicUrl, putObject } from "@/lib/storage";

/**
 * Staff media upload (product photos, documents, hero images). Images are
 * resized in the browser first, so requests stay small.
 *   purpose=product-image&productId=…  → creates ProductImage rows
 *   purpose=product-document&productId=…&title=… → creates ProductDocument
 *   purpose=general → returns { url } for guides, types, gallery
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  const purpose = req.nextUrl.searchParams.get("purpose") ?? "general";
  const productId = req.nextUrl.searchParams.get("productId");
  const needed = purpose === "general" ? "content.edit" : "products.edit";
  if (!can(user.role, needed) && !(purpose === "general" && can(user.role, "products.edit"))) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File).slice(0, 20);
  if (!files.length) return NextResponse.json({ error: "No file" }, { status: 400 });

  const results: { url: string; key: string; id?: string }[] = [];
  for (const file of files) {
    const ext = MEDIA_TYPES[file.type];
    if (!ext) return NextResponse.json({ error: `${file.name}: unsupported file type` }, { status: 415 });
    if (file.size > MEDIA_MAX_BYTES) return NextResponse.json({ error: `${file.name}: file too large` }, { status: 413 });
    if (purpose === "product-image" && ext === "pdf") return NextResponse.json({ error: "Photos must be images" }, { status: 415 });
    const key = newKey(purpose === "general" ? "content" : `products/${productId}`, ext);
    await putObject(key, Buffer.from(await file.arrayBuffer()), file.type, "public");
    const url = publicUrl(key);

    if (purpose === "product-image" && productId) {
      const count = await db.productImage.count({ where: { productId } });
      const product = await db.product.findUniqueOrThrow({ where: { id: productId }, select: { name: true } });
      const img = await db.productImage.create({ data: { productId, url, storageKey: key, alt: product.name, sortOrder: count } });
      results.push({ url, key, id: img.id });
    } else if (purpose === "product-document" && productId) {
      const title = (req.nextUrl.searchParams.get("title") || file.name).slice(0, 120);
      const doc = await db.productDocument.create({ data: { productId, title, url, storageKey: key } });
      results.push({ url, key, id: doc.id });
    } else {
      results.push({ url, key });
    }
  }
  if (productId) {
    await audit({ userId: user.id, action: `product.${purpose}`, entityType: "Product", entityId: productId, summary: `Uploaded ${results.length} ${purpose === "product-document" ? "document" : "photo"}(s)` });
  }
  return NextResponse.json({ files: results });
}
