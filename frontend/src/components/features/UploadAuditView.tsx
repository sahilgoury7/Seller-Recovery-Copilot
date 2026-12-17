"use client";

import { useState, type DragEvent } from "react";
import { AlertCircle, FileSpreadsheet, Loader2, UploadCloud } from "lucide-react";

import { DemoStoreCard, RecentAuditsStrip } from "@/components/features/UploadDemoPanel";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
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

        <DemoStoreCard
          isLoading={isLoading}
          sellerTier={sellerTier}
          onLoadDemo={(tier) => onLoadDemo(tier)}
        />
      </div>

      <RecentAuditsStrip
        recentAudits={recentAudits}
        isLoading={isLoading}
        onSelectSavedAudit={onSelectSavedAudit}
      />
    </div>
  );
}
