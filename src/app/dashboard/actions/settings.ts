"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Role } from "@prisma/client";
import { audit } from "@/lib/audit";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db } from "@/lib/db";
import { formBool, formInt, formOptional, formString, guarded, UserError, type ActionState } from "@/lib/dashboard/action";
import { isTime, WEEKDAYS, type OpeningHours, type SpecialHours } from "@/lib/hours";

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (user) => {
    const hours = {} as OpeningHours;
    for (const d of WEEKDAYS) {
      const open = formString(fd, `${d}_open`);
      const close = formString(fd, `${d}_close`);
      if (formBool(fd, `${d}_closed`) || (!open && !close)) hours[d] = null;
      else {
        if (!isTime(open) || !isTime(close) || open >= close) throw new UserError(`Check ${d} hours.`, { [`${d}_open`]: "Use 24h times, open before close" });
        hours[d] = { open, close };
      }
    }
    const special: SpecialHours[] = [];
    for (const line of formString(fd, "specialHours").split("\n").map((l) => l.trim()).filter(Boolean)) {
      // Format: 2026-12-25 closed Christmas Day   |   2026-12-24 09:00-14:00 Christmas Eve
      const m = line.match(/^(\d{4}-\d{2}-\d{2})\s+(closed|(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2}))\s*(.*)$/i);
      if (!m) throw new UserError(`Couldn't read special hours line: “${line}”`, { specialHours: "Use: 2026-12-25 closed Christmas Day  or  2026-12-24 09:00-14:00 Christmas Eve" });
      special.push(m[2].toLowerCase() === "closed" ? { date: m[1], closed: true, note: m[5] || undefined } : { date: m[1], open: m[3], close: m[4], note: m[5] || undefined });
    }
    const emails = formString(fd, "notificationEmails")
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const bad = emails.find((e) => !z.email().safeParse(e).success);
    if (bad) throw new UserError(`“${bad}” isn't a valid email.`, { notificationEmails: "Check the addresses" });
    const email = formString(fd, "email");
    if (email && !z.email().safeParse(email).success) throw new UserError("Check the store email.", { email: "Invalid" });
    const priceDisplay = formString(fd, "priceDisplay");
    if (!["ALL", "FROM", "NONE"].includes(priceDisplay)) throw new UserError("Choose how prices show.");
    const inStockThreshold = formInt(fd, "inStockThreshold", 3);
    const staleStockDays = formInt(fd, "staleStockDays", 14);
    if (inStockThreshold < 1 || inStockThreshold > 50) throw new UserError("In-stock threshold must be 1–50.", { inStockThreshold: "1–50" });
    if (staleStockDays < 1 || staleStockDays > 365) throw new UserError("Stale days must be 1–365.", { staleStockDays: "1–365" });
    const lat = formOptional(fd, "latitude");
    const lng = formOptional(fd, "longitude");

    const data = {
      storeName: formString(fd, "storeName") || "Decorug Castle Hill",
      phone: formString(fd, "phone"),
      email,
      streetAddress: formString(fd, "streetAddress"),
      suburb: formString(fd, "suburb"),
      state: formString(fd, "state"),
      postcode: formString(fd, "postcode"),
      latitude: lat ? Number(lat) : null,
      longitude: lng ? Number(lng) : null,
      mapsUrl: formOptional(fd, "mapsUrl"),
      mapEmbedUrl: formOptional(fd, "mapEmbedUrl"),
      parking: formOptional(fd, "parking"),
      publicTransport: formOptional(fd, "publicTransport"),
      accessibility: formOptional(fd, "accessibility"),
      openingHours: hours,
      specialHours: special,
      holidayNote: formOptional(fd, "holidayNote"),
      responseTime: formString(fd, "responseTime") || "within one business day",
      whyVisitLine: formOptional(fd, "whyVisitLine"),
      deliveryAreas: formOptional(fd, "deliveryAreas"),
      priceDisplay,
      inStockThreshold,
      staleStockDays,
      showOutOfStock: formBool(fd, "showOutOfStock"),
      notificationEmails: emails,
      socials: { instagram: formString(fd, "instagram"), facebook: formString(fd, "facebook") },
    };
    await db.storeSettings.upsert({ where: { id: "store" }, create: { id: "store", ...data }, update: data });
    await audit({ userId: user.id, action: "settings.update", entityType: "StoreSettings", entityId: "store", summary: "Updated store settings" });
    revalidatePath("/", "layout");
  });
}

// ── Staff ────────────────────────────────────────────────────────────────────

const ROLES: Role[] = ["OWNER", "SALES", "CONTENT"];

export async function createStaff(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("staff.manage", async (user) => {
    const email = z.email("Enter a valid email.").parse(formString(fd, "email").toLowerCase());
    const name = z.string().min(1, "Name is required.").max(80).parse(formString(fd, "name"));
    const role = formString(fd, "role") as Role;
    if (!ROLES.includes(role)) throw new UserError("Choose a role.");
    const password = formString(fd, "password");
    const problem = passwordProblem(password);
    if (problem) throw new UserError(problem, { password: problem });
    if (await db.user.findUnique({ where: { email } })) throw new UserError("That email already has an account.", { email: "Already exists" });
    const created = await db.user.create({ data: { email, name, role, passwordHash: await hashPassword(password) } });
    await audit({ userId: user.id, action: "staff.create", entityType: "User", entityId: created.id, summary: `Added ${name} (${role})` });
    revalidatePath("/dashboard/settings/staff");
    return { ok: true, message: `Account created for ${name}. Give them the temporary password and ask them to change it.` };
  });
}

export async function updateStaff(staffId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("staff.manage", async (user) => {
    const role = formString(fd, "role") as Role;
    if (!ROLES.includes(role)) throw new UserError("Choose a role.");
    const active = formBool(fd, "active");
    if (staffId === user.id && (!active || role !== "OWNER")) throw new UserError("You can't remove your own owner access or deactivate yourself.");
    if (role !== "OWNER" || !active) {
      const owners = await db.user.count({ where: { role: "OWNER", active: true, id: { not: staffId } } });
      if (owners === 0) throw new UserError("There must always be at least one active owner.");
    }
    const target = await db.user.update({ where: { id: staffId }, data: { role, active, name: formString(fd, "name") || undefined } });
    if (!active) await db.session.deleteMany({ where: { userId: staffId } });
    const newPassword = formString(fd, "newPassword");
    if (newPassword) {
      const problem = passwordProblem(newPassword);
      if (problem) throw new UserError(problem, { newPassword: problem });
      await db.user.update({ where: { id: staffId }, data: { passwordHash: await hashPassword(newPassword), failedLogins: 0, lockedUntil: null } });
      await db.session.deleteMany({ where: { userId: staffId } });
    }
    await audit({ userId: user.id, action: "staff.update", entityType: "User", entityId: staffId, summary: `Updated ${target.name}: ${role}${active ? "" : ", deactivated"}${newPassword ? ", password reset" : ""}` });
    revalidatePath("/dashboard/settings/staff");
  });
}
