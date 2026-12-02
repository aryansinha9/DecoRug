import type { Metadata } from "next";
import Link from "next/link";
import type { ProductCategory, ProductStatus } from "@prisma/client";
import { Empty, PageTitle } from "@/components/dashboard/ui";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { surfaceHref } from "@/lib/catalogue/surfaces";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Flooring & carpet" };

export default async function CataloguePage({ searchParams }: PageProps<"/dashboard/catalogue">) {
  const user = await requireUser("products.describe");
  const sp = await searchParams;
  const category = (sp.category === "CARPET" ? "CARPET" : sp.category === "FLOORING" ? "FLOORING" : undefined) as ProductCategory | undefined;
  const status = typeof sp.status === "string" && sp.status ? (sp.status as ProductStatus) : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const products = await db.product.findMany({
    where: {
      category: category ?? { in: ["FLOORING", "CARPET"] },
      ...(status && { status }),
      ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { brand: { contains: q, mode: "insensitive" } }, { colourName: { contains: q, mode: "insensitive" } }] }),
    },
    include: { type: { select: { name: true, slug: true } }, _count: { select: { images: true } } },
    orderBy: [{ category: "asc" }, { type: { sortOrder: "asc" } }, { name: "asc" }],
  });
  const canEdit = can(user.role, "products.edit");

  return (
    <div>
      <PageTitle title="Flooring & carpet">
        {canEdit && (
          <>
            <Link href="/dashboard/catalogue/types" className="btn">
              Types & type pages
            </Link>
            <Link href="/dashboard/catalogue/new?category=FLOORING" className="btn-primary">
              Add flooring
            </Link>
            <Link href="/dashboard/catalogue/new?category=CARPET" className="btn-primary">
              Add carpet
            </Link>
          </>
        )}
      </PageTitle>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search" className="input max-w-xs" />
        <select name="category" defaultValue={category ?? ""} className="input w-auto">
          <option value="">Flooring and carpet</option>
          <option value="FLOORING">Flooring</option>
          <option value="CARPET">Carpet</option>
        </select>
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">Any status</option>
          {["PUBLISHED", "DRAFT", "HIDDEN", "DISCONTINUED"].map((s) => (
            <option key={s} value={s}>
              {s.toLowerCase()}
            </option>
          ))}
        </select>
        <button className="btn">Filter</button>
      </form>
      {products.length === 0 ? (
        <Empty>No products yet.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Colour</th>
                <th>Status</th>
                <th>Photos</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/dashboard/products/${p.id}`}>{p.name}</Link>
                    {p.featured && " ★"}
                    <p className="text-xs muted">{p.brand}</p>
                  </td>
                  <td>
                    {p.category === "FLOORING" ? "Flooring" : "Carpet"} · {p.type?.name ?? "—"}
                  </td>
                  <td>{p.colourName}</td>
                  <td>{p.status.toLowerCase()}</td>
                  <td>{p._count.images}</td>
                  <td>
                    <Link href={surfaceHref(p.category as "FLOORING" | "CARPET", p.type?.slug, p.slug)} target="_blank" className="text-xs">
                      View ↗
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
