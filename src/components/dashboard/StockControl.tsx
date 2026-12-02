"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { changeStock } from "@/app/dashboard/actions/products";

type Mode = "delta" | "set" | "check";

const REASONS: [string, string][] = [
  ["SOLD_IN_STORE", "Sold in store"],
  ["SOLD_ONLINE", "Sold online"],
  ["DELIVERY_RECEIVED", "Delivery received"],
  ["RESERVED", "Reserved"],
  ["DAMAGED", "Damaged"],
  ["COUNT_CORRECTION", "Stock count correction"],
];

function Confirm() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary btn-sm" disabled={pending}>
      {pending ? "…" : "Confirm"}
    </button>
  );
}

/**
 * The one-tap stock change (§13): pick the size, tap −1 / +1 (or set a
 * number), choose a reason, confirm. Large targets for tablets on the floor.
 */
export function StockControl({ variantId, stock, compact = false }: { variantId: string; stock: number; compact?: boolean }) {
  const [state, action] = useActionState(changeStock, { ok: false });
  const [mode, setMode] = useState<Mode | null>(null);
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("SOLD_IN_STORE");
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!state.at) return;
    /* eslint-disable react-hooks/set-state-in-effect -- reset after each server response */
    setFlash(state.ok ? `✓ ${state.message}` : (state.message ?? "Error"));
    if (state.ok) setMode(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    const t = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(t);
  }, [state]);

  const start = (m: Mode, amt: number, r: string) => {
    setMode(m);
    setAmount(amt);
    setReason(r);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`min-w-8 text-center text-lg font-semibold tabular-nums ${stock === 0 ? "text-danger" : stock <= 2 ? "text-warning" : ""}`} aria-label={`${stock} in stock`}>
        {stock}
      </span>
      {!mode && (
        <>
          <button type="button" className="btn btn-sm min-w-11" onClick={() => start("delta", -1, "SOLD_IN_STORE")} disabled={stock <= 0} aria-label="Remove one">
            −1
          </button>
          <button type="button" className="btn btn-sm min-w-11" onClick={() => start("delta", 1, "DELIVERY_RECEIVED")} aria-label="Add one">
            +1
          </button>
          {!compact && (
            <>
              <button type="button" className="btn btn-sm" onClick={() => start("set", stock, "COUNT_CORRECTION")}>
                Set
              </button>
              <button type="button" className="btn btn-sm" onClick={() => start("check", 0, "STOCK_CHECK")} title="Confirm the count is right without changing it">
                ✓ Checked
              </button>
            </>
          )}
        </>
      )}
      {mode && (
        <form action={action} className="flex flex-wrap items-center gap-2 rounded border border-border bg-surface p-2">
          <input type="hidden" name="variantId" value={variantId} />
          <input type="hidden" name="mode" value={mode} />
          {mode === "check" ? (
            <span className="text-sm">Count of {stock} is correct</span>
          ) : mode === "set" ? (
            <label className="text-sm">
              New count{" "}
              <input name="amount" type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="input inline-block w-20" autoFocus />
            </label>
          ) : (
            <>
              <input type="hidden" name="amount" value={amount} />
              <span className="text-sm font-medium">
                {amount > 0 ? `+${amount}` : amount} → {Math.max(0, stock + amount)}
              </span>
            </>
          )}
          {mode !== "check" && (
            <select name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="input w-auto" aria-label="Reason">
              {REASONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          )}
          {mode === "check" && <input type="hidden" name="reason" value="STOCK_CHECK" />}
          {!compact && <input name="note" placeholder="Note (optional)" className="input w-40" />}
          <Confirm />
          <button type="button" className="btn btn-sm" onClick={() => setMode(null)}>
            Cancel
          </button>
        </form>
      )}
      {flash && (
        <span role="status" className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}>
          {flash}
        </span>
      )}
    </div>
  );
}
