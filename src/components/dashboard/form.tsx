"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useState, type ReactNode } from "react";
import type { Option } from "@/lib/constants";

export type DashState = { ok: boolean; message?: string; errors?: Record<string, string>; at?: number };
export type DashAction = (prev: DashState, fd: FormData) => Promise<DashState>;

const Ctx = createContext<{ errors: Record<string, string>; prefix: string }>({ errors: {}, prefix: "d" });
const PendingCtx = createContext(false);

/** Standard dashboard form: server action + inline errors + "Saved" feedback. */
export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  className = "space-y-4",
  inline = false,
  confirm,
  hideSubmit = false,
}: {
  action: DashAction;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
  inline?: boolean;
  confirm?: string;
  hideSubmit?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false });
  const [flash, setFlash] = useState<DashState | null>(null);
  const prefix = useId().replace(/:/g, "");
  useEffect(() => {
    if (!state.at) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show feedback for each new server response
    setFlash(state);
    if (state.ok) {
      const t = setTimeout(() => setFlash(null), 2500);
      return () => clearTimeout(t);
    }
  }, [state]);

  return (
    // Submitted manually (not via the action prop) so React doesn't reset the
    // fields — staff keep their edits when a save fails validation.
    <form
      className={inline ? "flex flex-wrap items-end gap-2" : className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <PendingCtx.Provider value={pending}>
        <Ctx.Provider value={{ errors: state.errors ?? {}, prefix }}>{children}</Ctx.Provider>
      {!hideSubmit && (
        <div className={inline ? "" : "flex flex-wrap items-center gap-3 pt-2"}>
          <Submit label={submitLabel} small={inline} />
          {!inline && flash?.message && <Flash state={flash} />}
        </div>
      )}
      {inline && flash?.message && !flash.ok && <Flash state={flash} />}
      </PendingCtx.Provider>
    </form>
  );
}

function Flash({ state }: { state: DashState }) {
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-success" : "text-danger"}`}>
      {state.ok ? "✓ " : ""}
      {state.message}
    </p>
  );
}

export function Submit({ label, small = false, className }: { label: string; small?: boolean; className?: string }) {
  const pending = useContext(PendingCtx);
  return (
    <button type="submit" disabled={pending} className={className ?? `btn-primary ${small ? "btn-sm" : ""}`}>
      {pending ? "Saving…" : label}
    </button>
  );
}

function useField(name: string) {
  const { errors, prefix } = useContext(Ctx);
  return { id: `${prefix}-${name}`, error: errors[name] };
}

function Wrap({ id, label, hint, error, children, required }: { id: string; label: string; hint?: string; error?: string; children: ReactNode; required?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function Text({
  name,
  label,
  defaultValue,
  hint,
  required,
  type = "text",
  placeholder,
  className,
}: {
  name: string;
  label: string;
  defaultValue?: string | number | null;
  hint?: string;
  required?: boolean;
  type?: string;
  placeholder?: string;
  className?: string;
}) {
  const { id, error } = useField(name);
  return (
    <div className={className}>
      <Wrap id={id} label={label} hint={hint} error={error} required={required}>
        <input id={id} name={name} type={type} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} className="input" aria-invalid={!!error || undefined} step={type === "number" ? "any" : undefined} />
      </Wrap>
    </div>
  );
}

export function TextArea({ name, label, defaultValue, hint, rows = 4, required, placeholder }: { name: string; label: string; defaultValue?: string | null; hint?: string; rows?: number; required?: boolean; placeholder?: string }) {
  const { id, error } = useField(name);
  return (
    <Wrap id={id} label={label} hint={hint} error={error} required={required}>
      <textarea id={id} name={name} rows={rows} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} className="input font-mono text-sm" aria-invalid={!!error || undefined} />
    </Wrap>
  );
}

export function Select({ name, label, options, defaultValue, hint, empty }: { name: string; label: string; options: Option[]; defaultValue?: string | null; hint?: string; empty?: string }) {
  const { id, error } = useField(name);
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <select id={id} name={name} defaultValue={defaultValue ?? ""} className="input">
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function Check({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean | null; hint?: string }) {
  return (
    <div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name={name} defaultChecked={!!defaultChecked} />
        {label}
      </label>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function MultiCheck({ name, label, options, defaultValue = [], hint }: { name: string; label: string; options: Option[]; defaultValue?: string[]; hint?: string }) {
  const { error } = useField(name);
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-8 items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o.value} defaultChecked={defaultValue.includes(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <p className="hint">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

export function TriState({ name, label, defaultValue, yes = "Yes", no = "No" }: { name: string; label: string; defaultValue: boolean | null | undefined; yes?: string; no?: string }) {
  return (
    <Select
      name={name}
      label={label}
      defaultValue={defaultValue == null ? "" : defaultValue ? "true" : "false"}
      empty="Not recorded"
      options={[
        { value: "true", label: yes },
        { value: "false", label: no },
      ]}
    />
  );
}

export function Section({ title, description, children, id }: { title: string; description?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="card scroll-mt-20 p-4 sm:p-6">
      <h2 className="text-lg">{title}</h2>
      {description && <p className="mt-1 text-sm muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
