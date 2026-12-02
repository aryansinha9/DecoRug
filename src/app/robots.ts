import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/api", "/thank-you", "/shortlist", "/rugs/compare", "/rugs/request-delivery"] },
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
