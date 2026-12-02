import { NextResponse, type NextRequest } from "next/server";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { privateDownloadUrl, readLocalObject } from "@/lib/storage";

/** Customer uploads are private: only signed-in staff who manage enquiries can open them. */
export async function GET(req: NextRequest, ctx: RouteContext<"/dashboard/files/[id]">) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "enquiries.manage")) return new NextResponse("Not found", { status: 404 });
  const { id } = await ctx.params;
  const upload = await db.upload.findUnique({ where: { id } });
  if (!upload || !upload.enquiryId) return new NextResponse("Not found", { status: 404 });

  if (env.storageDriver === "supabase") {
    return NextResponse.redirect(await privateDownloadUrl(upload.storageKey, upload.id));
  }
  const obj = await readLocalObject(upload.storageKey, "private");
  if (!obj) return new NextResponse("File missing", { status: 404 });
  const inline = req.nextUrl.searchParams.get("raw") === "1" || upload.mimeType.startsWith("image/") || upload.mimeType === "application/pdf";
  return new NextResponse(new Uint8Array(obj.data), {
    headers: {
      "Content-Type": upload.mimeType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${upload.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
