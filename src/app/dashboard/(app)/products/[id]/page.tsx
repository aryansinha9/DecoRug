import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { AdviceKind } from "@prisma/client";
import { ActionForm, Check, MultiCheck, Section, Select, Text, TextArea, TriState } from "@/components/dashboard/form";
import { DocumentManager, PhotoManager } from "@/components/dashboard/media";
import { AdviceEditor, DangerZone, VariantRow } from "@/components/dashboard/ProductParts";
import { StockControl } from "@/components/dashboard/StockControl";
import { PageTitle } from "@/components/dashboard/ui";
import { addVariant, saveAdvice, updateDescription, updateProduct } from "@/app/dashboard/actions/products";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { specFieldsFor } from "@/lib/catalogue/specs";
import { readSpecs } from "@/lib/catalogue/specs";
import { surfaceHref } from "@/lib/catalogue/surfaces";
import {
  CARPET_LIFESTYLE,
  CARPET_ROOMS,
  COLOURS,
  FLOORING_ROOMS,
  LIFESTYLE,
  PILE_HEIGHTS,
  PRICE_BANDS,
  RUG_MATERIALS,
  RUG_ROOMS,
  RUG_SHAPES,
  RUG_STYLES,
  TONES,
} from "@/lib/constants";
import { ADVICE_LABELS, draftAdvice } from "@/lib/dashboard/advice";
import { STOCK_REASON_LABELS } from "@/lib/dashboard/stock";
import { db } from "@/lib/db";
import { formatDateTime, sizeLabel } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { stockStatus, STOCK_LABELS } from "@/lib/stock";

export const metadata: Metadata = { title: "Edit product" };

const STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft — not on the website" },
  { value: "PUBLISHED", label: "Published — live on the website" },
  { value: "HIDDEN", label: "Hidden — off the website, kept for records" },
  { value: "DISCONTINUED", label: "Discontinued" },
];

