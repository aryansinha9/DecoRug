import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Spam protection that never asks customers to solve puzzles (§10):
 *  1. A hidden honeypot field bots tend to fill in.
 *  2. A signed timestamp — submissions faster than a human could type are dropped.
 *  3. Per-IP rate limiting based on recent enquiries (IP stored only as a salted hash).
 */

export const HONEYPOT_FIELD = "company_website";
export const TOKEN_FIELD = "form_token";
const MIN_FILL_MS = 2500;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function sign(value: string) {
  return createHmac("sha256", env.authSecret).update(value).digest("base64url");
}

export function issueFormToken(now = Date.now()) {
  const ts = String(now);
  return `${ts}.${sign(ts)}`;
}

export type SpamVerdict = { ok: true } | { ok: false; reason: "honeypot" | "token" | "too-fast" | "rate-limit" };

export function checkFormToken(token: string | null | undefined, now = Date.now()): SpamVerdict {
  if (!token) return { ok: false, reason: "token" };
  const [ts, sig] = token.split(".");
  if (!ts || !sig) return { ok: false, reason: "token" };
  const expected = Buffer.from(sign(ts));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return { ok: false, reason: "token" };
  const age = now - Number(ts);
  if (!(age >= 0) || age > MAX_AGE_MS) return { ok: false, reason: "token" };
  if (age < MIN_FILL_MS) return { ok: false, reason: "too-fast" };
  return { ok: true };
}

export async function clientIpHash() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim() || "unknown";
  return createHash("sha256").update(`${env.authSecret}:${ip}`).digest("hex").slice(0, 32);
}

/** Max enquiries per IP per hour. Generous: families share connections. */
const ENQUIRIES_PER_HOUR = 8;

export async function checkSubmission(form: FormData): Promise<SpamVerdict & { ipHash: string }> {
  const ipHash = await clientIpHash();
  if (String(form.get(HONEYPOT_FIELD) ?? "").trim() !== "") return { ok: false, reason: "honeypot", ipHash };
  const token = checkFormToken(String(form.get(TOKEN_FIELD) ?? ""));
  if (!token.ok) return { ...token, ipHash };
  const recent = await db.enquiry.count({
    where: { ipHash, createdAt: { gt: new Date(Date.now() - 3_600_000) } },
  });
  if (recent >= ENQUIRIES_PER_HOUR) return { ok: false, reason: "rate-limit", ipHash };
  return { ok: true, ipHash };
}
