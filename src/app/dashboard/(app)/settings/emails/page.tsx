import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageTitle } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Email log" };

/** Every email the site has sent (or, in development, would have sent). */
export default async function EmailLogPage({ searchParams }: PageProps<"/dashboard/settings/emails">) {
  await requireUser("settings.manage");
  const sp = await searchParams;
  const open = typeof sp.id === "string" ? await db.emailLog.findUnique({ where: { id: sp.id } }) : null;
  const emails = await db.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="max-w-5xl">
      <PageTitle title="Email log" back={{ href: "/dashboard/settings", label: "Settings" }} />
      <p className="mb-4 text-sm muted">
        Driver: <strong>{process.env.EMAIL_DRIVER || "log"}</strong>. With the “log” driver, emails are recorded here instead of being sent — set EMAIL_DRIVER=resend to send for real.
      </p>
      {open?.html && (
        <div className="card mb-6 p-2">
          <iframe title="Email preview" srcDoc={open.html} sandbox="" className="h-[480px] w-full bg-white" />
        </div>
      )}
      {emails.length === 0 ? (
        <Empty>No emails yet.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>To</th>
                <th>Subject</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {emails.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap text-xs">{formatDateTime(e.createdAt)}</td>
                  <td className="text-sm">{e.to}</td>
                  <td className="text-sm">
                    {e.html ? <Link href={`?id=${e.id}`}>{e.subject}</Link> : e.subject}
                    {e.enquiryId && (
                      <>
                        {" "}
                        · <Link href={`/dashboard/enquiries/${e.enquiryId}`}>enquiry</Link>
                      </>
                    )}
                  </td>
                  <td className={e.status === "failed" ? "text-danger" : ""}>
                    {e.status}
                    {e.error && <p className="text-xs">{e.error}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
