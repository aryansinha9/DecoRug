import type { Metadata } from "next";
import { ContentList } from "@/components/dashboard/ContentList";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "FAQs" };

export default async function FaqList() {
  await requireUser("content.edit");
  const faqs = await db.faq.findMany({ orderBy: [{ topic: "asc" }, { sortOrder: "asc" }], include: { type: { select: { name: true } }, product: { select: { name: true } } } });
  return (
    <ContentList
      title="FAQs"
      basePath="/dashboard/content/faqs"
      newLabel="New FAQ"
      columns={["Question", "Topic", "Shown on", "Status"]}
      rows={faqs.map((f) => ({
        id: f.id,
        cells: [
          f.question,
          f.topic.toLowerCase(),
          [f.showOnHome && "Homepage", f.type?.name, f.product?.name].filter(Boolean).join(", ") || "FAQ page",
          f.published ? "Published" : "Hidden",
        ],
      }))}
    />
  );
}
