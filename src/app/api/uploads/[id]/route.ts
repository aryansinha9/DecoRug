import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { clientIpHash } from "@/lib/spam";
import { putObject, verifyUploadSignature } from "@/lib/storage";

/**
 * Step 2 (local storage driver): receive the file body via a signed URL.
 * With the Supabase driver the browser PUTs to Supabase instead, then calls
 * POST here to mark the upload complete.
 */
export async function PUT(req: NextRequest, ctx: RouteContext<"/api/uploads/[id]">) {
  const { id } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  if (!verifyUploadSignature(id, sp.get("expires"), sp.get("sig"))) {
    return NextResponse.json({ error: "Upload link expired." }, { status: 403 });
  }
  const upload = await db.upload.findUnique({ where: { id } });
  if (!upload || upload.completed) return NextResponse.json({ error: "Unknown upload." }, { status: 404 });

  const data = Buffer.from(await req.arrayBuffer());
  if (data.length === 0 || data.length > upload.size + 1024) {
    return NextResponse.json({ error: "File size didn't match." }, { status: 400 });
  }
  await putObject(upload.storageKey, data, upload.mimeType, "private");
  await db.upload.update({ where: { id }, data: { completed: true, size: data.length } });
  return NextResponse.json({ ok: true });
}

export async function POST(_req: NextRequest, ctx: RouteContext<"/api/uploads/[id]">) {
  if (env.storageDriver !== "supabase") return NextResponse.json({ error: "Not supported." }, { status: 400 });
  const { id } = await ctx.params;
  const ipHash = await clientIpHash();
  const updated = await db.upload.updateMany({ where: { id, ipHash, completed: false }, data: { completed: true } });
  return NextResponse.json({ ok: updated.count === 1 });
}
