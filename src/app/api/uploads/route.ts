import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIpHash } from "@/lib/spam";
import { createUploadTarget, CUSTOMER_UPLOAD_MAX_BYTES, CUSTOMER_UPLOAD_TYPES, newKey } from "@/lib/storage";

/**
 * Step 1 of a customer upload: register the file and get somewhere to PUT it.
 * Files go straight to storage (not through a server action), so large plans
 * and photos don't hit request-size limits.
 */
const body = z.object({
  filename: z.string().trim().min(1).max(200),
  size: z.number().int().positive(),
  type: z.string().max(100),
});

const UPLOADS_PER_HOUR = 30;

export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  const { filename, size, type } = parsed.data;

  const ext = CUSTOMER_UPLOAD_TYPES[type];
  if (!ext) return NextResponse.json({ error: "Please upload photos (JPG, PNG, HEIC, WebP) or PDF plans." }, { status: 415 });
  if (size > CUSTOMER_UPLOAD_MAX_BYTES) {
    return NextResponse.json({ error: `Files must be under ${CUSTOMER_UPLOAD_MAX_BYTES / 1024 / 1024} MB.` }, { status: 413 });
  }

  const ipHash = await clientIpHash();
  const recent = await db.upload.count({ where: { ipHash, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
  if (recent >= UPLOADS_PER_HOUR) return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });

  const upload = await db.upload.create({
    data: {
      storageKey: newKey("enquiries", ext),
      filename: filename.replace(/[^\w.\- ()]/g, "_"),
      mimeType: type,
      size,
      ipHash,
    },
  });
  try {
    const target = await createUploadTarget(upload.id, upload.storageKey);
    return NextResponse.json({ id: upload.id, uploadUrl: target.uploadUrl, direct: target.direct });
  } catch (err) {
    console.error("[uploads] could not create target", err);
    await db.upload.delete({ where: { id: upload.id } });
    return NextResponse.json({ error: "Upload is unavailable right now." }, { status: 503 });
  }
}
