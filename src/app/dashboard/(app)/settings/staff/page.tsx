import type { Metadata } from "next";
import { ActionForm, Check, Select, Text } from "@/components/dashboard/form";
import { Card, PageTitle } from "@/components/dashboard/ui";
import { createStaff, updateStaff } from "@/app/dashboard/actions/settings";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Staff accounts" };

const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));

export default async function StaffPage() {
  const me = await requireUser("staff.manage");
  const staff = await db.user.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] });
  return (
    <div className="max-w-4xl">
      <PageTitle title="Staff accounts" back={{ href: "/dashboard/settings", label: "Settings" }} />
      <div className="mb-6 card p-4 text-sm">
        <p className="font-medium">Roles</p>
        <ul className="mt-1 list-disc pl-5 muted">
          <li>Owner or manager: everything, including settings, staff, prices and reports.</li>
          <li>Sales staff: products, stock, enquiries, customers and tasks.</li>
          <li>Content helper: guides, FAQs and product descriptions only.</li>
        </ul>
      </div>
      <div className="space-y-4">
        {staff.map((u) => (
          <Card key={u.id} title={`${u.name}${u.id === me.id ? " (you)" : ""}`}>
            <p className="mb-3 text-xs muted">
              {u.email} · last sign-in {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "never"}
              {!u.active && " · deactivated"}
            </p>
            <ActionForm action={updateStaff.bind(null, u.id)} className="grid gap-3 sm:grid-cols-4 sm:items-end">
              <Text name="name" label="Name" defaultValue={u.name} />
              <Select name="role" label="Role" options={ROLE_OPTIONS} defaultValue={u.role} />
              <Text name="newPassword" label="Reset password" type="password" placeholder="Leave blank to keep" />
              <Check name="active" label="Active" defaultChecked={u.active} />
            </ActionForm>
          </Card>
        ))}
      </div>
      <div className="mt-8">
        <Card title="Add a staff member">
          <ActionForm action={createStaff} submitLabel="Create account" className="grid gap-3 sm:grid-cols-2">
            <Text name="name" label="Name" required />
            <Text name="email" label="Email" type="email" required />
            <Select name="role" label="Role" options={ROLE_OPTIONS} defaultValue="SALES" />
            <Text name="password" label="Temporary password" type="password" required hint="At least 10 characters. They can change it under Account." />
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
