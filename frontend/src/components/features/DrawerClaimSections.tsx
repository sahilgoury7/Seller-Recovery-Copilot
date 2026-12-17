"use client";

import { useState } from "react";
import { CheckSquare, Copy, Download, RefreshCw, Sparkles, Square } from "lucide-react";

import {
  ExplanationSection,
  PolicyProofSection,
} from "@/components/features/DrawerPolicySection";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { ExplanationLang } from "@/hooks/useAuditWorkspace";
import { cn } from "@/lib/cn";
import { getClaimPackageUrl } from "@/services/apiClient";
import type {
  ComplaintDraftItem,
  DiscrepancyItem,
  DiscrepancyStatusPatchRequest,
} from "@/types/audit";

interface TicketDraftProps {
  draft: ComplaintDraftItem;
  discrepancyId: string;
  isLoading: boolean;
  onRegenerate: () => void;
  onShowToast: (message: string) => void;
}

function TicketDraftSection({
  draft,
  discrepancyId,
  isLoading,
  onRegenerate,
  onShowToast,
}: TicketDraftProps) {
  const [ticketBody, setTicketBody] = useState(draft.ticket_body_en);

  async function handleCopyTicket() {
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.ticket_subject}\n\n${ticketBody}`);
      onShowToast("Ticket copied to clipboard");
    } catch {
      onShowToast("Clipboard permission denied — select and copy text manually.");
    }
  }

  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--brand-indigo)]" />
          D. Complaint Ticket (Seller Hub)
        </h4>
        <Badge tone={draft.generation_source === "groq_llm" ? "indigo" : "neutral"}>
          {draft.generation_source === "groq_llm" ? `Groq • ${draft.model_used}` : "Template Fallback"}
        </Badge>
      </div>
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs">
        <span className="font-semibold text-[var(--text-muted)]">Subject: </span>
        <span className="font-medium text-[var(--text-primary)]">{draft.ticket_subject}</span>
      </div>
      <textarea
        rows={6}
        value={ticketBody}
        onChange={(e) => setTicketBody(e.target.value)}
        aria-label="Complaint ticket draft body"
        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-sans text-xs text-[var(--text-primary)] leading-relaxed focus:border-[var(--brand-primary)] focus:outline-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={() => void handleCopyTicket()}>
          <Copy className="h-3.5 w-3.5" />
          Copy Ticket
        </Button>
        <a
          href={getClaimPackageUrl(discrepancyId)}
          download={`claim_${discrepancyId}.txt`}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Pack .txt
        </a>
        <Button variant="ghost" size="sm" disabled={isLoading} onClick={onRegenerate}>
          <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
          Regenerate
        </Button>
      </div>
    </section>
  );
}

interface EvidenceChecklistProps {
  draft: ComplaintDraftItem;
  discrepancy: DiscrepancyItem;
  isUpdating: boolean;
  onUpdate: (patch: DiscrepancyStatusPatchRequest) => Promise<void>;
}

function EvidenceChecklistSection({
  draft,
  discrepancy,
  isUpdating,
  onUpdate,
}: EvidenceChecklistProps) {
  const checkedSet = new Set(discrepancy.checked_evidence);
  const checklist = draft.evidence_checklist;
  const requiredDone = checklist.filter((i) => i.required).every((i) => checkedSet.has(i.id));

  function handleToggleItem(itemId: string) {
    const next = checkedSet.has(itemId)
      ? discrepancy.checked_evidence.filter((id) => id !== itemId)
      : [...discrepancy.checked_evidence, itemId];
    void onUpdate({ checked_evidence: next });
  }

  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          E. Evidence Checklist
        </h4>
        <Badge tone={requiredDone ? "success" : "warning"}>
          {discrepancy.checked_evidence.length}/{checklist.length} Docs
        </Badge>
      </div>
      <ul className="space-y-2">
        {checklist.map((item) => {
          const isChecked = checkedSet.has(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => handleToggleItem(item.id)}
                className="flex w-full items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left text-xs hover:border-[var(--brand-primary)] transition-colors"
              >
                {isChecked ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-[var(--status-success)] mt-0.5" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-[var(--text-muted)] mt-0.5" />
                )}
                <span className={cn("flex-1", isChecked && "line-through text-[var(--text-muted)]")}>
                  {item.label}
                  {item.required && (
                    <span className="ml-1.5 text-[10px] font-semibold text-[var(--status-danger)]">
                      Required
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-[var(--text-muted)]">
          Eligibility: <strong className="text-[var(--text-primary)]">{discrepancy.eligibility_status}</strong>
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={
              isUpdating ||
              discrepancy.urgency_level === "EXPIRED" ||
              discrepancy.status === "READY_TO_FILE"
            }
            onClick={() => void onUpdate({ status: "READY_TO_FILE" })}
          >
            {discrepancy.urgency_level === "EXPIRED" ? "Window Closed" : "Mark Ready"}
          </Button>
          <Button
            variant="success"
            size="sm"
            disabled={
              isUpdating ||
              discrepancy.urgency_level === "EXPIRED" ||
              discrepancy.status === "FILED"
            }
            onClick={() => void onUpdate({ status: "FILED" })}
          >
            {discrepancy.status === "FILED" ? "Filed ✓" : "Mark Filed"}
          </Button>
        </div>
      </div>
      {discrepancy.urgency_level === "EXPIRED" && (
        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
          Claim window expired — shown for historical reconciliation visibility; marketplace deadline has passed.
        </p>
      )}
    </section>
  );
}

interface DrawerClaimSectionsProps {
  draft: ComplaintDraftItem;
  discrepancy: DiscrepancyItem;
  lang: ExplanationLang;
  isLoadingDraft: boolean;
  isUpdatingStatus: boolean;
  onChangeLang: (lang: ExplanationLang) => void;
  onRegenerate: () => void;
  onUpdateDiscrepancy: (patch: DiscrepancyStatusPatchRequest) => Promise<void>;
  onShowToast: (message: string) => void;
}

export function DrawerClaimSections({
  draft,
  discrepancy,
  lang,
  isLoadingDraft,
  isUpdatingStatus,
  onChangeLang,
  onRegenerate,
  onUpdateDiscrepancy,
  onShowToast,
}: DrawerClaimSectionsProps) {
  return (
    <div className="space-y-4">
      <PolicyProofSection draft={draft} />
      <ExplanationSection draft={draft} lang={lang} onChangeLang={onChangeLang} />
      <TicketDraftSection
        key={`${draft.draft_id}-${draft.created_at}-${draft.ticket_body_en.length}`}
        draft={draft}
        discrepancyId={discrepancy.discrepancy_id}
        isLoading={isLoadingDraft}
        onRegenerate={onRegenerate}
        onShowToast={onShowToast}
      />
      <EvidenceChecklistSection
        draft={draft}
        discrepancy={discrepancy}
        isUpdating={isUpdatingStatus}
        onUpdate={onUpdateDiscrepancy}
      />
    </div>
  );
}
