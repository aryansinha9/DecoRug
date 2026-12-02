"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { EnquiryStatus, LostReason, StockReason } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zonedDateTime } from "@/lib/dates";
import { adjustStock } from "@/lib/dashboard/stock";
import { formOptional, formString, guarded, UserError, type ActionState } from "@/lib/dashboard/action";
import { LOST_REASON_LABELS, STATUS_LABELS, STATUS_ORDER } from "@/lib/enquiries/meta";
import { getSettings } from "@/lib/settings";

const refresh = () => revalidatePath("/dashboard", "layout");

export async function setEnquiryStatus(enquiryId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("enquiries.manage", async (user) => {
    const status = formString(fd, "status") as EnquiryStatus;
    if (!STATUS_ORDER.includes(status)) throw new UserError("Choose a status.");
    const lostReason = (formOptional(fd, "lostReason") as LostReason | null) ?? null;
    if (status === "LOST" && !lostReason) throw new UserError("Choose why it was lost.", { lostReason: "Required when marking Lost" });
    const existing = await db.enquiry.findUniqueOrThrow({ where: { id: enquiryId } });
    if (existing.status === status && status !== "LOST") return { ok: true, message: "No change" };
    await db.enquiry.update({
      where: { id: enquiryId },
      data: {
        status,
        lostReason: status === "LOST" ? lostReason : null,
        lostNote: status === "LOST" ? formOptional(fd, "lostNote") : null,
        contactedAt: existing.contactedAt ?? (status !== "NEW" ? new Date() : null),
        closedAt: status === "WON" || status === "LOST" ? new Date() : null,
        // Taking an enquiry forward assigns it to you if nobody has it.
        assignedToId: existing.assignedToId ?? (status !== "NEW" ? user.id : null),
        activity: {
          create: {
            userId: user.id,
            kind: "status",
            summary: `${STATUS_LABELS[existing.status]} → ${STATUS_LABELS[status]}${status === "LOST" && lostReason ? ` (${LOST_REASON_LABELS[lostReason]})` : ""}`,
          },
        },
      },
    });
    await audit({ userId: user.id, action: "enquiry.status", entityType: "Enquiry", entityId: enquiryId, summary: `${existing.reference}: ${existing.status} → ${status}` });
    refresh();
  });
}

/** Quick status change from the pipeline board (no reason needed except Lost). */
export async function moveEnquiry(enquiryId: string, status: EnquiryStatus) {
  const fd = new FormData();
  fd.set("status", status);
  if (status === "LOST") fd.set("lostReason", "OTHER");
  return setEnquiryStatus(enquiryId, { ok: false }, fd);
}

export async function assignEnquiry(enquiryId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("enquiries.manage", async (user) => {
    const assigneeId = formOptional(fd, "assignedToId");
    const assignee = assigneeId ? await db.user.findUniqueOrThrow({ where: { id: assigneeId } }) : null;
    await db.enquiry.update({
      where: { id: enquiryId },
      data: {
        assignedToId: assignee?.id ?? null,
        activity: { create: { userId: user.id, kind: "assigned", summary: assignee ? `Assigned to ${assignee.name}` : "Unassigned" } },
      },
    });
    refresh();
  });
}

export async function addEnquiryNote(enquiryId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("enquiries.manage", async (user) => {
    const body = z.string().trim().min(1, "Write a note.").max(5000).parse(formString(fd, "body"));
    const kind = formString(fd, "kind") || "note"; // note | call | email | visit
    const labels: Record<string, string> = { note: "Note", call: "Called", email: "Emailed", visit: "Customer visited" };
    await db.$transaction([
      db.enquiryNote.create({ data: { enquiryId, userId: user.id, body: kind === "note" ? body : `${labels[kind] ?? "Note"}: ${body}` } }),
      db.enquiryActivity.create({ data: { enquiryId, userId: user.id, kind: kind === "note" ? "note" : kind, summary: `${labels[kind] ?? "Note"}: ${body.slice(0, 140)}` } }),
    ]);
    // Logging a call or email on a new enquiry means it's been contacted.
    if (kind === "call" || kind === "email") {
      const e = await db.enquiry.findUniqueOrThrow({ where: { id: enquiryId } });
      if (e.status === "NEW") {
        await db.enquiry.update({
          where: { id: enquiryId },
          data: {
            status: "CONTACTED",
            contactedAt: new Date(),
            assignedToId: e.assignedToId ?? user.id,
            activity: { create: { userId: user.id, kind: "status", summary: "New → Contacted" } },
          },
        });
      }
    }
    refresh();
    return { ok: true, message: "Added" };
  });
}

export async function updateEnquiryContact(enquiryId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("enquiries.manage", async (user) => {
    await db.enquiry.update({
      where: { id: enquiryId },
      data: { plannedVisit: formOptional(fd, "plannedVisit") },
    });
    await audit({ userId: user.id, action: "enquiry.update", entityType: "Enquiry", entityId: enquiryId, summary: "Updated planned visit" });
    refresh();
  });
}

