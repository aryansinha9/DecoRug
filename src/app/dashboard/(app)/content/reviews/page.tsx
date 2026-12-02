import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Reviews" };

export default async function ReviewsList() {
  await requireUser("content.edit");
  const reviews = await db.review.findMany({ orderBy: [{ sortOrder: "asc" }, { reviewedAt: "desc" }] });
  return (
    <div>
      <p className="mb-4 max-w-2xl text-sm muted">Copy real reviews from Google Business Profile. The homepage shows up to 5 published reviews; if there are none it shows FAQs only.</p>
      <ContentList
        title="Reviews"
        basePath="/dashboard/content/reviews"
        newLabel="Add review"
        columns={["Author", "Rating", "Source", "Date", "Status"]}
        rows={reviews.map((r) => ({ id: r.id, cells: [r.author, "★".repeat(r.rating), r.source, r.reviewedAt ? formatDate(r.reviewedAt) : "—", r.published ? "Shown" : "Hidden"] }))}
      />
    </div>
  );
}
