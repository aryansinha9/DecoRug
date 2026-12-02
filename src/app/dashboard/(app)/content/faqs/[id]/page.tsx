import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, Check, Select, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { PageTitle } from "@/components/dashboard/ui";
import { deleteFaq, saveFaq } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit FAQ" };

const TOPICS = ["RUGS", "FLOORING", "CARPET", "DELIVERY", "QUOTES", "SHOWROOM", "GENERAL"].map((t) => ({ value: t, label: t.charAt(0) + t.slice(1).toLowerCase() }));

export default async function FaqEditor({ params, searchParams }: PageProps<"/dashboard/content/faqs/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const [f, types, products] = await Promise.all([
    id === "new" ? null : db.faq.findUnique({ where: { id } }),
    db.productType.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] }),
    db.product.findMany({ where: { status: { in: ["PUBLISHED", "DRAFT"] } }, select: { id: true, name: true, category: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
  ]);
  if (id !== "new" && !f) notFound();
  return (
    <div className="max-w-3xl">
      <PageTitle title={f ? "Edit FAQ" : "New FAQ"} back={{ href: "/dashboard/content/faqs", label: "FAQs" }} />
      {(await searchParams).saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={saveFaq.bind(null, id)}>
        <Text name="question" label="Question" defaultValue={f?.question} required />
        <TextArea name="answer" label="Answer (Markdown)" defaultValue={f?.answer} rows={6} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select name="topic" label="Topic" options={TOPICS} defaultValue={f?.topic ?? "GENERAL"} />
          <Text name="sortOrder" label="Sort order" type="number" defaultValue={f?.sortOrder ?? 0} />
          <Select name="typeId" label="Also show on type page" options={types.map((t) => ({ value: t.id, label: `${t.category === "FLOORING" ? "Flooring" : "Carpet"}: ${t.name}` }))} defaultValue={f?.typeId} empty="—" />
          <Select name="productId" label="Also show on product page" options={products.map((p) => ({ value: p.id, label: `${p.category.toLowerCase()}: ${p.name}` }))} defaultValue={f?.productId} empty="—" />
        </div>
        <Check name="showOnHome" label="Show on the homepage" defaultChecked={f?.showOnHome} />
        <Check name="published" label="Published" defaultChecked={f?.published ?? true} />
      </ActionForm>
      {f && (
        <div className="mt-8">
          <DeleteButton action={deleteFaq.bind(null, f.id)} label="Delete FAQ" />
        </div>
      )}
    </div>
  );
}
