import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma, ProductStatus } from "@prisma/client";
import { PageTitle, Empty } from "@/components/dashboard/ui";
import { StockControl } from "@/components/dashboard/StockControl";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { daysFromNow } from "@/lib/dates";
import { formatPrice, relativeDays, sizeLabel } from "@/lib/format";
import { getSettings } from "@/lib/settings";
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

export default async function RugInventoryPage({ searchParams }: PageProps<"/dashboard/rugs">) {
  const user = await requireUser("products.describe");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const settings = await getSettings();
  const staleBefore = daysFromNow(-settings.stockRules.staleStockDays);

  const where: Prisma.ProductWhereInput = {
    category: "RUG",
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
      ],
    }),
    ...(["PUBLISHED", "DRAFT", "HIDDEN", "DISCONTINUED"].includes(filter) ? { status: filter as ProductStatus } : { status: { not: "DISCONTINUED" } }),
    ...(filter === "featured" && { featured: true }),
    ...(filter === "low" && { variants: { some: { active: true, stock: { lte: 2 }, madeToOrder: false } } }),
    ...(filter === "stale" && { variants: { some: { active: true, stockCheckedAt: { lt: staleBefore } } } }),
  };
  const rugs = await db.product.findMany({
    where,
    include: { variants: { orderBy: [{ sortOrder: "asc" }, { widthCm: "asc" }] }, images: { take: 1, orderBy: { sortOrder: "asc" } } },
    orderBy: [{ featured: "desc" }, { name: "asc" }],
    take: 300,
  });
  const canStock = can(user.role, "stock.adjust");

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
        <input name="q" defaultValue={q} placeholder="Search name, brand or code" className="input max-w-xs" />
        <select name="filter" defaultValue={filter} className="input w-auto">
          {STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <button className="btn">Filter</button>
      </form>
      <p className="mb-2 text-sm muted">
        {rugs.length} rugs · Tap −1 / +1 to change stock for a size. The website updates straight away.
      </p>
      {rugs.length === 0 ? (
        <Empty>No rugs match.</Empty>
      ) : (
        <ul className="space-y-3">
          {rugs.map((r) => (
            <li key={r.id} className="card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/dashboard/products/${r.id}`} className="font-medium">
                    {r.name}
                  </Link>
                  <span className="ml-2 text-xs muted">
                    {r.status.toLowerCase()}
                    {r.featured && " · ★ featured"}
                    {r.images.length === 0 && " · no photos"}
                  </span>
                </div>
                <Link href={`/rugs/${r.slug}`} target="_blank" className="text-xs">
                  View on site ↗
                </Link>
              </div>
              <table className="table mt-2">
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Code</th>
                    <th className="hidden sm:table-cell">Price</th>
                    <th>Customers see</th>
                    <th>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {r.variants.map((v) => {
                    const status = stockStatus(v, settings.stockRules);
                    return (
                      <tr key={v.id} className={v.active ? "" : "opacity-50"}>
                        <td>{sizeLabel(v)}</td>
                        <td className="font-mono text-xs">{v.sku}</td>
                        <td className="hidden sm:table-cell">{formatPrice(v.priceCents) ?? "—"}</td>
                        <td>
                          <span className={`badge badge-${status.toLowerCase()}`}>{STOCK_LABELS[status]}</span>
                          <p className={`text-xs ${isStale(v.stockCheckedAt, settings.stockRules) ? "text-danger" : "muted"}`}>Checked {relativeDays(v.stockCheckedAt)}</p>
                        </td>
                        <td>{canStock ? <StockControl variantId={v.id} stock={v.stock} compact /> : v.stock}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
