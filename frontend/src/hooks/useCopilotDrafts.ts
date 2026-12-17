"use client";

import { useCallback, useState, type Dispatch, type SetStateAction } from "react";

import { generateOrGetDraft, patchDiscrepancyStatus } from "@/services/apiClient";
import type {
  AuditDetailResponse,
  DiscrepancyStatusPatchRequest,
  DraftGenerationResponse,
} from "@/types/audit";

interface UseCopilotDraftsParams {
  setActiveAudit: Dispatch<SetStateAction<AuditDetailResponse | null>>;
  showToast: (message: string) => void;
}

export function useCopilotDrafts({ setActiveAudit, showToast }: UseCopilotDraftsParams) {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedDiscrepancyId, setSelectedDiscrepancyId] = useState<string | null>(null);
  const [draftsById, setDraftsById] = useState<Record<string, DraftGenerationResponse>>({});
  const [isLoadingDraft, setIsLoadingDraft] = useState<boolean>(false);
  const [draftError, setDraftError] = useState<string>("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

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
        setDraftError(err instanceof Error ? err.message : "Could not generate policy draft.");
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
        showToast(
          patch.status
            ? `Updated ${updated.order_item_id} status to ${updated.status}`
            : "Evidence checklist saved"
        );
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : "Could not save status. Retry.");
      } finally {
        setIsUpdatingStatus(false);
      }
    },
    [setActiveAudit, showToast]
  );

  const resetDraftSelection = useCallback(() => {
    setSelectedOrderId(null);
    setSelectedDiscrepancyId(null);
    setDraftsById({});
    setDraftError("");
  }, []);

  const closeCopilot = useCallback(() => {
    setSelectedOrderId(null);
    setSelectedDiscrepancyId(null);
    setDraftError("");
  }, []);

  return {
    selectedOrderId,
    setSelectedOrderId,
    selectedDiscrepancyId,
    setSelectedDiscrepancyId,
    draftsById,
    isLoadingDraft,
    draftError,
    setDraftError,
    isUpdatingStatus,
    loadDraft,
    selectDiscrepancy,
    updateDiscrepancy,
    resetDraftSelection,
    closeCopilot,
  };
}
