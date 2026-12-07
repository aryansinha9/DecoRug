import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

/**
 * File storage with two drivers:
 *  - local:    files on disk under ./storage (development, single-server hosting)
 *  - supabase: Supabase Storage via its REST API (production on Vercel)
 *
 * "public" objects are product photos and other site media; "private" objects
 * are customer uploads (plans, room photos) that only signed-in staff can open.
 */

export type Visibility = "public" | "private";

const LOCAL_ROOT = path.join(process.cwd(), "storage");

export const CUSTOMER_UPLOAD_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};
export const CUSTOMER_UPLOAD_MAX_BYTES = 15 * 1024 * 1024;
export const MEDIA_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
};
export const MEDIA_MAX_BYTES = 12 * 1024 * 1024;

export function newKey(prefix: string, ext: string) {
  const d = new Date();
  const stamp = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${prefix}/${stamp}/${randomBytes(12).toString("base64url")}.${ext}`;
}

function safeLocalPath(visibility: Visibility, key: string) {
  const base = path.join(LOCAL_ROOT, visibility);
  const full = path.normalize(path.join(base, key));
  if (!full.startsWith(base + path.sep)) throw new Error("Invalid storage key");
  return full;
}

function supabase() {
  const url = env.supabaseUrl;
  const key = env.supabaseServiceKey;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for STORAGE_DRIVER=supabase");
  return { url: url.replace(/\/$/, ""), key };
}

/**
 * Works with both kinds of Supabase server key: the new secret key (sb_secret_…),
 * which goes only in the `apikey` header, and the legacy service_role JWT, which
 * also goes in `Authorization`.
 */
function authHeaders(key: string): Record<string, string> {
  return key.startsWith("sb_") ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}

const bucketFor = (v: Visibility) => (v === "public" ? env.publicBucket : env.privateBucket);

export async function putObject(key: string, body: Buffer, contentType: string, visibility: Visibility) {
  if (env.storageDriver === "supabase") {
    const { url, key: sk } = supabase();
    const res = await fetch(`${url}/storage/v1/object/${bucketFor(visibility)}/${key}`, {
      method: "POST",
      headers: { ...authHeaders(sk), "Content-Type": contentType, "x-upsert": "true" },
      body: new Uint8Array(body),
    });
    if (!res.ok) throw new Error(`Storage upload failed (${res.status}): ${await res.text()}`);
    return;
  }
  const file = safeLocalPath(visibility, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  await writeFile(file + ".meta", JSON.stringify({ contentType }));
}

export function publicUrl(key: string) {
  if (env.storageDriver === "supabase") {
    const { url } = supabase();
    return `${url}/storage/v1/object/public/${env.publicBucket}/${key}`;
  }
  return `/media/${key}`;
}

export async function deleteObject(key: string, visibility: Visibility) {
  try {
    if (env.storageDriver === "supabase") {
      const { url, key: sk } = supabase();
      await fetch(`${url}/storage/v1/object/${bucketFor(visibility)}`, {
        method: "DELETE",
        headers: { ...authHeaders(sk), "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [key] }),
      });
      return;
    }
    const file = safeLocalPath(visibility, key);
    await rm(file, { force: true });
    await rm(file + ".meta", { force: true });
  } catch (err) {
    console.error("[storage] delete failed", key, err);
  }
}

/** Read a local object (local driver only). */
export async function readLocalObject(key: string, visibility: Visibility) {
  const file = safeLocalPath(visibility, key);
  try {
    const [data, metaRaw, info] = await Promise.all([
      readFile(file),
      readFile(file + ".meta", "utf8").catch(() => "{}"),
      stat(file),
    ]);
    const meta = JSON.parse(metaRaw) as { contentType?: string };
    return { data, contentType: meta.contentType ?? "application/octet-stream", size: info.size };
  } catch {
    return null;
  }
}

/** A short-lived URL staff can use to open a private file. */
export async function privateDownloadUrl(key: string, uploadId: string): Promise<string> {
  if (env.storageDriver === "supabase") {
    const { url, key: sk } = supabase();
    const res = await fetch(`${url}/storage/v1/object/sign/${env.privateBucket}/${key}`, {
      method: "POST",
      headers: { ...authHeaders(sk), "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 300 }),
    });
    if (!res.ok) throw new Error(`Could not sign download (${res.status})`);
    const { signedURL } = (await res.json()) as { signedURL: string };
    return `${url}/storage/v1${signedURL}`;
  }
  return `/dashboard/files/${uploadId}?raw=1`;
}

// ── Direct customer uploads ────────────────────────────────────────────────

function uploadSignature(uploadId: string, expires: number) {
  return createHmac("sha256", env.authSecret).update(`upload:${uploadId}:${expires}`).digest("base64url");
}

export function verifyUploadSignature(uploadId: string, expires: string | null, sig: string | null) {
  if (!expires || !sig) return false;
  const exp = Number(expires);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const a = Buffer.from(uploadSignature(uploadId, exp));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Where the browser should PUT the file. */
export async function createUploadTarget(uploadId: string, key: string) {
  if (env.storageDriver === "supabase") {
    const { url, key: sk } = supabase();
    const res = await fetch(`${url}/storage/v1/object/upload/sign/${env.privateBucket}/${key}`, {
      method: "POST",
      headers: { ...authHeaders(sk), "Content-Type": "application/json" },
      body: "{}",
    });
    if (!res.ok) throw new Error(`Could not create upload URL (${res.status})`);
    const { url: signed } = (await res.json()) as { url: string };
    return { uploadUrl: `${url}/storage/v1${signed}`, direct: true };
  }
  const expires = Date.now() + 15 * 60 * 1000;
  return {
    uploadUrl: `/api/uploads/${uploadId}?expires=${expires}&sig=${uploadSignature(uploadId, expires)}`,
    direct: false,
  };
}
