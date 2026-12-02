import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Guides" };

export default async function GuidesList() {
  await requireUser("content.edit");
  const guides = await db.guide.findMany({ orderBy: [{ section: "asc" }, { sortOrder: "asc" }] });
  return (
    <ContentList
      title="Guides"
      basePath="/dashboard/content/guides"
      newLabel="New guide"
      columns={["Title", "Section", "Status", "Updated"]}
      rows={guides.map((g) => ({ id: g.id, cells: [g.title, g.section.toLowerCase(), g.published ? "Published" : "Draft", formatDate(g.updatedAt)] }))}
    />
  );
}
