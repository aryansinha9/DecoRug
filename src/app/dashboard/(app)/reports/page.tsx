import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageTitle, Stat } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { zonedMidnight, localDateString } from "@/lib/dates";
import { STOCK_REASON_LABELS } from "@/lib/dashboard/stock";
import { ENQUIRY_TYPE_LABELS, LOST_REASON_LABELS } from "@/lib/enquiries/meta";
import { formatDateTime } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Reports" };

/** "What we'll measure" (§15), month by month. */
export default async function ReportsPage({ searchParams }: PageProps<"/dashboard/reports">) {
  await requireUser("reports.view");
  const sp = await searchParams;
  const { timezone } = await getSettings();
  const todayLocal = localDateString(new Date(), timezone);
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : todayLocal.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const nextMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const from = zonedMidnight(`${month}-01`, timezone);
  const to = zonedMidnight(`${nextMonth}-01`, timezone);
  const range = { gte: from, lt: to };

  const [byType, won, lost, events, movements, sources] = await Promise.all([
    db.enquiry.groupBy({ by: ["type"], where: { createdAt: range }, _count: true }),
    db.enquiry.count({ where: { status: "WON", closedAt: range } }),
    db.enquiry.groupBy({ by: ["lostReason"], where: { status: "LOST", closedAt: range }, _count: true }),
    db.analyticsEvent.groupBy({ by: ["type"], where: { createdAt: range }, _count: true }),
    db.stockMovement.findMany({
      where: { createdAt: range, reason: { not: "STOCK_CHECK" } },
      include: { user: { select: { name: true } }, variant: { select: { sku: true, product: { select: { id: true, name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.enquiry.groupBy({ by: ["sourcePath"], where: { createdAt: range }, _count: true, orderBy: { _count: { sourcePath: "desc" } }, take: 10 }),
  ]);
  const t = (type: string) => byType.find((b) => b.type === type)?._count ?? 0;
  const ev = (type: string) => events.find((e) => e.type === type)?._count ?? 0;
  const quotes = t("FLOORING_QUOTE") + t("CARPET_QUOTE") + t("FLOORING_CARPET_QUOTE");
  const sold = movements.filter((mv) => mv.reason === "SOLD_IN_STORE" || mv.reason === "SOLD_ONLINE").reduce((n, mv) => n + Math.max(0, mv.oldQty - mv.newQty), 0);
  const monthLabel = new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-AU", { month: "long", year: "numeric" });

  return (
    <div className="max-w-6xl">
      <PageTitle title={`Reports · ${monthLabel}`}>
        <Link href={`?month=${prevMonth}`} className="btn">
          ← {prevMonth}
        </Link>
        {nextMonth <= todayLocal.slice(0, 7) && (
          <Link href={`?month=${nextMonth}`} className="btn">
            {nextMonth} →
          </Link>
        )}
      </PageTitle>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Quote requests" value={quotes} />
        <Stat label="Rug enquiries" value={t("RUG_ENQUIRY")} />
        <Stat label="Delivery requests" value={t("DELIVERY_REQUEST")} />
        <Stat label="Shortlists sent" value={t("SHORTLIST")} />
        <Stat label="Phone taps" value={ev("phone_tap")} />
        <Stat label="Direction clicks" value={ev("directions_click")} />
        <Stat label="Enquiries won" value={won} />
        <Stat label="Rugs sold (stock)" value={sold} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="All enquiries by type">
          <table className="table">
            <tbody>
              {Object.entries(ENQUIRY_TYPE_LABELS).map(([k, l]) => (
                <tr key={k}>
                  <td>{l}</td>
                  <td className="text-right">{t(k)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Why enquiries were lost">
          {lost.length === 0 ? (
            <p className="text-sm muted">None this month.</p>
          ) : (
            <table className="table">
              <tbody>
                {lost.map((l) => (
                  <tr key={l.lostReason ?? "none"}>
                    <td>{l.lostReason ? LOST_REASON_LABELS[l.lostReason] : "—"}</td>
                    <td className="text-right">{l._count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Where enquiries came from (page)">
          <table className="table">
            <tbody>
              {sources.map((s) => (
                <tr key={s.sourcePath ?? "unknown"}>
                  <td className="text-sm">{s.sourcePath ?? "unknown"}</td>
                  <td className="text-right">{s._count}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs muted">Email clicks: {ev("email_click")} · Shortlist saves: {ev("shortlist_add")} · Quote submits started: {ev("quote_submit")}</p>
        </Card>
        <Card title="Stock history">
          <div className="max-h-96 overflow-y-auto">
            <table className="table">
              <tbody>
                {movements.map((mv) => (
                  <tr key={mv.id}>
                    <td className="whitespace-nowrap text-xs">{formatDateTime(mv.createdAt, timezone)}</td>
                    <td className="text-sm">
                      <Link href={`/dashboard/products/${mv.variant.product.id}#history`}>{mv.variant.product.name}</Link> <span className="font-mono text-xs">{mv.variant.sku}</span>
                    </td>
                    <td className="text-sm">
                      {mv.oldQty}→{mv.newQty}
                    </td>
                    <td className="text-xs">
                      {STOCK_REASON_LABELS[mv.reason]}
                      <br />
                      {mv.user?.name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
