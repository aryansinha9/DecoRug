import type { Metadata } from "next";
import { ShortlistView } from "@/components/site/ShortlistClient";
import { Breadcrumbs } from "@/components/site/ui";
import { env } from "@/lib/env";
import { issueFormToken } from "@/lib/spam";
import { submitShortlist } from "../actions";

export const metadata: Metadata = { title: "My shortlist", robots: { index: false } };

export default function ShortlistPage() {
  return (
    <div className="container-page max-w-3xl pb-10">
      <Breadcrumbs items={[{ label: "My shortlist" }]} siteUrl={env.siteUrl} />
      <h1>My shortlist</h1>
      <p className="mt-1 muted">Saved on this device. Send it to us and we&apos;ll know exactly what you&apos;re interested in before you walk in.</p>
      <div className="mt-6">
        <ShortlistView action={submitShortlist} token={issueFormToken()} />
      </div>
    </div>
  );
}
