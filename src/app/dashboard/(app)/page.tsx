import type { Metadata } from "next";
import Link from "next/link";
import { TaskList } from "@/components/dashboard/EnquiryParts";
import { Card, Empty, PageTitle, Stat, StatusBadge, TypeBadge } from "@/components/dashboard/ui";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dayRange } from "@/lib/dates";
import { zonedParts } from "@/lib/hours";
import { stockAlerts } from "@/lib/dashboard/stock";
import { formatDateTime, relativeDays, relativeTime, sizeLabel } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Today" };

/** The home screen (§13): new enquiries, follow-ups due, stock alerts, recent activity. */
export default async function TodayPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const denied = (await searchParams).denied;
  const settings = await getSettings();
  const { end, today } = dayRange(settings.timezone);
  const seesEnquiries = can(user.role, "enquiries.manage");
  const seesStock = can(user.role, "stock.adjust");

  const [newEnquiries, tasks, alerts, activity, visitsToday] = await Promise.all([
    seesEnquiries
      ? db.enquiry.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "asc" }, take: 20, include: { _count: { select: { items: true, files: true } } } })
      : [],
    can(user.role, "tasks.manage")
      ? db.task.findMany({
          where: { completedAt: null, dueAt: { lt: end } },
          include: { assignedTo: { select: { name: true } }, enquiry: { select: { id: true, reference: true, name: true } }, customer: { select: { id: true, name: true } } },
          orderBy: { dueAt: "asc" },
          take: 30,
        })
      : [],
    seesStock ? stockAlerts(settings.stockRules.staleStockDays) : null,
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { user: { select: { name: true } } } }),
    seesEnquiries ? db.enquiry.findMany({ where: { plannedVisit: { not: null }, status: { notIn: ["WON", "LOST"] } }, orderBy: { createdAt: "desc" }, take: 10 }) : [],
  ]);
  const mine = tasks.filter((t) => t.assignedTo?.name === user.name);
  const alertCount = alerts ? alerts.lastOne.length + alerts.soldOut.length + alerts.featuredUnavailable.length + alerts.stale.length : 0;

  return (
    <div className="max-w-6xl">
      <PageTitle title={`Good ${zonedParts(new Date(), settings.timezone).minutes < 720 ? "morning" : "afternoon"}, ${user.name.split(" ")[0]}`}>
        <span className="text-sm muted">{new Date(today + "T12:00:00Z").toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}</span>
      </PageTitle>

      {denied && <p className="mb-4 rounded border border-warning p-3 text-sm text-warning">Your role doesn&apos;t have access to that page. Ask the owner or manager if you need it.</p>}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {seesEnquiries && <Stat label="New enquiries" value={newEnquiries.length} href="/dashboard/enquiries?status=NEW" />}
        <Stat label="Follow-ups due" value={tasks.length} href="/dashboard/tasks" />
        {alerts && <Stat label="Stock alerts" value={alertCount} href="/dashboard/rugs?filter=low" />}
        {seesEnquiries && <Stat label="Planned visits" value={visitsToday.length} href="/dashboard/enquiries?type=SHORTLIST" />}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {seesEnquiries && (
          <Card title="New enquiries" action={<Link href="/dashboard/enquiries?status=NEW" className="text-sm">All</Link>}>
            {newEnquiries.length === 0 ? (
              <Empty>All caught up.</Empty>
            ) : (
              <ul className="divide-y divide-border">
                {newEnquiries.map((e) => (
                  <li key={e.id} className="py-2">
                    <Link href={`/dashboard/enquiries/${e.id}`} className="font-medium">
                      {e.name}
                    </Link>{" "}
                    <TypeBadge type={e.type} />
                    <p className="text-xs muted">
                      {e.reference} · {relativeTime(e.createdAt)}
                      {e.suburb && ` · ${e.suburb}`}
                      {e._count.items > 0 && ` · ${e._count.items} products`}
                      {e._count.files > 0 && ` · ${e._count.files} files`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Card title="Follow-ups due today" action={<Link href="/dashboard/tasks" className="text-sm">All tasks</Link>}>
          <TaskList
            showLinks
            tasks={(mine.length ? [...mine, ...tasks.filter((t) => !mine.includes(t))] : tasks).map((t) => ({
              id: t.id,
              title: t.title,
              dueAt: t.dueAt.toISOString(),
              done: false,
              assignee: t.assignedTo?.name ?? null,
              enquiry: t.enquiry,
              customer: t.customer,
            }))}
          />
        </Card>

        {alerts && (
          <Card title="Stock alerts" action={<Link href="/dashboard/rugs" className="text-sm">Inventory</Link>}>
            {alertCount === 0 ? (
              <Empty>No stock alerts.</Empty>
            ) : (
              <div className="space-y-3 text-sm">
                {alerts.featuredUnavailable.length > 0 && (
                  <div>
                    <p className="font-medium text-danger">Featured but unavailable</p>
                    <ul>
                      {alerts.featuredUnavailable.map((p) => (
                        <li key={p.id}>
                          <Link href={`/dashboard/products/${p.id}`}>{p.name}</Link> — still on the homepage
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {alerts.soldOut.length > 0 && (
                  <div>
                    <p className="font-medium text-danger">Sold out</p>
                    <ul>
                      {alerts.soldOut.slice(0, 10).map((v) => (
                        <li key={v.id}>
                          <Link href={`/dashboard/products/${v.product.id}#sizes`}>{v.product.name}</Link> {sizeLabel(v)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {alerts.lastOne.length > 0 && (
                  <div>
                    <p className="font-medium text-warning">Last one left</p>
                    <ul>
                      {alerts.lastOne.slice(0, 10).map((v) => (
                        <li key={v.id}>
                          <Link href={`/dashboard/products/${v.product.id}#sizes`}>{v.product.name}</Link> {sizeLabel(v)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {alerts.stale.length > 0 && (
                  <div>
                    <p className="font-medium">Stock not checked in {settings.stockRules.staleStockDays}+ days</p>
                    <p className="text-xs muted">These show “Enquire about availability” on the website until checked.</p>
                    <ul>
                      {alerts.stale.slice(0, 10).map((v) => (
                        <li key={v.id}>
                          <Link href={`/dashboard/products/${v.product.id}#sizes`}>{v.product.name}</Link> {sizeLabel(v)} · checked {relativeDays(v.stockCheckedAt)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {seesEnquiries && visitsToday.length > 0 && (
          <Card title="Customers planning to visit">
            <ul className="divide-y divide-border text-sm">
              {visitsToday.map((e) => (
                <li key={e.id} className="py-2">
                  <Link href={`/dashboard/enquiries/${e.id}`}>{e.name}</Link> — {e.plannedVisit} <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card title="Recent activity">
          <ul className="space-y-1 text-sm">
            {activity.map((a) => (
              <li key={a.id}>
                <span className="text-xs muted">{formatDateTime(a.createdAt, settings.timezone)}</span> · {a.user?.name ?? "System"}: {a.summary}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
