import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma, ProductStatus } from "@prisma/client";
import { ExpandAllButtons, InventoryGroup } from "@/components/dashboard/InventoryGroups";
import { PageTitle, Empty } from "@/components/dashboard/ui";
import { StockControl } from "@/components/dashboard/StockControl";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { daysFromNow } from "@/lib/dates";
import { formatPrice, relativeDays, sizeLabel } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { SIZE_GROUPS, sizeGroup } from "@/lib/sizing";
import { isStale, stockStatus, STOCK_LABELS } from "@/lib/stock";

export const metadata: Metadata = { title: "Rug inventory" };

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All (not discontinued)" },
  { value: "PUBLISHED", label: "Published" },
  { value: "DRAFT", label: "Draft" },
  { value: "HIDDEN", label: "Hidden" },
  { value: "DISCONTINUED", label: "Discontinued" },
  { value: "featured", label: "Featured" },
  { value: "low", label: "Low or out of stock" },
  { value: "stale", label: "Stock not checked recently" },
];

const NO_RANGE = "__none";
const rangeKey = (range: string | null) => range?.trim().replace(/\s+/g, " ").toLowerCase() || NO_RANGE;
const byText = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });

export default async function RugInventoryPage({ searchParams }: PageProps<"/dashboard/rugs">) {
  const user = await requireUser("products.describe");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const sizeFilter = typeof sp.size === "string" ? sp.size : "";
  const rangeFilter = typeof sp.range === "string" ? sp.range : "";
  const settings = await getSettings();
  const staleBefore = daysFromNow(-settings.stockRules.staleStockDays);

  const where: Prisma.ProductWhereInput = {
    category: "RUG",
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { range: { contains: q, mode: "insensitive" } },
        { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
      ],
    }),
    ...(["PUBLISHED", "DRAFT", "HIDDEN", "DISCONTINUED"].includes(filter) ? { status: filter as ProductStatus } : { status: { not: "DISCONTINUED" } }),
    ...(filter === "featured" && { featured: true }),
  };
  const rugs = await db.product.findMany({
    where,
    include: { variants: { orderBy: [{ sortOrder: "asc" }, { widthCm: "asc" }] }, images: { take: 1, orderBy: { sortOrder: "asc" } } },
    orderBy: { name: "asc" },
    take: 2000,
  });
  const canStock = can(user.role, "stock.adjust");

  // Range names as staff typed them, matched regardless of capitals and spacing.
  const rangeNames = new Map<string, string>();
  for (const r of rugs) if (r.range?.trim() && !rangeNames.has(rangeKey(r.range))) rangeNames.set(rangeKey(r.range), r.range.trim());
  const rangeOptions = [...rangeNames.entries()].sort((a, b) => byText(a[1], b[1]));
  const rangeLabel = (key: string) => (key === NO_RANGE ? "No range" : rangeNames.get(key) ?? key);

  // One row per size, so each size sits in its size group with its own stock.
  type Row = { rug: (typeof rugs)[number]; variant: (typeof rugs)[number]["variants"][number]; group: string; range: string };
  const rows: Row[] = rugs
    .filter((rug) => !rangeFilter || rangeKey(rug.range) === rangeFilter)
    .flatMap((rug) =>
      rug.variants.map((variant) => ({ rug, variant, group: sizeGroup(variant, rug.shape).key, range: rangeKey(rug.range) })),
    )
    .filter(({ variant, group }) => {
      if (sizeFilter && group !== sizeFilter) return false;
      if (filter === "low") return variant.active && !variant.madeToOrder && variant.stock <= 2;
      if (filter === "stale") return variant.active && variant.stockCheckedAt < staleBefore;
      return true;
    });
  const noSizes = filter === "low" || filter === "stale" || sizeFilter ? [] : rugs.filter((r) => r.variants.length === 0 && (!rangeFilter || rangeKey(r.range) === rangeFilter));

  // Size group → range → rows (by rug name, then size).
  const sections = SIZE_GROUPS.map((g) => {
    const inGroup = rows.filter((r) => r.group === g.key);
    const ranges = [...new Set(inGroup.map((r) => r.range))]
      .sort((a, b) => (a === NO_RANGE ? 1 : b === NO_RANGE ? -1 : byText(rangeLabel(a), rangeLabel(b))))
      .map((range) => ({
        range,
        units: inGroup.filter((r) => r.range === range).reduce((n, r) => n + (r.variant.active ? r.variant.stock : 0), 0),
        rows: inGroup
          .filter((r) => r.range === range)
          .sort((a, b) => byText(a.rug.name, b.rug.name) || a.variant.widthCm * a.variant.lengthCm - b.variant.widthCm * b.variant.lengthCm),
      }));
    return { group: g, count: inGroup.length, units: inGroup.reduce((n, r) => n + (r.variant.active ? r.variant.stock : 0), 0), ranges };
  }).filter((s) => s.count > 0);

  const rugCount = new Set(rows.map((r) => r.rug.id)).size + noSizes.length;
  const anyFilter = Boolean(q || filter || sizeFilter || rangeFilter);
  // A search or a narrow filter opens every group so the results are visible.
  const showAll = Boolean(q || sizeFilter || rangeFilter || filter === "low" || filter === "stale");

  return (
    <div>
      <PageTitle title="Rug inventory">
        {can(user.role, "products.edit") && (
          <>
            <Link href="/dashboard/rugs/import" className="btn">
              Import from spreadsheet
            </Link>
            <Link href="/dashboard/rugs/new" className="btn-primary">
              Add a rug
            </Link>
          </>
        )}
      </PageTitle>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, brand, range or code" className="input max-w-xs" aria-label="Search" />
        <select name="size" defaultValue={sizeFilter} className="input w-auto" aria-label="Size">
          <option value="">All sizes</option>
          {SIZE_GROUPS.map((g) => (
            <option key={g.key} value={g.key}>
              {g.label}
            </option>
          ))}
        </select>
        <select name="range" defaultValue={rangeFilter} className="input w-auto" aria-label="Range">
          <option value="">All ranges</option>
          {rangeOptions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
          <option value={NO_RANGE}>No range</option>
        </select>
        <select name="filter" defaultValue={filter} className="input w-auto" aria-label="Status">
          {STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <button className="btn">Filter</button>
        {anyFilter && (
          <Link href="/dashboard/rugs" className="btn">
            Clear
          </Link>
        )}
      </form>

      <p className="mb-3 text-sm muted">
        {rugCount} {rugCount === 1 ? "rug" : "rugs"} · {rows.length} {rows.length === 1 ? "size" : "sizes"}, grouped by size, then range. A size within
        about 20–30 cm of a standard size (e.g. 200 × 300) is grouped with it. Tap −1 / +1 to change stock; the website updates straight away.
      </p>

      {sections.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {sections.length > 1 ? (
            <nav className="flex flex-wrap gap-2 text-sm" aria-label="Jump to size">
              {sections.map((s) => (
                <a key={s.group.key} href={`#size-${s.group.key}`} className="btn btn-sm">
                  {s.group.label} <span className="muted">({s.count})</span>
                </a>
              ))}
            </nav>
          ) : (
            <span />
          )}
          <ExpandAllButtons />
        </div>
      )}

      {sections.length === 0 && noSizes.length === 0 ? (
        <Empty>No rugs match.</Empty>
      ) : (
        <div className="space-y-4">
          {sections.map((s) => (
            <InventoryGroup
              key={s.group.key}
              id={`size-${s.group.key}`}
              level="size"
              forceOpen={showAll}
              summary={
                <>
                  <span>{s.group.label}</span>
                  <span className="text-sm font-normal muted">
                    {s.count} {s.count === 1 ? "rug" : "rugs"} · {s.units} in stock · {s.ranges.length} {s.ranges.length === 1 ? "range" : "ranges"}
                  </span>
                </>
              }
            >
              {s.ranges.map(({ range, units, rows: rangeRows }) => (
                <InventoryGroup
                  key={range}
                  id={`size-${s.group.key}--${range.replace(/[^a-z0-9]+/g, "-")}`}
                  level="range"
                  forceOpen={showAll}
                  summary={
                    <>
                      <span className="font-semibold">{rangeLabel(range)}</span>
                      <span className="text-sm font-normal muted">
                        {rangeRows.length} {rangeRows.length === 1 ? "rug" : "rugs"} · {units} in stock
                      </span>
                    </>
                  }
                >
                  <div className="overflow-x-auto">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Rug</th>
                          <th>Size</th>
                          <th className="hidden md:table-cell">Code</th>
                          <th className="hidden sm:table-cell">Price</th>
                          <th>Customers see</th>
                          <th>Stock</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rangeRows.map(({ rug, variant: v }) => {
                          const status = stockStatus(v, settings.stockRules);
                          return (
                            <tr key={v.id} className={v.active ? "" : "opacity-50"}>
                              <td>
                                <Link href={`/dashboard/products/${rug.id}`} className="font-medium">
                                  {rug.name}
                                </Link>
                                <span className="block text-xs muted">
                                  {[
                                    rug.status !== "PUBLISHED" && rug.status.toLowerCase(),
                                    rug.featured && "★ featured",
                                    rug.images.length === 0 && "no photos",
                                    !v.active && "size hidden",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              </td>
                              <td className="whitespace-nowrap">{sizeLabel(v)}</td>
                              <td className="hidden font-mono text-xs md:table-cell">{v.sku}</td>
                              <td className="hidden sm:table-cell">{formatPrice(v.priceCents) ?? "—"}</td>
                              <td>
                                <span className={`badge badge-${status.toLowerCase()}`}>{STOCK_LABELS[status]}</span>
                                <p className={`text-xs ${isStale(v.stockCheckedAt, settings.stockRules) ? "text-danger" : "muted"}`}>
                                  Checked {relativeDays(v.stockCheckedAt)}
                                </p>
                              </td>
                              <td>{canStock ? <StockControl variantId={v.id} stock={v.stock} compact /> : v.stock}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </InventoryGroup>
              ))}
            </InventoryGroup>
          ))}

          {noSizes.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl">No sizes yet</h2>
              <ul className="card space-y-1 p-3 text-sm">
                {noSizes.map((r) => (
                  <li key={r.id}>
                    <Link href={`/dashboard/products/${r.id}#sizes`}>{r.name}</Link> <span className="muted">· add a size so it can be published</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
