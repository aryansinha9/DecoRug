import "server-only";
import { randomBytes } from "node:crypto";
import type { EnquiryType, Prisma, ProductCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { escapeHtml, layout, sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { firstName, normalisePhone, sizeLabel } from "@/lib/format";
import { openState } from "@/lib/hours";
import { getSettings } from "@/lib/settings";
import { surfaceHref } from "@/lib/catalogue/surfaces";
import { ENQUIRY_TYPE_CUSTOMER, ENQUIRY_TYPE_LABELS, nextSteps } from "./meta";
import type { ContactInput } from "./schemas";

export type NewEnquiry = {
  type: EnquiryType;
  contact: ContactInput;
  plannedVisit?: string;
  details?: Record<string, unknown>;
  /** Short facts for the store notification subject, e.g. ["Kellyville", "65 m²"]. */
  headline?: string[];
  items?: { productId: string; variantId?: string | null; quantity?: number }[];
  uploadIds?: string[];
  sourcePath?: string;
  referrer?: string;
  utm?: Record<string, string>;
  ipHash: string;
};

async function nextReference(tx: Prisma.TransactionClient) {
  const counter = await tx.counter.upsert({
    where: { id: "enquiry" },
    create: { id: "enquiry", value: 10001 },
    update: { value: { increment: 1 } },
  });
  return `DCH-${counter.value}`;
}

/** Find the customer by email, then phone; create one if new. Fill in gaps, never overwrite. */
async function upsertCustomer(tx: Prisma.TransactionClient, c: ContactInput) {
  const phoneNorm = normalisePhone(c.phone);
  const existing =
    (c.email ? await tx.customer.findFirst({ where: { email: c.email }, orderBy: { createdAt: "asc" } }) : null) ??
    (phoneNorm ? await tx.customer.findFirst({ where: { phoneNorm }, orderBy: { createdAt: "asc" } }) : null);

  if (existing) {
    return tx.customer.update({
      where: { id: existing.id },
      data: {
        email: existing.email ?? c.email,
        phone: existing.phone ?? c.phone,
        phoneNorm: existing.phoneNorm ?? phoneNorm,
        suburb: c.suburb ?? existing.suburb,
        postcode: c.postcode ?? existing.postcode,
      },
    });
  }
  return tx.customer.create({
    data: {
      name: c.name,
      email: c.email,
      phone: c.phone,
      phoneNorm,
      suburb: c.suburb,
      postcode: c.postcode,
    },
  });
}

function productPath(p: { category: ProductCategory; slug: string; type: { slug: string } | null }) {
  return p.category === "RUG" ? `/rugs/${p.slug}` : surfaceHref(p.category, p.type?.slug, p.slug);
}

export async function createEnquiry(input: NewEnquiry) {
  const settings = await getSettings();

  // Resolve products server-side; never trust names or prices from the browser.
  const requested = (input.items ?? []).slice(0, 30);
  const products = requested.length
    ? await db.product.findMany({
        where: { id: { in: requested.map((i) => i.productId) }, status: { in: ["PUBLISHED", "HIDDEN"] } },
        include: {
          variants: true,
          type: { select: { slug: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      })
    : [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = requested.flatMap((i) => {
    const p = byId.get(i.productId);
    if (!p) return [];
    const v = i.variantId ? p.variants.find((x) => x.id === i.variantId) : undefined;
    return [
      {
        productId: p.id,
        variantId: v?.id ?? null,
        name: p.name,
        sku: v?.sku ?? null,
        sizeLabel: v ? sizeLabel(v) : null,
        category: p.category,
        url: productPath(p),
        imageUrl: p.images[0]?.url ?? null,
        quantity: Math.max(1, Math.min(20, i.quantity ?? 1)),
      },
    ];
  });

  const created = await db.$transaction(async (tx) => {
    const customer = await upsertCustomer(tx, input.contact);
    const reference = await nextReference(tx);
    const enquiry = await tx.enquiry.create({
      data: {
        reference,
        publicToken: randomBytes(18).toString("base64url"),
        type: input.type,
        customerId: customer.id,
        name: input.contact.name,
        email: input.contact.email,
        phone: input.contact.phone,
        suburb: input.contact.suburb,
        postcode: input.contact.postcode,
        preferredContact: input.contact.preferredContact,
        message: input.contact.message,
        plannedVisit: input.plannedVisit,
        details: (input.details ?? undefined) as Prisma.InputJsonValue | undefined,
        sourcePath: input.sourcePath?.slice(0, 300),
        referrer: input.referrer?.slice(0, 300),
        utm: input.utm,
        ipHash: input.ipHash,
        items: { create: items },
        activity: {
          create: { kind: "created", summary: `${ENQUIRY_TYPE_LABELS[input.type]} submitted on the website` },
        },
      },
    });

    let fileCount = 0;
    if (input.uploadIds?.length) {
      const claimed = await tx.upload.updateMany({
        where: {
          id: { in: input.uploadIds.slice(0, 10) },
          enquiryId: null,
          completed: true,
          ipHash: input.ipHash,
          createdAt: { gt: new Date(Date.now() - 2 * 86_400_000) },
        },
        data: { enquiryId: enquiry.id },
      });
      fileCount = claimed.count;
    }
    return { enquiry, fileCount };
  });

  // Emails are sent after the record is safely stored; failures are logged, not fatal.
  await Promise.allSettled([
    sendCustomerConfirmation(created.enquiry.id, settings),
    sendStoreNotification(created.enquiry.id, settings, input.headline ?? [], created.fileCount),
  ]);

  return { reference: created.enquiry.reference, publicToken: created.enquiry.publicToken };
}

type SettingsT = Awaited<ReturnType<typeof getSettings>>;

async function loadForEmail(id: string) {
  return db.enquiry.findUniqueOrThrow({ where: { id }, include: { items: true, files: true } });
}

function itemsHtml(items: { name: string; sizeLabel: string | null; sku: string | null; url: string | null; quantity: number }[]) {
  if (!items.length) return "";
  return `<ul>${items
    .map(
      (i) =>
        `<li><a href="${env.siteUrl}${escapeHtml(i.url)}">${escapeHtml(i.name)}</a>${
          i.sizeLabel ? ` — ${escapeHtml(i.sizeLabel)}` : ""
        }${i.sku ? ` (${escapeHtml(i.sku)})` : ""}${i.quantity > 1 ? ` × ${i.quantity}` : ""}</li>`,
    )
    .join("")}</ul>`;
}

async function sendCustomerConfirmation(id: string, s: SettingsT) {
  const e = await loadForEmail(id);
  if (!e.email) return;
  const label = ENQUIRY_TYPE_CUSTOMER[e.type];
  const steps = nextSteps(e.type);
  const today = openState(s.openingHours, s.specialHours, s.timezone);
  const subject = `We've got your ${label} — ${s.storeName} (${e.reference})`;
  const html = layout(
    subject,
    `<p>Hi ${escapeHtml(firstName(e.name))},</p>
<p>Thanks for your ${escapeHtml(label)}. It's with our team and we'll be in touch ${escapeHtml(s.responseTime)}.</p>
${itemsHtml(e.items)}
${e.message ? `<p><strong>Your message:</strong><br>${escapeHtml(e.message).replace(/\n/g, "<br>")}</p>` : ""}
<p><strong>What happens next</strong></p><ol>${steps.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ol>
<p>Want to see things sooner? Visit us at ${escapeHtml(s.fullAddress)}. ${escapeHtml(today.summary)}.</p>
<p><a href="${s.directionsUrl}">Get directions</a> · <a href="${env.siteUrl}/visit#what-to-bring">What to bring</a></p>`,
    `<p style="font-size:13px;color:#666">${escapeHtml(s.storeName)} · ${escapeHtml(s.phone)} · ${escapeHtml(
      s.email,
    )}<br>Reference ${escapeHtml(e.reference)}</p>`,
  );
  const text = [
    `Hi ${firstName(e.name)},`,
    ``,
    `Thanks for your ${label}. We'll be in touch ${s.responseTime}.`,
    ...e.items.map((i) => `- ${i.name}${i.sizeLabel ? ` — ${i.sizeLabel}` : ""}`),
    ``,
    `What happens next:`,
    ...steps.map((x, n) => `${n + 1}. ${x}`),
    ``,
    `${s.storeName}, ${s.fullAddress}. ${today.summary}.`,
    `Phone ${s.phone}. Reference ${e.reference}.`,
  ].join("\n");
  await sendEmail({ to: e.email, subject, html, text, template: "customer-confirmation", enquiryId: e.id, replyTo: s.email || undefined });
}

async function sendStoreNotification(id: string, s: SettingsT, headline: string[], fileCount: number) {
  const e = await loadForEmail(id);
  const facts = [
    firstName(e.name),
    e.suburb,
    ...headline,
    fileCount ? `${fileCount} ${fileCount === 1 ? "file" : "files"}` : null,
  ].filter(Boolean);
  const subject = `New ${ENQUIRY_TYPE_LABELS[e.type].toLowerCase()}: ${facts.join(", ")}`;
  const link = `${env.siteUrl}/dashboard/enquiries/${e.id}`;
  const html = layout(
    subject,
    `<p><strong>${escapeHtml(ENQUIRY_TYPE_LABELS[e.type])}</strong> · ${escapeHtml(e.reference)}</p>
<p>${escapeHtml(e.name)}<br>${e.phone ? `<a href="tel:${escapeHtml(e.phone)}">${escapeHtml(e.phone)}</a><br>` : ""}${
      e.email ? `<a href="mailto:${escapeHtml(e.email)}">${escapeHtml(e.email)}</a><br>` : ""
    }${escapeHtml([e.suburb, e.postcode].filter(Boolean).join(" "))}</p>
${e.plannedVisit ? `<p><strong>Planning to visit:</strong> ${escapeHtml(e.plannedVisit)}</p>` : ""}
${itemsHtml(e.items)}
${e.message ? `<p>${escapeHtml(e.message).replace(/\n/g, "<br>")}</p>` : ""}
<p><a href="${link}" style="display:inline-block;padding:10px 16px;background:#222;color:#fff;text-decoration:none">Open in dashboard</a></p>`,
  );
  const text = `${subject}\n\n${e.name}\n${e.phone ?? ""}\n${e.email ?? ""}\n\n${e.message ?? ""}\n\nOpen: ${link}`;
  await sendEmail({
    to: s.notificationEmails,
    subject,
    html,
    text,
    template: "store-notification",
    enquiryId: e.id,
    replyTo: e.email ?? undefined,
  });
}

/** Used by the thank-you page. Tokens are unguessable and only show a first name. */
export async function getThankYou(token: string) {
  const e = await db.enquiry.findUnique({
    where: { publicToken: token },
    select: { name: true, type: true, reference: true, createdAt: true, items: { select: { name: true, sizeLabel: true } } },
  });
  if (!e || Date.now() - e.createdAt.getTime() > 30 * 86_400_000) return null;
  return { ...e, firstName: firstName(e.name) };
}

