import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Select, Text, TextArea } from "@/components/dashboard/form";
import { StatusForm, TaskList } from "@/components/dashboard/EnquiryParts";
import { Card, PageTitle, StatusBadge, TypeBadge } from "@/components/dashboard/ui";
import { addEnquiryNote, assignEnquiry, createTask, markItemsSold, updateEnquiryContact } from "@/app/dashboard/actions/enquiries";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { daysFromNow, localDateString } from "@/lib/dates";
import { LOST_REASON_LABELS } from "@/lib/enquiries/meta";
import { describeAnswers, type FinderAnswers } from "@/lib/finder";
import { formatDateTime, relativeTime, telHref } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { stockStatus, STOCK_LABELS } from "@/lib/stock";

export const metadata: Metadata = { title: "Enquiry" };

type Details = {
  delivery?: { address: string; suburb: string; postcode: string; accessNotes?: string };
  quote?: Record<string, unknown> & { roomLabels?: string[] };
  finderAnswers?: FinderAnswers;
  consultation?: { preferredTime?: string; topic?: string };
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children == null || children === "" || (Array.isArray(children) && !children.length)) return null;
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 py-1 text-sm">
      <dt className="muted">{label}</dt>
      <dd className="whitespace-pre-line">{children}</dd>
    </div>
  );
}

