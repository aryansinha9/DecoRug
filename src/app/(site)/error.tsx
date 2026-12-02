"use client";

import Link from "next/link";

export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-page max-w-xl py-16">
      <h1>Sorry, something went wrong</h1>
      <p className="mt-2 muted">Please try again. If you were sending us a message, you can also call us or visit the showroom.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={reset}>
          Try again
        </button>
        <Link href="/visit" className="btn">
          Visit Us
        </Link>
      </div>
    </div>
  );
}
