import type { Metadata } from "next";
import Link from "next/link";
import { MoveSelect } from "@/components/dashboard/EnquiryParts";
import { PageTitle, TypeBadge } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { daysFromNow } from "@/lib/dates";
import { QUOTE_TYPES, STATUS_LABELS, STATUS_ORDER } from "@/lib/enquiries/meta";
import { relativeTime } from "@/lib/format";

export const metadata: Metadata = { title: "Quotes & projects" };

/** Flooring and carpet quotes moving through the pipeline (§13). */
export default async function QuotesBoard({ searchParams }: PageProps<"/dashboard/quotes">) {
  await requireUser("enquiries.manage");
  const sp = await searchParams;
  const showClosed = sp.closed === "1";
  const since = daysFromNow(-60);
  const quotes = await db.enquiry.findMany({
    where: {
      type: { in: QUOTE_TYPES },
      OR: [{ status: { notIn: ["WON", "LOST"] } }, ...(showClosed ? [{ closedAt: { gt: since } }] : [])],
    },
    include: { assignedTo: { select: { name: true } }, _count: { select: { files: true } }, tasks: { where: { completedAt: null }, orderBy: { dueAt: "asc" }, take: 1 } },
    orderBy: { createdAt: "desc" },
  });
  const columns = STATUS_ORDER.filter((s) => showClosed || (s !== "WON" && s !== "LOST"));

  return (
    <div>
      <PageTitle title="Quotes & projects">
        <Link href={showClosed ? "/dashboard/quotes" : "/dashboard/quotes?closed=1"} className="btn">
          {showClosed ? "Hide won/lost" : "Show won/lost (60 days)"}
        </Link>
      </PageTitle>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((status) => {
          const items = quotes.filter((q) => q.status === status);
          return (
            <section key={status} className="w-72 shrink-0" aria-labelledby={`col-${status}`}>
              <h2 id={`col-${status}`} className="mb-2 text-sm">
                {STATUS_LABELS[status]} <span className="muted">({items.length})</span>
              </h2>
              <ul className="space-y-2">
                {items.map((q) => {
                  const d = (q.details ?? {}) as { quote?: { area?: string; timingLabel?: string; roomLabels?: string[] } };
                  const next = q.tasks[0];
                  return (
                    <li key={q.id} className="card p-3 text-sm">
                      <Link href={`/dashboard/enquiries/${q.id}`} className="font-medium">
                        {q.name}
                      </Link>
                      <p className="text-xs muted">
                        {q.reference} · {q.suburb ?? "—"} · {relativeTime(q.createdAt)}
                      </p>
                      <div className="mt-1">
                        <TypeBadge type={q.type} />
                      </div>
                      <p className="mt-1 text-xs">
                        {[d.quote?.area, d.quote?.timingLabel, d.quote?.roomLabels?.slice(0, 3).join(", "), q._count.files ? `${q._count.files} files` : null].filter(Boolean).join(" · ")}
                      </p>
                      {next && <p className={`mt-1 text-xs ${next.dueAt < new Date() ? "text-danger" : "muted"}`}>Next: {next.title}</p>}
                      <p className="mt-1 text-xs muted">{q.assignedTo?.name ?? "Unassigned"}</p>
                      <MoveSelect id={q.id} status={q.status} />
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
