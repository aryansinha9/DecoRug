import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Guides, FAQs & pages" };

export default async function ContentHub() {
  await requireUser("content.edit");
  const [guides, faqs, pages, reviews, gallery] = await Promise.all([db.guide.count(), db.faq.count(), db.page.count(), db.review.count(), db.galleryProject.count()]);
  const items = [
    { href: "/dashboard/content/guides", title: "Guides", count: guides, text: "Buying, sizing and care guides. Also what the future assistant learns from." },
    { href: "/dashboard/content/faqs", title: "FAQs", count: faqs, text: "Common questions, grouped by topic. Tick “show on homepage” for the top few." },
    { href: "/dashboard/content/pages", title: "Policies & pages", count: pages, text: "Privacy, delivery, returns and terms." },
    { href: "/dashboard/content/reviews", title: "Reviews", count: reviews, text: "Real Google reviews for the homepage. Never placeholders." },
    { href: "/dashboard/content/gallery", title: "Project gallery", count: gallery, text: "Real installs (phase 2)." },
  ];
  return (
    <div className="max-w-4xl">
      <PageTitle title="Guides, FAQs & pages" />
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="card block p-4 no-underline hover:border-foreground">
              <p className="font-semibold">
                {i.title} <span className="muted">({i.count})</span>
              </p>
              <p className="mt-1 text-sm muted">{i.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
