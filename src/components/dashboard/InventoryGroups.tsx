"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Collapsible size and range groups on the rug inventory. Which groups are open
 * is remembered in this browser, so going into a rug and back keeps your place.
 */
const STORAGE_KEY = "dch-inventory-open";

function readState(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, boolean>;
  } catch {
    return {};
  }
}

function writeState(patch: Record<string, boolean>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readState(), ...patch }));
  } catch {
    // Private browsing or blocked storage: groups still work, they just aren't remembered.
  }
}

export function InventoryGroup({
  id,
  summary,
  children,
  forceOpen = false,
  level,
}: {
  id: string;
  summary: ReactNode;
  children: ReactNode;
  /** Open regardless of what was remembered (e.g. while a search or filter is applied). */
  forceOpen?: boolean;
  level: "size" | "range";
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!forceOpen) {
      const saved = readState()[id];
      if (saved !== undefined) el.open = saved;
    }
    // "Jump to size" links open the group they point at.
    const openIfTarget = () => {
      if (window.location.hash === `#${id}`) el.open = true;
    };
    openIfTarget();
    window.addEventListener("hashchange", openIfTarget);
    return () => window.removeEventListener("hashchange", openIfTarget);
  }, [id, forceOpen]);

  return (
    <details
      ref={ref}
      id={id}
      data-inventory-group={level}
      open={forceOpen || undefined}
      className={level === "size" ? "group/size scroll-mt-4" : "group/range card"}
      onToggle={(e) => {
        if (!forceOpen) writeState({ [id]: e.currentTarget.open });
      }}
    >
      <summary
        className={`flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 [&::-webkit-details-marker]:hidden ${
          level === "size" ? "mb-2 py-1 text-xl" : "p-3 text-base"
        }`}
      >
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 self-center transition-transform ${level === "size" ? "h-5 w-5 group-open/size:rotate-90" : "h-4 w-4 group-open/range:rotate-90"}`}
        >
          <path d="M7 4l6 6-6 6" />
        </svg>
        {summary}
      </summary>
      <div className={level === "size" ? "space-y-3 pb-4 pl-1" : "px-3 pb-3"}>{children}</div>
    </details>
  );
}

/** Expand or collapse every group at once (and remember it). */
export function ExpandAllButtons() {
  const setAll = (open: boolean) => {
    const groups = document.querySelectorAll<HTMLDetailsElement>("details[data-inventory-group]");
    const patch: Record<string, boolean> = {};
    groups.forEach((d) => {
      d.open = open;
      patch[d.id] = open;
    });
    writeState(patch);
  };
  return (
    <span className="flex gap-2">
      <button type="button" className="btn btn-sm" onClick={() => setAll(true)}>
        Expand all
      </button>
      <button type="button" className="btn btn-sm" onClick={() => setAll(false)}>
        Collapse all
      </button>
    </span>
  );
}
