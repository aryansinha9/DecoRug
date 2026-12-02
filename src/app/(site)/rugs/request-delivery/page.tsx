import type { Metadata } from "next";
import Link from "next/link";
import { ContactFields, EnquiryForm, Field } from "@/components/forms/EnquiryForm";
import { DeliveryItems } from "@/components/site/DeliveryItems";
import { Breadcrumbs } from "@/components/site/ui";
import { getRugsByIds } from "@/lib/catalogue/rugs";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/spam";
import { submitDeliveryRequest } from "../../actions";

export const metadata: Metadata = {
  title: "Request rug delivery",
  description: "Can't get to Castle Hill? Request delivery and we'll confirm stock, price and delivery before you pay.",
  robots: { index: false },
};

export default async function RequestDeliveryPage({ searchParams }: PageProps<"/rugs/request-delivery">) {
  const sp = await searchParams;
  const raw = (Array.isArray(sp.items) ? sp.items.join(",") : sp.items ?? "").split(",").filter(Boolean).slice(0, 10);
  const pairs = raw.map((x) => {
    const [productId, variantId] = x.split(":");
    return { productId, variantId: variantId || null };
  });
  const [rugs, settings] = await Promise.all([getRugsByIds(pairs.map((p) => p.productId)), getSettings()]);
  const rows = pairs.flatMap((p) => {
    const r = rugs.find((x) => x.id === p.productId);
    if (!r) return [];
    const valid = r.variants.find((v) => v.id === p.variantId && v.status !== "OUT_OF_STOCK");
    return [
      {
        productId: r.id,
        name: r.name,
        imageUrl: r.images[0]?.url ?? null,
        variants: r.variants.map((v) => ({
          id: v.id,
          label: v.label,
          status: v.status,
          sku: v.sku,
          priceCents: settings.priceDisplay === "ALL" ? v.priceCents : null,
        })),
        variantId: valid?.id ?? (r.variants.length === 1 ? r.variants[0].id : null),
      },
    ];
  });

  return (
    <div className="container-page max-w-2xl pb-10">
      <Breadcrumbs items={[{ label: "Rugs", href: "/rugs" }, { label: "Request delivery" }]} siteUrl={env.siteUrl} />
      <h1>Request rug delivery</h1>
      <p className="mt-2 muted">
        Can&apos;t make it to Castle Hill? Tell us where to deliver. We&apos;ll confirm stock, price, delivery cost and timing, then send you an invoice with
        a payment link. Nothing is charged until you&apos;ve approved it.
      </p>
      {settings.deliveryAreas && <p className="mt-2 text-sm">Delivery areas: {settings.deliveryAreas}</p>}

      {rows.length === 0 ? (
        <div className="panel mt-6">
          <p>Choose a rug first, then tap “Request delivery”.</p>
          <Link href="/rugs" className="btn-primary mt-3">
            Browse rugs
          </Link>
        </div>
      ) : (
        <div className="mt-6">
          <EnquiryForm action={submitDeliveryRequest} token={issueFormToken()} submitLabel="Send delivery request">
            <h2 className="text-lg">Your rugs</h2>
            <DeliveryItems initial={rows} />
            <h2 className="pt-2 text-lg">Your details</h2>
            <ContactFields showSuburb={false} />
            <h2 className="pt-2 text-lg">Delivery address</h2>
            <Field name="address" label="Street address" required autoComplete="street-address" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="deliverySuburb" label="Suburb" required autoComplete="address-level2" />
              <Field name="deliveryPostcode" label="Postcode" required inputMode="numeric" autoComplete="postal-code" />
            </div>
            <Field name="accessNotes" label="Access notes" rows={2} placeholder="Stairs, apartment, gate code, parking…" />
            <Field name="message" label="Any questions?" rows={3} />
          </EnquiryForm>
        </div>
      )}
    </div>
  );
}
