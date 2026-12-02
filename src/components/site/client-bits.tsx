"use client";

/**
 * Small interactive pieces used across the public site. Each is independent;
 * they're grouped in one module to keep imports tidy.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { compareStore, MAX_COMPARE, toggleCompare } from "@/lib/client/compare";
import { addToShortlist, isSaved, removeFromShortlist, shortlist } from "@/lib/client/shortlist";
import { captureAttribution, track } from "@/lib/client/track";
import { RESERVED_RUG_SLUGS } from "@/lib/constants";

const noopSubscribe = () => () => {};
/** False during SSR and hydration, true afterwards — for values only the browser knows. */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

// ── Shortlist ───────────────────────────────────────────────────────────────

export function ShortlistCount() {
  const items = shortlist.useStore();
  const hydrated = useHydrated();
  const n = hydrated ? items.length : 0;
  return (
    <Link href="/shortlist" className="relative inline-flex min-h-11 items-center gap-1 px-2 text-sm no-underline" aria-label={`Shortlist, ${n} saved`}>
      <span aria-hidden>♡</span>
      <span className="hidden sm:inline">Shortlist</span>
      {n > 0 && <span className="badge bg-foreground text-background">{n}</span>}
    </Link>
  );
}

export function SaveButton({
  productId,
  variantId = null,
  category,
  className = "btn",
  compact = false,
}: {
  productId: string;
  variantId?: string | null;
  category: "RUG" | "FLOORING" | "CARPET";
  className?: string;
  compact?: boolean;
}) {
  const items = shortlist.useStore();
  const hydrated = useHydrated();
  const saved = hydrated && isSaved(items, productId, variantId);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={saved}
      onClick={() => (saved ? removeFromShortlist(productId, variantId) : addToShortlist({ productId, variantId, category }))}
    >
      <span aria-hidden>{saved ? "♥" : "♡"}</span>
      {compact ? <span className="sr-only">{saved ? "Saved" : "Save"}</span> : saved ? "Saved" : "Save to shortlist"}
    </button>
  );
}

// ── Compare ────────────────────────────────────────────────────────────────

export function CompareToggle({ id }: { id: string }) {
  const ids = compareStore.useStore();
  const hydrated = useHydrated();
  const [full, setFull] = useState(false);
  const checked = hydrated && ids.includes(id);
  return (
    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs">
      <input
        type="checkbox"
        checked={checked}
        onChange={() => {
          const ok = toggleCompare(id);
          setFull(!ok);
        }}
      />
      Compare
      {full && <span className="text-danger">(max {MAX_COMPARE})</span>}
    </label>
  );
}

export function CompareTray() {
  const ids = compareStore.useStore();
  const hydrated = useHydrated();
  const pathname = usePathname();
  if (!hydrated || ids.length === 0 || pathname.startsWith("/rugs/compare")) return null;
  return (
    <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-background p-3 shadow-lg md:bottom-0" role="region" aria-label="Compare tray">
      <div className="container-page flex items-center justify-between gap-3">
        <p className="text-sm">
          {ids.length} of {MAX_COMPARE} rugs selected to compare
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn btn-sm" onClick={() => compareStore.write([])}>
            Clear
          </button>
          <Link className="btn-primary btn-sm" href={`/rugs/compare?ids=${ids.join(",")}`}>
            Compare
          </Link>
        </div>
      </div>
    </div>
  );
}

// ── Analytics ──────────────────────────────────────────────────────────────

export function TrackedLink({
  event,
  label,
  children,
  ...props
}: ComponentProps<"a"> & { event: string; label?: string; children: ReactNode }) {
  return (
    <a
      {...props}
      onClick={(e) => {
        track(event, label);
        props.onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}

export function AttributionCapture() {
  useEffect(() => captureAttribution(), []);
  return null;
}

// ── Mobile sticky bar ──────────────────────────────────────────────────────

function isRugProductPath(pathname: string) {
  const m = pathname.match(/^\/rugs\/([^/]+)$/);
  return !!m && !RESERVED_RUG_SLUGS.has(m[1]);
}

/** Call · Get a Quote · Visit Us on every page. Rug pages render their own bar. */
export function MobileBar({ phoneHref }: { phoneHref: string }) {
  const pathname = usePathname();
  if (isRugProductPath(pathname) || pathname.startsWith("/dashboard")) return null;
  return (
    <nav aria-label="Quick actions" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-background md:hidden">
      <TrackedLink event="phone_tap" label="mobile-bar" href={phoneHref} className="flex min-h-14 items-center justify-center text-sm font-medium no-underline">
        Call
      </TrackedLink>
      <Link href="/quote" className="flex min-h-14 items-center justify-center bg-foreground text-sm font-medium text-background no-underline">
        Get a Quote
      </Link>
      <Link href="/visit" className="flex min-h-14 items-center justify-center text-sm font-medium no-underline">
        Visit Us
      </Link>
    </nav>
  );
}

export function RugMobileBar({
  phoneHref,
  enquireHref,
  productId,
}: {
  phoneHref: string;
  enquireHref: string;
  productId: string;
}) {
  return (
    <nav aria-label="Rug actions" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-background md:hidden">
      <TrackedLink event="phone_tap" label="rug-bar" href={phoneHref} className="flex min-h-14 items-center justify-center text-sm font-medium no-underline">
        Call
      </TrackedLink>
      <Link href={enquireHref} className="flex min-h-14 items-center justify-center bg-foreground text-sm font-medium text-background no-underline">
        Enquire
      </Link>
      <SaveButton productId={productId} category="RUG" className="flex min-h-14 items-center justify-center gap-1 text-sm font-medium" />
    </nav>
  );
}
