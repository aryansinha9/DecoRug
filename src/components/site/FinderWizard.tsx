"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COLOURS, RUG_ROOMS } from "@/lib/constants";
import { encodeAnswers, FINDER_BUDGETS, FINDER_STYLES, FINDER_USES, type FinderAnswers } from "@/lib/finder";
import { SIZE_PRESETS, STANDARD_SIZES, suggestFromMeasurements, type RoomKind } from "@/lib/sizing";
import { finderAnswersStore } from "./ShortlistClient";

const ROOMS = [...RUG_ROOMS, { value: "other", label: "Other" }];

type SizeMode = "know" | "help" | "measure" | null;

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={`choice justify-center ${selected ? "border-foreground bg-surface font-medium" : ""}`}>
      {children}
    </button>
  );
}

/**
 * Six questions, one per screen, each with Back and Skip and a progress bar
 * (§7.1). Answers go into the URL so results are shareable and server-rendered.
 */
export function FinderWizard({ showBudget, initial }: { showBudget: boolean; initial?: FinderAnswers }) {
  const router = useRouter();
  const steps = ["room", "size", "style", "colours", "uses", ...(showBudget ? ["budget"] : [])] as const;
  const [step, setStep] = useState(0);
  const [a, setA] = useState<FinderAnswers>(initial ?? {});
  const [sizeMode, setSizeMode] = useState<SizeMode>(null);
  const [dims, setDims] = useState({ w: "", l: "" });

  const finish = (answers: FinderAnswers) => {
    finderAnswersStore.write(answers as Record<string, unknown>);
    router.push(`/rugs/finder/results?${encodeAnswers(answers)}`);
  };
  const next = (patch: Partial<FinderAnswers> = {}) => {
    const merged = { ...a, ...patch };
    setA(merged);
    if (step + 1 >= steps.length) finish(merged);
    else setStep(step + 1);
  };
  const skip = (key: keyof FinderAnswers) => next({ [key]: key === "room" || key === "style" || key === "budget" ? null : [] });
  const toggle = (key: "colours" | "uses" | "sizes", value: string) =>
    setA((s) => {
      const list = s[key] ?? [];
      return { ...s, [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] };
    });

  const current = steps[step];
  const room = (a.room ?? "other") as RoomKind;
  const suggestion = sizeMode === "measure" ? suggestFromMeasurements(room, Number(dims.w), Number(dims.l)) : null;


  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <p className="text-sm muted">
          Question {step + 1} of {steps.length}
        </p>
        <div className="mt-1 h-1.5 w-full bg-surface" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}>
          <div className="h-full bg-foreground transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      {current === "room" && (
        <section>
          <h2>Where is the rug going?</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ROOMS.map((r) => (
              <Choice key={r.value} selected={a.room === r.value} onClick={() => next({ room: r.value })}>
                {r.label}
              </Choice>
            ))}
          </div>
        </section>
      )}

      {current === "size" && (
        <section>
          <h2>What size?</h2>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Choice selected={sizeMode === "know"} onClick={() => setSizeMode("know")}>
              I know my size
            </Choice>
            <Choice selected={sizeMode === "help"} onClick={() => setSizeMode("help")}>
              Help me choose
            </Choice>
            <Choice selected={sizeMode === "measure"} onClick={() => setSizeMode("measure")}>
              I have measurements
            </Choice>
          </div>

          {sizeMode === "know" && (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[...STANDARD_SIZES.map((s) => ({ value: s.key, label: `${s.widthCm} × ${s.lengthCm}` })), { value: "runner", label: "Runner" }, { value: "round", label: "Round" }].map((s) => (
                <Choice key={s.value} selected={!!a.sizes?.includes(s.value)} onClick={() => toggle("sizes", s.value)}>
                  {s.label}
                </Choice>
              ))}
            </div>
          )}

          {sizeMode === "help" && (
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {SIZE_PRESETS[room].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setA((s) => ({ ...s, sizes: p.sizes }))}
                  aria-pressed={a.sizes?.join() === p.sizes.join()}
                  className={`card p-3 text-left ${a.sizes?.join() === p.sizes.join() ? "border-foreground bg-surface" : ""}`}
                >
                  {/* Simple diagram placeholder: the designer will replace with room illustrations. */}
                  <div className="mb-2 flex aspect-[4/3] items-center justify-center bg-surface text-xs muted" aria-hidden>
                    diagram
                  </div>
                  <p className="font-medium">{p.label}</p>
                  {p.detail && <p className="text-xs muted">{p.detail}</p>}
                </button>
              ))}
            </div>
          )}

          {sizeMode === "measure" && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-sm">
                  Room width (m)
                  <input className="input w-28" inputMode="decimal" value={dims.w} onChange={(e) => setDims({ ...dims, w: e.target.value })} />
                </label>
                <label className="text-sm">
                  Room length (m)
                  <input className="input w-28" inputMode="decimal" value={dims.l} onChange={(e) => setDims({ ...dims, l: e.target.value })} />
                </label>
              </div>
              {suggestion && (
                <div className="panel text-sm" aria-live="polite">
                  <p>{suggestion.explanation}</p>
                  <button type="button" className="btn btn-sm mt-2" onClick={() => setA((s) => ({ ...s, sizes: suggestion.sizes }))}>
                    Use this suggestion
                  </button>
                </div>
              )}
            </div>
          )}

          {a.sizes && a.sizes.length > 0 && <p className="mt-3 text-sm">Selected: {a.sizes.map((s) => s.replace("x", " × ")).join(", ")}</p>}
          <button type="button" className="btn-primary mt-4" disabled={!a.sizes?.length} onClick={() => next()}>
            Next
          </button>
        </section>
      )}

      {current === "style" && (
        <section>
          <h2>What style?</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FINDER_STYLES.map((s) => (
              <Choice key={s.value} selected={a.style === s.value} onClick={() => next({ style: s.value })}>
                {s.label}
              </Choice>
            ))}
          </div>
        </section>
      )}

      {current === "colours" && (
        <section>
          <h2>What colours?</h2>
          <p className="mt-1 text-sm muted">Pick as many as you like.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {COLOURS.map((c) => (
              <Choice key={c.value} selected={!!a.colours?.includes(c.value)} onClick={() => toggle("colours", c.value)}>
                {c.label}
              </Choice>
            ))}
          </div>
          <button type="button" className="btn-primary mt-4" onClick={() => next()}>
            Next
          </button>
        </section>
      )}

      {current === "uses" && (
        <section>
          <h2>How will it be used?</h2>
          <p className="mt-1 text-sm muted">We only match rugs whose details back this up.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FINDER_USES.map((u) => (
              <Choice key={u.value} selected={!!a.uses?.includes(u.value)} onClick={() => toggle("uses", u.value)}>
                {u.label}
              </Choice>
            ))}
          </div>
          <button type="button" className="btn-primary mt-4" onClick={() => next()}>
            {step + 1 >= steps.length ? "See my matches" : "Next"}
          </button>
        </section>
      )}

      {current === "budget" && (
        <section>
          <h2>Budget?</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {FINDER_BUDGETS.map((b) => (
              <Choice key={b.value} selected={a.budget?.min === b.min && a.budget?.max === b.max} onClick={() => next({ budget: { min: b.min, max: b.max } })}>
                {b.label}
              </Choice>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 flex items-center justify-between border-t border-border pt-4">
        <button type="button" className="btn" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
          Back
        </button>
        <button
          type="button"
          className="btn-link"
          onClick={() => skip(({ room: "room", size: "sizes", style: "style", colours: "colours", uses: "uses", budget: "budget" } as const)[current] ?? "room")}
        >
          Skip
        </button>
      </div>
    </div>
  );
}