/**
 * Delivery requests / shortlists that turn into sales: take each rug size off
 * stock in one go (§7.4 step 6), linked to the enquiry for the history.
 */
export async function markItemsSold(enquiryId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("stock.adjust", async (user) => {
    const reason = (formString(fd, "reason") || "SOLD_ONLINE") as StockReason;
    if (!["SOLD_ONLINE", "SOLD_IN_STORE", "RESERVED"].includes(reason)) throw new UserError("Choose a reason.");
    const itemIds = fd.getAll("itemId").map(String);
    if (!itemIds.length) throw new UserError("Tick the items that were sold.");
    const e = await db.enquiry.findUniqueOrThrow({ where: { id: enquiryId }, include: { items: true } });
    const items = e.items.filter((i) => itemIds.includes(i.id) && i.variantId);
    const lines: string[] = [];
    for (const item of items) {
      const r = await adjustStock({ variantId: item.variantId!, delta: -item.quantity, reason, note: `Enquiry ${e.reference}`, userId: user.id, enquiryId });
      lines.push(`${item.name} ${item.sizeLabel ?? ""}: ${r.oldQty} → ${r.newQty}`);
    }
    await db.enquiryActivity.create({ data: { enquiryId, userId: user.id, kind: "stock", summary: `Stock updated — ${lines.join("; ")}` } });
    revalidatePath("/", "layout");
    return { ok: true, message: `Stock updated for ${items.length} item(s)` };
  });
}

// ── Tasks & follow-ups ───────────────────────────────────────────────────────

export async function createTask(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("tasks.manage", async (user) => {
    const title = z.string().trim().min(2, "What needs doing?").max(200).parse(formString(fd, "title"));
    const date = formString(fd, "dueDate");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new UserError("Choose a due date.", { dueDate: "Required" });
    const { timezone } = await getSettings();
    const dueAt = zonedDateTime(date, formString(fd, "dueTime") || "09:00", timezone);
    const enquiryId = formOptional(fd, "enquiryId");
    let customerId = formOptional(fd, "customerId");
    if (enquiryId && !customerId) customerId = (await db.enquiry.findUnique({ where: { id: enquiryId }, select: { customerId: true } }))?.customerId ?? null;
    const assignedToId = formOptional(fd, "assignedToId") ?? user.id;
    const task = await db.task.create({
      data: { title, notes: formOptional(fd, "notes"), dueAt, assignedToId, createdById: user.id, enquiryId, customerId },
      include: { assignedTo: { select: { name: true } } },
    });
    if (enquiryId) {
      await db.enquiryActivity.create({ data: { enquiryId, userId: user.id, kind: "task", summary: `Follow-up: “${title}” for ${task.assignedTo?.name ?? "—"}` } });
    }
    refresh();
    return { ok: true, message: "Task added" };
  });
}

export async function toggleTask(taskId: string) {
  return guarded("tasks.manage", async (user) => {
    const t = await db.task.findUniqueOrThrow({ where: { id: taskId } });
    await db.task.update({ where: { id: taskId }, data: { completedAt: t.completedAt ? null : new Date() } });
    if (t.enquiryId && !t.completedAt) {
      await db.enquiryActivity.create({ data: { enquiryId: t.enquiryId, userId: user.id, kind: "task", summary: `Done: “${t.title}”` } });
    }
    refresh();
  });
}

export async function snoozeTask(taskId: string, days: number) {
  return guarded("tasks.manage", async () => {
    const t = await db.task.findUniqueOrThrow({ where: { id: taskId } });
    const base = t.dueAt > new Date() ? t.dueAt : new Date();
    await db.task.update({ where: { id: taskId }, data: { dueAt: new Date(base.getTime() + days * 86_400_000) } });
    refresh();
  });
}

export async function deleteTask(taskId: string) {
  return guarded("tasks.manage", async () => {
    await db.task.delete({ where: { id: taskId } });
    refresh();
  });
}

// ── Customers ──────────────────────────────────────────────────────────────

export async function updateCustomer(customerId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("customers.manage", async (user) => {
    const name = formString(fd, "name");
    if (!name) throw new UserError("Name is required.", { name: "Required" });
    const email = formOptional(fd, "email")?.toLowerCase() ?? null;
    if (email && !z.email().safeParse(email).success) throw new UserError("Check the email.", { email: "Invalid email" });
    const phone = formOptional(fd, "phone");
    const { normalisePhone } = await import("@/lib/format");
    await db.customer.update({
      where: { id: customerId },
      data: { name, email, phone, phoneNorm: normalisePhone(phone), suburb: formOptional(fd, "suburb"), postcode: formOptional(fd, "postcode"), notes: formOptional(fd, "notes") },
    });
    await audit({ userId: user.id, action: "customer.update", entityType: "Customer", entityId: customerId, summary: `Updated customer ${name}` });
    refresh();
  });
}
