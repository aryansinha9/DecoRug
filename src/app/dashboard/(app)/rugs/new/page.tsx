import type { Metadata } from "next";
import { NewProductForm } from "@/components/dashboard/NewProductForm";
import { PageTitle } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add a rug" };

export default async function NewRugPage() {
  await requireUser("products.edit");
  return (
    <div className="max-w-3xl">
      <PageTitle title="Add a rug" back={{ href: "/dashboard/rugs", label: "Rug inventory" }} />
      <NewProductForm category="RUG" types={[]} />
    </div>
  );
}
