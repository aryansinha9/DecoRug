import "server-only";
import type { StockReason } from "@prisma/client";
import { db } from "@/lib/db";
import { sizeLabel } from "@/lib/format";

export const STOCK_REASON_LABELS: Record<StockReason, string> = {
  SOLD_IN_STORE: "Sold in store",
  SOLD_ONLINE: "Sold online",
  DELIVERY_RECEIVED: "Delivery received",
  RESERVED: "Reserved",
  DAMAGED: "Damaged",
  COUNT_CORRECTION: "Stock count correction",
  STOCK_CHECK: "Stock checked (no change)",
};

/**
 * Change stock for one size — the one-tap action (§13). Locks the row so two
 * staff tapping at once can't lose an update, records old/new/who/why, and
 * marks the count as freshly checked so the public label updates immediately.
 */
export async function adjustStock(input: {
  variantId: string;
  delta?: number;
  set?: number;
  reason: StockReason;
  note?: string | null;
  userId: string;
  enquiryId?: string | null;
}) {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ stock: number }[]>`SELECT stock FROM "ProductVariant" WHERE id = ${input.variantId} FOR UPDATE`;
    if (!rows.length) throw new Error("Size not found");
    const oldQty = rows[0].stock;
    let newQty = input.set != null ? input.set : oldQty + (input.delta ?? 0);
    if (input.reason === "STOCK_CHECK") newQty = oldQty;
    newQty = Math.max(0, Math.min(9999, Math.round(newQty)));

    const variant = await tx.productVariant.update({
      where: { id: input.variantId },
      data: { stock: newQty, stockCheckedAt: new Date() },
      include: { product: { select: { id: true, name: true } } },
    });
    await tx.stockMovement.create({
      data: {
        variantId: input.variantId,
        oldQty,
        newQty,
        reason: input.reason,
        note: input.note || null,
        userId: input.userId,
        enquiryId: input.enquiryId ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        userId: input.userId,
        action: "stock.adjust",
        entityType: "Product",
        entityId: variant.product.id,
        summary: `${variant.product.name} ${sizeLabel(variant)} (${variant.sku}): ${oldQty} → ${newQty} · ${STOCK_REASON_LABELS[input.reason]}`,
      },
    });
    return { oldQty, newQty, variant };
  });
}

/** Today-screen alerts (§13): low, zero, featured unavailable, stale counts. */
export async function stockAlerts(staleDays: number) {
  const staleBefore = new Date(Date.now() - staleDays * 86_400_000);
  const variants = await db.productVariant.findMany({
    where: {
      active: true,
      product: { category: "RUG", status: "PUBLISHED" },
      OR: [{ stock: { lte: 1 }, madeToOrder: false }, { stockCheckedAt: { lt: staleBefore } }],
    },
    include: { product: { select: { id: true, name: true, featured: true } } },
    orderBy: [{ stock: "asc" }, { stockCheckedAt: "asc" }],
    take: 200,
  });
  const featured = await db.product.findMany({
    where: { category: "RUG", status: "PUBLISHED", featured: true, variants: { none: { active: true, OR: [{ stock: { gt: 0 } }, { madeToOrder: true }] } } },
    select: { id: true, name: true },
  });
  return {
    lastOne: variants.filter((v) => v.stock === 1 && !v.madeToOrder),
    soldOut: variants.filter((v) => v.stock <= 0 && !v.madeToOrder),
    stale: variants.filter((v) => v.stockCheckedAt < staleBefore),
    featuredUnavailable: featured,
  };
}
