import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { applyFilters, parseFilters } from "@/lib/catalogue/filters";
import { collectionBase } from "@/lib/catalogue/collections";
import { getPublishedRugs } from "@/lib/catalogue/rugs";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Rug collections" };

export default async function CollectionsList() {
  await requireUser("content.edit");
  const [collections, rugs] = await Promise.all([db.collection.findMany({ orderBy: { sortOrder: "asc" } }), getPublishedRugs()]);
  return (
    <div>
      <p className="mb-4 max-w-2xl text-sm muted">
        A collection is the All Rugs page with filters already applied — e.g. “Neutral rugs” or “Runners”. They update automatically as stock changes, and give Google a page for each search.
      </p>
      <ContentList
        title="Rug collections"
        back={{ href: "/dashboard", label: "Dashboard" }}
        basePath="/dashboard/collections"
        newLabel="New collection"
        columns={["Name", "Address", "Rugs now", "In menu", "Status"]}
        rows={collections.map((c) => ({
          id: c.id,
          cells: [
            c.name,
            `/rugs/collections/${c.slug}`,
            applyFilters(rugs, parseFilters({}, collectionBase(c.filters))).length,
            c.showInMenu ? "Yes" : "No",
            c.published ? "Published" : "Draft",
          ],
        }))}
      />
    </div>
  );
}
