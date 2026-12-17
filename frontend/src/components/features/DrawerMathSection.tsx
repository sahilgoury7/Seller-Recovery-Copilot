"use client";

import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";

import { formatInr, formatWeight } from "@/lib/formatters";
import type { DiscrepancyItem, OrderReconciliationItem } from "@/types/audit";

interface DrawerMathSectionProps {
  order: OrderReconciliationItem;
  discrepancy: DiscrepancyItem | null;
}

export function DrawerMathSection({ order, discrepancy }: DrawerMathSectionProps) {
  if (order.audit_verdict === "INSUFFICIENT_EVIDENCE") {
    return (
      <section className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--status-warning)]">
            <AlertCircle className="h-4 w-4" />
            A. Missing Input Data (Honesty Guard)
          </h4>
          <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
            0% Guesswork
          </span>
        </div>
        <p className="text-xs text-[var(--text-primary)] leading-relaxed">
          {order.verdict_reason} Missing fields:{" "}
          <span className="font-mono font-bold">
            {order.missing_fields.join(", ") || "dead_weight_g"}
          </span>
          . Upload a SKU catalog containing this weight to audit shipping fees accurately.
        </p>
      </section>
    );
  }

  if (!discrepancy) {
    const isVolGuard = order.audit_verdict === "VOLUMETRIC_VERIFIED";
    return (
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            {isVolGuard ? (
              <ShieldCheck className="h-4 w-4 text-[var(--status-info)]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />
            )}
            A. Deterministic Math Proof (Python)
          </h4>
          <span className="font-mono text-[11px] font-semibold text-[var(--brand-primary)]">
            0% AI Math
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">Dead vs Volumetric</p>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {formatWeight(order.dead_weight_g)} / {formatWeight(order.volumetric_weight_g)}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">Expected vs Billed Slab</p>
            <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {order.expected_weight_slab} / {order.billed_weight_slab}
            </p>
          </div>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {order.verdict_reason}
        </p>
      </section>
    );
  }

  const isWeight = discrepancy.discrepancy_type === "WEIGHT_OVERCHARGE";
  const expectedExGst = isWeight
    ? order.expected_shipping_ex_gst
    : order.expected_commission_ex_gst;
  const billedExGst = isWeight ? order.billed_shipping_ex_gst : order.billed_commission_ex_gst;
  const exGstDiff = Math.max(0, Number((billedExGst - expectedExGst).toFixed(2)));
  const gstDelta = Math.max(0, Number((discrepancy.overcharge_amount_inr - exGstDiff).toFixed(2)));

  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          A. Math Proof (Python)
        </h4>
        <span className="font-mono text-[11px] font-semibold text-[var(--brand-primary)]">
          0% AI Math
        </span>
      </div>

      {/* Side-by-side Expected vs Billed comparison cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-[var(--status-success-border)] bg-[var(--bg-surface)] p-3 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--status-success)]">
            Expected
          </p>
          <p className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
            {isWeight
              ? `${order.expected_weight_slab} • ${formatInr(discrepancy.expected_amount_inr)}`
              : `${order.expected_commission_pct}% • ${formatInr(discrepancy.expected_amount_inr)}`}
          </p>
          <p className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
            {isWeight
              ? `${formatWeight(order.dead_weight_g)} Dead / ${formatWeight(order.volumetric_weight_g)} Vol`
              : `₹${expectedExGst.toFixed(2)} ex-GST (${order.category})`}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]/50 p-3 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--status-danger)]">
            Billed
          </p>
          <p className="font-mono text-sm font-bold text-[var(--status-danger)] tabular-nums">
            {isWeight
              ? `${order.billed_weight_slab} • ${formatInr(discrepancy.billed_amount_inr)}`
              : `${order.billed_commission_pct}% • ${formatInr(discrepancy.billed_amount_inr)}`}
          </p>
          <p className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
            {isWeight
              ? `₹${billedExGst.toFixed(2)} ex-GST (${order.zone})`
              : `₹${billedExGst.toFixed(2)} ex-GST on ${formatInr(order.selling_price_inr)}`}
          </p>
        </div>
      </div>

      {/* Crimson Diff + 18% GST summary bar */}
      <div className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-semibold text-[var(--status-danger)] tabular-nums">
        <span>
          Diff {formatInr(exGstDiff)} + 18% GST {formatInr(gstDelta)}
        </span>
        <span className="text-sm font-bold">= {formatInr(discrepancy.overcharge_amount_inr)}</span>
      </div>
    </section>
  );
}
