"use client";

import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";

/**
 * A GET form that navigates as soon as a filter changes (checkboxes, selects).
 * Text and number inputs submit on Enter or blur. Without JavaScript it is a
 * normal form with a submit button.
 */
export function AutoSubmitForm({ action, className, children }: { action: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);

  const go = () => {
    const form = ref.current;
    if (!form) return;
    const data = new FormData(form);
    const grouped = new Map<string, string[]>();
    for (const [k, v] of data.entries()) {
      const value = String(v).trim();
      if (!value) continue;
      grouped.set(k, [...(grouped.get(k) ?? []), value]);
    }
    const params = new URLSearchParams();
    for (const [k, values] of grouped) {
      if (k === "sort" && values[0] === "featured") continue;
      params.set(k, Array.from(new Set(values)).join(","));
    }
    const qs = params.toString();
    router.push(`${action}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  return (
    <form
      ref={ref}
      action={action}
      method="get"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        // Close any open filter panels.
        ref.current?.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"));
        go();
      }}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.type === "checkbox" || t.tagName === "SELECT") {
          // On mobile, the panel has its own "Show results" button.
          if (t.closest(".md\\:hidden")) return;
          go();
        }
      }}
    >
      {children}
    </form>
  );
}
