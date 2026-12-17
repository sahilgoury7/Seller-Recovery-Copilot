"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { UploadAuditView } from "@/components/features/UploadAuditView";
import { Sidebar } from "@/components/layouts/Sidebar";
import { TopNav } from "@/components/layouts/TopNav";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuditWorkspace } from "@/hooks/useAuditWorkspace";
import { formatInr } from "@/lib/formatters";

export default function HomePage() {
  const ws = useAuditWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        activeView={ws.activeView}
        onSelectView={ws.setActiveView}
        hasActiveAudit={ws.activeAudit !== null}
        filedCount={ws.filedCount}
        theme={ws.theme}
        onToggleTheme={ws.toggleTheme}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopNav
          activeView={ws.activeView}
          lang={ws.lang}
          onChangeLang={ws.setLang}
          health={ws.health}
          healthError={ws.healthError}
          recentAudits={ws.recentAudits}
          activeAuditId={ws.activeAudit?.audit.audit_id ?? null}
          onSelectAudit={(id) => void ws.selectSavedAudit(id)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {ws.isInitializing ? (
            <Card className="p-6 space-y-3 animate-pulse">
              <div className="h-5 w-48 rounded bg-[var(--bg-subtle)]" />
              <div className="h-24 w-full rounded-xl bg-[var(--bg-subtle)]" />
            </Card>
          ) : ws.activeView === "upload" || !ws.activeAudit ? (
            <UploadAuditView
              isLoading={ws.isLoadingAudit}
              auditError={ws.auditError}
              missingColumns={ws.missingColumns}
              recentAudits={ws.recentAudits}
              onLoadDemo={(tier, refDate) => void ws.loadDemoStore(tier, refDate)}
              onSubmitUpload={(params) => void ws.submitUpload(params)}
              onSelectSavedAudit={(id) => void ws.selectSavedAudit(id)}
            />
          ) : (
            /* Overview & Filed Views (KPIs, Banner, Table & Drawer built in M3-T3 & M3-T4) */
            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Active Audit ({ws.activeAudit.audit.seller_tier})
                  </p>
                  <h2 className="text-lg font-bold">{ws.activeAudit.audit.filename}</h2>
                </div>
                <Button variant="secondary" size="sm" onClick={() => ws.setActiveView("upload")}>
                  New Audit / Demo Store
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-muted)]">Total Orders</p>
                  <p className="text-lg font-bold tabular-nums">{ws.activeAudit.audit.total_orders}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-muted)]">Est. Recoverable</p>
                  <p className="text-lg font-bold text-[var(--status-success)] tabular-nums">
                    {formatInr(ws.activeAudit.audit.total_recoverable_inr)}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-muted)]">Urgent Claims (≤3d)</p>
                  <p className="text-lg font-bold text-[var(--status-danger)] tabular-nums">
                    {ws.activeAudit.audit.urgent_claims_count}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-muted)]">Volumetric Guard</p>
                  <p className="text-lg font-bold text-[var(--status-info)] tabular-nums">
                    {ws.activeAudit.audit.volumetric_verified_orders}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </main>
      </div>

      {ws.toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl border border-slate-700"
        >
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{ws.toastMessage}</span>
        </div>
      )}
    </div>
  );
}
