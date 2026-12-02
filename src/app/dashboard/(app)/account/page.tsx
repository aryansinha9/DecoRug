import type { Metadata } from "next";
import { Card, PageTitle } from "@/components/dashboard/ui";
import { ActionForm, Text } from "@/components/dashboard/form";
import { changeOwnPassword } from "../../auth-actions";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="max-w-xl">
      <PageTitle title="Your account" />
      <Card>
        <p>{user.name}</p>
        <p className="text-sm muted">
          {user.email} · {ROLE_LABELS[user.role]}
        </p>
      </Card>
      <div className="mt-6">
        <Card title="Change password">
          <ActionForm action={changeOwnPassword} submitLabel="Change password">
            <Text name="current" label="Current password" type="password" required />
            <Text name="next" label="New password" type="password" required hint="At least 10 characters. This signs out your other devices." />
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
