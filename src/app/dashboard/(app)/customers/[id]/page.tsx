import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Text, TextArea } from "@/components/dashboard/form";
import { TaskList } from "@/components/dashboard/EnquiryParts";
import { Card, PageTitle, StatusBadge, TypeBadge } from "@/components/dashboard/ui";
import { updateCustomer } from "@/app/dashboard/actions/enquiries";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate, telHref } from "@/lib/format";

export const metadata: Metadata = { title: "Customer" };

/** One profile per customer with every enquiry, note and file (§13). */
export default async function CustomerPage({ params }: PageProps<"/dashboard/customers/[id]">) {
  await requireUser("customers.manage");
  const { id } = await params;
  const c = await db.customer.findUnique({
    where: { id },
    include: {
      enquiries: {
        orderBy: { createdAt: "desc" },
        include: { items: { select: { name: true, sizeLabel: true } }, files: { select: { id: true, filename: true } }, notes: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } } },
      },
      tasks: { include: { assignedTo: { select: { name: true } } }, orderBy: [{ completedAt: "asc" }, { dueAt: "asc" }] },
    },
  });
  if (!c) notFound();
  const files = c.enquiries.flatMap((e) => e.files);
  const notes = c.enquiries.flatMap((e) => e.notes.map((n) => ({ ...n, ref: e.reference })));

  return (
    <div className="max-w-5xl">
      <PageTitle title={c.name} back={{ href: "/dashboard/customers", label: "Customers" }}>
        {c.phone && (
          <a href={telHref(c.phone)} className="btn">
            Call
          </a>
        )}
        {c.email && (
          <a href={`mailto:${c.email}`} className="btn">
            Email
          </a>
        )}
      </PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card title={`Enquiries (${c.enquiries.length})`}>
            <ul className="divide-y divide-border">
              {c.enquiries.map((e) => (
                <li key={e.id} className="py-2 text-sm">
                  <Link href={`/dashboard/enquiries/${e.id}`} className="font-medium">
                    {e.reference}
                  </Link>{" "}
                  <TypeBadge type={e.type} /> <StatusBadge status={e.status} />
                  <p className="text-xs muted">
                    {formatDate(e.createdAt)} · {e.items.map((i) => `${i.name}${i.sizeLabel ? ` ${i.sizeLabel}` : ""}`).join(", ") || e.message?.slice(0, 80)}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
          {notes.length > 0 && (
            <Card title="Notes">
              <ul className="space-y-2 text-sm">
                {notes.map((n) => (
                  <li key={n.id}>
                    <p className="whitespace-pre-line">{n.body}</p>
                    <p className="text-xs muted">
                      {n.ref} · {n.user?.name} · {formatDate(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {files.length > 0 && (
            <Card title="Files">
              <ul className="list-disc pl-5 text-sm">
                {files.map((f) => (
                  <li key={f.id}>
                    <a href={`/dashboard/files/${f.id}`} target="_blank" rel="noopener">
                      {f.filename}
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <aside className="space-y-6">
          <Card title="Details">
            <ActionForm action={updateCustomer.bind(null, c.id)}>
              <Text name="name" label="Name" defaultValue={c.name} />
              <Text name="phone" label="Phone" defaultValue={c.phone} />
              <Text name="email" label="Email" defaultValue={c.email} />
              <div className="grid grid-cols-2 gap-2">
                <Text name="suburb" label="Suburb" defaultValue={c.suburb} />
                <Text name="postcode" label="Postcode" defaultValue={c.postcode} />
              </div>
              <TextArea name="notes" label="Customer notes" defaultValue={c.notes} rows={3} />
            </ActionForm>
            <p className="mt-2 text-xs muted">Customer since {formatDate(c.createdAt)}</p>
          </Card>
          <Card title="Follow-ups">
            <TaskList tasks={c.tasks.map((t) => ({ id: t.id, title: t.title, dueAt: t.dueAt.toISOString(), done: !!t.completedAt, assignee: t.assignedTo?.name ?? null }))} />
          </Card>
        </aside>
      </div>
    </div>
  );
}
