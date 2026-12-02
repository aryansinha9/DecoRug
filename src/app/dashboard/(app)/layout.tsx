import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { can, ROLE_LABELS, type Permission } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { dayRange } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import { logout } from "../auth-actions";
import { NavLink } from "@/components/dashboard/NavLink";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Dashboard" }, robots: { index: false, follow: false } };

const NAV: { href: string; label: string; perm?: Permission; badge?: "enquiries" | "tasks" }[] = [
  { href: "/dashboard", label: "Today" },
  { href: "/dashboard/enquiries", label: "Enquiries", perm: "enquiries.manage", badge: "enquiries" },
  { href: "/dashboard/quotes", label: "Quotes & projects", perm: "enquiries.manage" },
  { href: "/dashboard/tasks", label: "Tasks & follow-ups", perm: "tasks.manage", badge: "tasks" },
  { href: "/dashboard/customers", label: "Customers", perm: "customers.manage" },
  { href: "/dashboard/rugs", label: "Rug inventory", perm: "products.describe" },
  { href: "/dashboard/catalogue", label: "Flooring & carpet", perm: "products.describe" },
  { href: "/dashboard/collections", label: "Rug collections", perm: "content.edit" },
  { href: "/dashboard/content", label: "Guides, FAQs & pages", perm: "content.edit" },
  { href: "/dashboard/reports", label: "Reports", perm: "reports.view" },
  { href: "/dashboard/settings", label: "Settings", perm: "settings.manage" },
];

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  const { timezone } = await getSettings();
  const [newEnquiries, dueTasks] = await Promise.all([
    can(user.role, "enquiries.manage") ? db.enquiry.count({ where: { status: "NEW" } }) : 0,
    can(user.role, "tasks.manage") ? db.task.count({ where: { completedAt: null, dueAt: { lt: dayRange(timezone).end } } }) : 0,
  ]);
  const badges = { enquiries: newEnquiries, tasks: dueTasks };
  const items = NAV.filter((n) => !n.perm || can(user.role, n.perm));

  return (
    <div className="flex min-h-screen flex-col bg-surface md:flex-row">
      <aside className="border-b border-border bg-background md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4">
          <Link href="/dashboard" className="text-sm font-bold no-underline">
            DECORUG · Staff
          </Link>
          <Link href="/" className="text-xs" target="_blank">
            View site ↗
          </Link>
        </div>
        <details className="md:hidden" open={false}>
          <summary className="cursor-pointer px-4 pb-3 text-sm font-medium">Menu</summary>
          <Nav items={items} badges={badges} />
        </details>
        <div className="hidden md:block">
          <Nav items={items} badges={badges} />
        </div>
        <div className="border-t border-border p-4 text-xs">
          <p className="font-medium">{user.name}</p>
          <p className="muted">{ROLE_LABELS[user.role]}</p>
          <div className="mt-2 flex gap-3">
            <Link href="/dashboard/account">Account</Link>
            <form action={logout}>
              <button type="submit" className="underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1 p-4 sm:p-6">{children}</div>
    </div>
  );
}

function Nav({ items, badges }: { items: typeof NAV; badges: Record<string, number> }) {
  return (
    <nav aria-label="Dashboard">
      <ul className="space-y-0.5 px-2 pb-4">
        {items.map((n) => (
          <li key={n.href}>
            <NavLink href={n.href} exact={n.href === "/dashboard"}>
              {n.label}
              {n.badge && badges[n.badge] > 0 && <span className="badge ml-auto bg-foreground text-background">{badges[n.badge]}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
