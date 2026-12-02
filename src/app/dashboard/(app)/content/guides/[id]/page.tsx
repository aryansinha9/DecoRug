import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Check, Select, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { ImageUrlField } from "@/components/dashboard/media";
import { PageTitle } from "@/components/dashboard/ui";
import { deleteGuide, saveGuide } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit guide" };

const SECTIONS = [
  { value: "RUGS", label: "Rugs" },
  { value: "FLOORING", label: "Flooring" },
  { value: "CARPET", label: "Carpet" },
  { value: "GENERAL", label: "Measuring & planning" },
];

export default async function GuideEditor({ params, searchParams }: PageProps<"/dashboard/content/guides/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const g = id === "new" ? null : await db.guide.findUnique({ where: { id } });
  if (id !== "new" && !g) notFound();
  const saved = (await searchParams).saved;
  return (
    <div className="max-w-4xl">
      <PageTitle title={g ? g.title : "New guide"} back={{ href: "/dashboard/content/guides", label: "Guides" }}>
        {g?.published && (
          <Link href={`/guides/${g.slug}`} target="_blank" className="btn">
            View ↗
          </Link>
        )}
      </PageTitle>
      {saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={saveGuide.bind(null, id)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="title" label="Title" defaultValue={g?.title} required />
          <Text name="slug" label="Web address" defaultValue={g?.slug} hint="Leave blank to generate from the title." />
          <Select name="section" label="Section" options={SECTIONS} defaultValue={g?.section ?? "GENERAL"} />
          <Text name="sortOrder" label="Sort order" type="number" defaultValue={g?.sortOrder ?? 0} />
        </div>
        <TextArea name="summary" label="Summary" defaultValue={g?.summary} rows={2} />
        <TextArea name="body" label="Body (Markdown)" defaultValue={g?.body} rows={18} hint="Use ## for headings, - for bullet lists, | tables |. Keep claims general and fair." required />
        <ImageUrlField name="heroImageUrl" label="Hero image" defaultValue={g?.heroImageUrl} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="seoTitle" label="Search title" defaultValue={g?.seoTitle} />
          <Text name="seoDescription" label="Search description" defaultValue={g?.seoDescription} />
        </div>
        <Check name="published" label="Published" defaultChecked={g?.published} />
      </ActionForm>
      {g && (
        <div className="mt-8">
          <DeleteButton action={deleteGuide.bind(null, g.id)} label="Delete guide" />
        </div>
      )}
    </div>
  );
}
