import type { Metadata } from "next";
import { FinderWizard } from "@/components/site/FinderWizard";
import { Breadcrumbs } from "@/components/site/ui";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Rug Finder — find the right rug in six questions",
  description: "Not sure which rug size or style works? Answer six quick questions and see matching rugs from our Castle Hill stock.",
  alternates: { canonical: "/rugs/finder" },
};

export default async function FinderPage() {
  const s = await getSettings();
  return (
    <div className="container-page pb-12">
      <Breadcrumbs items={[{ label: "Rugs", href: "/rugs" }, { label: "Rug Finder" }]} siteUrl={env.siteUrl} />
      <header className="mx-auto max-w-2xl pb-6">
        <h1>Find your rug</h1>
        <p className="mt-1 muted">Six quick questions. Skip anything you&apos;re not sure about.</p>
      </header>
      <FinderWizard showBudget={s.priceDisplay !== "NONE"} />
    </div>
  );
}
