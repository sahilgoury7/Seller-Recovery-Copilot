"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

import type {
  AuditDetailResponse,
  DiscrepancyItem,
  OrderWithDiscrepancies,
} from "@/types/audit";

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

export function useWorkspaceTheme(): { theme: ThemeMode; toggleTheme: () => void } {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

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

  return { theme, toggleTheme };
}

export function joinOrdersWithDiscrepancies(
  audit: AuditDetailResponse | null
): OrderWithDiscrepancies[] {
  if (!audit) return [];
  const discByOrder = new Map<string, DiscrepancyItem[]>();
  for (const disc of audit.discrepancies) {
    const existing = discByOrder.get(disc.reconciliation_id) ?? [];
    existing.push(disc);
    discByOrder.set(disc.reconciliation_id, existing);
  }
  return audit.orders.map((order) => ({
    order,
    discrepancies: discByOrder.get(order.id) ?? [],
  }));
}
