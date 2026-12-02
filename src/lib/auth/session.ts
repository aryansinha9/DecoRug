import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, type Permission } from "./permissions";

export const SESSION_COOKIE = "dch_session";
const SESSION_DAYS = 14;
const TOUCH_AFTER_MS = 60 * 60 * 1000; // refresh lastSeen/expiry at most hourly

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const h = await headers();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({
    data: {
      id: hashToken(token),
      userId,
      expiresAt,
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
    },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

export type StaffUser = { id: string; name: string; email: string; role: "OWNER" | "SALES" | "CONTENT" };

/** The signed-in staff member, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<StaffUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true, role: true, active: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.active) return null;

  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_AFTER_MS) {
    await db.session.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date(), expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000) },
    });
  }
  const { id, name, email, role } = session.user;
  return { id, name, email, role };
});

/** For dashboard pages and actions: redirects to login when signed out. */
export async function requireUser(permission?: Permission): Promise<StaffUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/dashboard/login");
  // Pages: send staff without access back to Today with a notice.
  // (Server actions use guarded(), which returns an error message instead.)
  if (permission && !can(user.role, permission)) redirect("/dashboard?denied=1");
  return user;
}

export class ForbiddenError extends Error {
  constructor(permission: string) {
    super(`You don't have permission to do that (${permission}).`);
    this.name = "ForbiddenError";
  }
}
