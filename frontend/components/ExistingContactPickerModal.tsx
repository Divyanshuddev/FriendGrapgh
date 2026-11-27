"use client";

import React, { useEffect, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Person, PersonListResponse } from "@/types";
import { Avatar } from "./Avatar";

interface ExistingContactPickerModalProps {
  open: boolean;
  onClose: () => void;
  existingPersonIdsInNetwork: Set<string>;
  onAddPersonToNetwork: (person: Person) => void;
}

export function ExistingContactPickerModal({
  open,
  onClose,
  existingPersonIdsInNetwork,
  onAddPersonToNetwork,
}: ExistingContactPickerModalProps) {
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void (async () => {
      try {
        const res = await apiFetch<PersonListResponse>(
          `/api/people?limit=100${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`
        );
        if (active) setPeople(res.items);
      } catch {
        if (active) setPeople([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, search]);

  if (!open) return null;

  const available = people.filter((p) => !existingPersonIdsInNetwork.has(p.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-main)]">
              Add Existing Contact to Network
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Reuse contacts across multiple networks without duplicating records
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-[var(--border)] flex items-center gap-2">
          <Search className="w-4 h-4 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter your contacts..."
            className="flex-1 bg-transparent text-xs text-[var(--text-main)] focus:outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {loading && <p className="text-xs text-center text-[var(--text-muted)] py-6">Loading...</p>}
          {!loading && available.length === 0 && (
            <p className="text-xs text-center text-[var(--text-muted)] py-6">
              All matching contacts are already on this canvas.
            </p>
          )}
          {available.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onAddPersonToNetwork(p);
                onClose();
              }}
              className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--bg-muted)] text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={p.name} photoUrl={p.photo_url} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-main)] truncate">{p.name}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {p.relationship_category || p.location || p.email || "Contact"}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--secondary)] text-[var(--primary)] text-[11px] font-medium">
                <Plus className="w-3 h-3" /> Add
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
