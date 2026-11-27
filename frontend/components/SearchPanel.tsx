"use client";

import React, { useEffect, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Person, SearchResults } from "@/types";
import { Avatar } from "./Avatar";

interface SearchPanelProps {
  open: boolean;
  onClose: () => void;
  onSelectPerson: (person: Person) => void;
}

export function SearchPanel({ open, onClose, onSelectPerson }: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFetch<SearchResults>(
          `/api/search?q=${encodeURIComponent(trimmed)}`
        );
        setResults(res);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/45 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
          <Search className="w-5 h-5 text-[var(--primary)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              const v = e.target.value;
              setQuery(v);
              if (!v.trim()) setResults(null);
            }}
            placeholder="Search by name, nickname, phone, email, company, location, tag..."
            className="flex-1 bg-transparent text-sm text-[var(--text-main)] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-2">
          {!query.trim() && (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">
              Type a name, city, company, tag, or phone number to jump straight to that person.
            </p>
          )}
          {loading && (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">Searching...</p>
          )}
          {!loading && results && results.people.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">
              No matching contacts found.
            </p>
          )}
          {results?.people.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onSelectPerson(p);
                onClose();
              }}
              className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-muted)] text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={p.name} photoUrl={p.photo_url} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-main)] truncate">
                    {p.name}
                    {p.nickname ? (
                      <span className="text-xs font-normal text-[var(--text-muted)] ml-1.5">
                        ({p.nickname})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate flex items-center gap-2">
                    <span>{p.relationship_category || "Contact"}</span>
                    {p.location && (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="w-3 h-3" /> {p.location}
                      </span>
                    )}
                    {p.company && <span>· {p.company}</span>}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-[var(--primary)] shrink-0">
                Focus →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
