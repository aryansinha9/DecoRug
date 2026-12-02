import type { Metadata } from "next";
import { ContactFields, EnquiryForm, Field } from "@/components/forms/EnquiryForm";
import { TrackedLink } from "@/components/site/client-bits";
import { ShortlistView } from "@/components/site/ShortlistClient";
import { Breadcrumbs, Img } from "@/components/site/ui";
import { IN_STORE, WHAT_TO_BRING } from "@/lib/content";
import { env } from "@/lib/env";
import { formatDate, telHref } from "@/lib/format";
import { formatDayHours, openState, WEEKDAY_LABELS, WEEKDAYS } from "@/lib/hours";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/spam";
import { submitConsultation, submitContact, submitShortlist } from "../actions";

export const metadata: Metadata = {
  title: "Visit our Castle Hill showroom",
  description: "See it. Feel it. Find the right one. Address, opening hours, parking and what to bring to the Decorug Castle Hill showroom.",
  alternates: { canonical: "/visit" },
};

export default async function VisitPage() {
  const s = await getSettings();
  const state = openState(s.openingHours, s.specialHours, s.timezone);
  const upcoming = s.specialHours.filter((h) => h.date >= new Date().toISOString().slice(0, 10)).slice(0, 5);

  return (
    <div className="pb-10">
      {/* 1. Hero */}
      <section className="container-page">
        <Breadcrumbs items={[{ label: "Visit Us" }]} siteUrl={env.siteUrl} />
        <div className="grid gap-6 md:grid-cols-2 md:items-center">
          <div>
            <h1>See it. Feel it. Find the right one.</h1>
            <div className="mt-4 flex flex-wrap gap-2">
              <TrackedLink event="directions_click" label="visit-hero" href={s.directionsUrl} target="_blank" rel="noopener" className="btn-primary">
                Get directions
              </TrackedLink>
              {s.phone && (
                <TrackedLink event="phone_tap" label="visit-hero" href={telHref(s.phone)} className="btn">
                  Call {s.phone}
                </TrackedLink>
              )}
            </div>
          </div>
          <Img src={null} alt="The showroom floor at Decorug Castle Hill" priority />
        </div>
      </section>

      {/* 2. Open now strip */}
      <section className="mt-6 border-y border-border bg-surface py-3">
        <p className="container-page text-sm">
          <strong>{state.summary}</strong>
          {state.todayNote && ` (${state.todayNote})`} · {s.fullAddress}
          {s.phone && (
            <>
              {" · "}
              <TrackedLink event="phone_tap" label="visit-strip" href={telHref(s.phone)}>
                {s.phone}
              </TrackedLink>
            </>
          )}
          {s.parking && ` · ${s.parking}`}
        </p>
      </section>

      <div className="container-page">
        {/* 3. What you can do in store */}
        <section className="section" id="in-store">
          <h2>What you can do in store</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {IN_STORE.map((x) => (
              <li key={x}>✓ {x}</li>
            ))}
          </ul>
        </section>

        {/* 4. Our showroom */}
        <section className="section" id="our-showroom">
          <h2>Our showroom</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Img key={n} src={null} alt={`Showroom photo ${n}`} />
            ))}
          </div>
          <p className="mt-4 max-w-2xl muted">A short paragraph about the team and the store goes here (content to be supplied by the store).</p>
        </section>

        {/* 5. What to bring */}
        <section className="section" id="what-to-bring">
          <h2>What to bring</h2>
          <p className="mt-1 muted">A few things make your visit much more productive:</p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {WHAT_TO_BRING.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>

        {/* 6. Send your shortlist before you come */}
        <section className="section" id="send-shortlist">
          <h2>Send your shortlist before you come</h2>
          <p className="mt-1 muted">Tell us what you&apos;ve saved and when you&apos;re coming, and we&apos;ll have it ready.</p>
          <div className="mt-4 max-w-3xl">
            <ShortlistView action={submitShortlist} token={issueFormToken()} compact />
          </div>
        </section>

        {/* 7. Getting here */}
        <section className="section" id="getting-here">
          <h2>Getting here</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {s.mapEmbedUrl ? (
              <iframe
                title={`Map showing ${s.storeName}`}
                src={s.mapEmbedUrl}
                className="aspect-[4/3] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <Img src={null} alt="Map" />
            )}
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-medium">Address</dt>
                <dd>{s.fullAddress}</dd>
              </div>
              {s.parking && (
                <div>
                  <dt className="font-medium">Parking</dt>
                  <dd>{s.parking}</dd>
                </div>
              )}
              {s.publicTransport && (
                <div>
                  <dt className="font-medium">Public transport</dt>
                  <dd>{s.publicTransport}</dd>
                </div>
              )}
              {s.accessibility && (
                <div>
                  <dt className="font-medium">Accessibility</dt>
                  <dd>{s.accessibility}</dd>
                </div>
              )}
              <TrackedLink event="directions_click" label="getting-here" href={s.directionsUrl} target="_blank" rel="noopener" className="btn">
                Open in Google Maps
              </TrackedLink>
            </dl>
          </div>
        </section>

        {/* 8. Opening hours */}
        <section className="section" id="hours">
          <h2>Opening hours</h2>
          <table className="table mt-3 max-w-md">
            <tbody>
              {WEEKDAYS.map((d) => (
                <tr key={d}>
                  <th scope="row">{WEEKDAY_LABELS[d]}</th>
                  <td>{formatDayHours(s.openingHours[d])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {upcoming.length > 0 && (
            <ul className="mt-3 text-sm">
              {upcoming.map((h) => (
                <li key={h.date}>
                  {formatDate(h.date + "T12:00:00Z")}: {h.closed ? "Closed" : `${h.open}–${h.close}`}
                  {h.note && ` (${h.note})`}
                </li>
              ))}
            </ul>
          )}
          {s.holidayNote && <p className="mt-2 text-sm muted">{s.holidayNote}</p>}
        </section>

        <div className="grid gap-10 md:grid-cols-2">
          {/* 9. Contact */}
          <section className="section" id="contact">
            <h2>Not ready to visit?</h2>
            <p className="mt-1 text-sm muted">Send us a question.</p>
            <div className="mt-4">
              <EnquiryForm action={submitContact} token={issueFormToken()} submitLabel="Send message">
                <ContactFields showSuburb={false} />
                <Field name="message" label="Message" rows={4} required />
              </EnquiryForm>
            </div>
          </section>

          {/* 10. Consultation request (live booking is phase 4) */}
          <section className="section" id="consultation">
            <h2>Prefer a consultation?</h2>
            <p className="mt-1 text-sm muted">For bigger projects, request a time to talk to a specialist. We&apos;ll call to confirm.</p>
            <div className="mt-4">
              <EnquiryForm action={submitConsultation} token={issueFormToken()} submitLabel="Request a consultation">
                <ContactFields />
                <div>
                  <label htmlFor="f-topic" className="label">
                    What&apos;s it about?
                  </label>
                  <select id="f-topic" name="topic" className="input">
                    <option value="">Not sure</option>
                    <option value="Rugs">Rugs</option>
                    <option value="Flooring">Flooring</option>
                    <option value="Carpet">Carpet</option>
                    <option value="Whole home">Whole home</option>
                  </select>
                </div>
                <Field name="preferredTime" label="Preferred day and time" placeholder="e.g. Saturday morning" />
                <Field name="message" label="Tell us about the project" rows={3} />
              </EnquiryForm>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
