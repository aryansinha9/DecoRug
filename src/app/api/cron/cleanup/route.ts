import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { deleteObject } from "@/lib/storage";

/**
 * Daily housekeeping (schedule with Vercel Cron or any scheduler):
 * removes abandoned customer uploads and expired staff sessions.
 * Call with header: Authorization: Bearer $CRON_SECRET
 */
export async function GET(req: NextRequest) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const cutoff = new Date(Date.now() - 2 * 86_400_000);
  const orphans = await db.upload.findMany({ where: { enquiryId: null, createdAt: { lt: cutoff } }, take: 500 });
  for (const u of orphans) await deleteObject(u.storageKey, "private");
  const uploads = await db.upload.deleteMany({ where: { id: { in: orphans.map((o) => o.id) } } });
  const sessions = await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  return NextResponse.json({ uploadsRemoved: uploads.count, sessionsRemoved: sessions.count });
}
