import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, Check, Select, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { GalleryImages } from "@/components/dashboard/GalleryImages";
import { PageTitle } from "@/components/dashboard/ui";
import { deleteGalleryProject, saveGalleryProject } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit project" };

export default async function GalleryEditor({ params, searchParams }: PageProps<"/dashboard/content/gallery/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const p = id === "new" ? null : await db.galleryProject.findUnique({ where: { id } });
  if (id !== "new" && !p) notFound();
  const images = (Array.isArray(p?.images) ? p.images : []) as { url: string; alt?: string }[];
  return (
    <div className="max-w-3xl">
      <PageTitle title={p?.title ?? "New project"} back={{ href: "/dashboard/content/gallery", label: "Project gallery" }} />
      {(await searchParams).saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={saveGalleryProject.bind(null, id)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="title" label="Title" defaultValue={p?.title} required placeholder="Hybrid throughout, Kellyville" />
          <Select
            name="category"
            label="Category"
            options={[
              { value: "FLOORING", label: "Flooring" },
              { value: "CARPET", label: "Carpet" },
              { value: "RUG", label: "Rugs" },
            ]}
            defaultValue={p?.category ?? "FLOORING"}
          />
          <Text name="suburb" label="Suburb" defaultValue={p?.suburb} />
          <Text name="sortOrder" label="Sort order" type="number" defaultValue={p?.sortOrder ?? 0} />
        </div>
        <TextArea name="description" label="Description" defaultValue={p?.description} rows={3} />
        <GalleryImages initial={images} />
        <Check name="published" label="Published" defaultChecked={p?.published} />
      </ActionForm>
      {p && (
        <div className="mt-8">
          <DeleteButton action={deleteGalleryProject.bind(null, p.id)} label="Delete project" />
        </div>
      )}
    </div>
  );
}
