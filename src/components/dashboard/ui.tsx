import Link from "next/link";
import type { EnquiryStatus, EnquiryType } from "@prisma/client";
import type { ReactNode } from "react";
import { ENQUIRY_TYPE_LABELS, STATUS_LABELS } from "@/lib/enquiries/meta";

export function PageTitle({ title, children, back }: { title: string; children?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="text-sm">
          ← {back.label}
        </Link>
      )}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{title}</h1>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

const STATUS_STYLE: Record<EnquiryStatus, string> = {
  NEW: "bg-foreground text-background",
  CONTACTED: "bg-[#e6eef8] text-[#234]",
  QUOTED: "bg-[#fdf1dc] text-warning",
  IN_PROGRESS: "bg-[#efe6f7] text-[#4a2a6b]",
  WON: "bg-[#e3f1e5] text-success",
  LOST: "bg-[#ececec] text-muted",
};

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return <span className={`badge ${STATUS_STYLE[status]}`}>{STATUS_LABELS[status]}</span>;
}

export function TypeBadge({ type }: { type: EnquiryType }) {
  return <span className="badge border border-border">{ENQUIRY_TYPE_LABELS[type]}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded border border-dashed border-border p-6 text-center text-sm muted">{children}</p>;
}

export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card p-4">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-base">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, href }: { label: string; value: number | string; href?: string }) {
  const inner = (
    <>
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-xs muted">{label}</p>
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 no-underline hover:border-foreground">
      {inner}
    </Link>
  ) : (
    <div className="card p-4">{inner}</div>
  );
}

export function Forbidden() {
  return <Empty>You don&apos;t have access to this page. Ask the owner or manager if you need it.</Empty>;
}
