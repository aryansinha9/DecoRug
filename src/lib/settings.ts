import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { parseOpeningHours, parseSpecialHours, type OpeningHours, type SpecialHours, DEFAULT_HOURS } from "@/lib/hours";
import type { StockRules } from "@/lib/stock";

export type PriceDisplay = "ALL" | "FROM" | "NONE";

export type Settings = {
  storeName: string;
  phone: string;
  email: string;
  streetAddress: string;
  suburb: string;
  state: string;
  postcode: string;
  fullAddress: string;
  latitude: number | null;
  longitude: number | null;
  mapsUrl: string;
  directionsUrl: string;
  mapEmbedUrl: string | null;
  parking: string | null;
  publicTransport: string | null;
  accessibility: string | null;
  openingHours: OpeningHours;
  specialHours: SpecialHours[];
  holidayNote: string | null;
  timezone: string;
  responseTime: string;
  whyVisitLine: string | null;
  socials: Record<string, string>;
  deliveryAreas: string | null;
  priceDisplay: PriceDisplay;
  stockRules: StockRules;
  showOutOfStock: boolean;
  notificationEmails: string[];
};

export const getSettings = cache(async (): Promise<Settings> => {
  const row =
    (await db.storeSettings.findUnique({ where: { id: "store" } })) ??
    (await db.storeSettings.create({ data: { id: "store", openingHours: DEFAULT_HOURS, notificationEmails: [] } }));

  const fullAddress = [row.streetAddress, `${row.suburb} ${row.state} ${row.postcode}`.trim()]
    .filter(Boolean)
    .join(", ");
  const destination = encodeURIComponent(`${row.storeName}, ${fullAddress}`);

  return {
    storeName: row.storeName,
    phone: row.phone,
    email: row.email,
    streetAddress: row.streetAddress,
    suburb: row.suburb,
    state: row.state,
    postcode: row.postcode,
    fullAddress,
    latitude: row.latitude,
    longitude: row.longitude,
    mapsUrl: row.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${destination}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
    mapEmbedUrl: row.mapEmbedUrl || (fullAddress ? `https://maps.google.com/maps?q=${destination}&output=embed` : null),
    parking: row.parking,
    publicTransport: row.publicTransport,
    accessibility: row.accessibility,
    openingHours: parseOpeningHours(row.openingHours),
    specialHours: parseSpecialHours(row.specialHours),
    holidayNote: row.holidayNote,
    timezone: row.timezone,
    responseTime: row.responseTime,
    whyVisitLine: row.whyVisitLine,
    socials: (row.socials as Record<string, string>) ?? {},
    deliveryAreas: row.deliveryAreas,
    priceDisplay: (["ALL", "FROM", "NONE"].includes(row.priceDisplay) ? row.priceDisplay : "ALL") as PriceDisplay,
    stockRules: { inStockThreshold: row.inStockThreshold, staleStockDays: row.staleStockDays },
    showOutOfStock: row.showOutOfStock,
    notificationEmails: row.notificationEmails.length ? row.notificationEmails : row.email ? [row.email] : [],
  };
});
