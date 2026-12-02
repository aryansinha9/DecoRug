"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { shortlist } from "@/lib/client/shortlist";
import { createLocalStore } from "@/lib/client/store";
import { readAttribution, track } from "@/lib/client/track";
import { uploadCustomerFile, type UploadedFile } from "@/lib/client/upload";
import { QUOTE_LABELS, QUOTE_ROOMS } from "@/lib/enquiries/schemas";
import type { FormAction, FormState } from "../forms/EnquiryForm";
import { TrackedLink, useHydrated } from "./client-bits";
import { useProducts } from "./ShortlistClient";

/**
 * The flooring & carpet quote form (§10): five short steps, "Not sure" always
 * allowed, uploads optional, answers kept on this device if someone leaves.
 * All steps live in one <form>, so the server receives everything at once.
 */

type Draft = { values: Record<string, string | string[]>; step: number; uploads: UploadedFile[]; productIds: string[] };
export const quoteDraft = createLocalStore<Draft | null>("dch.quote.v1", null, (v) => (v && typeof v === "object" ? (v as Draft) : null));

const STEP_TITLES = ["What are you interested in?", "About your project", "Measurements and photos", "Your preferences", "Your details"];

/** Which step each server-side field error belongs to. */
const FIELD_STEP: Record<string, number> = {
  interest: 0,
  rooms: 1,
  area: 1,
  measurements: 2,
  notes: 2,
  productType: 3,
  colourStyle: 3,
  name: 4,
  email: 4,
  phone: 4,
  suburb: 4,
  postcode: 4,
};

function Radio({ name, options, defaultValue }: { name: string; options: [string, string][]; defaultValue?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {options.map(([value, label]) => (
        <label key={value} className="choice">
          <input type="radio" name={name} value={value} defaultChecked={defaultValue === value} />
          {label}
        </label>
      ))}
    </div>
  );
}

function Err({ errors, name }: { errors?: Record<string, string>; name: string }) {
  return errors?.[name] ? (
    <p className="field-error" id={`q-${name}-error`}>
      {errors[name]}
    </p>
  ) : null;
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? "Sending…" : "Send my enquiry"}
    </button>
  );
}

