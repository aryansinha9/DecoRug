"use client";

/**
 * First-party conversion tracking (phone taps, direction clicks …). Uses
 * sendBeacon so navigating away (e.g. tapping tel:) doesn't drop the event.
 * No cookies, no personal data.
 */
export function track(type: string, label?: string) {
  try {
    const body = JSON.stringify({ type, label, path: window.location.pathname });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    } else {
      void fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
    }
  } catch {
    /* never break the page for analytics */
  }
}

const ATTR_KEY = "dch.attribution.v1";

/** Remember where the visitor first came from, so enquiries carry their source. */
export function captureAttribution() {
  try {
    if (window.localStorage.getItem(ATTR_KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"]) {
      const v = params.get(k);
      if (v) utm[k] = v.slice(0, 100);
    }
    window.localStorage.setItem(
      ATTR_KEY,
      JSON.stringify({ utm, referrer: document.referrer.slice(0, 300), landing: window.location.pathname }),
    );
  } catch {
    /* ignore */
  }
}

export function readAttribution(): { utm?: Record<string, string>; referrer?: string; landing?: string } {
  try {
    return JSON.parse(window.localStorage.getItem(ATTR_KEY) ?? "{}");
  } catch {
    return {};
  }
}
