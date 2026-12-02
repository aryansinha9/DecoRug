import Image from "next/image";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/format";
import type { PriceDisplay } from "@/lib/settings";
import { STOCK_LABELS, type StockStatus } from "@/lib/stock";

export function Img({
  src,
  alt,
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority = false,
  className = "",
  ratio = "aspect-[4/3]",
}: {
  src: string | null | undefined;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  ratio?: string;
}) {
  if (!src) {
    return (
      <div className={`${ratio} flex items-center justify-center bg-surface text-xs text-muted ${className}`} role="img" aria-label={alt}>
        Photo coming soon
      </div>
    );
  }
  return (
    <div className={`relative ${ratio} overflow-hidden bg-surface ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={src.endsWith(".svg")} className="object-cover" />
    </div>
  );
}

export function StockBadge({ status }: { status: StockStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{STOCK_LABELS[status]}</span>;
}

/** Card / summary price, following the store's price-display decision. */
export function PriceSummary({ minPriceCents, display, hasMultiple }: { minPriceCents: number | null; display: PriceDisplay; hasMultiple: boolean }) {
  if (display === "NONE" || minPriceCents == null) return <span className="text-sm muted">Price on enquiry</span>;
  return <span className="text-sm font-medium">{formatPrice(minPriceCents, { from: hasMultiple || display === "FROM" })}</span>;
}

export function Markdown({ children, className = "prose-content" }: { children: string | null | undefined; className?: string }) {
  if (!children) return null;
  return (
    <div className={className}>
      {/* react-markdown escapes raw HTML by default, so staff content can't inject scripts. */}
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items, siteUrl }: { items: Crumb[]; siteUrl: string }) {
  const all: Crumb[] = [{ label: "Home", href: "/" }, ...items];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: c.href ? `${siteUrl}${c.href}` : undefined,
    })),
  };
  return (
    <nav aria-label="Breadcrumb" className="py-3 text-sm">
      <ol className="flex flex-wrap items-center gap-1 muted">
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden>›</span>}
            {c.href && i < all.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span aria-current={i === all.length - 1 ? "page" : undefined}>{c.label}</span>}
          </li>
        ))}
      </ol>
      <JsonLd data={jsonLd} />
    </nav>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped cannot break out of the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function FaqList({ faqs, heading = "Questions people ask" }: { faqs: { id: string; question: string; answer: string }[]; heading?: string }) {
  if (!faqs.length) return null;
  return (
    <section className="section" aria-labelledby="faqs">
      <h2 id="faqs">{heading}</h2>
      <div className="mt-4 divide-y divide-border border-y border-border">
        {faqs.map((f) => (
          <details key={f.id} className="group py-3">
            <summary className="cursor-pointer list-none font-medium">
              <span className="mr-2 inline-block transition-transform group-open:rotate-90" aria-hidden>
                ›
              </span>
              {f.question}
            </summary>
            <Markdown className="prose-content mt-2 pl-5 text-sm">{f.answer}</Markdown>
          </details>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
        }}
      />
    </section>
  );
}

export function PageHeader({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="py-6 sm:py-10">
      <h1>{title}</h1>
      {intro && <div className="mt-2 max-w-2xl muted">{intro}</div>}
      {children && <div className="mt-4 flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

export function NextStep({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="section">
      <div className="panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2>{title}</h2>
          {text && <p className="mt-1 muted">{text}</p>}
        </div>
        <div className="flex flex-wrap gap-2">{children}</div>
      </div>
    </section>
  );
}
