"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card max-w-xl p-6">
      <h1 className="text-xl">Something went wrong</h1>
      <p className="mt-2 text-sm muted">The page couldn&apos;t load. Your data is safe. Try again, and if it keeps happening, note the reference below.</p>
      {error.digest && <p className="mt-2 font-mono text-xs">Ref: {error.digest}</p>}
      <button type="button" className="btn-primary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
