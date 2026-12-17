"use client";

import { Menu } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import type { ExplanationLang, WorkspaceView } from "@/hooks/useAuditWorkspace";
import { BRANDING } from "@/lib/branding";
import { cn } from "@/lib/cn";
import { formatInr } from "@/lib/formatters";
import type { AuditSummary, HealthResponse } from "@/types/audit";

interface TopNavProps {
  activeView: WorkspaceView;
  lang: ExplanationLang;
  onChangeLang: (lang: ExplanationLang) => void;
  health: HealthResponse | null;
  healthError: string;
  recentAudits: AuditSummary[];
  activeAuditId: string | null;
  onSelectAudit: (auditId: string) => void;
  onOpenMobileMenu: () => void;
}

const VIEW_TITLES: Record<WorkspaceView, string> = {
  overview: "Audit Overview",
  upload: "New Settlement Audit",
  filed: "Filed Claims",
};

export function TopNav({
  activeView,
  lang,
  onChangeLang,
  health,
  healthError,
  recentAudits,
  activeAuditId,
  onSelectAudit,
  onOpenMobileMenu,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur px-4 sm:px-6 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)]">
            {VIEW_TITLES[activeView]}
          </h1>
          <Badge tone="indigo">{BRANDING.tagline}</Badge>
          {BRANDING.hackathonBadge && (
            <Badge tone="primary">{BRANDING.hackathonBadge}</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {recentAudits.length > 0 && (
            <select
              aria-label="Recent Audits"
              value={activeAuditId ?? ""}
              onChange={(e) => {
                if (e.target.value) onSelectAudit(e.target.value);
              }}
              className="h-9 max-w-[210px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="" disabled>
                Recent Audits ({recentAudits.length})
              </option>
              {recentAudits.map((a) => (
                <option key={a.audit_id} value={a.audit_id}>
                  {a.filename} • {formatInr(a.total_recoverable_inr)}
                </option>
              ))}
            </select>
          )}

          <div
            className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5 text-xs"
            role="group"
            aria-label="Explanation Language"
          >
            <button
              type="button"
              onClick={() => onChangeLang("hinglish")}
              className={cn(
                "rounded-md px-2.5 py-1.5 font-medium transition-colors cursor-pointer",
                lang === "hinglish"
                  ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] font-semibold shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              Hinglish
            </button>
            <button
              type="button"
              onClick={() => onChangeLang("english")}
              className={cn(
                "rounded-md px-2.5 py-1.5 font-medium transition-colors cursor-pointer",
                lang === "english"
                  ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] font-semibold shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              English
            </button>
          </div>

          {health ? (
            <Badge tone={health.groq_configured ? "success" : "warning"}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {health.groq_configured ? "Backend + Groq Live" : "Backend Ready (Template)"}
            </Badge>
          ) : healthError ? (
            <Badge tone="danger">
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              Backend Offline
            </Badge>
          ) : (
            <Badge tone="neutral">Connecting...</Badge>
          )}
        </div>
      </div>
    </header>
  );
}
