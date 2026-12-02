"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProduct, deleteVariant, updateVariant } from "@/app/dashboard/actions/products";
import { ActionForm, Check, Text } from "./form";

export function VariantRow({
  variant: v,
  canPrice,
}: {
  variant: { id: string; widthCm: number; lengthCm: number; sku: string; label: string | null; priceCents: number | null; madeToOrder: boolean; active: boolean };
  canPrice: boolean;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm">Edit size, code or price</summary>
      <div className="mt-2">
        <ActionForm action={updateVariant.bind(null, v.id)} submitLabel="Save size" className="grid gap-3 sm:grid-cols-3">
          <Text name="widthCm" label="Width (cm)" type="number" defaultValue={v.widthCm} />
          <Text name="lengthCm" label="Length (cm)" type="number" defaultValue={v.lengthCm} />
          <Text name="sku" label="Product code" defaultValue={v.sku} />
          {canPrice ? <Text name="price" label="Price ($)" defaultValue={v.priceCents != null ? (v.priceCents / 100).toString() : ""} hint="Blank = price on enquiry" /> : <input type="hidden" name="price" value="" />}
          <Text name="label" label="Custom label" defaultValue={v.label} />
          <div className="space-y-2 pt-6">
            <Check name="madeToOrder" label="Made to order" defaultChecked={v.madeToOrder} />
            <Check name="active" label="Active (shown on site)" defaultChecked={v.active} />
          </div>
        </ActionForm>
        <button
          type="button"
          className="btn-danger btn-sm mt-3"
          onClick={() =>
            confirm("Remove this size? If it has stock history or enquiries it will be hidden instead.") &&
            start(async () => {
              const r = await deleteVariant(v.id);
              if (r.message) alert(r.message);
              router.refresh();
            })
          }
        >
          Remove size
        </button>
      </div>
    </details>
  );
}

type AdviceItem = { kind: string; title: string; hint: string; body: string; approved: boolean; approvedBy: string | null; draft: string };

/** Advice textareas with "draft from facts" and per-block approval. */
export function AdviceEditor({ kinds, canApprove }: { kinds: AdviceItem[]; canApprove: boolean }) {
  const [bodies, setBodies] = useState(Object.fromEntries(kinds.map((k) => [k.kind, k.body])));
  return (
    <div className="space-y-5">
      {kinds.map((k) => (
        <div key={k.kind}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={`advice-${k.kind}`} className="label mb-0">
              {k.title}
            </label>
            <span className={`text-xs ${k.approved ? "text-success" : "muted"}`}>
              {k.approved ? `✓ Approved${k.approvedBy ? ` by ${k.approvedBy}` : ""}` : k.body ? "Not approved — hidden on site" : "Empty — site shows “ask us”"}
            </span>
          </div>
          <p className="hint mb-1">{k.hint}</p>
          <textarea
            id={`advice-${k.kind}`}
            name={`advice_${k.kind}`}
            rows={3}
            className="input text-sm"
            value={bodies[k.kind]}
            onChange={(e) => setBodies((b) => ({ ...b, [k.kind]: e.target.value }))}
          />
          <div className="mt-1 flex flex-wrap items-center gap-4">
            {k.draft && (
              <button type="button" className="btn-link text-xs" onClick={() => setBodies((b) => ({ ...b, [k.kind]: k.draft }))}>
                Draft from recorded facts
              </button>
            )}
            {canApprove ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`approved_${k.kind}`} defaultChecked={k.approved} /> Approved for the website
              </label>
            ) : (
              <span className="text-xs muted">Changes need approval by sales staff or a manager.</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DangerZone({ productId, category, status }: { productId: string; category: string; status: string }) {
  if (status === "PUBLISHED") {
    return <p className="text-xs muted">To remove a live product, set its status to Hidden or Discontinued. Its enquiry and stock history are kept.</p>;
  }
  return (
    <section className="card border-danger p-4">
      <h2 className="text-base text-danger">Delete product</h2>
      <p className="mt-1 text-sm muted">Only drafts without enquiries can be deleted. Otherwise use Hidden or Discontinued.</p>
      <div className="mt-3">
        <ActionForm action={deleteProduct.bind(null, productId)} submitLabel="Delete permanently" confirm="Delete this product permanently? This can't be undone.">
          <input type="hidden" name="category" value={category} />
        </ActionForm>
      </div>
    </section>
  );
}
