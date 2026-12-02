"use client";

import { useState, useTransition } from "react";

export function DeleteButton({ action, label = "Delete", confirmText = "Delete this permanently? This can't be undone." }: { action: () => Promise<{ ok: boolean; message?: string }>; label?: string; confirmText?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        className="btn-danger btn-sm"
        disabled={pending}
        onClick={() => {
          if (!confirm(confirmText)) return;
          start(async () => {
            const r = await action();
            if (r && !r.ok) setError(r.message ?? "Couldn't delete");
          });
        }}
      >
        {pending ? "Deleting…" : label}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}