export default async function ProductEditPage({ params, searchParams }: PageProps<"/dashboard/products/[id]">) {
  const user = await requireUser("products.describe");
  const { id } = await params;
  const sp = await searchParams;
  const [p, settings] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        variants: { orderBy: [{ sortOrder: "asc" }, { widthCm: "asc" }] },
        images: { orderBy: { sortOrder: "asc" } },
        documents: true,
        advice: { include: { approvedBy: { select: { name: true } } } },
        type: true,
      },
    }),
    getSettings(),
  ]);
  if (!p) notFound();
  const isRug = p.category === "RUG";
  const canEdit = can(user.role, "products.edit");
  const canPrice = can(user.role, "prices.edit");
  const canStock = can(user.role, "stock.adjust");
  const types = isRug ? [] : await db.productType.findMany({ where: { category: p.category }, orderBy: { sortOrder: "asc" } });
  const [movements, history] = await Promise.all([
    isRug
      ? db.stockMovement.findMany({
          where: { variant: { productId: id } },
          include: { user: { select: { name: true } }, variant: { select: { sku: true } } },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : [],
    db.auditLog.findMany({ where: { entityType: "Product", entityId: id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const specs = readSpecs(p.specs);
  const publicHref = isRug ? `/rugs/${p.slug}` : surfaceHref(p.category as "FLOORING" | "CARPET", p.type?.slug, p.slug);
  const drafts = isRug ? draftAdvice({ ...p, variants: p.variants.filter((v) => v.active) }) : {};
  const adviceKinds: AdviceKind[] = isRug ? ["WHERE_IT_WORKS", "CHOOSING_SIZE", "COLOUR_PAIRING", "LIVING_WITH_IT", "CARE"] : ["WHERE_IT_WORKS", "LIVING_WITH_IT", "CARE"];
  const checklist = isRug
    ? [
        [p.images.length >= 4, `At least 4 photos (${p.images.length})`],
        [p.variants.some((v) => v.active), "At least one size"],
        [p.variants.every((v) => !v.active || v.sku), "Every size has a code"],
        [!!p.material && !!p.construction, "Material and construction recorded"],
        [p.advice.some((a) => a.approved), "At least one approved advice block"],
      ]
    : [
        [p.images.length >= 2, `Photos (${p.images.length})`],
        [Object.keys(specs).length >= 3, "Key specs filled in"],
        [!!p.bestFor, "“Best for” line"],
      ];

  const roomOptions = isRug ? RUG_ROOMS : p.category === "CARPET" ? CARPET_ROOMS : FLOORING_ROOMS;
  const lifestyleOptions = p.category === "CARPET" ? CARPET_LIFESTYLE : LIFESTYLE;

  return (
    <div className="max-w-5xl">
      <PageTitle title={p.name} back={{ href: isRug ? "/dashboard/rugs" : "/dashboard/catalogue", label: isRug ? "Rug inventory" : "Flooring & carpet" }}>
        <Link href={p.status === "PUBLISHED" ? publicHref : `${publicHref}?preview=1`} target="_blank" className="btn">
          {p.status === "PUBLISHED" ? "View on site ↗" : "Preview (not public yet)"}
        </Link>
      </PageTitle>
      {sp.created && <p className="panel mb-4 text-sm">Draft created. Add photos below, then set the status to Published when it&apos;s ready.</p>}

      <nav className="mb-6 flex flex-wrap gap-3 text-sm" aria-label="Sections">
        {[["basics", "Basics"], ...(isRug ? [["sizes", "Sizes & stock"]] : []), ["details", isRug ? "Details" : "Specs"], ["advice", "Advice"], ["photos", "Photos"], ["documents", "Documents"], ["history", "History"]].map(([h, l]) => (
          <a key={h} href={`#${h}`}>
            {l}
          </a>
        ))}
      </nav>

      <div className="mb-6 card p-4">
        <p className="text-sm font-medium">Ready-to-publish checklist</p>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {checklist.map(([ok, label]) => (
            <li key={String(label)} className={ok ? "text-success" : "text-warning"}>
              {ok ? "✓" : "○"} {label}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-6">
        {canEdit ? (
          <ActionForm action={updateProduct.bind(null, p.id)} submitLabel="Save product" className="space-y-6">
            <Section title="Basics" id="basics">
              <div className="grid gap-4 sm:grid-cols-2">
                <Text name="name" label="Name" defaultValue={p.name} required />
                <Text name="slug" label="Web address" defaultValue={p.slug} hint={`Shown as ${publicHref}`} />
                <Text name="brand" label="Brand" defaultValue={p.brand} />
                <Text name="range" label="Collection / range" defaultValue={p.range} />
                <Select name="status" label="Status" options={STATUS_OPTIONS} defaultValue={p.status} />
                <Text name="sortOrder" label="Sort order" type="number" defaultValue={p.sortOrder} hint="Lower numbers show first." />
              </div>
              <div className="mt-4 space-y-4">
                <Check name="featured" label={isRug ? "Featured on the homepage" : "Featured on the overview page"} defaultChecked={p.featured} />
                {!isRug && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select name="typeId" label="Type" options={types.map((t) => ({ value: t.id, label: t.name }))} defaultValue={p.typeId} />
                    <Text name="colourName" label="Colour name" defaultValue={p.colourName} />
                    <Text name="bestFor" label="“Best for” line" defaultValue={p.bestFor} />
                    {p.category === "CARPET" && <Text name="feelsLike" label="“Feels like” line" defaultValue={p.feelsLike} placeholder="Soft and plush" />}
                    <Select name="priceBand" label="Price band" options={PRICE_BANDS} defaultValue={p.priceBand} empty="Not set" />
                    {canPrice && <Text name="priceFrom" label="From price ($, optional)" defaultValue={p.priceFromCents != null ? (p.priceFromCents / 100).toString() : ""} />}
                    <Text name="priceUnit" label="Price unit" defaultValue={p.priceUnit} placeholder="m²" />
                    <Check name="sampleInStore" label="Sample available in showroom" defaultChecked={p.sampleInStore} />
                  </div>
                )}
                {isRug && <MultiCheck name="styles" label="Style" options={RUG_STYLES} defaultValue={p.styles} />}
                <MultiCheck name="colours" label="Colours (for filters)" options={COLOURS} defaultValue={p.colours} />
                <TextArea name="description" label="Description" defaultValue={p.description} rows={4} hint="Markdown supported." />
              </div>
            </Section>

            <Section title={isRug ? "Details" : "Specifications"} id="details" description="Only record what's verified. Lifestyle claims appear on the website and in the Finder.">
              {isRug ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Select name="material" label="Material" options={RUG_MATERIALS} defaultValue={p.material} empty="Not recorded" />
                  <Text name="construction" label="Construction" defaultValue={p.construction} />
                  <Text name="origin" label="Origin" defaultValue={p.origin} />
                  <Select name="pileHeight" label="Pile" options={PILE_HEIGHTS} defaultValue={p.pileHeight} empty="Not recorded" />
                  <Select name="shape" label="Shape" options={RUG_SHAPES} defaultValue={p.shape} empty="Not recorded" />
                  <Select name="tone" label="Light or dark" options={TONES} defaultValue={p.tone} empty="Not recorded" />
                  <TriState name="patterned" label="Pattern" defaultValue={p.patterned} yes="Patterned" no="Plain" />
                  <TriState name="naturalLook" label="Natural look" defaultValue={p.naturalLook} />
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text name="material" label={p.category === "CARPET" ? "Fibre (for filters)" : "Material"} defaultValue={p.material} />
                  <Text name="construction" label={p.category === "CARPET" ? "Pile type (for filters)" : "Construction"} defaultValue={p.construction} />
                  {specFieldsFor(p.category).map((f) =>
                    f.multiline ? (
                      <TextArea key={f.key} name={`spec_${f.key}`} label={f.label} defaultValue={specs[f.key]} rows={2} hint={f.hint} />
                    ) : (
                      <Text key={f.key} name={`spec_${f.key}`} label={f.label} defaultValue={specs[f.key]} hint={f.hint} />
                    ),
                  )}
                </div>
              )}
              <div className="mt-4 space-y-4">
                <MultiCheck name="rooms" label="Room suitability" options={roomOptions} defaultValue={p.rooms} />
                <MultiCheck name="lifestyle" label="Lifestyle claims (verified only)" options={lifestyleOptions} defaultValue={p.lifestyle} hint="Only tick what the product data backs up." />
                <TextArea name="care" label="Care (verified)" defaultValue={p.care} rows={3} />
              </div>
            </Section>

            <Section title="Search engines" id="seo">
              <div className="grid gap-4">
                <Text name="seoTitle" label="Page title" defaultValue={p.seoTitle} hint="Leave blank to use the product name." />
                <TextArea name="seoDescription" label="Description" defaultValue={p.seoDescription} rows={2} />
              </div>
            </Section>
          </ActionForm>
        ) : (
          <Section title="Description" id="basics" description="You can edit descriptions and advice. Other details are managed by sales staff.">
            <ActionForm action={updateDescription.bind(null, p.id)}>
              <TextArea name="description" label="Description" defaultValue={p.description} rows={6} />
            </ActionForm>
          </Section>
        )}

        {isRug && (
          <Section title="Sizes & stock" id="sizes" description="Each size has its own code and stock count. Customers see a status, never the number.">
            <div className="space-y-4">
              {p.variants.map((v) => {
                const status = stockStatus(v, settings.stockRules);
                return (
                  <div key={v.id} className={`rounded border border-border p-3 ${v.active ? "" : "opacity-60"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {sizeLabel(v)} <span className="font-mono text-xs muted">{v.sku}</span>
                      </p>
                      <span className={`badge badge-${status.toLowerCase()}`}>Customers see: {STOCK_LABELS[status]}</span>
                    </div>
                    <div className="mt-2">{canStock ? <StockControl variantId={v.id} stock={v.stock} /> : <p>Stock: {v.stock}</p>}</div>
                    {canEdit && <VariantRow variant={v} canPrice={canPrice} />}
                  </div>
                );
              })}
            </div>
            {canEdit && (
              <details className="mt-4">
                <summary className="btn btn-sm cursor-pointer list-none">+ Add a size</summary>
                <div className="mt-3">
                  <ActionForm action={addVariant.bind(null, p.id)} submitLabel="Add size" className="grid gap-3 sm:grid-cols-3">
                    <Text name="widthCm" label="Width (cm)" type="number" required />
                    <Text name="lengthCm" label="Length (cm)" type="number" required />
                    <Text name="sku" label="Product code" required />
                    <Text name="stock" label="Opening stock" type="number" defaultValue={0} />
                    {canPrice && <Text name="price" label="Price ($)" />}
                    <Text name="label" label="Custom label (optional)" placeholder="e.g. Runner 80 × 300 cm" />
                    <Check name="madeToOrder" label="Made to order" />
                  </ActionForm>
                </div>
              </details>
            )}
          </Section>
        )}

        <Section title="Advice blocks" id="advice" description="Short, practical advice written from this product's verified details. Only approved blocks appear on the website.">
          <ActionForm action={saveAdvice.bind(null, p.id)} submitLabel="Save advice">
            <AdviceEditor
              kinds={adviceKinds.map((k) => ({
                kind: k,
                title: ADVICE_LABELS[k].title,
                hint: ADVICE_LABELS[k].hint,
                body: p.advice.find((a) => a.kind === k)?.body ?? "",
                approved: p.advice.find((a) => a.kind === k)?.approved ?? false,
                approvedBy: p.advice.find((a) => a.kind === k)?.approvedBy?.name ?? null,
                draft: drafts[k] ?? "",
              }))}
              canApprove={can(user.role, "products.approveAdvice")}
            />
          </ActionForm>
        </Section>

        <Section title="Photos" id="photos">
          <PhotoManager productId={p.id} images={p.images} canEdit={canEdit} />
        </Section>

        <Section title="Documents" id="documents" description="Warranty documents, data sheets and care guides (PDF).">
          {canEdit ? <DocumentManager productId={p.id} documents={p.documents} /> : <p className="text-sm muted">{p.documents.length} documents</p>}
        </Section>

        <Section title="History" id="history">
          {isRug && movements.length > 0 && (
            <>
              <h3 className="mb-2 text-sm">Stock changes</h3>
              <table className="table mb-6">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Code</th>
                    <th>Change</th>
                    <th>Why</th>
                    <th>Who</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                      <td className="font-mono text-xs">{m.variant.sku}</td>
                      <td>
                        {m.oldQty} → {m.newQty}
                      </td>
                      <td>
                        {STOCK_REASON_LABELS[m.reason]}
                        {m.note && <span className="muted"> · {m.note}</span>}
                      </td>
                      <td>{m.user?.name ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <ul className="space-y-1 text-sm">
            {history.map((h) => (
              <li key={h.id}>
                <span className="muted">{formatDateTime(h.createdAt)}</span> · {h.user?.name ?? "System"} · {h.summary}
              </li>
            ))}
          </ul>
        </Section>

        {canEdit && <DangerZone productId={p.id} category={p.category} status={p.status} />}
      </div>
    </div>
  );
}
