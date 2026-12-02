import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Policies & pages" };

export default async function PagesList() {
  await requireUser("content.edit");
  const pages = await db.page.findMany({ orderBy: { title: "asc" } });
  return (
    <ContentList
      title="Policies & pages"
      basePath="/dashboard/content/pages"
      newLabel="New page"
      columns={["Title", "Address", "Status", "Updated"]}
      rows={pages.map((p) => ({ id: p.id, cells: [p.title, `/policies/${p.slug}`, p.published ? "Published" : "Draft", formatDate(p.updatedAt)] }))}
    />
  );
}
