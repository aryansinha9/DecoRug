import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrackedLink } from "@/components/site/client-bits";
import { ClearQuoteDraft } from "@/components/site/QuoteWizard";
import { getThankYou } from "@/lib/enquiries/create";
import { ENQUIRY_TYPE_CUSTOMER, nextSteps } from "@/lib/enquiries/meta";
import { WHAT_TO_BRING } from "@/lib/content";
import { telHref } from "@/lib/format";
import { formatDayHours, openState } from "@/lib/hours";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function ThankYouPage({ params }: PageProps<"/thank-you/[token]">) {
  const { token } = await params;
  const s = await getSettings();
  // "received" is shown when spam checks silently drop a submission.
  const e = token === "received" ? null : await getThankYou(token);
  if (token !== "received" && !e) notFound();
  const state = openState(s.openingHours, s.specialHours, s.timezone);
  const label = e ? ENQUIRY_TYPE_CUSTOMER[e.type] : "enquiry";

  return (
    <div className="container-page max-w-2xl py-10">
      <h1>{e ? `Thank you, ${e.firstName}. Your ${label} is with our team.` : "Thank you. Your enquiry is with our team."}</h1>
      <p className="mt-3">
        We&apos;ll review your details and be in touch <strong>{s.responseTime}</strong>.
        {e?.type === "SHORTLIST" ? " We'll check availability and can have these ready when you visit." : " Want to see samples sooner? Visit us at Castle Hill."}
      </p>
      {e && <p className="mt-1 text-sm muted">Your reference: {e.reference}</p>}

      {e && e.items.length > 0 && (
        <ul className="mt-4 list-disc pl-5 text-sm">
          {e.items.map((i, n) => (
            <li key={n}>
              {i.name}
              {i.sizeLabel && ` — ${i.sizeLabel}`}
            </li>
          ))}
        </ul>
      )}

      <section className="mt-8">
        <h2>What happens next</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {nextSteps(e?.type ?? "GENERAL").map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="panel mt-8 space-y-2">
        <h2>Visit the showroom</h2>
        <p>{s.fullAddress}</p>
        <p>
          <strong>{state.summary}</strong>
          {state.today && ` (today ${formatDayHours(state.today)})`}
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          <TrackedLink event="directions_click" label="thank-you" href={s.directionsUrl} target="_blank" rel="noopener" className="btn-primary">
            Directions
          </TrackedLink>
          {s.phone && (
            <TrackedLink event="phone_tap" label="thank-you" href={telHref(s.phone)} className="btn">
              Call {s.phone}
            </TrackedLink>
          )}
        </div>
      </section>

      <section className="mt-8" id="what-to-bring">
        <h2>What to bring</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {WHAT_TO_BRING.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <Link href="/visit" className="btn mt-4">
          Plan your visit
        </Link>
      </section>
      {e && ["FLOORING_QUOTE", "CARPET_QUOTE", "FLOORING_CARPET_QUOTE"].includes(e.type) && <ClearQuoteDraft />}
    </div>
  );
}
