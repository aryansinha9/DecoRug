"use server";

import { redirect } from "next/navigation";
import type { EnquiryType } from "@prisma/client";
import type { FormState } from "@/components/forms/EnquiryForm";
import { createEnquiry } from "@/lib/enquiries/create";
import {
  contactSchema,
  deliverySchema,
  itemsSchema,
  QUOTE_LABELS,
  QUOTE_ROOMS,
  quoteSchema,
  zodErrors,
  type ContactInput,
} from "@/lib/enquiries/schemas";
import { checkSubmission } from "@/lib/spam";

/**
 * Public form submissions. Every journey validates on the server, runs spam
 * checks, stores one Enquiry (which the dashboard lists) and redirects to a
 * thank-you page. Validation errors return to the form with values intact.
 */

const str = (data: FormData, key: string) => {
  const v = data.get(key);
  return typeof v === "string" ? v : "";
};

function echo(data: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string" && !k.startsWith("$") && k !== "form_token") out[k] = v;
  return out;
}

const SPAM_MESSAGE = "Sorry, we couldn't send that. Please try again in a moment, or call us.";
const RATE_MESSAGE = "We've received several enquiries from your connection recently. Please call us instead.";

type Prepared = { ok: true; contact: ContactInput; ipHash: string; meta: Meta } | { ok: false; state: FormState };
type Meta = { sourcePath?: string; referrer?: string; utm?: Record<string, string> };

async function prepare(data: FormData, extraContact: Partial<Record<keyof ContactInput, string>> = {}): Promise<Prepared> {
  const spam = await checkSubmission(data);
  if (!spam.ok) {
    if (spam.reason === "honeypot") {
      // Pretend success to bots; nothing is stored.
      redirect("/thank-you/received");
    }
    return { ok: false, state: { ok: false, message: spam.reason === "rate-limit" ? RATE_MESSAGE : SPAM_MESSAGE, values: echo(data) } };
  }
  const parsed = contactSchema.safeParse({
    name: str(data, "name"),
    email: str(data, "email"),
    phone: str(data, "phone"),
    suburb: str(data, "suburb"),
    postcode: str(data, "postcode"),
    preferredContact: str(data, "preferredContact") || undefined,
    message: str(data, "message"),
    ...extraContact,
  });
  if (!parsed.success) {
    return { ok: false, state: { ok: false, message: "Please check the highlighted fields.", errors: zodErrors(parsed.error), values: echo(data) } };
  }
  let utm: Record<string, string> | undefined;
  try {
    const raw = str(data, "utm");
    if (raw) utm = Object.fromEntries(Object.entries(JSON.parse(raw) as Record<string, unknown>).map(([k, v]) => [k.slice(0, 30), String(v).slice(0, 100)]).slice(0, 8));
  } catch {
    utm = undefined;
  }
  return {
    ok: true,
    contact: parsed.data,
    ipHash: spam.ipHash,
    meta: { sourcePath: str(data, "source_path") || undefined, referrer: str(data, "referrer") || undefined, utm },
  };
}

function parseItems(data: FormData) {
  const raw = data.getAll("item").map(String).slice(0, 30);
  const items = raw.map((r) => {
    const [productId, variantId, quantity] = r.split(":");
    return { productId, variantId: variantId || null, quantity: Number(quantity) || 1 };
  });
  const parsed = itemsSchema.safeParse(items);
  return parsed.success ? parsed.data : [];
}

function uploadIds(data: FormData) {
  return data
    .getAll("upload")
    .map(String)
    .filter((id) => /^[a-z0-9]{10,40}$/i.test(id))
    .slice(0, 10);
}

function done(token: string): never {
  redirect(`/thank-you/${token}`);
}

// ── Rug enquiry (1 screen, ~30 seconds) ─────────────────────────────────────

export async function submitRugEnquiry(_: FormState, data: FormData): Promise<FormState> {
  const p = await prepare(data);
  if (!p.ok) return p.state;
  const items = parseItems(data);
  if (!items.length) return { ok: false, message: "Please choose a rug to ask about.", values: echo(data) };
  const { publicToken } = await createEnquiry({
    type: "RUG_ENQUIRY",
    contact: p.contact,
    items,
    ipHash: p.ipHash,
    ...p.meta,
  });
  done(publicToken);
}

// ── Rug delivery request (remote purchase) ─────────────────────────────────

export async function submitDeliveryRequest(_: FormState, data: FormData): Promise<FormState> {
  const delivery = deliverySchema.safeParse({
    address: str(data, "address"),
    suburb: str(data, "deliverySuburb"),
    postcode: str(data, "deliveryPostcode"),
    accessNotes: str(data, "accessNotes"),
  });
  const p = await prepare(data, { suburb: str(data, "deliverySuburb"), postcode: str(data, "deliveryPostcode") });
  if (!p.ok) {
    if (!delivery.success) {
      const errs = zodErrors(delivery.error);
      p.state.errors = {
        ...p.state.errors,
        ...(errs.address && { address: errs.address }),
        ...(errs.suburb && { deliverySuburb: errs.suburb }),
        ...(errs.postcode && { deliveryPostcode: errs.postcode }),
      };
    }
    return p.state;
  }
  if (!delivery.success) {
    const errs = zodErrors(delivery.error);
    return {
      ok: false,
      message: "Please check the delivery details.",
      errors: { address: errs.address, deliverySuburb: errs.suburb, deliveryPostcode: errs.postcode },
      values: echo(data),
    };
  }
  const items = parseItems(data);
  if (!items.length) return { ok: false, message: "Please choose at least one rug.", values: echo(data) };
  if (!p.contact.phone) {
    return { ok: false, message: "We need a phone number to arrange delivery.", errors: { phone: "Please add a phone number for the delivery driver." }, values: echo(data) };
  }
  const { publicToken } = await createEnquiry({
    type: "DELIVERY_REQUEST",
    contact: p.contact,
    items,
    details: { delivery: delivery.data },
    headline: [delivery.data.postcode],
    ipHash: p.ipHash,
    ...p.meta,
  });
  done(publicToken);
}

