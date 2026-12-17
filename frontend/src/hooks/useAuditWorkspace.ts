"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import {
  ApiClientError,
  generateOrGetDraft,
  getAuditDetail,
  getHealth,
  listAudits,
  patchDiscrepancyStatus,
  runSampleAudit,
  uploadAudit,
} from "@/services/apiClient";
import type {
  AuditDetailResponse,
  AuditSummary,
  DiscrepancyItem,
  DiscrepancyStatusPatchRequest,
  DraftGenerationResponse,
  HealthResponse,
  OrderWithDiscrepancies,
  SellerTier,
} from "@/types/audit";

export type WorkspaceView = "overview" | "upload" | "filed";
export type TableFilter =
  | "ALL"
  | "OVERCHARGED"
  | "URGENT"
  | "VOLUMETRIC"
  | "NEEDS_WEIGHT"
  | "FILED";
export type ExplanationLang = "hinglish" | "english";
export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "src_theme";
const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

function getThemeSnapshot(): ThemeMode {
  return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

export function useAuditWorkspace() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const [lang, setLang] = useState<ExplanationLang>("hinglish");
  const [activeView, setActiveView] = useState<WorkspaceView>("upload");
  const [tableFilter, setTableFilter] = useState<TableFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string>("");

  const [recentAudits, setRecentAudits] = useState<AuditSummary[]>([]);
  const [activeAudit, setActiveAudit] = useState<AuditDetailResponse | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedDiscrepancyId, setSelectedDiscrepancyId] = useState<string | null>(null);

  const [draftsById, setDraftsById] = useState<Record<string, DraftGenerationResponse>>({});
  const [isLoadingDraft, setIsLoadingDraft] = useState<boolean>(false);
  const [draftError, setDraftError] = useState<string>("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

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

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = getThemeSnapshot() === "light" ? "dark" : "light";
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    for (const listener of themeListeners) {
      listener();
    }
  }, []);

  const refreshHistory = useCallback(async (): Promise<AuditSummary[]> => {
    const listRes = await listAudits();
    setRecentAudits(listRes.audits);
    return listRes.audits;
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [healthRes, listRes] = await Promise.all([getHealth(), listAudits()]);
        if (!mounted) return;
        setHealth(healthRes);
        setHealthError("");
        setRecentAudits(listRes.audits);

        if (listRes.audits.length > 0) {
          const detail = await getAuditDetail(listRes.audits[0].audit_id);
          if (!mounted) return;
          setActiveAudit(detail);
          setActiveView("overview");
        } else {
          setActiveView("upload");
        }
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
  }, []);

  const resetTableSelection = useCallback(() => {
    setSelectedOrderId(null);
    setSelectedDiscrepancyId(null);
    setDraftsById({});
    setDraftError("");
    setSearchQuery("");
    setTableFilter("ALL");
  }, []);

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

  const joinedOrders = useMemo<OrderWithDiscrepancies[]>(() => {
    if (!activeAudit) return [];
    const discByOrder = new Map<string, DiscrepancyItem[]>();
    for (const disc of activeAudit.discrepancies) {
      const existing = discByOrder.get(disc.reconciliation_id) ?? [];
      existing.push(disc);
      discByOrder.set(disc.reconciliation_id, existing);
    }
    return activeAudit.orders.map((order) => ({
      order,
      discrepancies: discByOrder.get(order.id) ?? [],
    }));
  }, [activeAudit]);

  const loadDraft = useCallback(
    async (discrepancyId: string, regenerate = false) => {
      if (!regenerate && draftsById[discrepancyId]) return;
      setIsLoadingDraft(true);
      setDraftError("");
      try {
        const resp = await generateOrGetDraft(discrepancyId, regenerate);
        setDraftsById((prev) => ({ ...prev, [discrepancyId]: resp }));
        if (regenerate) {
          showToast("Regenerated complaint draft");
        }
      } catch (err: unknown) {
        setDraftError(
          err instanceof Error ? err.message : "Could not generate policy draft."
        );
      } finally {
        setIsLoadingDraft(false);
      }
    },
    [draftsById, showToast]
  );

  const selectDiscrepancy = useCallback(
    (discrepancyId: string) => {
      setSelectedDiscrepancyId(discrepancyId);
      setDraftError("");
      void loadDraft(discrepancyId, false);
    },
    [loadDraft]
  );

  const updateDiscrepancy = useCallback(
    async (discrepancyId: string, patch: DiscrepancyStatusPatchRequest) => {
      setIsUpdatingStatus(true);
      try {
        const updated = await patchDiscrepancyStatus(discrepancyId, patch);
        setActiveAudit((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            discrepancies: prev.discrepancies.map((d) =>
              d.discrepancy_id === discrepancyId ? updated : d
            ),
          };
        });
        setDraftsById((prev) => {
          const existing = prev[discrepancyId];
          if (!existing) return prev;
          return { ...prev, [discrepancyId]: { ...existing, discrepancy: updated } };
        });
        if (patch.status) {
          showToast(`Updated ${updated.order_item_id} status to ${updated.status}`);
        } else {
          showToast("Evidence checklist saved");
        }
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : "Could not save status. Retry.");
      } finally {
        setIsUpdatingStatus(false);
      }
    },
    [showToast]
  );

  const openOrderCopilot = useCallback(
    (orderId: string, discrepancyId?: string) => {
      setSelectedOrderId(orderId);
      setDraftError("");
      const match = joinedOrders.find((item) => item.order.id === orderId);
      const targetId = discrepancyId ?? match?.discrepancies[0]?.discrepancy_id ?? null;
      setSelectedDiscrepancyId(targetId);
      if (targetId) {
        void loadDraft(targetId, false);
      }
    },
    [joinedOrders, loadDraft]
  );

  const closeCopilot = useCallback(() => {
    setSelectedOrderId(null);
    setSelectedDiscrepancyId(null);
    setDraftError("");
  }, []);

  const selectedEntry = useMemo<OrderWithDiscrepancies | null>(() => {
    if (!selectedOrderId) return null;
    return joinedOrders.find((item) => item.order.id === selectedOrderId) ?? null;
  }, [joinedOrders, selectedOrderId]);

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
    selectedOrderId,
    selectedDiscrepancyId,
    selectDiscrepancy,
    draftsById,
    isLoadingDraft,
    draftError,
    isUpdatingStatus,
    loadDraft,
    updateDiscrepancy,
    openOrderCopilot,
    closeCopilot,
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
  };
}
