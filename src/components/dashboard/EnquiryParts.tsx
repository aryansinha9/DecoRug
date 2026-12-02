"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EnquiryStatus, LostReason } from "@prisma/client";
import { deleteTask, moveEnquiry, setEnquiryStatus, snoozeTask, toggleTask } from "@/app/dashboard/actions/enquiries";
import { LOST_REASON_LABELS, STATUS_LABELS, STATUS_ORDER } from "@/lib/enquiries/meta";
import { nowMs } from "@/lib/dates";
import { ActionForm } from "./form";

export function StatusForm({ enquiryId, status, lostReason, lostNote }: { enquiryId: string; status: EnquiryStatus; lostReason: LostReason | null; lostNote: string | null }) {
  const [value, setValue] = useState<EnquiryStatus>(status);
  return (
    <ActionForm action={setEnquiryStatus.bind(null, enquiryId)} submitLabel="Update status">
      <div className="grid grid-cols-2 gap-2">
        {STATUS_ORDER.map((s) => (
          <label key={s} className="choice">
            <input type="radio" name="status" value={s} checked={value === s} onChange={() => setValue(s)} />
            {STATUS_LABELS[s]}
          </label>
        ))}
      </div>
      {value === "LOST" && (
        <div className="space-y-2">
          <label className="label" htmlFor="lostReason">
            Why was it lost?
          </label>
          <select id="lostReason" name="lostReason" defaultValue={lostReason ?? ""} className="input">
            <option value="">Choose…</option>
            {Object.entries(LOST_REASON_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <input name="lostNote" defaultValue={lostNote ?? ""} placeholder="Note (optional)" className="input" />
        </div>
      )}
    </ActionForm>
  );
}

export type TaskItem = { id: string; title: string; dueAt: string; done: boolean; assignee: string | null; enquiry?: { id: string; reference: string; name: string } | null; customer?: { id: string; name: string } | null };

export function TaskList({ tasks, showLinks = false }: { tasks: TaskItem[]; showLinks?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
  if (!tasks.length) return <p className="text-sm muted">No follow-ups.</p>;
  const now = nowMs();
  return (
    <ul className={`space-y-2 ${pending ? "opacity-60" : ""}`}>
      {tasks.map((t) => {
        const overdue = !t.done && new Date(t.dueAt).getTime() < now;
        return (
          <li key={t.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={t.done} onChange={() => run(() => toggleTask(t.id))} aria-label={`Mark “${t.title}” ${t.done ? "not done" : "done"}`} className="mt-1 h-5 w-5" />
            <div className="flex-1">
              <p className={t.done ? "line-through muted" : ""}>{t.title}</p>
              <p className={`text-xs ${overdue ? "text-danger" : "muted"}`}>
                {new Date(t.dueAt).toLocaleString("en-AU", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" })}
                {overdue && " · overdue"}
                {t.assignee && ` · ${t.assignee}`}
              </p>
              {showLinks && (t.enquiry || t.customer) && (
                <p className="text-xs">
                  {t.enquiry ? (
                    <Link href={`/dashboard/enquiries/${t.enquiry.id}`}>
                      {t.enquiry.reference} · {t.enquiry.name}
                    </Link>
                  ) : (
                    t.customer && <Link href={`/dashboard/customers/${t.customer.id}`}>{t.customer.name}</Link>
                  )}
                </p>
              )}
            </div>
            {!t.done && (
              <div className="flex gap-1">
                <button type="button" className="btn btn-sm" onClick={() => run(() => snoozeTask(t.id, 1))} title="Move to tomorrow">
                  +1d
                </button>
                <button type="button" className="btn btn-sm" onClick={() => confirm("Delete this follow-up?") && run(() => deleteTask(t.id))} aria-label="Delete">
                  ✕
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Pipeline card status changer for the Quotes board. */
export function MoveSelect({ id, status }: { id: string; status: EnquiryStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Move to"
      className="input mt-2 w-full text-xs"
      value={status}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value as EnquiryStatus;
        if (next === "LOST") {
          router.push(`/dashboard/enquiries/${id}`);
          return;
        }
        start(async () => {
          await moveEnquiry(id, next);
          router.refresh();
        });
      }}
    >
      {STATUS_ORDER.map((s) => (
        <option key={s} value={s}>
          {s === "LOST" ? "Lost… (choose reason)" : STATUS_LABELS[s]}
        </option>
      ))}
    </select>
  );
}
