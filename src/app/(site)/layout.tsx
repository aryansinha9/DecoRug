import { AttributionCapture, CompareTray, MobileBar } from "@/components/site/client-bits";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { JsonLd } from "@/components/site/ui";
import { env } from "@/lib/env";
import { telHref } from "@/lib/format";
import { hoursToSchema } from "@/lib/hours";
import { getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const s = await getSettings();
  return (
    <>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <CompareTray />
      <MobileBar phoneHref={telHref(s.phone)} />
      <AttributionCapture />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "HomeGoodsStore",
          name: s.storeName,
          url: env.siteUrl,
          telephone: s.phone || undefined,
          email: s.email || undefined,
          address: {
            "@type": "PostalAddress",
            streetAddress: s.streetAddress,
            addressLocality: s.suburb,
            addressRegion: s.state,
            postalCode: s.postcode,
            addressCountry: "AU",
          },
          geo: s.latitude && s.longitude ? { "@type": "GeoCoordinates", latitude: s.latitude, longitude: s.longitude } : undefined,
          openingHoursSpecification: hoursToSchema(s.openingHours),
        }}
      />
    </>
  );
}
