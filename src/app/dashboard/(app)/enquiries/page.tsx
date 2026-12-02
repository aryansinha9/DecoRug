import type { Metadata } from "next";
import Link from "next/link";
import type { EnquiryStatus, EnquiryType, Prisma } from "@prisma/client";
import { Empty, PageTitle, StatusBadge, TypeBadge } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ENQUIRY_TYPE_LABELS, STATUS_LABELS, STATUS_ORDER } from "@/lib/enquiries/meta";
import { relativeTime } from "@/lib/format";

export const metadata: Metadata = { title: "Enquiries" };

const PAGE_SIZE = 50;

export default async function EnquiriesPage({ searchParams }: PageProps<"/dashboard/enquiries">) {
  const user = await requireUser("enquiries.manage");
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const status = one("status");
  const type = one("type");
  const assigned = one("assigned");
  const q = one("q").trim();
  const page = Math.max(1, Number(one("page")) || 1);

  const where: Prisma.EnquiryWhereInput = {
    ...(status === "open" ? { status: { notIn: ["WON", "LOST"] } } : STATUS_ORDER.includes(status as EnquiryStatus) ? { status: status as EnquiryStatus } : {}),
    ...(type && type in ENQUIRY_TYPE_LABELS && { type: type as EnquiryType }),
    ...(assigned === "me" && { assignedToId: user.id }),
    ...(assigned === "none" && { assignedToId: null }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
        { reference: { contains: q, mode: "insensitive" } },
        { suburb: { contains: q, mode: "insensitive" } },
        { items: { some: { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } } },
      ],
    }),
  };
  const [enquiries, total, counts] = await Promise.all([
    db.enquiry.findMany({
      where,
      include: { assignedTo: { select: { name: true } }, _count: { select: { items: true, files: true } }, items: { take: 2, select: { name: true, sizeLabel: true } } },
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.enquiry.count({ where }),
    db.enquiry.groupBy({ by: ["status"], _count: true }),
  ]);
  const countFor = (s: EnquiryStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...(status && { status }), ...(type && { type }), ...(assigned && { assigned }), ...(q && { q }), ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `?${p}`;
  };

  return (
    <div>
      <PageTitle title="Enquiries" />
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Status">
        <Link href={qs({ status: "", page: "" })} className={`chip no-underline ${!status ? "border-foreground font-medium" : ""}`}>
          All
        </Link>
        <Link href={qs({ status: "open", page: "" })} className={`chip no-underline ${status === "open" ? "border-foreground font-medium" : ""}`}>
          Open
        </Link>
        {STATUS_ORDER.map((s) => (
          <Link key={s} href={qs({ status: s, page: "" })} className={`chip no-underline ${status === s ? "border-foreground font-medium" : ""}`}>
            {STATUS_LABELS[s]} ({countFor(s)})
          </Link>
        ))}
      </nav>
      <form className="mb-4 flex flex-wrap gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="Name, phone, email, ref, product…" className="input max-w-xs" />
        <select name="type" defaultValue={type} className="input w-auto">
          <option value="">All types</option>
          {Object.entries(ENQUIRY_TYPE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select name="assigned" defaultValue={assigned} className="input w-auto">
          <option value="">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="none">Unassigned</option>
        </select>
        <button className="btn">Filter</button>
      </form>

      {enquiries.length === 0 ? (
        <Empty>No enquiries match.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Received</th>
                <th>Customer</th>
                <th>Type</th>
                <th>What</th>
                <th>Status</th>
                <th>Owner</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((e) => (
                <tr key={e.id} className={e.status === "NEW" ? "font-medium" : ""}>
                  <td className="whitespace-nowrap">
                    <Link href={`/dashboard/enquiries/${e.id}`}>{e.reference}</Link>
                    <p className="text-xs font-normal muted">{relativeTime(e.createdAt)}</p>
                  </td>
                  <td>
                    {e.name}
                    <p className="text-xs font-normal muted">{[e.suburb, e.phone].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td>
                    <TypeBadge type={e.type} />
                  </td>
                  <td className="text-sm font-normal">
                    {e.items.map((i) => `${i.name}${i.sizeLabel ? ` ${i.sizeLabel}` : ""}`).join(", ")}
                    {e._count.items > 2 && ` +${e._count.items - 2}`}
                    {e._count.files > 0 && <span className="muted"> · {e._count.files} files</span>}
                    {e.plannedVisit && <p className="text-xs muted">Visiting: {e.plannedVisit}</p>}
                  </td>
                  <td>
                    <StatusBadge status={e.status} />
                  </td>
                  <td className="text-sm font-normal">{e.assignedTo?.name ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > PAGE_SIZE && (
        <nav className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && (
            <Link href={qs({ page: String(page - 1) })} className="btn btn-sm">
              Previous
            </Link>
          )}
          <span>
            Page {page} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          {page * PAGE_SIZE < total && (
            <Link href={qs({ page: String(page + 1) })} className="btn btn-sm">
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
