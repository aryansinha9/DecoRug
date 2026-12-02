import { NextResponse, type NextRequest } from "next/server";
import { readLocalObject } from "@/lib/storage";

/** Serves public media (product photos etc.) when using the local storage driver. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/media/[...key]">) {
  const { key } = await ctx.params;
  const obj = await readLocalObject(key.join("/"), "public");
  if (!obj) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(obj.data), {
    headers: {
      "Content-Type": obj.contentType,
      "Content-Length": String(obj.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
