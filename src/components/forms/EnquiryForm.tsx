"use client";

import { createContext, useActionState, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { readAttribution } from "@/lib/client/track";

export type FormState = { ok: boolean; message?: string; errors?: Record<string, string>; values?: Record<string, string> };
export type FormAction = (prev: FormState, data: FormData) => Promise<FormState>;

const ErrorsContext = createContext<{ errors: Record<string, string>; values: Record<string, string>; idPrefix: string }>({ errors: {}, values: {}, idPrefix: "f" });
export const useFieldId = (name: string) => `${useContext(ErrorsContext).idPrefix}-${name}`;
export const useFieldError = (name: string) => useContext(ErrorsContext).errors[name];
export const usePreviousValue = (name: string) => useContext(ErrorsContext).values[name];

/** Hidden fields every public form sends: spam protection and attribution. */
function SystemFields({ token }: { token: string }) {
  const [attr, setAttr] = useState<{ source: string; referrer: string; utm: string }>({ source: "", referrer: "", utm: "" });
  useEffect(() => {
    const a = readAttribution();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from localStorage after mount
    setAttr({
      source: window.location.pathname,
      referrer: a.referrer ?? "",
      utm: a.utm && Object.keys(a.utm).length ? JSON.stringify(a.utm) : "",
    });
  }, []);
  return (
    <>
      <input type="hidden" name="form_token" value={token} />
      <input type="hidden" name="source_path" value={attr.source} />
      <input type="hidden" name="referrer" value={attr.referrer} />
      <input type="hidden" name="utm" value={attr.utm} />
      {/* Honeypot: hidden from people and screen readers, tempting to bots. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Company website
          <input type="text" name="company_website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
    </>
  );
}

export function SubmitButton({ children, className = "btn-primary" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? "Sending…" : children}
    </button>
  );
}

export function EnquiryForm({
  action,
  token,
  children,
  submitLabel,
  className = "space-y-4",
  footer,
}: {
  action: FormAction;
  token: string;
  children: ReactNode;
  submitLabel: string;
  className?: string;
  footer?: ReactNode;
}) {
  const [state, formAction] = useActionState(action, { ok: false });
  const idPrefix = useId().replace(/:/g, "");
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.message && !state.ok) summaryRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className={className} noValidate>
      <SystemFields token={token} />
      {state.message && !state.ok && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded border border-danger p-3 text-sm text-danger">
          {state.message}
        </div>
      )}
      <ErrorsContext.Provider value={{ errors: state.errors ?? {}, values: state.values ?? {}, idPrefix }}>{children}</ErrorsContext.Provider>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
        {footer}
      </div>
    </form>
  );
}

type FieldProps = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  hint?: string;
  defaultValue?: string;
  autoComplete?: string;
  inputMode?: "text" | "tel" | "email" | "numeric";
  placeholder?: string;
  rows?: number;
};

export function Field({ name, label, type = "text", required, hint, defaultValue, autoComplete, inputMode, placeholder, rows }: FieldProps) {
  const error = useFieldError(name);
  const previous = usePreviousValue(name);
  const id = useFieldId(name);
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    defaultValue: previous ?? defaultValue,
    placeholder,
    className: "input",
  } as const;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required ? <span aria-hidden> *</span> : <span className="font-normal muted"> (optional)</span>}
      </label>
      {rows ? (
        <textarea {...common} rows={rows} />
      ) : (
        <input {...common} type={type} autoComplete={autoComplete} inputMode={inputMode} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function FieldErrorText({ name }: { name: string }) {
  const error = useFieldError(name);
  return error ? <p className="field-error">{error}</p> : null;
}

/** Name, phone, email — the minimum every journey asks for. */
export function ContactFields({ requireSuburb = false, showSuburb = true }: { requireSuburb?: boolean; showSuburb?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field name="name" label="Your name" required autoComplete="name" />
      </div>
      <Field name="phone" label="Phone" type="tel" autoComplete="tel" inputMode="tel" hint="A phone number or email is fine — whichever suits you." />
      <Field name="email" label="Email" type="email" autoComplete="email" inputMode="email" />
      {showSuburb && <Field name="suburb" label="Suburb" required={requireSuburb} autoComplete="address-level2" />}
    </div>
  );
}
