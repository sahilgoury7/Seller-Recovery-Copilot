"use client";

import { Download, Search } from "lucide-react";

import type { TableFilter } from "@/hooks/useAuditWorkspace";
import { cn } from "@/lib/cn";
import { getExportCsvUrl } from "@/services/apiClient";
import type { OrderWithDiscrepancies } from "@/types/audit";

interface FilterBarProps {
  auditId: string;
  activeFilter: TableFilter;
  onChangeFilter: (filter: TableFilter) => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  joinedOrders: OrderWithDiscrepancies[];
  actionableCount: number;
}

export function FilterBar({
  auditId,
  activeFilter,
  onChangeFilter,
  searchQuery,
  onChangeSearch,
  joinedOrders,
  actionableCount,
}: FilterBarProps) {
  const counts: Record<TableFilter, number> = {
    ALL: joinedOrders.length,
    OVERCHARGED: joinedOrders.filter((x) => x.order.audit_verdict === "OVERCHARGED").length,
    URGENT: joinedOrders.filter((x) =>
      x.discrepancies.some((d) => d.urgency_level === "CRITICAL")
    ).length,
    VOLUMETRIC: joinedOrders.filter(
      (x) => x.order.audit_verdict === "VOLUMETRIC_VERIFIED"
    ).length,
    NEEDS_WEIGHT: joinedOrders.filter(
      (x) => x.order.audit_verdict === "INSUFFICIENT_EVIDENCE"
    ).length,
    FILED: joinedOrders.filter((x) =>
      x.discrepancies.some((d) => d.status === "FILED")
    ).length,
  };

  const tabs: Array<{ id: TableFilter; label: string }> = [
    { id: "ALL", label: "All" },
    { id: "OVERCHARGED", label: "Overcharged" },
    { id: "URGENT", label: "Urgent ≤3d" },
    { id: "VOLUMETRIC", label: "Volumetric Safe" },
    { id: "NEEDS_WEIGHT", label: "Needs Weight" },
    { id: "FILED", label: "Filed" },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[var(--border-subtle)]">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Order Filters">
        {tabs.map((tab) => {
          const isActive = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeFilter(tab.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                isActive
                  ? "bg-[var(--brand-primary)] text-white shadow-xs"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              {tab.label}{" "}
              <span className={cn("ml-1 tabular-nums", isActive ? "opacity-90" : "opacity-75")}>
                ({counts[tab.id]})
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search Order ID or SKU..."
            aria-label="Search orders"
            className="h-9 w-48 sm:w-56 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        {actionableCount > 0 ? (
          <a
            href={getExportCsvUrl(auditId)}
            download={`recovery_claims_${auditId}.csv`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        ) : (
          <span
            title="No actionable discrepancies to export"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-muted)] opacity-60 cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </span>
        )}
      </div>
    </div>
  );
}
