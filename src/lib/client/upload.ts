"use client";

/**
 * Shrink large photos in the browser before uploading (phone photos are often
 * 5–12 MB). PDFs and formats the browser can't decode (e.g. HEIC) are sent as-is.
 */
export async function prepareImage(file: File, maxDimension = 2400, quality = 0.85): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export type UploadedFile = { id: string; name: string; size: number };

/** Register → PUT → (complete). Resolves with the upload id to attach to the enquiry. */
export async function uploadCustomerFile(original: File, onProgress?: (pct: number) => void): Promise<UploadedFile> {
  const file = await prepareImage(original);
  const type = file.type || (file.name.toLowerCase().endsWith(".heic") ? "image/heic" : "application/octet-stream");
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, size: file.size, type }),
  });
  const data = (await res.json()) as { id?: string; uploadUrl?: string; direct?: boolean; error?: string };
  if (!res.ok || !data.id || !data.uploadUrl) throw new Error(data.error ?? "Upload failed.");

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", data.uploadUrl!);
    xhr.setRequestHeader("Content-Type", type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed.")));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.send(file);
  });

  if (data.direct) await fetch(`/api/uploads/${data.id}`, { method: "POST" });
  return { id: data.id, name: file.name, size: file.size };
}
