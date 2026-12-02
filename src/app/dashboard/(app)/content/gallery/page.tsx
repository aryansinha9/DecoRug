import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Project gallery" };

export default async function GalleryList() {
  await requireUser("content.edit");
  const projects = await db.galleryProject.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return (
    <ContentList
      title="Project gallery"
      basePath="/dashboard/content/gallery"
      newLabel="Add project"
      columns={["Title", "Category", "Suburb", "Photos", "Status"]}
      rows={projects.map((p) => ({
        id: p.id,
        cells: [p.title, p.category.toLowerCase(), p.suburb ?? "—", Array.isArray(p.images) ? p.images.length : 0, p.published ? "Published" : "Draft"],
      }))}
    />
  );
}