// ── Shortlist ────────────────────────────────────────────────────────────────

export async function submitShortlist(_: FormState, data: FormData): Promise<FormState> {
  const p = await prepare(data);
  if (!p.ok) return p.state;
  const items = parseItems(data);
  if (!items.length) return { ok: false, message: "Your shortlist is empty. Save some products first.", values: echo(data) };
  const plannedVisit = str(data, "plannedVisit").trim().slice(0, 120) || undefined;
  let finder: unknown;
  try {
    finder = str(data, "finder") ? JSON.parse(str(data, "finder")) : undefined;
  } catch {
    finder = undefined;
  }
  const { publicToken } = await createEnquiry({
    type: "SHORTLIST",
    contact: p.contact,
    items,
    plannedVisit,
    details: finder ? { finderAnswers: finder } : undefined,
    headline: [`${items.length} item${items.length === 1 ? "" : "s"}`, plannedVisit ? `visiting ${plannedVisit}` : ""].filter(Boolean),
    ipHash: p.ipHash,
    ...p.meta,
  });
  done(publicToken);
}

// ── Flooring / carpet quote (5 steps) ──────────────────────────────────────

export async function submitQuote(_: FormState, data: FormData): Promise<FormState> {
  const quote = quoteSchema.safeParse({
    interest: str(data, "interest"),
    propertyType: str(data, "propertyType") || undefined,
    buildType: str(data, "buildType") || undefined,
    projectType: str(data, "projectType") || undefined,
    rooms: data.getAll("rooms").map(String),
    area: str(data, "area"),
    measurements: str(data, "measurements"),
    notes: str(data, "notes"),
    productType: str(data, "productType"),
    products: str(data, "products"),
    colourStyle: str(data, "colourStyle"),
    budget: str(data, "budget") || undefined,
    timing: str(data, "timing") || undefined,
    installation: str(data, "installation") || undefined,
  });
  const p = await prepare(data);
  if (!quote.success) {
    return { ok: false, message: "Please check your answers.", errors: zodErrors(quote.error), values: echo(data) };
  }
  if (!p.ok) return p.state;
  if (!p.contact.suburb) {
    return { ok: false, message: "Please tell us your suburb.", errors: { suburb: "Please tell us your suburb so we know where the project is." }, values: echo(data) };
  }
  const q = quote.data;
  const type: EnquiryType = q.interest === "flooring" ? "FLOORING_QUOTE" : q.interest === "carpet" ? "CARPET_QUOTE" : "FLOORING_CARPET_QUOTE";
  const details = {
    quote: {
      ...q,
      roomLabels: q.rooms.map((r) => QUOTE_ROOMS.find((x) => x.value === r)?.label ?? r),
      propertyTypeLabel: q.propertyType && QUOTE_LABELS.propertyType[q.propertyType],
      buildTypeLabel: q.buildType && QUOTE_LABELS.buildType[q.buildType],
      projectTypeLabel: q.projectType && QUOTE_LABELS.projectType[q.projectType],
      budgetLabel: q.budget && QUOTE_LABELS.budget[q.budget],
      timingLabel: q.timing && QUOTE_LABELS.timing[q.timing],
      installationLabel: q.installation && QUOTE_LABELS.installation[q.installation],
    },
  };
  const { publicToken } = await createEnquiry({
    type,
    contact: p.contact,
    items: parseItems(data),
    uploadIds: uploadIds(data),
    details,
    headline: [q.area ? (/m/.test(q.area) ? q.area : `${q.area} m²`) : "", q.timing ? QUOTE_LABELS.timing[q.timing] : ""].filter(Boolean),
    ipHash: p.ipHash,
    ...p.meta,
  });
  done(publicToken);
}

// ── Contact & consultation ──────────────────────────────────────────────────

export async function submitContact(_: FormState, data: FormData): Promise<FormState> {
  const p = await prepare(data);
  if (!p.ok) return p.state;
  if (!p.contact.message) {
    return { ok: false, message: "Please add a message.", errors: { message: "What would you like to ask?" }, values: echo(data) };
  }
  const { publicToken } = await createEnquiry({ type: "GENERAL", contact: p.contact, ipHash: p.ipHash, ...p.meta });
  done(publicToken);
}

export async function submitConsultation(_: FormState, data: FormData): Promise<FormState> {
  const p = await prepare(data);
  if (!p.ok) return p.state;
  const preferredTime = str(data, "preferredTime").trim().slice(0, 200);
  const topic = str(data, "topic").trim().slice(0, 40);
  const { publicToken } = await createEnquiry({
    type: "CONSULTATION",
    contact: p.contact,
    details: { consultation: { preferredTime, topic } },
    headline: [topic, preferredTime].filter(Boolean),
    ipHash: p.ipHash,
    ...p.meta,
  });
  done(publicToken);
}
