import type { Metadata } from "next";
import Link from "next/link";
import { NewProductForm } from "@/components/dashboard/NewProductForm";
import { PageTitle } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Add flooring or carpet" };

export default async function NewSurfacePage({ searchParams }: PageProps<"/dashboard/catalogue/new">) {
  await requireUser("products.edit");
  const sp = await searchParams;
  const category = sp.category === "CARPET" ? "CARPET" : "FLOORING";
  const types = await db.productType.findMany({ where: { category }, orderBy: { sortOrder: "asc" } });
  return (
    <div className="max-w-3xl">
      <PageTitle title={`Add ${category === "CARPET" ? "carpet" : "flooring"}`} back={{ href: "/dashboard/catalogue", label: "Flooring & carpet" }} />
      {types.length === 0 ? (
        <p className="panel">
          Create a {category.toLowerCase()} type first (e.g. Hybrid, Wool). <Link href="/dashboard/catalogue/types">Manage types</Link>
        </p>
      ) : (
        <NewProductForm category={category} types={types.map((t) => ({ value: t.id, label: t.name }))} />
      )}
    </div>
  );
}
