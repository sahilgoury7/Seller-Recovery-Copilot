"use client";

import { useEffect } from "react";
import { AlertCircle, Clock, ShieldCheck, Sparkles, X } from "lucide-react";

import { DrawerClaimSections } from "@/components/features/DrawerClaimSections";
import { DrawerMathSection } from "@/components/features/DrawerMathSection";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { ExplanationLang } from "@/hooks/useAuditWorkspace";
import { cn } from "@/lib/cn";
import { formatInr, formatShortDate } from "@/lib/formatters";
import type {
  DiscrepancyItem,
  DiscrepancyStatusPatchRequest,
  DraftGenerationResponse,
  OrderWithDiscrepancies,
} from "@/types/audit";

interface DraftDrawerProps {
  entry: OrderWithDiscrepancies | null;
  selectedDiscrepancyId: string | null;
  draftsById: Record<string, DraftGenerationResponse>;
  isLoadingDraft: boolean;
  draftError: string;
  isUpdatingStatus: boolean;
  lang: ExplanationLang;
  onChangeLang: (lang: ExplanationLang) => void;
  onSelectDiscrepancy: (discrepancyId: string) => void;
  onLoadDraft: (discrepancyId: string, regenerate?: boolean) => Promise<void>;
  onUpdateDiscrepancy: (discrepancyId: string, patch: DiscrepancyStatusPatchRequest) => Promise<void>;
  onClose: () => void;
  onShowToast: (message: string) => void;
}

function DeadlineAlertStrip({ discrepancy }: { discrepancy: DiscrepancyItem }) {
  const isCritical = discrepancy.urgency_level === "CRITICAL";
  const isExpired = discrepancy.urgency_level === "EXPIRED";
  const stripStyle = isCritical || isExpired
    ? "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
    : discrepancy.urgency_level === "WARNING"
      ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]";

  const countdownLabel = isExpired
    ? `Expired ${Math.abs(discrepancy.days_remaining)}d ago`
    : `Expires in ${discrepancy.days_remaining}d`;

  return (
    <div className={cn("rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2", stripStyle)}>
      <div className="flex items-center gap-2 font-semibold">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>
          {discrepancy.claim_window_days}d Window ({discrepancy.claim_start_event}) • {countdownLabel}
        </span>
      </div>
      <span className="font-mono text-[11px] font-medium">
        Due {formatShortDate(discrepancy.claim_deadline_date)}
      </span>
    </div>
  );
}

interface SwitcherProps {
  discrepancies: DiscrepancyItem[];
  activeId: string;
  onSelect: (id: string) => void;
}

function CompoundDiscrepancyTabs({ discrepancies, activeId, onSelect }: SwitcherProps) {
  if (discrepancies.length <= 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5">
      <span className="px-2 text-[11px] font-semibold text-[var(--text-muted)]">
        2 Claims:
      </span>
      {discrepancies.map((item) => {
        const isWeight = item.discrepancy_type === "WEIGHT_OVERCHARGE";
        const isActive = item.discrepancy_id === activeId;
        return (
          <button
            key={item.discrepancy_id}
            type="button"
            onClick={() => onSelect(item.discrepancy_id)}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors tabular-nums",
              isActive
                ? "bg-[var(--brand-primary)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
            )}
          >
            {isWeight ? "Weight" : "Commission"} ({formatInr(item.overcharge_amount_inr)})
          </button>
        );
      })}
    </div>
  );
}

function DraftStateNotice({
  isLoading,
  error,
  onRetry,
}: {
  isLoading: boolean;
  error: string;
  onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5 animate-pulse">
        <div className="h-3 w-1/3 rounded bg-[var(--bg-subtle)]" />
        <div className="h-12 w-full rounded bg-[var(--bg-subtle)]" />
        <div className="h-20 w-full rounded bg-[var(--bg-subtle)]" />
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 space-y-2 text-xs">
      <p className="flex items-center gap-1.5 font-semibold text-[var(--status-danger)]">
        <AlertCircle className="h-4 w-4 shrink-0" />
        Could not load policy proof &amp; complaint draft
      </p>
      <p className="text-[var(--text-secondary)]">{error}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Retry Draft Generation
      </Button>
    </div>
  );
}

