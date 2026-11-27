"use client";

import React, { useState } from "react";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import type { Network } from "@/types";

interface NetworkSelectorProps {
  activeNetwork: Network | null;
  onSelectNetwork: (networkId: string) => void;
}

export function NetworkSelector({
  activeNetwork,
  onSelectNetwork,
}: NetworkSelectorProps) {
  const { networks, createNetwork, deleteNetwork } = useAppStore();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const created = await createNetwork(newName.trim(), newDesc.trim());
      setNewName("");
      setNewDesc("");
      setCreating(false);
      setOpen(false);
      onSelectNetwork(created.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] hover:border-[var(--primary)] text-sm font-semibold text-[var(--text-main)] transition-colors"
      >
        <span className="max-w-[160px] truncate">
          {activeNetwork?.name || "Select Network"}
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute left-0 mt-2 w-72 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-xl z-40 overflow-hidden">
            <div className="p-2 max-h-64 overflow-y-auto space-y-1">
              {networks.map((net) => {
                const isSelected = net.id === activeNetwork?.id;
                return (
                  <div
                    key={net.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[var(--secondary)] text-[var(--primary)] font-semibold"
                        : "hover:bg-[var(--bg-muted)] text-[var(--text-main)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNetwork(net.id);
                        setOpen(false);
                      }}
                      className="flex-1 text-left flex items-center gap-2 min-w-0"
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <div className="min-w-0">
                        <p className="truncate">{net.name}</p>
                        <p className="text-[10px] text-[var(--text-muted)] font-normal">
                          {net.node_count} people · {net.connection_count} links
                        </p>
                      </div>
                    </button>
                    {networks.length > 1 && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (confirm(`Delete network "${net.name}"? Contacts stay in All Friends.`)) {
                            await deleteNetwork(net.id);
                          }
                        }}
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                        title="Delete network"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[var(--border)] p-2.5 bg-[var(--bg-main)]">
              {!creating ? (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium text-[var(--primary)] hover:bg-[var(--secondary)] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Create New Network
                </button>
              ) : (
                <form onSubmit={handleCreate} className="space-y-2">
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Network name (e.g. College Friends)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)]"
                  />
                  <input
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Short description (optional)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)]"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCreating(false)}
                      className="px-2.5 py-1 rounded-md text-xs text-[var(--text-muted)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-1 rounded-md bg-[var(--primary)] text-white text-xs font-medium"
                    >
                      {busy ? "..." : "Create"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
