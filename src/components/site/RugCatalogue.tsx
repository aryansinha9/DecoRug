import Link from "next/link";
import { Fragment } from "react";
import {
  activeChips,
  applyFilters,
  buildFacets,
  filtersToQuery,
  priceBounds,
  removeLastFilterQuery,
  SORTS,
  type Facet,
  type RugFilters,
} from "@/lib/catalogue/filters";
import { getPublishedRugs } from "@/lib/catalogue/rugs";
import { pluralise } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { CardGrid, RugCard } from "./cards";
import { AutoSubmitForm } from "./AutoSubmitForm";

const PAGE_SIZE = 24;

function FacetGroup({ facet }: { facet: Facet }) {
  return (
    <fieldset className="min-w-40">
      <legend className="mb-1 text-sm font-medium">{facet.label}</legend>
      <ul className="space-y-1">
        {facet.options.map((o) => (
          <li key={o.value}>
            <label className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" name={facet.key} value={o.value} defaultChecked={o.selected} />
              {o.label}
              <span className="text-xs muted">({o.count})</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/**
 * The All Rugs page body, also used by collections (which pass `base` filters).
 * Filtering is a plain GET form, so it works without JavaScript; with JS it
 * re-submits as soon as a box is ticked.
 */
export async function RugCatalogue({
  filters,
  base = {},
  basePath,
  page,
}: {
  filters: RugFilters;
  base?: Partial<RugFilters>;
  basePath: string;
  page: number;
}) {
  const [rugs, settings] = await Promise.all([getPublishedRugs(), getSettings()]);
  const results = applyFilters(rugs, filters);
  const facets = buildFacets(rugs, filters).filter((f) => !((base[f.key] as string[] | undefined)?.length));
  const primary = facets.filter((f) => f.primary);
  const more = facets.filter((f) => !f.primary);
  const chips = activeChips(filters, facets, base);
  const bounds = settings.priceDisplay !== "NONE" ? priceBounds(rugs) : null;

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const visible = results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const query = filtersToQuery(filters, base);
  const pageHref = (n: number) => {
    const p = new URLSearchParams(query.replace(/^\?/, ""));
    if (n > 1) p.set("page", String(n));
    const s = p.toString();
    return `${basePath}${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <AutoSubmitForm action={basePath} className="space-y-3 border-y border-border py-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="rug-search">
            Search rugs
          </label>
          <input id="rug-search" type="search" name="q" defaultValue={filters.q} placeholder="Search rugs (e.g. beige wool)" className="input sm:max-w-sm" />
          <button className="btn" type="submit">
            Search
          </button>
        </div>

        {/* Desktop: the 5 most-used filters inline. Mobile: everything in one full-screen panel. */}
        <details className="md:hidden">
          <summary className="btn w-full cursor-pointer list-none">Filters{chips.length ? ` (${chips.length})` : ""}</summary>
          <div className="fixed inset-0 z-50 overflow-y-auto bg-background p-4">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-semibold">Filters</p>
              <span className="text-sm muted">{pluralise(results.length, "rug")}</span>
            </div>
            <div className="space-y-5">
              {facets.map((f) => (
                <FacetGroup key={f.key} facet={f} />
              ))}
            </div>
            <div className="sticky bottom-0 mt-6 flex gap-2 bg-background py-3">
              <Link href={basePath} className="btn flex-1">
                Clear
              </Link>
              <button type="submit" className="btn-primary flex-1">
                Show {pluralise(results.length, "rug")}
              </button>
            </div>
          </div>
        </details>

        <div className="hidden flex-wrap gap-6 md:flex">
          {primary.map((f) => (
            <details key={f.key} className="relative">
              <summary className="btn btn-sm cursor-pointer list-none">
                {f.label}
                {f.options.some((o) => o.selected) ? ` (${f.options.filter((o) => o.selected).length})` : ""}
              </summary>
              <div className="absolute left-0 z-30 mt-1 max-h-80 overflow-y-auto border border-border bg-background p-3 shadow-lg">
                <FacetGroup facet={f} />
              </div>
            </details>
          ))}
          {(more.length > 0 || bounds) && (
            <details className="relative">
              <summary className="btn btn-sm cursor-pointer list-none">More filters</summary>
              <div className="absolute left-0 z-30 mt-1 flex max-h-[70vh] w-[min(90vw,640px)] flex-wrap gap-6 overflow-y-auto border border-border bg-background p-4 shadow-lg">
                {bounds && (
                  <fieldset>
                    <legend className="mb-1 text-sm font-medium">Price ($)</legend>
                    <div className="flex items-center gap-2">
                      <input aria-label="Minimum price" type="number" min={0} name="priceMin" defaultValue={filters.priceMin ?? ""} placeholder={String(bounds.min)} className="input w-24" />
                      –
                      <input aria-label="Maximum price" type="number" min={0} name="priceMax" defaultValue={filters.priceMax ?? ""} placeholder={String(bounds.max)} className="input w-24" />
                    </div>
                  </fieldset>
                )}
                {more.map((f) => (
                  <FacetGroup key={f.key} facet={f} />
                ))}
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="natural" value="1" defaultChecked={filters.natural} /> Natural look
                </label>
                <button type="submit" className="btn-primary btn-sm">
                  Apply
                </button>
              </div>
            </details>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" aria-live="polite">
            <strong>{pluralise(results.length, "rug")}</strong>
          </p>
          <label className="flex items-center gap-2 text-sm">
            Sort
            <select name="sort" defaultValue={filters.sort} className="input w-auto">
              {SORTS.filter((s) => settings.priceDisplay !== "NONE" || !s.value.startsWith("price")).map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {chips.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <li key={c.label}>
                <Link href={`${basePath}${c.removeQuery}`} className="chip no-underline" aria-label={`Remove filter ${c.label}`}>
                  {c.label} <span aria-hidden>×</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={basePath} className="chip no-underline">
                Clear all
              </Link>
            </li>
          </ul>
        )}
        <noscript>
          <button type="submit" className="btn btn-sm">
            Apply filters
          </button>
        </noscript>
      </AutoSubmitForm>

      {results.length === 0 ? (
        <div className="panel my-8 text-center">
          <h2>No rugs match all of those</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {chips.length > 0 && (
              <Link href={`${basePath}${removeLastFilterQuery(filters, base)}`} className="btn">
                Remove the last filter
              </Link>
            )}
            <Link href="/rugs/finder" className="btn-primary">
              Try the Rug Finder
            </Link>
            <Link href="/contact" className="btn">
              Ask the team
            </Link>
          </div>
        </div>
      ) : (
        <div className="py-6">
          <CardGrid>
            {visible.map((r, i) => (
              <Fragment key={r.id}>
                <RugCard rug={r} priceDisplay={settings.priceDisplay} priority={i < 4} />
                {i === 7 && current === 1 && (
                  <aside className="panel col-span-2 flex flex-col justify-center md:col-span-1">
                    <p className="font-semibold">Can&apos;t decide?</p>
                    <p className="mt-1 text-sm muted">Answer 6 quick questions and we&apos;ll suggest rugs from our stock.</p>
                    <Link href="/rugs/finder" className="btn-primary mt-3">
                      Start the Rug Finder
                    </Link>
                  </aside>
                )}
              </Fragment>
            ))}
          </CardGrid>
          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3">
              {current > 1 && (
                <Link href={pageHref(current - 1)} className="btn">
                  Previous
                </Link>
              )}
              <span className="text-sm">
                Page {current} of {pages}
              </span>
              {current < pages && (
                <Link href={pageHref(current + 1)} className="btn">
                  Next
                </Link>
              )}
            </nav>
          )}
        </div>
      )}

      <section className="panel my-8">
        <h2>See these rugs in person at Castle Hill</h2>
        <p className="mt-1 text-sm muted">Colour and texture look different on screen. Save your favourites and we&apos;ll have them ready.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link href="/visit" className="btn-primary">
            Plan your visit
          </Link>
          <Link href="/shortlist" className="btn">
            View my shortlist
          </Link>
        </div>
      </section>
    </div>
  );
}
