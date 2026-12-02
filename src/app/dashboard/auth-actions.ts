"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

type LoginState = { error?: string };

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
// Verifying against a dummy hash keeps response times similar for unknown emails.
const DUMMY_HASH = "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

export async function login(_: LoginState, fd: FormData): Promise<LoginState> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) }).safeParse({
    email: fd.get("email"),
    password: fd.get("password"),
  });
  if (!parsed.success) return { error: "Enter your email and password." };
  const { email, password } = parsed.data;
  const generic = { error: "That email and password don't match." };

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.active) {
    await verifyPassword(password, DUMMY_HASH);
    return generic;
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { error: `Too many attempts. Try again after ${user.lockedUntil.toLocaleTimeString("en-AU", { timeStyle: "short" })}.` };
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failures = user.failedLogins + 1;
    await db.user.update({
      where: { id: user.id },
      data: {
        failedLogins: failures >= MAX_FAILURES ? 0 : failures,
        lockedUntil: failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      },
    });
    return generic;
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit({ userId: user.id, action: "auth.login", entityType: "User", entityId: user.id, summary: `${user.name} signed in` });
  const next = String(fd.get("next") ?? "");
  redirect(next.startsWith("/dashboard") && !next.startsWith("//") ? next : "/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/dashboard/login");
}

export async function changeOwnPassword(_: { ok: boolean; message?: string }, fd: FormData) {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(current, row.passwordHash))) return { ok: false, message: "Your current password is wrong.", at: Date.now() };
  const problem = passwordProblem(next);
  if (problem) return { ok: false, message: problem, at: Date.now() };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  // Sign out every other device.
  await db.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);
  await audit({ userId: user.id, action: "auth.password", entityType: "User", entityId: user.id, summary: "Changed own password" });
  return { ok: true, message: "Password changed", at: Date.now() };
}
