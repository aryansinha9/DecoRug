import type { Metadata } from "next";
import { RugCatalogue } from "@/components/site/RugCatalogue";
import { Breadcrumbs } from "@/components/site/ui";
import { parseFilters } from "@/lib/catalogue/filters";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Rugs in Castle Hill — see them in store",
  description: "Browse rugs by room, size, colour and style. Every rug can be seen and felt at our Castle Hill showroom.",
  alternates: { canonical: "/rugs" },
};

export default async function AllRugsPage({ searchParams }: PageProps<"/rugs">) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: "Rugs" }]} siteUrl={env.siteUrl} />
      <header className="pb-4">
        <h1>Rugs you can see and feel at Castle Hill</h1>
      </header>
      <RugCatalogue filters={filters} basePath="/rugs" page={page} />
    </div>
  );
}
