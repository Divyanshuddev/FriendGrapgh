"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  LayoutGrid,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  Redo2,
  Save,
  Search,
  SlidersHorizontal,
  Sun,
  Undo2,
  UserCheck,
  AlertCircle,
} from "lucide-react";
import type { Network, NetworkSettings, NodeShape } from "@/types";
import type { SaveStatus } from "@/store/useAppStore";
import { useAuthStore } from "@/store/useAuthStore";
import { NetworkSelector } from "./NetworkSelector";

interface GraphToolbarProps {
  network: Network | null;
  saveStatus: SaveStatus;
  canUndo: boolean;
  canRedo: boolean;
  isFullscreen: boolean;
  settings: NetworkSettings;
  onSelectNetwork: (id: string) => void;
  onAddPerson: () => void;
  onAddExisting: () => void;
  onConnect: () => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAutoLayout: (algo: "hierarchical" | "radial" | "grid") => void;
  onOpenSearch: () => void;
  onOpenImportExport: () => void;
  onToggleFullscreen: () => void;
  onUpdateSettings: (patch: Partial<NetworkSettings>) => void;
}

export function GraphToolbar({
  network,
  saveStatus,
  canUndo,
  canRedo,
  isFullscreen,
  settings,
  onSelectNetwork,
  onAddPerson,
  onAddExisting,
  onConnect,
  onSave,
  onUndo,
  onRedo,
  onAutoLayout,
  onOpenSearch,
  onOpenImportExport,
  onToggleFullscreen,
  onUpdateSettings,
}: GraphToolbarProps) {
  const { theme, setTheme } = useAuthStore();
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  return (
    <header className="h-14 px-3 sm:px-4 bg-[var(--bg-surface)] border-b border-[var(--border)] flex items-center justify-between gap-2 z-30 shrink-0">
      {/* Left group */}
      <div className="flex items-center gap-2 min-w-0">
        <Link
          href="/dashboard"
          title="Back to Dashboard"
          className="p-2 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <NetworkSelector activeNetwork={network} onSelectNetwork={onSelectNetwork} />

        {/* Save status indicator */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-main)] border border-[var(--border)] text-[11px] font-medium">
          {saveStatus === "saving" && (
            <>
              <Loader2 className="w-3 h-3 animate-spin text-[var(--primary)]" />
              <span className="text-[var(--text-muted)]">Saving...</span>
            </>
          )}
          {saveStatus === "saved" && (
            <>
              <CheckCircle2 className="w-3 h-3 text-[var(--success)]" />
              <span className="text-[var(--success)]">Saved</span>
            </>
          )}
          {saveStatus === "failed" && (
            <>
              <AlertCircle className="w-3 h-3 text-[var(--danger)]" />
              <span className="text-[var(--danger)]">Save failed</span>
            </>
          )}
          {saveStatus === "idle" && (
            <span className="text-[var(--text-muted)]">Synced</span>
          )}
        </div>
      </div>

      {/* Center primary actions */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onAddPerson}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold shadow-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Add Person</span>
        </button>
        <button
          onClick={onAddExisting}
          title="Add existing contact from directory"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-medium text-[var(--text-main)]"
        >
          <UserCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
          <span className="hidden xl:inline">Add Existing</span>
        </button>
        <button
          onClick={onConnect}
          title="Connect two people"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-medium text-[var(--text-main)]"
        >
          <Link2 className="w-3.5 h-3.5 text-[var(--primary)]" />
          <span className="hidden md:inline">Connect</span>
        </button>
      </div>

      {/* Right tools */}
      <div className="flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl/Cmd + Z)"
          className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)] disabled:opacity-35"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl/Cmd + Shift + Z)"
          className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)] disabled:opacity-35"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        {/* Auto-layout dropdown */}
        <div className="relative">
          <button
            onClick={() => setLayoutOpen((o) => !o)}
            title="Auto-Layout"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden lg:inline">Auto-Layout</span>
          </button>
          {layoutOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setLayoutOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-44 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl shadow-xl z-40 p-1.5 space-y-0.5 text-xs">
                {[
                  { id: "hierarchical", label: "Hierarchical Tree" },
                  { id: "radial", label: "Radial Hub" },
                  { id: "grid", label: "Clean Grid" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      onAutoLayout(opt.id as "hierarchical" | "radial" | "grid");
                      setLayoutOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--bg-muted)] text-[var(--text-main)] font-medium"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Appearance settings */}
        <div className="relative">
          <button
            onClick={() => setAppearanceOpen((o) => !o)}
            title="Canvas Appearance Settings"
            className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          {appearanceOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setAppearanceOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-64 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-xl z-40 p-4 space-y-3 text-xs">
                <p className="font-semibold text-[var(--text-main)]">Canvas Appearance</p>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[var(--text-muted)]">Snap to Grid</span>
                  <input
                    type="checkbox"
                    checked={settings.snapToGrid !== false}
                    onChange={(e) => onUpdateSettings({ snapToGrid: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[var(--text-muted)]">Show Mini-Map</span>
                  <input
                    type="checkbox"
                    checked={settings.showMinimap !== false}
                    onChange={(e) => onUpdateSettings({ showMinimap: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                </label>
                <div>
                  <span className="block text-[var(--text-muted)] mb-1">Grid Pattern</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(["dots", "lines", "cross"] as const).map((bg) => (
                      <button
                        key={bg}
                        onClick={() => onUpdateSettings({ backgroundVariant: bg })}
                        className={`py-1 rounded-md border capitalize ${
                          (settings.backgroundVariant || "dots") === bg
                            ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] font-semibold"
                            : "border-[var(--border)] text-[var(--text-muted)]"
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-[var(--text-muted)] mb-1">Default Node Shape</span>
                  <select
                    value={settings.defaultNodeShape || "rounded"}
                    onChange={(e) =>
                      onUpdateSettings({ defaultNodeShape: e.target.value as NodeShape })
                    }
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-[var(--text-main)]"
                  >
                    <option value="rounded">Rounded Card</option>
                    <option value="profile">Profile Card</option>
                    <option value="compact">Compact Pill</option>
                    <option value="circle">Circle Avatar</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </div>

        <button
          onClick={onOpenSearch}
          title="Search Network (Ctrl/Cmd + F)"
          className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenImportExport}
          title="Import & Export"
          className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
        >
          <Download className="w-4 h-4" />
        </button>

        <button
          onClick={onSave}
          title="Save Graph (Ctrl/Cmd + S)"
          className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--primary)]"
        >
          <Save className="w-4 h-4" />
        </button>

        <button
          onClick={onToggleFullscreen}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          className="hidden sm:inline-flex p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          onClick={() => void setTheme(theme === "dark" ? "light" : "dark")}
          title="Toggle Theme"
          className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
