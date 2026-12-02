import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, Check, Select, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { PageTitle } from "@/components/dashboard/ui";
import { deleteReview, saveReview } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit review" };

export default async function ReviewEditor({ params, searchParams }: PageProps<"/dashboard/content/reviews/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const r = id === "new" ? null : await db.review.findUnique({ where: { id } });
  if (id !== "new" && !r) notFound();
  return (
    <div className="max-w-3xl">
      <PageTitle title={r ? `Review by ${r.author}` : "Add a review"} back={{ href: "/dashboard/content/reviews", label: "Reviews" }} />
      {(await searchParams).saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={saveReview.bind(null, id)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="author" label="Customer name (as shown on Google)" defaultValue={r?.author} required />
          <Select name="rating" label="Rating" options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: "★".repeat(n) }))} defaultValue={String(r?.rating ?? 5)} />
          <Text name="source" label="Source" defaultValue={r?.source ?? "Google"} />
          <Text name="reviewedAt" label="Date" type="date" defaultValue={r?.reviewedAt?.toISOString().slice(0, 10)} />
          <Text name="sourceUrl" label="Link to review" defaultValue={r?.sourceUrl} />
          <Text name="sortOrder" label="Sort order" type="number" defaultValue={r?.sortOrder ?? 0} />
        </div>
        <TextArea name="body" label="Review text (exactly as written)" defaultValue={r?.body} rows={5} required />
        <Check name="published" label="Show on the website" defaultChecked={r?.published ?? true} />
      </ActionForm>
      {r && (
        <div className="mt-8">
          <DeleteButton action={deleteReview.bind(null, r.id)} label="Delete review" />
        </div>
      )}
    </div>
  );
}
