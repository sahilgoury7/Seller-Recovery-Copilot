"use client";

import { useState } from "react";
import { AlertTriangle, Check, CheckCircle2 } from "lucide-react";

import { DeadlineAlertBanner } from "@/components/features/DeadlineAlertBanner";
import { DiscrepancyTable } from "@/components/features/DiscrepancyTable";
import { DraftDrawer } from "@/components/features/DraftDrawer";
import { FilterBar } from "@/components/features/FilterBar";
import { KpiGrid } from "@/components/features/KpiGrid";
import { UploadAuditView } from "@/components/features/UploadAuditView";
import { Sidebar } from "@/components/layouts/Sidebar";
import { TopNav } from "@/components/layouts/TopNav";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuditWorkspace } from "@/hooks/useAuditWorkspace";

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

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {ws.healthError && !ws.health && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)]"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Backend API unreachable on port 8000 — start FastAPI server and retry ({ws.healthError}).
                </span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void ws.retryConnection()}>
                Retry Connection
              </Button>
            </div>
          )}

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
            <>
              <DeadlineAlertBanner
                discrepancies={ws.activeAudit.discrepancies}
                orders={ws.activeAudit.orders}
                onFilterUrgent={() => ws.setTableFilter("URGENT")}
                onOpenClaim={(orderId, discId) => ws.openOrderCopilot(orderId, discId)}
              />

              <KpiGrid
                audit={ws.activeAudit.audit}
                discrepancies={ws.activeAudit.discrepancies}
              />

              {ws.activeAudit.audit.overcharged_orders === 0 && (
                <Card className="p-4 border-[var(--status-success-border)] bg-[var(--status-success-bg)] flex items-center gap-3 text-xs text-[var(--status-success)] font-semibold">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>
                    Great news! All {ws.activeAudit.audit.total_orders} orders match Flipkart&apos;s
                    rate card within tolerance.
                  </span>
                </Card>
              )}

              <Card className="overflow-hidden">
                <FilterBar
                  auditId={ws.activeAudit.audit.audit_id}
                  activeFilter={ws.tableFilter}
                  onChangeFilter={ws.setTableFilter}
                  searchQuery={ws.searchQuery}
                  onChangeSearch={ws.setSearchQuery}
                  joinedOrders={ws.joinedOrders}
                  actionableCount={
                    ws.activeAudit.discrepancies.filter((d) => d.urgency_level !== "EXPIRED").length
                  }
                />
                <DiscrepancyTable
                  entries={ws.joinedOrders}
                  activeFilter={ws.tableFilter}
                  searchQuery={ws.searchQuery}
                  selectedOrderId={ws.selectedOrderId}
                  onResetFilters={() => {
                    ws.setTableFilter("ALL");
                    ws.setSearchQuery("");
                    if (ws.activeView === "filed") ws.setActiveView("overview");
                  }}
                  onInspectOrder={(orderId, discId) => ws.openOrderCopilot(orderId, discId)}
                />
              </Card>
            </>
          )}
        </main>
      </div>

      <DraftDrawer
        entry={ws.selectedEntry}
        selectedDiscrepancyId={ws.selectedDiscrepancyId}
        draftsById={ws.draftsById}
        isLoadingDraft={ws.isLoadingDraft}
        draftError={ws.draftError}
        isUpdatingStatus={ws.isUpdatingStatus}
        lang={ws.lang}
        onChangeLang={ws.setLang}
        onSelectDiscrepancy={ws.selectDiscrepancy}
        onLoadDraft={ws.loadDraft}
        onUpdateDiscrepancy={ws.updateDiscrepancy}
        onClose={ws.closeCopilot}
        onShowToast={ws.showToast}
      />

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
