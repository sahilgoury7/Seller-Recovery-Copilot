"use client";

import { CheckCircle2, Clock, History, Loader2, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatInr } from "@/lib/formatters";
import type { AuditSummary, SellerTier } from "@/types/audit";

interface DemoStoreCardProps {
  isLoading: boolean;
  sellerTier: SellerTier;
  onLoadDemo: (tier: SellerTier) => void;
}

export function DemoStoreCard({ isLoading, sellerTier, onLoadDemo }: DemoStoreCardProps) {
  return (
    <Card className="p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between gap-5 border-[var(--brand-primary)]/40 ring-1 ring-[var(--brand-primary)]/15">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="indigo">
            <Sparkles className="h-3.5 w-3.5" />
            3-Min Hackathon Demo
          </Badge>
          <span className="text-xs font-mono text-[var(--text-muted)]">12 Orders</span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Try Instant Demo Store</h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            No CSV handy? Launch our realistic 12-order Flipkart Non-FBF seller store in 1 click to
            test weight slab overcharges, commission mismatches, volumetric guards, and live Groq
            drafting.
          </p>
        </div>

        <ul className="space-y-2.5 text-xs text-[var(--text-primary)]">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
            <span>Deterministic Python math (18% GST + Volumetric Guard)</span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
            <span>BM25 Flipkart Policy citations with Seller Hub links</span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
            <span>Groq AI formal English tickets + Hinglish summaries</span>
          </li>
        </ul>

        <div className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger)] flex items-center gap-2 font-medium">
          <Clock className="h-4 w-4 shrink-0" />
          <span>Includes Order OI9003 expiring in 1 day (₹59.00 at risk)</span>
        </div>
      </div>

      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={isLoading}
        onClick={() => onLoadDemo(sellerTier)}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading Demo Store...
          </>
        ) : (
          "Load Flipkart Demo Store"
        )}
      </Button>
    </Card>
  );
}

interface RecentAuditsStripProps {
  recentAudits: AuditSummary[];
  isLoading: boolean;
  onSelectSavedAudit: (auditId: string) => void;
}

export function RecentAuditsStrip({
  recentAudits,
  isLoading,
  onSelectSavedAudit,
}: RecentAuditsStripProps) {
  if (recentAudits.length === 0) return null;

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
        <History className="h-4 w-4" />
        <span>Recent Audits (SQLite)</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {recentAudits.slice(0, 6).map((audit) => (
          <button
            key={audit.audit_id}
            type="button"
            disabled={isLoading}
            onClick={() => onSelectSavedAudit(audit.audit_id)}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs hover:border-[var(--brand-primary)]/50 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <span className="font-semibold text-[var(--text-primary)]">{audit.filename}</span>
            <span className="text-[var(--text-muted)]">• {audit.total_orders} orders</span>
            <span className="font-mono font-semibold text-[var(--status-success)] tabular-nums">
              • {formatInr(audit.total_recoverable_inr)}
            </span>
            {audit.urgent_claims_count > 0 && (
              <Badge tone="danger">{audit.urgent_claims_count} urgent</Badge>
            )}
          </button>
        ))}
      </div>
    </Card>
  );
}
