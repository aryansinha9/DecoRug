import type { Metadata } from "next";
import Link from "next/link";
import type { FaqTopic } from "@prisma/client";
import { Breadcrumbs, FaqList, NextStep, PageHeader } from "@/components/site/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about rugs, delivery, flooring and carpet quotes, and visiting our Castle Hill showroom.",
  alternates: { canonical: "/faqs" },
};

const TOPICS: { key: FaqTopic; label: string }[] = [
  { key: "RUGS", label: "Rugs" },
  { key: "DELIVERY", label: "Delivery" },
  { key: "FLOORING", label: "Flooring" },
  { key: "CARPET", label: "Carpet" },
  { key: "QUOTES", label: "Quotes" },
  { key: "SHOWROOM", label: "Visiting the showroom" },
  { key: "GENERAL", label: "General" },
];

export default async function FaqsPage() {
  const faqs = await db.faq.findMany({ where: { published: true, productId: null }, orderBy: [{ sortOrder: "asc" }] });
  return (
    <div className="container-page max-w-3xl pb-10">
      <Breadcrumbs items={[{ label: "FAQs" }]} siteUrl={env.siteUrl} />
      <PageHeader title="Frequently asked questions" />
      <nav aria-label="Topics" className="flex flex-wrap gap-2">
        {TOPICS.filter((t) => faqs.some((f) => f.topic === t.key)).map((t) => (
          <a key={t.key} href={`#${t.key.toLowerCase()}`} className="chip no-underline">
            {t.label}
          </a>
        ))}
      </nav>
      {TOPICS.map((t) => {
        const list = faqs.filter((f) => f.topic === t.key);
        return list.length ? (
          <div key={t.key} id={t.key.toLowerCase()}>
            <FaqList faqs={list} heading={t.label} />
          </div>
        ) : null;
      })}
      <NextStep title="Didn't find your answer?" text="Ask us — we usually reply within a business day.">
        <Link href="/contact" className="btn-primary">
          Contact us
        </Link>
      </NextStep>
    </div>
  );
}
