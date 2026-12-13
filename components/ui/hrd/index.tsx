"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type SpanSize = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 12;

const spanClassMap: Record<SpanSize, string> = {
  2: "hrd-c2",
  3: "hrd-c3",
  4: "hrd-c4",
  5: "hrd-c5",
  6: "hrd-c6",
  7: "hrd-c7",
  8: "hrd-c8",
  12: "hrd-c12",
};

export function BentoGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("hrd-bento", className)}>{children}</div>;
}

export function BentoTile({
  span = 12,
  title,
  subtitle,
  topRight,
  tone = "default",
  className,
  children,
}: {
  span?: SpanSize;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  topRight?: React.ReactNode;
  tone?: "default" | "accent";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "hrd-tile",
        spanClassMap[span],
        tone === "accent" && "tone-accent",
        className
      )}
    >
      {(title || topRight) && (
        <div className={cn(topRight ? "hrd-tile-top" : undefined, !topRight && subtitle ? undefined : !topRight ? "mb-3.5" : undefined)}>
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && !topRight && <p className="hrd-tile-sub">{subtitle}</p>}
            {subtitle && topRight && <span className="dim block mt-0.5 text-[14px]">{subtitle}</span>}
          </div>
          {topRight}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatTile({
  span = 3,
  label,
  value,
  note,
  tone = "default",
  valueTone = "default",
  size = "default",
  className,
}: {
  span?: SpanSize;
  label: React.ReactNode;
  value: React.ReactNode;
  note?: React.ReactNode;
  tone?: "default" | "accent";
  valueTone?: "default" | "ok" | "warn" | "danger";
  size?: "default" | "sm";
  className?: string;
}) {
  const valToneClass =
    valueTone === "ok"
      ? "n-ok"
      : valueTone === "warn"
        ? "n-warn"
        : valueTone === "danger"
          ? "n-danger"
          : "";

  return (
    <section
      className={cn(
        "hrd-tile hrd-stat",
        spanClassMap[span],
        tone === "accent" && "tone-accent",
        className
      )}
    >
      <div className="hrd-label">{label}</div>
      <div className={cn("hrd-big", size === "sm" && "sm", valToneClass)}>{value}</div>
      {note !== undefined && note !== null ? (
        <div className="hrd-note">{note}</div>
      ) : null}
    </section>
  );
}

export function PageHeader({
  title,
  description,
  backHref,
  backLabel,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("hrd-page-head", className)}>
      <div>
        {backHref && backLabel && (
          <>
            <Link href={backHref} className="hrd-back">
              {backLabel}
            </Link>
            <br />
          </>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="hrd-actions">{actions}</div>}
    </div>
  );
}

export function StatusText({
  tone = "plain",
  children,
  className,
}: {
  tone?: "ok" | "warn" | "danger" | "plain";
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("hrd-st", tone, className)}>{children}</span>;
}

export function Tag({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("hrd-tag", className)}>{children}</span>;
}

export function TagList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("hrd-tags", className)}>{children}</div>;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("hrd-empty", className)}>
      <b>{title}</b>
      {description && <div>{description}</div>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  retryLabel = "Coba lagi",
  className,
}: {
  message: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <section
      role="alert"
      className={cn(
        "hrd-tile flex flex-wrap items-center justify-between gap-3 border-[var(--danger)]",
        className
      )}
    >
      <div>
        <b className="block text-[15px] text-[var(--danger)]">Terjadi kesalahan</b>
        <span className="text-[14px] text-[var(--ink2)]">{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="hrd-btn" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </section>
  );
}

export function LoadingSkeleton({
  variant = "dashboard",
}: {
  variant?: "dashboard" | "table" | "detail" | "cards";
}) {
  if (variant === "detail") {
    return (
      <div className="hrd-bento">
        <div className="hrd-tile hrd-c12 h-[112px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c5 h-[220px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c3 h-[220px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c4 h-[220px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c12 h-[320px] bg-[var(--sunken)]" />
      </div>
    );
  }
  if (variant === "cards") {
    return (
      <div className="hrd-cards">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="hrd-card h-[210px] bg-[var(--sunken)]" />
        ))}
      </div>
    );
  }
  if (variant === "table") {
    return (
      <div className="hrd-bento">
        <div className="hrd-tile hrd-c3 h-[118px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c3 h-[118px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c3 h-[118px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c3 h-[118px] bg-[var(--sunken)]" />
        <div className="hrd-tile hrd-c12 h-[420px] bg-[var(--sunken)]" />
      </div>
    );
  }
  return (
    <div className="hrd-bento">
      <div className="hrd-tile hrd-c7 h-[196px] bg-[var(--sunken)]" />
      <div className="hrd-tile hrd-c5 h-[196px] bg-[var(--sunken)]" />
      <div className="hrd-tile hrd-c3 h-[126px] bg-[var(--sunken)]" />
      <div className="hrd-tile hrd-c5 h-[126px] bg-[var(--sunken)]" />
      <div className="hrd-tile hrd-c4 h-[126px] bg-[var(--sunken)]" />
      <div className="hrd-tile hrd-c7 h-[320px] bg-[var(--sunken)]" />
      <div className="hrd-tile hrd-c5 h-[320px] bg-[var(--sunken)]" />
    </div>
  );
}

export function Pager({
  page,
  totalPages,
  summary,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  summary: React.ReactNode;
  onPageChange: (nextPage: number) => void;
}) {
  const safeTotal = Math.max(1, totalPages);
  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(safeTotal, page + 2);
  for (let p = start; p <= end; p++) pages.push(p);

  return (
    <div className="hrd-pager">
      <span>{summary}</span>
      <div className="btns">
        <button
          type="button"
          className="hrd-btn sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Sebelumnya
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            className={cn("hrd-btn sm", p === page && "primary")}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className="hrd-btn sm"
          disabled={page >= safeTotal}
          onClick={() => onPageChange(page + 1)}
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

export function StickyActionBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("hrd-sticky-bar", className)}>{children}</div>;
}

export function FormField({
  label,
  hint,
  error,
  full = false,
  htmlFor,
  children,
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  full?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("hrd-field", full && "full", className)}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <span className="hrd-hint">{hint}</span>}
      {error && (
        <span className="text-[14px] text-[var(--danger)]" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
