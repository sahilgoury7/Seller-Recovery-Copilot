"use client";

import { AlertTriangle, ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { formatInr, formatShortDate } from "@/lib/formatters";
import type { DiscrepancyItem, OrderReconciliationItem } from "@/types/audit";

interface DeadlineAlertBannerProps {
  discrepancies: DiscrepancyItem[];
  orders: OrderReconciliationItem[];
  onFilterUrgent: () => void;
  onOpenClaim: (reconciliationId: string, discrepancyId: string) => void;
}

export function DeadlineAlertBanner({
  discrepancies,
  orders,
  onFilterUrgent,
  onOpenClaim,
}: DeadlineAlertBannerProps) {
  const actionable = discrepancies.filter(
    (d) => d.urgency_level !== "EXPIRED" && d.status !== "FILED" && d.status !== "DISMISSED"
  );
  const critical = actionable
    .filter((d) => d.urgency_level === "CRITICAL")
    .sort((a, b) => a.days_remaining - b.days_remaining);
  const warning = actionable
    .filter((d) => d.urgency_level === "WARNING")
    .sort((a, b) => a.days_remaining - b.days_remaining);
  const expiredCount = discrepancies.filter((d) => d.urgency_level === "EXPIRED").length;

  const focusList = critical.length > 0 ? critical : warning;
  if (focusList.length === 0) return null;

  const isCritical = critical.length > 0;
  const nearest = focusList[0];
  const atRiskTotal = focusList.reduce((sum, item) => sum + item.overcharge_amount_inr, 0);
  const orderTitle =
    orders.find((o) => o.id === nearest.reconciliation_id)?.product_title || nearest.sku;
  const daysText =
    nearest.days_remaining === 0
      ? "expires today"
      : `expires in ${nearest.days_remaining} day${nearest.days_remaining === 1 ? "" : "s"}`;

  return (
    <section
      aria-label="Claim Deadline Alert"
      className={cn(
        "rounded-xl border-2 p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs",
        isCritical
          ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)]/60"
          : "border-[var(--status-warning)] bg-[var(--status-warning-bg)]/60"
      )}
    >
      <div className="space-y-1.5 min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isCritical ? "danger" : "warning"}>
            <AlertTriangle className="h-3.5 w-3.5" />
            {isCritical ? "URGENT CLAIM DEADLINE ALERT" : "UPCOMING CLAIM DEADLINES"}
          </Badge>
          <span
            className={cn(
              "text-xs font-bold tabular-nums",
              isCritical ? "text-[var(--status-danger)]" : "text-[var(--status-warning)]"
            )}
          >
            {focusList.length} claim{focusList.length === 1 ? "" : "s"} ({formatInr(atRiskTotal)} at
            risk)
          </span>
        </div>

        <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
          <span className="font-mono font-bold">{nearest.order_item_id}</span> ({orderTitle}) —{" "}
          <span className="font-semibold">{daysText}</span> on{" "}
          <span className="font-mono font-semibold">
            {formatShortDate(nearest.claim_deadline_date)}
          </span>{" "}
          ({formatInr(nearest.overcharge_amount_inr)}).
          {expiredCount > 0 && (
            <span className="ml-1.5 text-xs text-[var(--text-muted)]">
              ({expiredCount} older expired claim{expiredCount === 1 ? "" : "s"} excluded from
              active total)
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onFilterUrgent}>
          Filter Urgent
        </Button>
        <Button
          variant={isCritical ? "danger" : "primary"}
          size="sm"
          onClick={() => onOpenClaim(nearest.reconciliation_id, nearest.discrepancy_id)}
        >
          Open {nearest.order_item_id} Now
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </section>
  );
}
