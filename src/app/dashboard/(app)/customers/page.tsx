import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageTitle } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/dashboard/customers">) {
  await requireUser("customers.manage");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const digits = q.replace(/\D/g, "");
  const customers = await db.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { suburb: { contains: q, mode: "insensitive" } },
            ...(digits.length >= 4 ? [{ phoneNorm: { contains: digits } }] : []),
          ],
        }
      : {},
    include: { _count: { select: { enquiries: true } }, enquiries: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true, status: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return (
    <div>
      <PageTitle title="Customers" />
      <form className="mb-4 flex gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Name, phone, email or suburb" className="input max-w-sm" />
        <button className="btn">Search</button>
      </form>
      {customers.length === 0 ? (
        <Empty>No customers yet. They&apos;re created automatically when someone submits a form.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Suburb</th>
                <th>Enquiries</th>
                <th>Last enquiry</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/dashboard/customers/${c.id}`}>{c.name}</Link>
                  </td>
                  <td className="text-sm">{[c.phone, c.email].filter(Boolean).join(" · ")}</td>
                  <td>{c.suburb}</td>
                  <td>{c._count.enquiries}</td>
                  <td className="text-sm">{c.enquiries[0] ? formatDate(c.enquiries[0].createdAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
