import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Flooring & carpet types" };

export default async function TypesList() {
  await requireUser("content.edit");
  const types = await db.productType.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }], include: { _count: { select: { products: true } } } });
  return (
    <div>
      <p className="mb-4 max-w-2xl text-sm muted">Only create type pages for what&apos;s actually stocked (decision #7). Each type gets its own page using the same template.</p>
      <ContentList
        title="Flooring & carpet types"
        back={{ href: "/dashboard/catalogue", label: "Flooring & carpet" }}
        basePath="/dashboard/catalogue/types"
        newLabel="New type"
        columns={["Name", "Section", "Products", "Status"]}
        rows={types.map((t) => ({ id: t.id, cells: [t.name, t.category === "FLOORING" ? "Flooring" : "Carpet", t._count.products, t.published ? "Published" : "Hidden"] }))}
      />
    </div>
  );
}
