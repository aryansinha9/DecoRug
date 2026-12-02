import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, Check, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { PageTitle } from "@/components/dashboard/ui";
import { deletePage, savePage } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit page" };

export default async function PageEditor({ params, searchParams }: PageProps<"/dashboard/content/pages/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const p = id === "new" ? null : await db.page.findUnique({ where: { id } });
  if (id !== "new" && !p) notFound();
  return (
    <div className="max-w-4xl">
      <PageTitle title={p?.title ?? "New page"} back={{ href: "/dashboard/content/pages", label: "Policies & pages" }} />
      {(await searchParams).saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={savePage.bind(null, id)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="title" label="Title" defaultValue={p?.title} required />
          <Text name="slug" label="Web address" defaultValue={p?.slug} hint="Shown as /policies/…" />
        </div>
        <TextArea name="body" label="Body (Markdown)" defaultValue={p?.body} rows={20} required />
        <Text name="seoDescription" label="Search description" defaultValue={p?.seoDescription} />
        <Check name="published" label="Published (linked in the footer)" defaultChecked={p?.published} />
      </ActionForm>
      {p && (
        <div className="mt-8">
          <DeleteButton action={deletePage.bind(null, p.id)} label="Delete page" />
        </div>
      )}
    </div>
  );
}
