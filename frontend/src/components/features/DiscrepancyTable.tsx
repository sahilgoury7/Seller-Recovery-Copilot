"use client";

import { AlertCircle, CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { TableFilter } from "@/hooks/useAuditWorkspace";
import { cn } from "@/lib/cn";
import { formatInr, formatWeight } from "@/lib/formatters";
import type { DiscrepancyItem, OrderReconciliationItem, OrderWithDiscrepancies } from "@/types/audit";

interface DiscrepancyTableProps {
  entries: OrderWithDiscrepancies[];
  activeFilter: TableFilter;
  searchQuery: string;
  selectedOrderId: string | null;
  onResetFilters: () => void;
  onInspectOrder: (orderId: string, discrepancyId?: string) => void;
}

function getPrimaryDiscrepancy(discrepancies: DiscrepancyItem[]): DiscrepancyItem | null {
  if (discrepancies.length === 0) return null;
  return [...discrepancies].sort((a, b) => a.days_remaining - b.days_remaining)[0];
}

function renderDiscrepancyCell(order: OrderReconciliationItem, discrepancies: DiscrepancyItem[]) {
  if (order.audit_verdict === "OVERCHARGED") {
    const hasWeight = discrepancies.some((d) => d.discrepancy_type === "WEIGHT_OVERCHARGE");
    const hasComm = discrepancies.some((d) => d.discrepancy_type === "COMMISSION_OVERCHARGE");
    const tag = hasWeight && hasComm ? "Weight + Comm" : hasWeight ? "Weight Slab" : "Commission %";
    return (
      <div className="space-y-0.5">
        <p className="font-mono font-bold text-[var(--status-danger)] tabular-nums">
          {formatInr(order.total_overcharge_inr)}
        </p>
        <p className="text-[11px] font-medium text-[var(--text-secondary)]">{tag}</p>
      </div>
    );
  }
  if (order.audit_verdict === "VOLUMETRIC_VERIFIED") {
    return (
      <Badge tone="info">
        <ShieldCheck className="h-3.5 w-3.5" />
        Vol. Safe
      </Badge>
    );
  }
  if (order.audit_verdict === "INSUFFICIENT_EVIDENCE") {
    return (
      <Badge tone="warning">
        <AlertCircle className="h-3.5 w-3.5" />
        Missing Weight
      </Badge>
    );
  }
  return (
    <Badge tone="success">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Clean
    </Badge>
  );
}

function renderSlaCell(order: OrderReconciliationItem, primary: DiscrepancyItem | null, allFiled: boolean) {
  if (!primary) {
    return (
      <span className="text-xs text-[var(--text-muted)]">
        {order.audit_verdict === "INSUFFICIENT_EVIDENCE" ? "Pending Data" : "No Claim"}
      </span>
    );
  }
  if (allFiled) {
    return (
      <Badge tone="success">
        <FileCheck2 className="h-3 w-3" />
        Filed
      </Badge>
    );
  }
  if (primary.urgency_level === "EXPIRED") {
    return <Badge tone="neutral">Expired ({Math.abs(primary.days_remaining)}d ago)</Badge>;
  }
  if (primary.urgency_level === "CRITICAL") {
    return <Badge tone="danger">{primary.days_remaining}d left</Badge>;
  }
  if (primary.urgency_level === "WARNING") {
    return <Badge tone="warning">{primary.days_remaining}d left</Badge>;
  }
  return <Badge tone="neutral">{primary.days_remaining}d left</Badge>;
}

function renderEvidenceCell(
  order: OrderReconciliationItem,
  discrepancies: DiscrepancyItem[]
) {
  if (order.audit_verdict === "VOLUMETRIC_VERIFIED" || order.audit_verdict === "CLEAN") {
    return <span className="text-xs font-medium text-[var(--status-info)]">Verified</span>;
  }
  if (order.audit_verdict === "INSUFFICIENT_EVIDENCE") {
    return <span className="text-xs font-medium text-[var(--status-warning)]">Add Data</span>;
  }
  const primary = getPrimaryDiscrepancy(discrepancies);
  if (!primary) return <span className="text-xs text-[var(--text-muted)]">—</span>;
  const checked = primary.checked_evidence.length;
  return (
    <span className="font-mono text-xs font-medium text-[var(--text-secondary)] tabular-nums">
      {checked}/3 Docs
    </span>
  );
}

export function DiscrepancyTable({
  entries,
  activeFilter,
  searchQuery,
  selectedOrderId,
  onResetFilters,
  onInspectOrder,
}: DiscrepancyTableProps) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = entries.filter(({ order, discrepancies }) => {
    if (activeFilter === "OVERCHARGED" && order.audit_verdict !== "OVERCHARGED") return false;
    if (
      activeFilter === "URGENT" &&
      !discrepancies.some((d) => d.urgency_level === "CRITICAL")
    ) {
      return false;
    }
    if (activeFilter === "VOLUMETRIC" && order.audit_verdict !== "VOLUMETRIC_VERIFIED") {
      return false;
    }
    if (activeFilter === "NEEDS_WEIGHT" && order.audit_verdict !== "INSUFFICIENT_EVIDENCE") {
      return false;
    }
    if (activeFilter === "FILED" && !discrepancies.some((d) => d.status === "FILED")) {
      return false;
    }
    if (q) {
      const hay = `${order.order_id} ${order.order_item_id} ${order.sku} ${order.product_title}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {activeFilter === "FILED"
            ? "No claims marked as Filed yet"
            : "No orders match the active filter"}
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          {activeFilter === "FILED"
            ? "Open any discrepancy in Audit Overview, verify evidence, and click Mark Filed."
            : "Clear filters or search text to inspect all audited orders."}
        </p>
        <Button variant="secondary" size="sm" onClick={onResetFilters}>
          Reset Filters
        </Button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <th className="py-3 px-4">Order ID</th>
            <th className="py-3 px-4">Discrepancy</th>
            <th className="py-3 px-4">Weights</th>
            <th className="py-3 px-4">SLA / Deadline</th>
            <th className="py-3 px-4">Evidence</th>
            <th className="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {filtered.map(({ order, discrepancies }) => {
            const isSelected = selectedOrderId === order.id;
            const primary = getPrimaryDiscrepancy(discrepancies);
            const allFiled =
              discrepancies.length > 0 && discrepancies.every((d) => d.status === "FILED");

            return (
              <tr
                key={order.id}
                className={cn(
                  "transition-colors",
                  isSelected
                    ? "bg-[var(--brand-primary)]/8"
                    : "hover:bg-[var(--bg-canvas)]"
                )}
              >
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {order.order_item_id}
                    </span>
                    {discrepancies.length > 1 && (
                      <Badge tone="indigo">{discrepancies.length} claims</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] truncate max-w-[220px]">
                    {order.product_title}
                  </p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    {order.sku} • {order.zone}
                  </p>
                </td>

                <td className="py-3 px-4">{renderDiscrepancyCell(order, discrepancies)}</td>

                <td className="py-3 px-4 font-mono tabular-nums">
                  {order.audit_verdict === "INSUFFICIENT_EVIDENCE" ? (
                    <span className="text-[var(--status-warning)] font-medium">Add data</span>
                  ) : (
                    <div>
                      <span className="text-[var(--text-primary)]">
                        {formatWeight(order.dead_weight_g)} → {order.billed_weight_slab}
                      </span>
                      {order.volumetric_weight_g > order.dead_weight_g && (
                        <p className="text-[11px] text-[var(--status-info)]">
                          Vol: {formatWeight(order.volumetric_weight_g)}
                        </p>
                      )}
                    </div>
                  )}
                </td>

                <td className="py-3 px-4">{renderSlaCell(order, primary, allFiled)}</td>

                <td className="py-3 px-4">{renderEvidenceCell(order, discrepancies)}</td>

                <td className="py-3 px-4 text-right">
                  {isSelected ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onInspectOrder(order.id, primary?.discrepancy_id)}
                    >
                      Viewing
                    </Button>
                  ) : allFiled ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onInspectOrder(order.id, primary?.discrepancy_id)}
                    >
                      View / Pack
                    </Button>
                  ) : order.audit_verdict === "OVERCHARGED" ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onInspectOrder(order.id, primary?.discrepancy_id)}
                    >
                      Open
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onInspectOrder(order.id, primary?.discrepancy_id)}
                    >
                      Inspect
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
