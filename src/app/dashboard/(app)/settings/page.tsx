import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Check, Section, Select, Text, TextArea } from "@/components/dashboard/form";
import { PageTitle } from "@/components/dashboard/ui";
import { saveSettings } from "@/app/dashboard/actions/settings";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { parseOpeningHours, parseSpecialHours, WEEKDAY_LABELS, WEEKDAYS } from "@/lib/hours";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireUser("settings.manage");
  const s = await db.storeSettings.findUnique({ where: { id: "store" } });
  const hours = parseOpeningHours(s?.openingHours);
  const special = parseSpecialHours(s?.specialHours);
  const socials = (s?.socials ?? {}) as Record<string, string>;

  return (
    <div className="max-w-4xl">
      <PageTitle title="Settings">
        <Link href="/dashboard/settings/staff" className="btn">
          Staff accounts
        </Link>
        <Link href="/dashboard/settings/emails" className="btn">
          Email log
        </Link>
      </PageTitle>
      <p className="mb-6 text-sm muted">These appear in the header, footer, Visit Us, thank-you pages, emails and stock labels across the site.</p>
      <ActionForm action={saveSettings} submitLabel="Save settings" className="space-y-6">
        <Section title="Store details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text name="storeName" label="Store name" defaultValue={s?.storeName} />
            <Text name="phone" label="Phone" defaultValue={s?.phone} />
            <Text name="email" label="Public email" defaultValue={s?.email} />
            <Text name="streetAddress" label="Street address" defaultValue={s?.streetAddress} />
            <Text name="suburb" label="Suburb" defaultValue={s?.suburb} />
            <div className="grid grid-cols-2 gap-2">
              <Text name="state" label="State" defaultValue={s?.state} />
              <Text name="postcode" label="Postcode" defaultValue={s?.postcode} />
            </div>
            <Text name="latitude" label="Latitude (optional)" defaultValue={s?.latitude} />
            <Text name="longitude" label="Longitude (optional)" defaultValue={s?.longitude} />
            <Text name="mapsUrl" label="Google Maps link (optional)" defaultValue={s?.mapsUrl} hint="Your Google Business Profile link. Leave blank to search by address." />
            <Text name="mapEmbedUrl" label="Map embed URL (optional)" defaultValue={s?.mapEmbedUrl} hint="From Google Maps → Share → Embed a map (the src=… part)." />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <TextArea name="parking" label="Parking" defaultValue={s?.parking} rows={2} />
            <TextArea name="publicTransport" label="Public transport" defaultValue={s?.publicTransport} rows={2} />
            <TextArea name="accessibility" label="Accessibility" defaultValue={s?.accessibility} rows={2} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Text name="instagram" label="Instagram URL" defaultValue={socials.instagram} />
            <Text name="facebook" label="Facebook URL" defaultValue={socials.facebook} />
          </div>
        </Section>

        <Section title="Opening hours" description="24-hour times. Tick Closed for days you're shut.">
          <table className="table">
            <tbody>
              {WEEKDAYS.map((d) => (
                <tr key={d}>
                  <th scope="row" className="w-32">
                    {WEEKDAY_LABELS[d]}
                  </th>
                  <td>
                    <input name={`${d}_open`} type="time" defaultValue={hours[d]?.open ?? ""} className="input w-32" aria-label={`${WEEKDAY_LABELS[d]} opens`} />
                  </td>
                  <td>
                    <input name={`${d}_close`} type="time" defaultValue={hours[d]?.close ?? ""} className="input w-32" aria-label={`${WEEKDAY_LABELS[d]} closes`} />
                  </td>
                  <td>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name={`${d}_closed`} defaultChecked={!hours[d]} /> Closed
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 space-y-4">
            <TextArea
              name="specialHours"
              label="Public holidays and special hours"
              rows={4}
              defaultValue={special.map((h) => `${h.date} ${h.closed ? "closed" : `${h.open}-${h.close}`}${h.note ? ` ${h.note}` : ""}`).join("\n")}
              hint="One per line: 2026-12-25 closed Christmas Day — or — 2026-12-24 09:00-14:00 Christmas Eve"
            />
            <Text name="holidayNote" label="Holiday note" defaultValue={s?.holidayNote} />
          </div>
        </Section>

        <Section title="Enquiries and emails">
          <div className="grid gap-4">
            <Text name="responseTime" label="Response-time promise" defaultValue={s?.responseTime} hint="Shown on thank-you pages and emails, e.g. “within one business day”." />
            <TextArea name="notificationEmails" label="Send new enquiry notifications to" defaultValue={s?.notificationEmails.join("\n")} rows={2} hint="One email per line." />
            <TextArea name="deliveryAreas" label="Delivery areas and policy (shown on Request delivery)" defaultValue={s?.deliveryAreas} rows={2} />
            <Text name="whyVisitLine" label="“Why visit us” line (footer)" defaultValue={s?.whyVisitLine} />
          </div>
        </Section>

        <Section title="Prices and stock labels" description="Customers never see exact counts — only these labels.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              name="priceDisplay"
              label="Show rug prices"
              defaultValue={s?.priceDisplay ?? "ALL"}
              options={[
                { value: "ALL", label: "All prices" },
                { value: "FROM", label: "“From $X” only" },
                { value: "NONE", label: "None (price on enquiry)" },
              ]}
            />
            <Text name="inStockThreshold" label="“In stock” when at least" type="number" defaultValue={s?.inStockThreshold ?? 3} hint="Below this (but above 0) shows “Limited availability”." />
            <Text name="staleStockDays" label="Count goes stale after (days)" type="number" defaultValue={s?.staleStockDays ?? 14} hint="Stale sizes show “Enquire about availability”." />
            <div className="pt-6">
              <Check name="showOutOfStock" label="Show out-of-stock sizes on the website" defaultChecked={s?.showOutOfStock ?? true} />
            </div>
          </div>
        </Section>
      </ActionForm>
    </div>
  );
}
