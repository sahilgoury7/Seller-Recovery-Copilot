"use client";

import { useState, type DragEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  History,
  Loader2,
  Sparkles,
  UploadCloud,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatInr } from "@/lib/formatters";
import type { AuditSummary, SellerTier } from "@/types/audit";

interface UploadAuditViewProps {
  isLoading: boolean;
  auditError: string;
  missingColumns: string[];
  recentAudits: AuditSummary[];
  onLoadDemo: (tier: SellerTier, referenceDate?: string) => void;
  onSubmitUpload: (params: {
    settlementFile: File;
    skuCatalogFile?: File | null;
    sellerTier: SellerTier;
    referenceDate?: string;
  }) => void;
  onSelectSavedAudit: (auditId: string) => void;
}

const SELLER_TIERS: Array<{ id: SellerTier; label: string }> = [
  { id: "bronze", label: "Bronze" },
  { id: "silver", label: "Silver" },
  { id: "gold", label: "Gold" },
  { id: "platinum", label: "Platinum" },
];

export function UploadAuditView({
  isLoading,
  auditError,
  missingColumns,
  recentAudits,
  onLoadDemo,
  onSubmitUpload,
  onSelectSavedAudit,
}: UploadAuditViewProps) {
  const [settlementFile, setSettlementFile] = useState<File | null>(null);
  const [catalogFile, setCatalogFile] = useState<File | null>(null);
  const [sellerTier, setSellerTier] = useState<SellerTier>("bronze");
  const [referenceDate, setReferenceDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      setSettlementFile(dropped);
    }
  };

  const handleUploadClick = () => {
    if (!settlementFile || isLoading) return;
    onSubmitUpload({
      settlementFile,
      skuCatalogFile: catalogFile,
      sellerTier,
      referenceDate,
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (~60%): Custom Settlement Upload */}
        <Card className="p-5 sm:p-6 lg:col-span-7 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Upload Flipkart Settlement Report
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Reconcile dead/volumetric weights, shipping slabs, 18% GST, and category commissions.
            </p>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer",
              isDragging
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/5"
                : "border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--brand-primary)]/60"
            )}
          >
            <input
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              onChange={(e) => setSettlementFile(e.target.files?.[0] ?? null)}
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
              <UploadCloud className="h-5 w-5" />
            </div>
            {settlementFile ? (
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {settlementFile.name}
                </p>
                <p className="text-xs text-[var(--status-success)]">
                  Ready to audit • {(settlementFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Drop Settlement Report here or{" "}
                  <span className="text-[var(--brand-primary)] underline">Browse Files</span>
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Supports .csv or .xlsx • Max 5 MB • Up to 5,000 rows
                </p>
              </div>
            )}
          </label>

          {/* Optional SKU Catalog Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Optional: SKU Weight &amp; Dimensions (.csv / .xlsx)
                </p>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {catalogFile
                    ? catalogFile.name
                    : "Skip if weight/L×B×H columns are already inside your settlement sheet"}
                </p>
              </div>
            </div>
            <label className="inline-flex h-8 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
              <input
                type="file"
                accept=".csv,.xlsx"
                className="sr-only"
                onChange={(e) => setCatalogFile(e.target.files?.[0] ?? null)}
              />
              {catalogFile ? "Change File" : "Attach Catalog"}
            </label>
          </div>

          {/* Seller Tier & Reference Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                Flipkart Seller Tier
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Seller Tier">
                {SELLER_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSellerTier(tier.id)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      sellerTier === tier.id
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                        : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    )}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                Audit Reference Date
              </span>
              <input
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
              />
            </label>
          </div>

          {/* Inline Error Banner */}
          {auditError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger)] space-y-1.5"
            >
              <div className="flex items-start gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{auditError}</span>
              </div>
              {missingColumns.length > 0 && (
                <p className="pl-6 text-[var(--text-primary)]">
                  Missing columns:{" "}
                  <span className="font-mono font-semibold">{missingColumns.join(", ")}</span>
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[var(--text-muted)]">
              Required headers: Order ID, Order Item ID, SKU, Zone, Price, Shipping &amp; Commission.
            </p>
            <Button
              variant="primary"
              size="lg"
              disabled={!settlementFile || isLoading}
              onClick={handleUploadClick}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Auditing CSV...
                </>
              ) : (
                "Run Custom Audit"
              )}
            </Button>
          </div>
        </Card>

        {/* Right (~40%): Highlighted Demo Store Card */}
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
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Try Instant Demo Store
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                No CSV handy? Launch our realistic 12-order Flipkart Non-FBF seller store in 1 click
                to test weight slab overcharges, commission mismatches, volumetric guards, and live
                Groq drafting.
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
      </div>

      {/* Bottom Strip: Recent Audits (SQLite) */}
      {recentAudits.length > 0 && (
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
      )}
    </div>
  );
}