function DrawerHeader({
  orderItemId,
  sku,
  productTitle,
  onClose,
}: {
  orderItemId: string;
  sku: string;
  productTitle: string;
  onClose: () => void;
}) {
  return (
    <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
            Claim Copilot • {orderItemId}
          </h3>
          <Badge tone="indigo">
            <Sparkles className="h-3 w-3" />
            Groq AI
          </Badge>
        </div>
        <p className="text-xs text-[var(--text-muted)] truncate">
          <span className="font-mono">{sku}</span> • {productTitle}
        </p>
      </div>
      <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close drawer">
        <X className="h-4 w-4" />
      </Button>
    </header>
  );
}

export function DraftDrawer({
  entry,
  selectedDiscrepancyId,
  draftsById,
  isLoadingDraft,
  draftError,
  isUpdatingStatus,
  lang,
  onChangeLang,
  onSelectDiscrepancy,
  onLoadDraft,
  onUpdateDiscrepancy,
  onClose,
  onShowToast,
}: DraftDrawerProps) {
  useEffect(() => {
    if (!entry) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entry, onClose]);

  if (!entry) return null;

  const activeDiscrepancy =
    entry.discrepancies.find((d) => d.discrepancy_id === selectedDiscrepancyId) ??
    entry.discrepancies[0] ??
    null;
  const draftResponse = activeDiscrepancy ? draftsById[activeDiscrepancy.discrepancy_id] : undefined;
  const liveDiscrepancy = draftResponse?.discrepancy ?? activeDiscrepancy;

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-slate-950/35 backdrop-blur-[1px]"
      />
      <aside
        aria-label={`Claim Copilot for ${entry.order.order_item_id}`}
        className="fixed inset-y-0 right-0 z-40 w-full sm:w-[490px] border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl flex flex-col"
      >
        <DrawerHeader
          orderItemId={entry.order.order_item_id}
          sku={entry.order.sku}
          productTitle={entry.order.product_title}
          onClose={onClose}
        />

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <CompoundDiscrepancyTabs
            discrepancies={entry.discrepancies}
            activeId={activeDiscrepancy?.discrepancy_id ?? ""}
            onSelect={onSelectDiscrepancy}
          />
          {liveDiscrepancy && <DeadlineAlertStrip discrepancy={liveDiscrepancy} />}
          <DrawerMathSection order={entry.order} discrepancy={liveDiscrepancy} />
          {!liveDiscrepancy && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--status-info)] mt-0.5" />
              <p>
                No recovery claim required for this order. False-positive disputes are filtered out
                to protect seller account health on Seller Hub.
              </p>
            </div>
          )}
          {liveDiscrepancy && !draftResponse && (
            <DraftStateNotice
              isLoading={isLoadingDraft}
              error={draftError || "Draft not loaded yet."}
              onRetry={() => void onLoadDraft(liveDiscrepancy.discrepancy_id, false)}
            />
          )}
          {liveDiscrepancy && draftResponse && (
            <DrawerClaimSections
              draft={draftResponse.draft}
              discrepancy={liveDiscrepancy}
              lang={lang}
              isLoadingDraft={isLoadingDraft}
              isUpdatingStatus={isUpdatingStatus}
              onChangeLang={onChangeLang}
              onRegenerate={() => void onLoadDraft(liveDiscrepancy.discrepancy_id, true)}
              onUpdateDiscrepancy={(patch) =>
                onUpdateDiscrepancy(liveDiscrepancy.discrepancy_id, patch)
              }
              onShowToast={onShowToast}
            />
          )}
        </div>
      </aside>
    </>
  );
}
