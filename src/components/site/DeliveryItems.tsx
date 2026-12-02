"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { STOCK_LABELS, type StockStatus } from "@/lib/stock";

type Row = {
  productId: string;
  name: string;
  imageUrl: string | null;
  variants: { id: string; label: string; status: StockStatus; priceCents: number | null; sku: string }[];
  variantId: string | null;
};

/** Rows of rug + size + quantity; emits hidden "item" fields as productId:variantId:qty. */
export function DeliveryItems({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial.map((r) => ({ ...r, qty: 1 })));
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((rs) => rs.map((r, n) => (n === i ? { ...r, ...patch } : r)));

  if (!rows.length) return <p className="text-sm text-danger">No rugs selected. Choose a rug first.</p>;

  return (
    <ul className="divide-y divide-border border-y border-border">
      {rows.map((r, i) => {
        const v = r.variants.find((x) => x.id === r.variantId);
        return (
          <li key={r.productId + i} className="flex flex-wrap items-end gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium">{r.name}</p>
              {v && (
                <p className="text-xs muted">
                  {v.sku} · {STOCK_LABELS[v.status]}
                  {v.priceCents != null && ` · ${formatPrice(v.priceCents)}`}
                </p>
              )}
            </div>
            <label className="text-sm">
              Size
              <select className="input" value={r.variantId ?? ""} onChange={(e) => update(i, { variantId: e.target.value || null })} required>
                <option value="">Choose a size</option>
                {r.variants
                  .filter((x) => x.status !== "OUT_OF_STOCK")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
              </select>
            </label>
            <label className="text-sm">
              Quantity
              <input className="input w-20" type="number" min={1} max={10} value={r.qty} onChange={(e) => update(i, { qty: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
            </label>
            {rows.length > 1 && (
              <button type="button" className="btn btn-sm" onClick={() => setRows((rs) => rs.filter((_, n) => n !== i))}>
                Remove
              </button>
            )}
            <input type="hidden" name="item" value={`${r.productId}:${r.variantId ?? ""}:${r.qty}`} />
          </li>
        );
      })}
    </ul>
  );
}