export default async function EnquiryPage({ params }: PageProps<"/dashboard/enquiries/[id]">) {
  const user = await requireUser("enquiries.manage");
  const { id } = await params;
  const [e, staff, settings] = await Promise.all([
    db.enquiry.findUnique({
      where: { id },
      include: {
        customer: { include: { _count: { select: { enquiries: true } } } },
        assignedTo: { select: { id: true, name: true } },
        items: { include: { variant: true, product: { select: { id: true, status: true } } } },
        files: { orderBy: { createdAt: "asc" } },
        notes: { include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
        activity: { include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
        tasks: { include: { assignedTo: { select: { name: true } } }, orderBy: [{ completedAt: "asc" }, { dueAt: "asc" }] },
      },
    }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    getSettings(),
  ]);
  if (!e) notFound();
  const d = (e.details ?? {}) as Details;
  const q = d.quote;
  const soldable = e.items.filter((i) => i.variantId && i.variant);
  const staffOptions = staff.map((s) => ({ value: s.id, label: s.name }));

  return (
    <div className="max-w-6xl">
      <PageTitle title={`${e.reference} · ${e.name}`} back={{ href: "/dashboard/enquiries", label: "Enquiries" }}>
        <TypeBadge type={e.type} />
        <StatusBadge status={e.status} />
      </PageTitle>
      <p className="-mt-4 mb-6 text-sm muted">
        Received {formatDateTime(e.createdAt)} ({relativeTime(e.createdAt)}){e.sourcePath && ` from ${e.sourcePath}`}
        {e.utm && typeof e.utm === "object" && Object.keys(e.utm).length > 0 && ` · ${Object.entries(e.utm as Record<string, string>).map(([k, v]) => `${k}=${v}`).join(", ")}`}
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card title="Customer">
            <dl>
              <Row label="Name">
                <Link href={`/dashboard/customers/${e.customerId}`}>{e.name}</Link>
                {e.customer._count.enquiries > 1 && <span className="muted"> · {e.customer._count.enquiries} enquiries</span>}
              </Row>
              <Row label="Phone">{e.phone && <a href={telHref(e.phone)}>{e.phone}</a>}</Row>
              <Row label="Email">{e.email && <a href={`mailto:${e.email}?subject=${encodeURIComponent(`Your enquiry ${e.reference} — ${settings.storeName}`)}`}>{e.email}</a>}</Row>
              <Row label="Suburb">{[e.suburb, e.postcode].filter(Boolean).join(" ")}</Row>
              <Row label="Prefers">{e.preferredContact}</Row>
              <Row label="Planning to visit">{e.plannedVisit}</Row>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              {e.phone && (
                <a href={telHref(e.phone)} className="btn btn-sm">
                  Call
                </a>
              )}
              {e.email && (
                <a href={`mailto:${e.email}?subject=${encodeURIComponent(`Your enquiry ${e.reference}`)}`} className="btn btn-sm">
                  Email
                </a>
              )}
            </div>
          </Card>

          {e.items.length > 0 && (
            <Card title={`Products (${e.items.length})`}>
              <ul className="divide-y divide-border">
                {e.items.map((i) => {
                  const status = i.variant ? stockStatus(i.variant, settings.stockRules) : null;
                  return (
                    <li key={i.id} className="py-2 text-sm">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>
                          {i.url ? (
                            <a href={i.url} target="_blank" rel="noopener">
                              {i.name}
                            </a>
                          ) : (
                            i.name
                          )}
                          {i.sizeLabel && ` — ${i.sizeLabel}`}
                          {i.quantity > 1 && ` × ${i.quantity}`}
                        </span>
                        {i.productId && (
                          <Link href={`/dashboard/products/${i.productId}`} className="text-xs">
                            Product in dashboard
                          </Link>
                        )}
                      </div>
                      <p className="text-xs muted">
                        {i.sku && <span className="font-mono">{i.sku}</span>}
                        {i.variant && ` · ${i.variant.stock} in stock now (${STOCK_LABELS[status!]})`}
                        {!i.variantId && i.category === "RUG" && " · size not chosen"}
                        {i.product && i.product.status !== "PUBLISHED" && ` · product is ${i.product.status.toLowerCase()}`}
                      </p>
                    </li>
                  );
                })}
              </ul>
              {soldable.length > 0 && can(user.role, "stock.adjust") && (
                <details className="mt-3">
                  <summary className="btn btn-sm cursor-pointer list-none">Mark sold (take off stock)</summary>
                  <div className="mt-3">
                    <ActionForm action={markItemsSold.bind(null, e.id)} submitLabel="Update stock" confirm="Take these items off stock?">
                      {soldable.map((i) => (
                        <label key={i.id} className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="itemId" value={i.id} defaultChecked />
                          {i.name} {i.sizeLabel} × {i.quantity} (now {i.variant!.stock})
                        </label>
                      ))}
                      <Select
                        name="reason"
                        label="Reason"
                        defaultValue={e.type === "DELIVERY_REQUEST" ? "SOLD_ONLINE" : "SOLD_IN_STORE"}
                        options={[
                          { value: "SOLD_ONLINE", label: "Sold online" },
                          { value: "SOLD_IN_STORE", label: "Sold in store" },
                          { value: "RESERVED", label: "Reserved" },
                        ]}
                      />
                    </ActionForm>
                  </div>
                </details>
              )}
            </Card>
          )}

          {(e.message || d.delivery || q || d.finderAnswers || d.consultation) && (
            <Card title="Details">
              <dl>
                <Row label="Message">{e.message}</Row>
                {d.delivery && (
                  <>
                    <Row label="Deliver to">{`${d.delivery.address}\n${d.delivery.suburb} ${d.delivery.postcode}`}</Row>
                    <Row label="Access notes">{d.delivery.accessNotes}</Row>
                  </>
                )}
                {q && (
                  <>
                    <Row label="Interested in">{String(q.interest ?? "")}</Row>
                    <Row label="Property">{[q.propertyTypeLabel, q.buildTypeLabel, q.projectTypeLabel].filter(Boolean).join(" · ")}</Row>
                    <Row label="Rooms">{q.roomLabels?.join(", ")}</Row>
                    <Row label="Area">{q.area as string}</Row>
                    <Row label="Measurements">{q.measurements as string}</Row>
                    <Row label="Notes">{q.notes as string}</Row>
                    <Row label="Product type">{q.productType as string}</Row>
                    <Row label="Colour / style">{q.colourStyle as string}</Row>
                    <Row label="Budget">{q.budgetLabel as string}</Row>
                    <Row label="Timing">{q.timingLabel as string}</Row>
                    <Row label="Installation">{q.installationLabel as string}</Row>
                  </>
                )}
                {d.finderAnswers && <Row label="Rug Finder answers">{describeAnswers(d.finderAnswers).join("\n")}</Row>}
                {d.consultation && (
                  <>
                    <Row label="Topic">{d.consultation.topic}</Row>
                    <Row label="Preferred time">{d.consultation.preferredTime}</Row>
                  </>
                )}
              </dl>
            </Card>
          )}

          {e.files.length > 0 && (
            <Card title={`Uploads (${e.files.length})`}>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {e.files.map((f) => (
                  <li key={f.id} className="text-sm">
                    <a href={`/dashboard/files/${f.id}`} target="_blank" rel="noopener" className="block">
                      {f.mimeType.startsWith("image/") && f.mimeType !== "image/heic" ? (
                        // eslint-disable-next-line @next/next/no-img-element -- private, auth-gated file
                        <img src={`/dashboard/files/${f.id}?raw=1`} alt={f.filename} className="aspect-[4/3] w-full bg-surface object-cover" loading="lazy" />
                      ) : (
                        <span className="flex aspect-[4/3] items-center justify-center bg-surface text-xs">{f.mimeType === "application/pdf" ? "PDF" : "File"}</span>
                      )}
                      <span className="mt-1 block truncate">{f.filename}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Notes & activity">
            <ActionForm action={addEnquiryNote.bind(null, e.id)} submitLabel="Add" className="mb-4 space-y-2">
              <div className="flex flex-wrap gap-3 text-sm">
                {[
                  ["note", "Note"],
                  ["call", "Logged a call"],
                  ["email", "Sent an email"],
                  ["visit", "Customer visited"],
                ].map(([v, l]) => (
                  <label key={v} className="flex items-center gap-1">
                    <input type="radio" name="kind" value={v} defaultChecked={v === "note"} /> {l}
                  </label>
                ))}
              </div>
              <TextArea name="body" label="Note" rows={2} />
            </ActionForm>
            <ul className="space-y-2 text-sm">
              {e.activity.map((a) => (
                <li key={a.id} className="border-l-2 border-border pl-3">
                  <p>{a.summary}</p>
                  <p className="text-xs muted">
                    {formatDateTime(a.createdAt)} · {a.user?.name ?? "Website"}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Status">
            <StatusForm enquiryId={e.id} status={e.status} lostReason={e.lostReason} lostNote={e.lostNote} />
            {e.status === "LOST" && e.lostReason && (
              <p className="mt-2 text-sm muted">
                Lost: {LOST_REASON_LABELS[e.lostReason]}
                {e.lostNote && ` — ${e.lostNote}`}
              </p>
            )}
          </Card>
          <Card title="Owner">
            <ActionForm action={assignEnquiry.bind(null, e.id)} submitLabel="Assign">
              <Select name="assignedToId" label="Assigned to" options={staffOptions} defaultValue={e.assignedTo?.id ?? ""} empty="Unassigned" />
            </ActionForm>
          </Card>
          <Card title="Follow-ups">
            <TaskList tasks={e.tasks.map((t) => ({ id: t.id, title: t.title, dueAt: t.dueAt.toISOString(), done: !!t.completedAt, assignee: t.assignedTo?.name ?? null }))} />
            <details className="mt-3" open={e.tasks.filter((t) => !t.completedAt).length === 0}>
              <summary className="cursor-pointer text-sm font-medium">Add a follow-up</summary>
              <div className="mt-2">
                <ActionForm action={createTask} submitLabel="Add follow-up">
                  <input type="hidden" name="enquiryId" value={e.id} />
                  <Text name="title" label="What" defaultValue={`Call ${e.name.split(" ")[0]}`} />
                  <div className="grid grid-cols-2 gap-2">
                    <Text name="dueDate" label="Date" type="date" defaultValue={localDateString(daysFromNow(1), settings.timezone)} />
                    <Text name="dueTime" label="Time" type="time" defaultValue="10:00" />
                  </div>
                  <Select name="assignedToId" label="Who" options={staffOptions} defaultValue={user.id} />
                </ActionForm>
              </div>
            </details>
          </Card>
          {(e.type === "SHORTLIST" || e.plannedVisit) && (
            <Card title="Visit">
              <ActionForm action={updateEnquiryContact.bind(null, e.id)}>
                <Text name="plannedVisit" label="Planned visit" defaultValue={e.plannedVisit} />
              </ActionForm>
            </Card>
          )}
          {e.notes.length > 0 && (
            <Card title="Notes">
              <ul className="space-y-2 text-sm">
                {e.notes.map((n) => (
                  <li key={n.id}>
                    <p className="whitespace-pre-line">{n.body}</p>
                    <p className="text-xs muted">
                      {n.user?.name} · {relativeTime(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
