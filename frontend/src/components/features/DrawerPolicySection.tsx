"use client";

import { ExternalLink, Scale } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import type { ExplanationLang } from "@/hooks/useAuditWorkspace";
import { cn } from "@/lib/cn";
import type { ComplaintDraftItem } from "@/types/audit";

interface PolicyProofProps {
  draft: ComplaintDraftItem;
}

export function PolicyProofSection({ draft }: PolicyProofProps) {
  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          <Scale className="h-3.5 w-3.5 text-[var(--brand-indigo)]" />
          B. Official Policy Proof (RAG)
        </h4>
        <Badge tone="indigo">{draft.policy_id}</Badge>
      </div>
      <p className="text-xs font-semibold text-[var(--text-primary)]">{draft.policy_title}</p>
      <blockquote className="rounded-lg border-l-2 border-[var(--brand-indigo)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)] leading-relaxed">
        &ldquo;{draft.policy_excerpt}&rdquo;
      </blockquote>
      <div className="pt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[var(--text-muted)]">Source:</span>
        <a
          href={draft.policy_source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[var(--brand-primary)] hover:underline break-all"
        >
          <span>{draft.policy_source_url}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </div>
    </section>
  );
}

interface ExplanationProps {
  draft: ComplaintDraftItem;
  lang: ExplanationLang;
  onChangeLang: (lang: ExplanationLang) => void;
}

export function ExplanationSection({ draft, lang, onChangeLang }: ExplanationProps) {
  const text = lang === "hinglish" ? draft.explanation_hinglish : draft.explanation_en;
  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          C. Simple Seller Explanation
        </h4>
        <div
          role="group"
          aria-label="Explanation language"
          className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
        >
          <button
            type="button"
            onClick={() => onChangeLang("hinglish")}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors",
              lang === "hinglish"
                ? "bg-[var(--brand-primary)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            Hinglish
          </button>
          <button
            type="button"
            onClick={() => onChangeLang("english")}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors",
              lang === "english"
                ? "bg-[var(--brand-primary)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            English
          </button>
        </div>
      </div>
      <p className="text-xs text-[var(--text-primary)] leading-relaxed">{text}</p>
    </section>
  );
}
