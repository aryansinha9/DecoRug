import type { Role } from "@prisma/client";

/**
 * Dashboard permissions (blueprint §13 "Who uses it").
 * Owner/manager: everything. Sales: products, stock, enquiries, customers, tasks.
 * Content helper: guides, FAQs and product descriptions only.
 */
export type Permission =
  | "products.edit" // create/edit products, sizes, photos, publish
  | "products.describe" // descriptions and advice blocks only
  | "products.approveAdvice"
  | "prices.edit"
  | "stock.adjust"
  | "enquiries.manage"
  | "customers.manage"
  | "tasks.manage"
  | "content.edit" // guides, FAQs, pages, reviews, gallery, collections, types
  | "settings.manage"
  | "staff.manage"
  | "reports.view";

const MATRIX: Record<Role, Permission[]> = {
  OWNER: [
    "products.edit",
    "products.describe",
    "products.approveAdvice",
    "prices.edit",
    "stock.adjust",
    "enquiries.manage",
    "customers.manage",
    "tasks.manage",
    "content.edit",
    "settings.manage",
    "staff.manage",
    "reports.view",
  ],
  SALES: [
    "products.edit",
    "products.describe",
    "products.approveAdvice",
    "prices.edit",
    "stock.adjust",
    "enquiries.manage",
    "customers.manage",
    "tasks.manage",
    "reports.view",
  ],
  CONTENT: ["products.describe", "content.edit"],
};

export function can(role: Role, permission: Permission) {
  return MATRIX[role].includes(permission);
}

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner or manager",
  SALES: "Sales staff",
  CONTENT: "Content helper",
};
