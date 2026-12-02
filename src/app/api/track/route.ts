import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

const ALLOWED = new Set([
  "phone_tap",
  "directions_click",
  "email_click",
  "shortlist_add",
  "finder_save_all",
  "quote_submit",
]);

/** First-party, cookie-free conversion events. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { type?: string; label?: string; path?: string };
    if (!body.type || !ALLOWED.has(body.type)) return new NextResponse(null, { status: 204 });
    await db.analyticsEvent.create({
      data: { type: body.type, label: body.label?.slice(0, 80), path: body.path?.slice(0, 200) },
    });
  } catch {
    /* ignore malformed beacons */
  }
  return new NextResponse(null, { status: 204 });
}
