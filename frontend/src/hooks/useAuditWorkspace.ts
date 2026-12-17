"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCopilotDrafts } from "@/hooks/useCopilotDrafts";
import {
  joinOrdersWithDiscrepancies,
  useWorkspaceTheme,
  type ThemeMode,
} from "@/hooks/useWorkspaceTheme";
import {
  ApiClientError,
  getAuditDetail,
  getHealth,
  listAudits,
  runSampleAudit,
  uploadAudit,
} from "@/services/apiClient";
import type {
  AuditDetailResponse,
  AuditSummary,
  HealthResponse,
  OrderWithDiscrepancies,
  SellerTier,
} from "@/types/audit";

export type { ThemeMode };
export type WorkspaceView = "overview" | "upload" | "filed";
export type TableFilter =
  | "ALL"
  | "OVERCHARGED"
  | "URGENT"
  | "VOLUMETRIC"
  | "NEEDS_WEIGHT"
  | "FILED";
export type ExplanationLang = "hinglish" | "english";

export function useAuditWorkspace() {
  const { theme, toggleTheme } = useWorkspaceTheme();
  const [lang, setLang] = useState<ExplanationLang>("hinglish");
  const [activeView, setActiveView] = useState<WorkspaceView>("upload");
  const [tableFilter, setTableFilter] = useState<TableFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string>("");

  const [recentAudits, setRecentAudits] = useState<AuditSummary[]>([]);
  const [activeAudit, setActiveAudit] = useState<AuditDetailResponse | null>(null);

  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(false);
  const [auditError, setAuditError] = useState<string>("");
  const [missingColumns, setMissingColumns] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string>("");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(""), 2800);
  }, []);

  const copilot = useCopilotDrafts({ setActiveAudit, showToast });
  const {
    resetDraftSelection,
    setSelectedOrderId,
    setSelectedDiscrepancyId,
    setDraftError,
    loadDraft: loadCopilotDraft,
    selectedOrderId: copilotOrderId,
  } = copilot;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const refreshHistory = useCallback(async (): Promise<AuditSummary[]> => {
    const listRes = await listAudits();
    setRecentAudits(listRes.audits);
    return listRes.audits;
  }, []);

  const syncWorkspaceState = useCallback(async (isMounted?: () => boolean) => {
    const [healthRes, listRes] = await Promise.all([getHealth(), listAudits()]);
    if (isMounted && !isMounted()) return;
    setHealth(healthRes);
    setHealthError("");
    setRecentAudits(listRes.audits);
    if (listRes.audits.length > 0) {
      const detail = await getAuditDetail(listRes.audits[0].audit_id);
      if (isMounted && !isMounted()) return;
      setActiveAudit(detail);
      setActiveView("overview");
    } else {
      setActiveView("upload");
    }
  }, []);

  const retryConnection = useCallback(async () => {
    setIsInitializing(true);
    try {
      await syncWorkspaceState();
    } catch (err: unknown) {
      setHealthError(
        err instanceof Error ? err.message : "Backend API unreachable on port 8000."
      );
    } finally {
      setIsInitializing(false);
    }
  }, [syncWorkspaceState]);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        await syncWorkspaceState(() => mounted);
      } catch (err: unknown) {
        if (!mounted) return;
        setHealthError(
          err instanceof Error ? err.message : "Backend API unreachable on port 8000."
        );
      } finally {
        if (mounted) setIsInitializing(false);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [syncWorkspaceState]);

  const resetTableSelection = useCallback(() => {
    resetDraftSelection();
    setSearchQuery("");
    setTableFilter("ALL");
  }, [resetDraftSelection]);

  const loadDemoStore = useCallback(
    async (sellerTier: SellerTier = "bronze", referenceDate?: string) => {
      setIsLoadingAudit(true);
      setAuditError("");
      setMissingColumns([]);
      try {
        const detail = await runSampleAudit(sellerTier, referenceDate);
        setActiveAudit(detail);
        resetTableSelection();
        setActiveView("overview");
        await refreshHistory();
        showToast("Flipkart Demo Store audited (12 orders)");
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setAuditError(err.message);
          setMissingColumns(err.missingColumns);
        } else {
          setAuditError(err instanceof Error ? err.message : "Failed to run demo audit.");
        }
      } finally {
        setIsLoadingAudit(false);
      }
    },
    [refreshHistory, resetTableSelection, showToast]
  );

  const submitUpload = useCallback(
    async (params: {
      settlementFile: File;
      skuCatalogFile?: File | null;
      sellerTier: SellerTier;
      referenceDate?: string;
    }) => {
      setIsLoadingAudit(true);
      setAuditError("");
      setMissingColumns([]);
      try {
        const detail = await uploadAudit(params);
        setActiveAudit(detail);
        resetTableSelection();
        setActiveView("overview");
        await refreshHistory();
        showToast(`Audit completed for ${params.settlementFile.name}`);
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setAuditError(err.message);
          setMissingColumns(err.missingColumns);
        } else {
          setAuditError(err instanceof Error ? err.message : "Upload audit failed.");
        }
      } finally {
        setIsLoadingAudit(false);
      }
    },
    [refreshHistory, resetTableSelection, showToast]
  );

  const selectSavedAudit = useCallback(
    async (auditId: string) => {
      setIsLoadingAudit(true);
      setAuditError("");
      setMissingColumns([]);
      try {
        const detail = await getAuditDetail(auditId);
        setActiveAudit(detail);
        resetTableSelection();
        setActiveView("overview");
        showToast(`Loaded audit: ${detail.audit.filename}`);
      } catch (err: unknown) {
        setAuditError(err instanceof Error ? err.message : "Could not load selected audit.");
      } finally {
        setIsLoadingAudit(false);
      }
    },
    [resetTableSelection, showToast]
  );

  const handleSelectView = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    if (view === "filed") {
      setTableFilter("FILED");
    } else if (view === "overview") {
      setTableFilter((prev) => (prev === "FILED" ? "ALL" : prev));
    }
  }, []);

  const joinedOrders = useMemo<OrderWithDiscrepancies[]>(
    () => joinOrdersWithDiscrepancies(activeAudit),
    [activeAudit]
  );

  const openOrderCopilot = useCallback(
    (orderId: string, discrepancyId?: string) => {
      setSelectedOrderId(orderId);
      setDraftError("");
      const match = joinedOrders.find((item) => item.order.id === orderId);
      const targetId = discrepancyId ?? match?.discrepancies[0]?.discrepancy_id ?? null;
      setSelectedDiscrepancyId(targetId);
      if (targetId) {
        void loadCopilotDraft(targetId, false);
      }
    },
    [joinedOrders, loadCopilotDraft, setDraftError, setSelectedDiscrepancyId, setSelectedOrderId]
  );

  const selectedEntry = useMemo<OrderWithDiscrepancies | null>(() => {
    if (!copilotOrderId) return null;
    return joinedOrders.find((item) => item.order.id === copilotOrderId) ?? null;
  }, [copilotOrderId, joinedOrders]);

  const filedCount = useMemo(() => {
    if (!activeAudit) return 0;
    return activeAudit.discrepancies.filter((d) => d.status === "FILED").length;
  }, [activeAudit]);

  return {
    theme,
    toggleTheme,
    lang,
    setLang,
    activeView,
    setActiveView: handleSelectView,
    tableFilter,
    setTableFilter,
    searchQuery,
    setSearchQuery,
    health,
    healthError,
    recentAudits,
    activeAudit,
    joinedOrders,
    selectedEntry,
    selectedOrderId: copilot.selectedOrderId,
    selectedDiscrepancyId: copilot.selectedDiscrepancyId,
    selectDiscrepancy: copilot.selectDiscrepancy,
    draftsById: copilot.draftsById,
    isLoadingDraft: copilot.isLoadingDraft,
    draftError: copilot.draftError,
    isUpdatingStatus: copilot.isUpdatingStatus,
    loadDraft: copilot.loadDraft,
    updateDiscrepancy: copilot.updateDiscrepancy,
    openOrderCopilot,
    closeCopilot: copilot.closeCopilot,
    filedCount,
    isInitializing,
    isLoadingAudit,
    auditError,
    missingColumns,
    toastMessage,
    showToast,
    loadDemoStore,
    submitUpload,
    selectSavedAudit,
    retryConnection,
  };
}
