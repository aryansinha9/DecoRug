import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactFields, EnquiryForm, Field } from "@/components/forms/EnquiryForm";
import { Breadcrumbs, Img, StockBadge } from "@/components/site/ui";
import { getRugPage } from "@/lib/catalogue/rugs";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/spam";
import { submitRugEnquiry } from "../../../actions";

export const metadata: Metadata = { title: "Enquire about a rug", robots: { index: false } };

export default async function RugEnquiryPage({ params, searchParams }: PageProps<"/rugs/[slug]/enquire">) {
  const { slug } = await params;
  const sp = await searchParams;
  const [data, settings] = await Promise.all([getRugPage(slug), getSettings()]);
  if (!data) notFound();
  const { rug } = data;
  const selected = rug.variants.find((v) => v.id === sp.size);

  return (
    <div className="container-page max-w-2xl pb-10">
      <Breadcrumbs items={[{ label: "Rugs", href: "/rugs" }, { label: rug.name, href: `/rugs/${rug.slug}` }, { label: "Enquire" }]} siteUrl={env.siteUrl} />
      <h1>Enquire about {rug.name}</h1>
      <p className="mt-1 muted">Ask about stock, price, colour or anything else. We&apos;ll reply {settings.responseTime}.</p>

      <div className="mt-6 flex gap-4">
        <div className="w-28 shrink-0">
          <Img src={rug.images[0]?.url} alt={rug.name} sizes="112px" />
        </div>
        <div>
          <p className="font-medium">{rug.name}</p>
          {selected && (
            <p className="text-sm">
              {selected.label} · <StockBadge status={selected.status} />
            </p>
          )}
          <Link href={`/rugs/${rug.slug}`} className="text-sm">
            Back to rug
          </Link>
        </div>
      </div>

      <div className="mt-6">
        <EnquiryForm action={submitRugEnquiry} token={issueFormToken()} submitLabel="Send enquiry">
          <div>
            <label htmlFor="f-item" className="label">
              Size
            </label>
            <select id="f-item" name="item" className="input" defaultValue={selected ? `${rug.id}:${selected.id}` : `${rug.id}:`}>
              <option value={`${rug.id}:`}>Not sure yet</option>
              {rug.variants.map((v) => (
                <option key={v.id} value={`${rug.id}:${v.id}`}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <ContactFields />
          <Field name="message" label="Your question" rows={4} placeholder="e.g. Is the 200 × 300 in stock this weekend? Will it suit dark timber floors?" />
        </EnquiryForm>
      </div>
    </div>
  );
}
