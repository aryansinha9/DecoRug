import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Check, Section, Select, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { ImageUrlField } from "@/components/dashboard/media";
import { PageTitle } from "@/components/dashboard/ui";
import { deleteProductType, saveProductType } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit type" };

export default async function TypeEditor({ params, searchParams }: PageProps<"/dashboard/catalogue/types/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const t = id === "new" ? null : await db.productType.findUnique({ where: { id } });
  if (id !== "new" && !t) notFound();
  const sp = await searchParams;
  return (
    <div className="max-w-4xl">
      <PageTitle title={t?.name ?? "New type"} back={{ href: "/dashboard/catalogue/types", label: "Types" }}>
        {t?.published && (
          <Link href={`/${t.category === "FLOORING" ? "flooring" : "carpet"}/${t.slug}`} target="_blank" className="btn">
            View ↗
          </Link>
        )}
      </PageTitle>
      {sp.saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={saveProductType.bind(null, id)} className="space-y-6">
        <Section title="Basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text name="name" label="Name" defaultValue={t?.name} required placeholder="Hybrid" />
            <Select
              name="category"
              label="Section"
              options={[
                { value: "FLOORING", label: "Flooring" },
                { value: "CARPET", label: "Carpet" },
              ]}
              defaultValue={t?.category ?? (sp.category === "CARPET" ? "CARPET" : "FLOORING")}
            />
            <Text name="slug" label="Web address" defaultValue={t?.slug} />
            <Text name="sortOrder" label="Sort order" type="number" defaultValue={t?.sortOrder ?? 0} />
          </div>
          <div className="mt-4 space-y-4">
            <Text name="tagline" label="Tagline" defaultValue={t?.tagline} />
            <Text name="feelsLike" label="Feels like (carpet)" defaultValue={t?.feelsLike} />
            <ImageUrlField name="heroImageUrl" label="Hero image (installed in a real room)" defaultValue={t?.heroImageUrl} />
          </div>
        </Section>
        <Section title="Type page content" description="Markdown. Describe the category honestly — no blanket claims for every product.">
          <div className="space-y-4">
            <TextArea name="whatIsIt" label="What is it?" defaultValue={t?.whatIsIt} rows={3} />
            <TextArea name="benefits" label="Benefits" defaultValue={t?.benefits} rows={4} />
            <TextArea name="considerations" label="What to consider" defaultValue={t?.considerations} rows={4} />
            <TextArea name="whereItSuits" label="Where it suits" defaultValue={t?.whereItSuits} rows={2} />
          </div>
        </Section>
        <Section title="Comparison grid (flooring overview)" description="Keep wording general and fair.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text name="compareLook" label="Look" defaultValue={t?.compareLook} />
            <Text name="compareFeel" label="Feel" defaultValue={t?.compareFeel} />
            <Text name="compareWater" label="Water tolerance" defaultValue={t?.compareWater} />
            <Text name="compareComfort" label="Comfort" defaultValue={t?.compareComfort} />
            <Text name="comparePrice" label="Price band" defaultValue={t?.comparePrice} />
            <Text name="compareRooms" label="Best rooms" defaultValue={t?.compareRooms} />
          </div>
        </Section>
        <Section title="Search engines">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text name="seoTitle" label="Search title" defaultValue={t?.seoTitle} />
            <Text name="seoDescription" label="Search description" defaultValue={t?.seoDescription} />
          </div>
        </Section>
        <Check name="published" label="Published" defaultChecked={t?.published ?? true} />
      </ActionForm>
      {t && (
        <div className="mt-8">
          <DeleteButton action={deleteProductType.bind(null, t.id)} label="Delete type" />
        </div>
      )}
    </div>
  );
}
