import type { Metadata } from "next";
import { ContactFields, EnquiryForm, Field } from "@/components/forms/EnquiryForm";
import { TrackedLink } from "@/components/site/client-bits";
import { Breadcrumbs, PageHeader } from "@/components/site/ui";
import { env } from "@/lib/env";
import { telHref } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/spam";
import { submitContact } from "../actions";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about rugs, flooring or carpet? Call, email or send us a message.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <div className="container-page max-w-2xl pb-10">
      <Breadcrumbs items={[{ label: "Contact" }]} siteUrl={env.siteUrl} />
      <PageHeader title="Contact us" intro={`We reply ${s.responseTime}.`}>
        {s.phone && (
          <TrackedLink event="phone_tap" label="contact" href={telHref(s.phone)} className="btn">
            Call {s.phone}
          </TrackedLink>
        )}
        {s.email && (
          <TrackedLink event="email_click" label="contact" href={`mailto:${s.email}`} className="btn">
            Email us
          </TrackedLink>
        )}
      </PageHeader>
      <EnquiryForm action={submitContact} token={issueFormToken()} submitLabel="Send message">
        <ContactFields />
        <Field name="message" label="Message" rows={5} required />
      </EnquiryForm>
    </div>
  );
}
