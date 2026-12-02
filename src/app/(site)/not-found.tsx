import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page max-w-xl py-16">
      <h1>We couldn&apos;t find that page</h1>
      <p className="mt-2 muted">It may have moved, or the product may no longer be available.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/rugs" className="btn-primary">
          Browse rugs
        </Link>
        <Link href="/search" className="btn">
          Search
        </Link>
        <Link href="/contact" className="btn">
          Ask the team
        </Link>
      </div>
    </div>
  );
}
