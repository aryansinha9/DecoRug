import "server-only";
import { ZodError } from "zod";
import { ForbiddenError, requireUser, type StaffUser } from "@/lib/auth/session";
import type { Permission } from "@/lib/auth/permissions";
import { zodErrors } from "@/lib/enquiries/schemas";

export type ActionState = { ok: boolean; message?: string; errors?: Record<string, string>; at?: number };

/**
 * Wraps a dashboard server action: checks the session and permission, and
 * turns validation / permission errors into form state instead of crashes.
 * Redirects (e.g. after create) pass straight through.
 */
export async function guarded(
  permission: Permission | Permission[],
  fn: (user: StaffUser) => Promise<ActionState | void>,
): Promise<ActionState> {
  const perms = ([] as Permission[]).concat(permission);
  const user = await requireUser();
  const { can } = await import("@/lib/auth/permissions");
  if (!perms.some((p) => can(user.role, p))) {
    return { ok: false, message: "You don't have permission to do that.", at: Date.now() };
  }
  try {
    const result = await fn(user);
    return { ok: true, message: "Saved", ...(result ?? {}), at: Date.now() };
  } catch (err) {
    if (err instanceof ZodError) return { ok: false, message: "Please check the highlighted fields.", errors: zodErrors(err), at: Date.now() };
    if (err instanceof ForbiddenError) return { ok: false, message: err.message, at: Date.now() };
    if (err instanceof UserError) return { ok: false, message: err.message, errors: err.errors, at: Date.now() };
    // Let Next.js redirect()/notFound() propagate.
    if (err && typeof err === "object" && "digest" in err) throw err;
    console.error("[dashboard action]", err);
    return { ok: false, message: "Something went wrong. Please try again.", at: Date.now() };
  }
}

/** An error message safe to show staff. */
export class UserError extends Error {
  constructor(
    message: string,
    public errors?: Record<string, string>,
  ) {
    super(message);
  }
}

export const formString = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};
export const formOptional = (fd: FormData, key: string) => formString(fd, key) || null;
export const formList = (fd: FormData, key: string) =>
  fd
    .getAll(key)
    .map((v) => String(v).trim())
    .filter(Boolean);
export const formBool = (fd: FormData, key: string) => fd.get(key) === "on" || fd.get(key) === "true" || fd.get(key) === "1";
export const formInt = (fd: FormData, key: string, fallback = 0) => {
  const n = Number(formString(fd, key));
  return Number.isFinite(n) ? Math.round(n) : fallback;
};
