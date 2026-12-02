import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// Stock, prices and enquiries are live data: render on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: {
    default: "Rugs, Flooring & Carpet in Castle Hill | Decorug Castle Hill",
    template: "%s | Decorug Castle Hill",
  },
  description:
    "Find the perfect foundation for your home. See and feel rugs, flooring and carpet at our Castle Hill showroom, or request a quote online.",
  openGraph: { type: "website", locale: "en_AU", siteName: "Decorug Castle Hill" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
