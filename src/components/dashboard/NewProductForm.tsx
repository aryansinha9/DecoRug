"use client";

import { useState } from "react";
import { createProduct } from "@/app/dashboard/actions/products";
import { COLOURS, PILE_HEIGHTS, RUG_MATERIALS, RUG_ROOMS, RUG_SHAPES, RUG_STYLES, type Option } from "@/lib/constants";
import { ActionForm, MultiCheck, Select, Text, TextArea } from "./form";

type SizeRow = { width: string; length: string; sku: string; stock: string; price: string };

/**
 * "Adding a rug: a guided form in four parts" (§13): Basics, Sizes, Details,
 * then Photos on the next screen once the draft exists.
 */
export function NewProductForm({ category, types }: { category: "RUG" | "FLOORING" | "CARPET"; types: Option[] }) {
  const [sizes, setSizes] = useState<SizeRow[]>([{ width: "", length: "", sku: "", stock: "0", price: "" }]);
  const [code, setCode] = useState("");
  const update = (i: number, patch: Partial<SizeRow>) => setSizes((s) => s.map((r, n) => (n === i ? { ...r, ...patch } : r)));

  return (
    <ActionForm action={createProduct} submitLabel="Create draft and add photos →" className="space-y-6">
      <input type="hidden" name="category" value={category} />
      <fieldset className="card space-y-4 p-4">
        <legend className="px-1 font-semibold">1. Basics</legend>
        <Text name="name" label="Name" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="brand" label="Brand" />
          <Text name="range" label="Collection / range" />
        </div>
        {category !== "RUG" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="typeId" label="Type" options={types} empty="Choose…" />
            <Text name="colourName" label="Colour name" placeholder="e.g. Coastal Oak" />
          </div>
        )}
        {category === "RUG" && <MultiCheck name="styles" label="Style" options={RUG_STYLES} />}
        <MultiCheck name="colours" label="Colours" options={COLOURS} />
        <TextArea name="description" label="Description" rows={3} hint="Markdown supported. Keep claims to what the product data backs up." />
      </fieldset>

      {category === "RUG" && (
        <fieldset className="card space-y-3 p-4">
          <legend className="px-1 font-semibold">2. Sizes</legend>
          <p className="text-sm muted">Each size has its own product code and stock count. Prices are optional.</p>
          <label className="text-sm">
            Code prefix (optional helper){" "}
            <input className="input inline-block w-32" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AT-NAT" />
          </label>
          <div className="space-y-2">
            {sizes.map((s, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-6 sm:items-end">
                <label className="text-xs">
                  Width (cm)
                  <input name="size_width" className="input" inputMode="numeric" value={s.width} onChange={(e) => update(i, { width: e.target.value, sku: s.sku || (code && e.target.value ? `${code}-${e.target.value}` : "") })} />
                </label>
                <label className="text-xs">
                  Length (cm)
                  <input name="size_length" className="input" inputMode="numeric" value={s.length} onChange={(e) => update(i, { length: e.target.value })} />
                </label>
                <label className="text-xs">
                  Product code
                  <input name="size_sku" className="input font-mono" value={s.sku} onChange={(e) => update(i, { sku: e.target.value.toUpperCase() })} />
                </label>
                <label className="text-xs">
                  In stock
                  <input name="size_stock" type="number" min={0} className="input" value={s.stock} onChange={(e) => update(i, { stock: e.target.value })} />
                </label>
                <label className="text-xs">
                  Price ($)
                  <input name="size_price" className="input" inputMode="decimal" value={s.price} onChange={(e) => update(i, { price: e.target.value })} />
                </label>
                <button type="button" className="btn btn-sm" onClick={() => setSizes((r) => r.filter((_, n) => n !== i))} disabled={sizes.length === 1}>
                  Remove
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setSizes((r) => [...r, { width: "", length: "", sku: "", stock: "0", price: "" }])}>
            + Add another size
          </button>
        </fieldset>
      )}

      <fieldset className="card space-y-4 p-4">
        <legend className="px-1 font-semibold">{category === "RUG" ? "3." : "2."} Details</legend>
        {category === "RUG" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Select name="material" label="Material" options={RUG_MATERIALS} empty="Not recorded" />
              <Select name="pileHeight" label="Pile" options={PILE_HEIGHTS} empty="Not recorded" />
              <Select name="shape" label="Shape" options={RUG_SHAPES} defaultValue="RECTANGLE" />
            </div>
            <Text name="construction" label="Construction" placeholder="e.g. Hand-loomed" />
            <MultiCheck name="rooms" label="Room suitability" options={RUG_ROOMS} />
            <TextArea name="care" label="Care (verified information only)" rows={2} />
          </>
        ) : (
          <p className="text-sm muted">Specs, rooms and lifestyle details can be added on the next screen.</p>
        )}
      </fieldset>
      <p className="text-sm muted">{category === "RUG" ? "4." : "3."} Photos come next. The product is saved as a Draft — nothing is public until you publish it.</p>
    </ActionForm>
  );
}
