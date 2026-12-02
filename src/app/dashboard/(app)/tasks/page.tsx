import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Select, Text, TextArea } from "@/components/dashboard/form";
import { TaskList } from "@/components/dashboard/EnquiryParts";
import { Card, PageTitle } from "@/components/dashboard/ui";
import { createTask } from "@/app/dashboard/actions/enquiries";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dayRange, localDateString } from "@/lib/dates";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Tasks & follow-ups" };

export default async function TasksPage({ searchParams }: PageProps<"/dashboard/tasks">) {
  const user = await requireUser("tasks.manage");
  const sp = await searchParams;
  const who = sp.who === "all" ? "all" : "me";
  const settings = await getSettings();
  const { end } = dayRange(settings.timezone);
  const [tasks, done, staff] = await Promise.all([
    db.task.findMany({
      where: { completedAt: null, ...(who === "me" && { assignedToId: user.id }) },
      include: { assignedTo: { select: { name: true } }, enquiry: { select: { id: true, reference: true, name: true } }, customer: { select: { id: true, name: true } } },
      orderBy: { dueAt: "asc" },
    }),
    db.task.findMany({
      where: { completedAt: { not: null }, ...(who === "me" && { assignedToId: user.id }) },
      include: { assignedTo: { select: { name: true } }, enquiry: { select: { id: true, reference: true, name: true } } },
      orderBy: { completedAt: "desc" },
      take: 15,
    }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const toItem = (t: (typeof tasks)[number] | (typeof done)[number]) => ({
    id: t.id,
    title: t.title,
    dueAt: t.dueAt.toISOString(),
    done: !!t.completedAt,
    assignee: t.assignedTo?.name ?? null,
    enquiry: t.enquiry,
    customer: "customer" in t ? t.customer : null,
  });
  const dueNow = tasks.filter((t) => t.dueAt < end);
  const later = tasks.filter((t) => t.dueAt >= end);

  return (
    <div className="max-w-5xl">
      <PageTitle title="Tasks & follow-ups">
        <Link href="/dashboard/tasks" className={`btn ${who === "me" ? "border-2" : ""}`}>
          Mine
        </Link>
        <Link href="/dashboard/tasks?who=all" className={`btn ${who === "all" ? "border-2" : ""}`}>
          Everyone
        </Link>
      </PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Card title={`Due today or overdue (${dueNow.length})`}>
            <TaskList showLinks tasks={dueNow.map(toItem)} />
          </Card>
          <Card title={`Coming up (${later.length})`}>
            <TaskList showLinks tasks={later.map(toItem)} />
          </Card>
          <Card title="Recently done">
            <TaskList showLinks tasks={done.map(toItem)} />
          </Card>
        </div>
        <Card title="New task">
          <ActionForm action={createTask} submitLabel="Add task">
            <Text name="title" label="What" required placeholder="Call Sarah about the hybrid quote" />
            <div className="grid grid-cols-2 gap-2">
              <Text name="dueDate" label="Date" type="date" defaultValue={localDateString(new Date(), settings.timezone)} />
              <Text name="dueTime" label="Time" type="time" defaultValue="10:00" />
            </div>
            <Select name="assignedToId" label="Who" options={staff.map((s) => ({ value: s.id, label: s.name }))} defaultValue={user.id} />
            <TextArea name="notes" label="Notes" rows={2} />
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
