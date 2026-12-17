"use client";

import { CheckCircle2, LayoutDashboard, Moon, ShieldAlert, Sun, UploadCloud, X } from "lucide-react";

import type { ThemeMode, WorkspaceView } from "@/hooks/useAuditWorkspace";
import { BRANDING } from "@/lib/branding";
import { cn } from "@/lib/cn";

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  hasActiveAudit: boolean;
  filedCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeView,
  onSelectView,
  hasActiveAudit,
  filedCount,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    disabled?: boolean;
  }> = [
    {
      id: "overview",
      label: "Audit Overview",
      icon: LayoutDashboard,
      disabled: !hasActiveAudit,
    },
    {
      id: "upload",
      label: "Upload & Demo",
      icon: UploadCloud,
    },
    {
      id: "filed",
      label: "Filed Claims",
      icon: CheckCircle2,
      badge: filedCount,
      disabled: !hasActiveAudit,
    },
  ];

  const handleSelect = (view: WorkspaceView, disabled?: boolean) => {
    if (disabled) return;
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-sm">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                {BRANDING.appName}
              </p>
              <p className="truncate text-xs text-[var(--text-muted)]">Flipkart Seller Hub</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Workspace Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => handleSelect(item.id, item.disabled)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                  isActive
                    ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] font-semibold"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  item.disabled && "opacity-45 cursor-not-allowed hover:bg-transparent"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="rounded-full bg-[var(--status-success-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--status-success)] border border-[var(--status-success-border)]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {theme === "light" ? (
              <Sun className="h-4 w-4 text-[var(--status-warning)]" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--brand-indigo)]" />
            )}
            <span>{theme === "light" ? "Light Mode" : "Dark Mode"}</span>
          </span>
          <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] border border-[var(--border-subtle)]">
            Switch
          </span>
        </button>
        <p className="px-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
          Advisory estimate only. Seller reviews &amp; submits manually.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0">{sidebarBody}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
