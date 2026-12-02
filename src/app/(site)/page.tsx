import Link from "next/link";
import { TrackedLink } from "@/components/site/client-bits";
import { CardGrid, RugCard } from "@/components/site/cards";
import { FaqList, Img } from "@/components/site/ui";
import { getFeaturedRugs } from "@/lib/catalogue/rugs";
import { db } from "@/lib/db";
import { telHref } from "@/lib/format";
import { WHY_VISIT } from "@/lib/content";
import { getSettings } from "@/lib/settings";


export default async function HomePage() {
  const [settings, featured, reviews, faqs] = await Promise.all([
    getSettings(),
    getFeaturedRugs(8),
    db.review.findMany({ where: { published: true }, orderBy: [{ sortOrder: "asc" }, { reviewedAt: "desc" }], take: 5 }),
    db.faq.findMany({ where: { published: true, showOnHome: true }, orderBy: { sortOrder: "asc" }, take: 6 }),
  ]);

  return (
    <>
      {/* 1. Hero — sells the outcome, not the store */}
      <section className="relative">
        <Img src={null} alt="A styled living room with a rug and timber floor" ratio="aspect-[16/9] sm:aspect-[21/9]" />
        <div className="container-page py-8">
          <h1>Find the perfect foundation for your home.</h1>
          <p className="mt-2 max-w-xl muted">Explore rugs, flooring and carpet — then see and feel them at our Castle Hill showroom.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href="/rugs" className="btn-primary">
              Explore Rugs
            </Link>
            <Link href="/flooring" className="btn">
              Explore Flooring &amp; Carpet
            </Link>
            <Link href="/visit" className="btn-link">
              Visit the showroom
            </Link>
          </div>
        </div>
      </section>

      <div className="container-page">
        {/* 2. Shop by category */}
        <section className="section" aria-labelledby="categories">
          <h2 id="categories" className="sr-only">
            Shop by category
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { href: "/rugs", title: "Rugs", text: "Hundreds of styles and sizes to see in person." },
              { href: "/flooring", title: "Flooring", text: "Hybrid, laminate, vinyl and timber, explained simply." },
              { href: "/carpet", title: "Carpet", text: "Comfort and warmth for every room." },
            ].map((c) => (
              <Link key={c.href} href={c.href} className="card block p-0 no-underline">
                <Img src={null} alt={c.title} />
                <div className="p-4">
                  <h3>{c.title} →</h3>
                  <p className="mt-1 text-sm muted">{c.text}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3. Featured rugs — live from the dashboard */}
        {featured.length > 0 && (
          <section className="section" aria-labelledby="featured">
            <div className="mb-4 flex items-end justify-between">
              <h2 id="featured">Featured rugs in store</h2>
              <Link href="/rugs" className="btn-link">
                See all rugs
              </Link>
            </div>
            <div className="flex snap-x gap-4 overflow-x-auto pb-2 md:hidden">
              {featured.map((r) => (
                <div key={r.id} className="w-[70%] shrink-0 snap-start">
                  <RugCard rug={r} priceDisplay={settings.priceDisplay} showCompare={false} />
                </div>
              ))}
            </div>
            <div className="hidden md:block">
              <CardGrid>
                {featured.map((r) => (
                  <RugCard key={r.id} rug={r} priceDisplay={settings.priceDisplay} showCompare={false} />
                ))}
              </CardGrid>
            </div>
          </section>
        )}

        {/* 4. Rug Finder prompt */}
        <section className="section">
          <div className="panel">
            <h2>Not sure which rug is right for you?</h2>
            <p className="mt-1 muted">Answer six quick questions and we&apos;ll show you rugs from our real stock.</p>
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">
              {["Room", "Size", "Colour", "Style", "Budget", "Lifestyle"].map((x) => (
                <li key={x} className="chip">
                  {x}
                </li>
              ))}
            </ul>
            <Link href="/rugs/finder" className="btn-primary mt-4">
              Find my rug
            </Link>
          </div>
        </section>

        {/* 5. Flooring and carpet advice */}
        <section className="section">
          <h2>Flooring and carpet, with real advice</h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <li>✓ Understand your options in plain English</li>
            <li>✓ Find what suits your home and lifestyle</li>
            <li>✓ Get help with measurements</li>
            <li>✓ See and feel samples in store</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/guides?section=flooring" className="btn">
              Flooring guides
            </Link>
            <Link href="/guides?section=carpet" className="btn">
              Carpet guides
            </Link>
            <Link href="/quote" className="btn-primary">
              Get a Quote
            </Link>
          </div>
        </section>

        {/* 6. Why visit */}
        <section className="section" aria-labelledby="why-visit">
          <h2 id="why-visit">Why visit our showroom</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-[1fr_1fr]">
            <ul className="grid gap-4 sm:grid-cols-2">
              {WHY_VISIT.map((w) => (
                <li key={w.title}>
                  <h3>{w.title}</h3>
                  <p className="text-sm muted">{w.text}</p>
                </li>
              ))}
            </ul>
            <Img src={null} alt="The Decorug Castle Hill showroom" />
          </div>
          <Link href="/visit" className="btn mt-4">
            Plan your visit
          </Link>
        </section>

        {/* 7. Quote call to action */}
        <section className="section">
          <div className="panel">
            <h2>Ready to transform your space?</h2>
            <p className="mt-1 muted">Upload photos, plans and rough measurements — we&apos;ll take it from there.</p>
            <Link href="/quote" className="btn-primary mt-4">
              Request a Quote
            </Link>
          </div>
        </section>

        {/* 8. Trust: real reviews only, never placeholders */}
        {reviews.length > 0 && (
          <section className="section" aria-labelledby="reviews">
            <h2 id="reviews">What customers say</h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="card p-4">
                  <p aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}</p>
                  <blockquote className="mt-2 text-sm">{r.body}</blockquote>
                  <p className="mt-2 text-xs muted">
                    {r.author} · {r.source}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <FaqList faqs={faqs} />
        <div className="flex flex-wrap gap-3 pb-8">
          {settings.phone && (
            <TrackedLink event="phone_tap" label="home" href={telHref(settings.phone)} className="btn">
              Call {settings.phone}
            </TrackedLink>
          )}
          <TrackedLink event="directions_click" label="home" href={settings.directionsUrl} target="_blank" rel="noopener" className="btn">
            Directions
          </TrackedLink>
        </div>
      </div>
    </>
  );
}
