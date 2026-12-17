"use client";

import { Clock, FileWarning, IndianRupee, ShieldCheck } from "lucide-react";

import { Card } from "@/components/ui/Card";
import { formatInr } from "@/lib/formatters";
import type { AuditSummary, DiscrepancyItem } from "@/types/audit";

interface KpiGridProps {
  audit: AuditSummary;
  discrepancies: DiscrepancyItem[];
}

export function KpiGrid({ audit, discrepancies }: KpiGridProps) {
  const active = discrepancies.filter((d) => d.urgency_level !== "EXPIRED");
  const weightCount = active.filter((d) => d.discrepancy_type === "WEIGHT_OVERCHARGE").length;
  const commCount = active.filter((d) => d.discrepancy_type === "COMMISSION_OVERCHARGE").length;
  const totalActive = Math.max(active.length, 1);

  const urgentItems = active.filter((d) => d.urgency_level === "CRITICAL");
  const expiresTomorrow = urgentItems.filter((d) => d.days_remaining <= 1).length;
  const urgentPct = Math.min(100, Math.round((urgentItems.length / totalActive) * 100));

  const weightPct = active.length > 0 ? Math.round((weightCount / active.length) * 100) : 0;
  const commPct = active.length > 0 ? 100 - weightPct : 0;

  return (
    <section
      aria-label="Recovery Summary KPIs"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* 1. Potential Recoverable */}
      <Card className="p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
          <span>Potential Recoverable</span>
          <IndianRupee className="h-4 w-4 text-[var(--status-success)]" />
        </div>
        <p className="text-2xl font-bold text-[var(--status-success)] tabular-nums">
          {formatInr(audit.total_recoverable_inr)}
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          Advisory estimate • Excludes expired claims
        </p>
      </Card>

      {/* 2. Urgent Claims */}
      <Card className="p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
          <span>Urgent Claims (≤3d)</span>
          <Clock className="h-4 w-4 text-[var(--status-danger)]" />
        </div>
        <div className="flex items-baseline gap-2">
          <p className="text-2xl font-bold text-[var(--status-danger)] tabular-nums">
            {audit.urgent_claims_count}
          </p>
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {expiresTomorrow > 0
              ? `${expiresTomorrow} expires within 24h`
              : "within 72h window"}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--status-danger)] transition-all"
            style={{ width: `${urgentPct}%` }}
          />
        </div>
      </Card>

      {/* 3. Actionable Discrepancies (Weight vs Comm bar) */}
      <Card className="p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
          <span>Actionable Discrepancies</span>
          <FileWarning className="h-4 w-4 text-[var(--brand-primary)]" />
        </div>
        <div className="flex items-baseline gap-2">
          <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">
            {active.length}
          </p>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            Weight {weightCount} • Comm {commCount}
          </span>
        </div>
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full bg-[var(--brand-primary)] transition-all"
            style={{ width: `${weightPct}%` }}
            title={`Weight: ${weightCount}`}
          />
          <div
            className="h-full bg-[var(--brand-indigo)] transition-all"
            style={{ width: `${commPct}%` }}
            title={`Commission: ${commCount}`}
          />
        </div>
      </Card>

      {/* 4. False-Positives Prevented */}
      <Card className="p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
          <span>False-Positives Prevented</span>
          <ShieldCheck className="h-4 w-4 text-[var(--status-info)]" />
        </div>
        <p className="text-2xl font-bold text-[var(--status-info)] tabular-nums">
          {audit.volumetric_verified_orders}
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          Volumetric Guard (L×B×H/5000)
        </p>
      </Card>
    </section>
  );
}
