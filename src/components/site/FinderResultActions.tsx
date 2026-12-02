"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { compareStore, MAX_COMPARE } from "@/lib/client/compare";
import { addToShortlist } from "@/lib/client/shortlist";
import { track } from "@/lib/client/track";

export function FinderResultActions({ items }: { items: { productId: string; variantId: string | null }[] }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const saveAll = () => {
    items.forEach((i) => addToShortlist({ ...i, category: "RUG" }));
    setSaved(true);
    track("finder_save_all");
  };
  const ids = items.slice(0, MAX_COMPARE).map((i) => i.productId);
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" className="btn-primary" onClick={saveAll}>
        {saved ? "Saved to shortlist ♥" : "Save all to shortlist"}
      </button>
      <Link href={`/rugs/compare?ids=${ids.join(",")}`} className="btn" onClick={() => compareStore.write(ids)}>
        Compare top {ids.length}
      </Link>
      <button
        type="button"
        className="btn"
        onClick={() => {
          saveAll();
          router.push("/shortlist#send-shortlist");
        }}
      >
        Send to the store
      </button>
    </div>
  );
}
