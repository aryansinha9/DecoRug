import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type Tx = Prisma.TransactionClient | typeof db;

/** Every dashboard change records who made it and when (§13). */
export async function audit(
  entry: {
    userId: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    data?: Prisma.InputJsonValue;
  },
  tx: Tx = db,
) {
  await tx.auditLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      summary: entry.summary.slice(0, 500),
      data: entry.data,
    },
  });
}