export function QuoteWizard({
  action,
  token,
  phone,
  phoneHref,
  initial,
}: {
  action: FormAction;
  token: string;
  phone: string;
  phoneHref: string;
  initial: { interest?: string; productType?: string; productIds: string[] };
}) {
  const hydrated = useHydrated();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState<FormState, FormData>(action, { ok: false });
  const [step, setStep] = useState(initial.interest ? 1 : 0);
  const [uploads, setUploads] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState<{ name: string; pct: number; error?: string }[]>([]);
  const [productIds, setProductIds] = useState<string[]>(initial.productIds);
  const [stepError, setStepError] = useState<string | null>(null);
  const [attr, setAttr] = useState({ source: "", referrer: "", utm: "" });
  const saved = shortlist.useStore();

  // Products saved on the shortlist are pre-filled (§10 step 4).
  const shortlistSurfaces = useMemo(() => saved.filter((i) => i.category !== "RUG").map((i) => i.productId), [saved]);
  const allIds = useMemo(() => Array.from(new Set([...productIds, ...(hydrated ? shortlistSurfaces : [])])), [productIds, shortlistSurfaces, hydrated]);
  const products = useProducts(allIds);

  // Restore a saved draft once.
  useEffect(() => {
    const draft = quoteDraft.read();
    const a = readAttribution();
    setAttr({ source: window.location.pathname, referrer: a.referrer ?? "", utm: a.utm && Object.keys(a.utm).length ? JSON.stringify(a.utm) : "" });
    if (!draft) return;
    const form = formRef.current;
    if (form) {
      for (const [name, value] of Object.entries(draft.values)) {
        if (initial.interest && name === "interest") continue;
        if (initial.productType && name === "productType") continue;
        const values = Array.isArray(value) ? value : [value];
        form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${CSS.escape(name)}"]`).forEach((el) => {
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) el.checked = values.includes(el.value);
          else if (!(el instanceof HTMLInputElement && el.type === "hidden")) el.value = values[0] ?? "";
        });
      }
    }
    setUploads(draft.uploads ?? []);
    if (draft.productIds?.length) setProductIds((ids) => Array.from(new Set([...ids, ...draft.productIds])));
    if (!initial.interest) setStep(Math.min(draft.step ?? 0, 4));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveDraft = (nextStep = step) => {
    const form = formRef.current;
    if (!form) return;
    const values: Record<string, string | string[]> = {};
    for (const [k, v] of new FormData(form).entries()) {
      if (typeof v !== "string" || ["form_token", "company_website", "source_path", "referrer", "utm", "upload", "item"].includes(k)) continue;
      values[k] = k in values ? ([] as string[]).concat(values[k], v) : k === "rooms" ? [v] : v;
    }
    quoteDraft.write({ values, step: nextStep, uploads, productIds });
  };

  // Jump to the first step with a server-side error.
  useEffect(() => {
    if (!state.errors) return;
    const first = Object.keys(state.errors)
      .map((k) => FIELD_STEP[k] ?? 4)
      .sort()[0];
    if (first !== undefined) setStep(first);
  }, [state]);

  const go = (n: number) => {
    if (n > step && step === 0) {
      const chosen = formRef.current?.querySelector<HTMLInputElement>('input[name="interest"]:checked');
      if (!chosen) {
        setStepError("Please choose flooring, carpet or both.");
        return;
      }
    }
    setStepError(null);
    setStep(n);
    saveDraft(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files).slice(0, Math.max(0, 10 - uploads.length));
    for (const file of list) {
      setUploading((u) => [...u, { name: file.name, pct: 0 }]);
      try {
        const done = await uploadCustomerFile(file, (pct) => setUploading((u) => u.map((x) => (x.name === file.name ? { ...x, pct } : x))));
        setUploads((u) => {
          const next = [...u, done];
          const d = quoteDraft.read();
          if (d) quoteDraft.write({ ...d, uploads: next });
          return next;
        });
        setUploading((u) => u.filter((x) => x.name !== file.name));
      } catch (err) {
        setUploading((u) => u.map((x) => (x.name === file.name ? { ...x, error: err instanceof Error ? err.message : "Upload failed" } : x)));
      }
    }
  };

  return (
    <form
      ref={formRef}
      action={(fd) => {
        saveDraft();
        track("quote_submit");
        return formAction(fd);
      }}
      onChange={() => saveDraft()}
      noValidate
      className="mx-auto max-w-2xl"
    >
      <input type="hidden" name="form_token" value={token} />
      <input type="hidden" name="source_path" value={attr.source} />
      <input type="hidden" name="referrer" value={attr.referrer} />
      <input type="hidden" name="utm" value={attr.utm} />
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>
        <input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
      </div>
      {uploads.map((u) => (
        <input key={u.id} type="hidden" name="upload" value={u.id} />
      ))}
      {allIds
        .filter((id) => products?.has(id))
        .map((id) => (
          <input key={id} type="hidden" name="item" value={`${id}:`} />
        ))}

      <div className="mb-6">
        <p className="text-sm muted">
          Step {step + 1} of 5 · {STEP_TITLES[step]}
        </p>
        <div className="mt-1 h-1.5 w-full bg-surface" role="progressbar" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step + 1}>
          <div className="h-full bg-foreground transition-all" style={{ width: `${((step + 1) / 5) * 100}%` }} />
        </div>
      </div>

      {state.message && !state.ok && (
        <div role="alert" className="mb-4 rounded border border-danger p-3 text-sm text-danger">
          {state.message}
        </div>
      )}

      {/* Step 1 */}
      <fieldset hidden={step !== 0} className="space-y-4">
        <legend className="text-xl font-semibold">What are you interested in?</legend>
        <Radio name="interest" defaultValue={initial.interest} options={[["flooring", "Flooring"], ["carpet", "Carpet"], ["both", "Both"]]} />
        <Err errors={state.errors} name="interest" />
        {stepError && (
          <p role="alert" className="field-error">
            {stepError}
          </p>
        )}
      </fieldset>

      {/* Step 2 */}
      <fieldset hidden={step !== 1} className="space-y-5">
        <legend className="text-xl font-semibold">About your project</legend>
        <div>
          <p className="label">Home or commercial?</p>
          <Radio name="propertyType" options={Object.entries(QUOTE_LABELS.propertyType)} />
        </div>
        <div>
          <p className="label">New build or existing?</p>
          <Radio name="buildType" options={Object.entries(QUOTE_LABELS.buildType)} />
        </div>
        <div>
          <p className="label">Renovation or replacement?</p>
          <Radio name="projectType" options={Object.entries(QUOTE_LABELS.projectType)} />
        </div>
        <div>
          <p className="label">Which rooms?</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {QUOTE_ROOMS.map((r) => (
              <label key={r.value} className="choice">
                <input type="checkbox" name="rooms" value={r.value} />
                {r.label}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="q-area" className="label">
            Approximate total area <span className="font-normal muted">(optional)</span>
          </label>
          <input id="q-area" name="area" className="input max-w-xs" placeholder="e.g. 65 m², or “not sure”" />
        </div>
      </fieldset>

      {/* Step 3 */}
      <fieldset hidden={step !== 2} className="space-y-5">
        <legend className="text-xl font-semibold">Measurements and photos</legend>
        <p className="text-sm muted">
          Everything here is optional. Rough numbers help us get started — the final quote always needs a professional measure.{" "}
          <Link href="/guides/how-to-measure-for-a-quote" target="_blank">
            How to measure
          </Link>
        </p>
        <div>
          <label htmlFor="q-measurements" className="label">
            Room measurements <span className="font-normal muted">(optional)</span>
          </label>
          <textarea id="q-measurements" name="measurements" rows={4} className="input" placeholder={"Living 5 × 4 m\nBedroom 1 3.5 × 3 m"} />
        </div>
        <div>
          <p className="label">
            Upload plans, photos or documents <span className="font-normal muted">(optional, up to 10)</span>
          </p>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" onChange={(e) => onFiles(e.target.files)} className="block text-sm" />
          <ul className="mt-2 space-y-1 text-sm">
            {uploads.map((u) => (
              <li key={u.id} className="flex items-center gap-2">
                ✓ {u.name}
                <button type="button" className="btn-link" onClick={() => setUploads((x) => x.filter((y) => y.id !== u.id))}>
                  Remove
                </button>
              </li>
            ))}
            {uploading.map((u) => (
              <li key={u.name} className={u.error ? "text-danger" : "muted"}>
                {u.error ? `✕ ${u.name}: ${u.error}` : `Uploading ${u.name}… ${u.pct}%`}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <label htmlFor="q-notes" className="label">
            Notes <span className="font-normal muted">(optional)</span>
          </label>
          <textarea id="q-notes" name="notes" rows={3} className="input" />
        </div>
      </fieldset>

      {/* Step 4 */}
      <fieldset hidden={step !== 3} className="space-y-5">
        <legend className="text-xl font-semibold">Your preferences</legend>
        <div>
          <label htmlFor="q-productType" className="label">
            Product type or specific product <span className="font-normal muted">(optional)</span>
          </label>
          <input id="q-productType" name="productType" defaultValue={initial.productType} className="input" placeholder="e.g. Hybrid, wool carpet, or “not sure”" />
        </div>
        {allIds.length > 0 && products && (
          <div>
            <p className="label">Products you&apos;ve saved</p>
            <ul className="space-y-1 text-sm">
              {allIds
                .map((id) => products.get(id))
                .filter((p) => !!p)
                .map((p) => (
                  <li key={p!.id} className="flex items-center gap-2">
                    {p!.name} <span className="muted">· {p!.subtitle}</span>
                    <button type="button" className="btn-link" onClick={() => setProductIds((ids) => ids.filter((x) => x !== p!.id))} hidden={!productIds.includes(p!.id)}>
                      Remove
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
        <div>
          <label htmlFor="q-colourStyle" className="label">
            Colour and style <span className="font-normal muted">(optional)</span>
          </label>
          <input id="q-colourStyle" name="colourStyle" className="input" placeholder="e.g. light oak, warm neutrals" />
        </div>
        <div>
          <label htmlFor="q-budget" className="label">
            Budget range <span className="font-normal muted">(optional)</span>
          </label>
          <select id="q-budget" name="budget" className="input max-w-xs" defaultValue="">
            <option value="">Prefer not to say</option>
            {Object.entries(QUOTE_LABELS.budget).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className="label">Timing</p>
          <Radio name="timing" options={Object.entries(QUOTE_LABELS.timing)} />
        </div>
        <div>
          <p className="label">Installation needed?</p>
          <Radio name="installation" options={Object.entries(QUOTE_LABELS.installation)} />
        </div>
      </fieldset>

      {/* Step 5 */}
      <fieldset hidden={step !== 4} className="space-y-4">
        <legend className="text-xl font-semibold">Your details</legend>
        {(
          [
            ["name", "Your name", true, "text", "name"],
            ["phone", "Phone", false, "tel", "tel"],
            ["email", "Email", false, "email", "email"],
            ["suburb", "Suburb", true, "text", "address-level2"],
            ["postcode", "Postcode", false, "text", "postal-code"],
          ] as const
        ).map(([name, label, required, type, ac]) => (
          <div key={name}>
            <label htmlFor={`q-${name}`} className="label">
              {label}
              {required ? <span aria-hidden> *</span> : <span className="font-normal muted"> (optional)</span>}
            </label>
            <input
              id={`q-${name}`}
              name={name}
              type={type}
              autoComplete={ac}
              className="input"
              aria-invalid={state.errors?.[name] ? true : undefined}
              aria-describedby={state.errors?.[name] ? `q-${name}-error` : undefined}
            />
            <Err errors={state.errors} name={name} />
          </div>
        ))}
        <p className="hint">We need a phone number or an email — whichever you prefer.</p>
        <div>
          <p className="label">Best way to contact you</p>
          <Radio name="preferredContact" options={[["phone", "Phone"], ["email", "Email"], ["either", "Either"]]} />
        </div>
        <div>
          <label htmlFor="q-message" className="label">
            Anything else? <span className="font-normal muted">(optional)</span>
          </label>
          <textarea id="q-message" name="message" rows={3} className="input" />
        </div>
      </fieldset>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <button type="button" className="btn" onClick={() => go(step - 1)} disabled={step === 0}>
          Back
        </button>
        {step < 4 ? (
          <button type="button" className="btn-primary" onClick={() => go(step + 1)}>
            Next
          </button>
        ) : (
          <Submit />
        )}
      </div>
      {phone && (
        <p className="mt-4 text-center text-sm">
          Prefer to talk?{" "}
          <TrackedLink event="phone_tap" label="quote-form" href={phoneHref}>
            Call us on {phone}
          </TrackedLink>
        </p>
      )}
    </form>
  );
}

/** Thank-you page clears the saved draft once the quote is safely sent. */
export function ClearQuoteDraft() {
  useEffect(() => quoteDraft.write(null), []);
  return null;
}
