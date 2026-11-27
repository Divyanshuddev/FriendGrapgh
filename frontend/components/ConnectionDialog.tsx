"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, GitCommitHorizontal, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Connection, Person } from "@/types";

const RELATIONSHIP_TYPES = [
  "Friend",
  "Best Friend",
  "Family",
  "Cousin",
  "Colleague",
  "Classmate",
  "Business Partner",
  "Neighbor",
  "Acquaintance",
  "Other",
];

const EDGE_COLORS = [
  "#635BDB",
  "#28A879",
  "#0EA5E9",
  "#EC4899",
  "#F59E0B",
  "#8B5CF6",
  "#64748B",
];

interface ConnectionDialogProps {
  open: boolean;
  onClose: () => void;
  networkId: string;
  people: Person[];
  sourcePersonId?: string | null;
  targetPersonId?: string | null;
  editConnection?: Connection | null;
  onSaved: (conn: Connection, mode: "created" | "updated") => void;
  onDeleted?: (connectionId: string) => void;
}

export function ConnectionDialog({
  open,
  onClose,
  networkId,
  people,
  sourcePersonId,
  targetPersonId,
  editConnection,
  onSaved,
  onDeleted,
}: ConnectionDialogProps) {
  const defaultSrc = editConnection?.source_person_id || sourcePersonId || people[0]?.id || "";
  const defaultTgt =
    editConnection?.target_person_id ||
    targetPersonId ||
    people.find((p) => p.id !== defaultSrc)?.id ||
    "";
  const initialRelIsPreset = editConnection
    ? RELATIONSHIP_TYPES.includes(editConnection.relationship_type)
    : true;

  const [srcId, setSrcId] = useState(defaultSrc);
  const [tgtId, setTgtId] = useState(defaultTgt);
  const [relType, setRelType] = useState(
    editConnection
      ? initialRelIsPreset
        ? editConnection.relationship_type
        : "Other"
      : "Friend"
  );
  const [customRel, setCustomRel] = useState(
    editConnection && !initialRelIsPreset ? editConnection.relationship_type : ""
  );
  const [description, setDescription] = useState(editConnection?.description || "");
  const [notes, setNotes] = useState(editConnection?.notes || "");
  const [color, setColor] = useState(editConnection?.color || "#635BDB");
  const [isDirected, setIsDirected] = useState(editConnection?.is_directed || false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const effectiveRel =
    relType === "Other" && customRel.trim() ? customRel.trim() : relType;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srcId || !tgtId || srcId === tgtId) {
      setError("Please select two different people to connect.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editConnection) {
        const updated = await apiFetch<Connection>(
          `/api/connections/${editConnection.id}`,
          {
            method: "PUT",
            body: JSON.stringify({
              relationship_type: effectiveRel,
              description: description.trim() || null,
              notes: notes.trim() || null,
              is_directed: isDirected,
              color,
            }),
          }
        );
        onSaved(updated, "updated");
      } else {
        const created = await apiFetch<Connection>(
          `/api/networks/${networkId}/connections`,
          {
            method: "POST",
            body: JSON.stringify({
              source_person_id: srcId,
              target_person_id: tgtId,
              relationship_type: effectiveRel,
              description: description.trim() || null,
              notes: notes.trim() || null,
              is_directed: isDirected,
              color,
            }),
          }
        );
        onSaved(created, "created");
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save connection");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editConnection) return;
    setSaving(true);
    try {
      await apiFetch<void>(`/api/connections/${editConnection.id}`, {
        method: "DELETE",
      });
      onDeleted?.(editConnection.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete connection");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-main)]">
            {editConnection ? "Edit Connection" : "Connect People"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                From Person
              </label>
              <select
                disabled={!!editConnection}
                value={srcId}
                onChange={(e) => setSrcId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)] disabled:opacity-60"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                To Person
              </label>
              <select
                disabled={!!editConnection}
                value={tgtId}
                onChange={(e) => setTgtId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)] disabled:opacity-60"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Relationship Type
            </label>
            <select
              value={relType}
              onChange={(e) => setRelType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
            >
              {RELATIONSHIP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {relType === "Other" && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Custom Relationship Label
              </label>
              <input
                value={customRel}
                onChange={(e) => setCustomRel(e.target.value)}
                placeholder="e.g. Introduced by, Mentor, Teammate"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
              />
            </div>
          )}

          {/* Directionality */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Connection Direction
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsDirected(false)}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  !isDirected
                    ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)]"
                    : "border-[var(--border)] text-[var(--text-muted)]"
                }`}
              >
                <GitCommitHorizontal className="w-4 h-4" />
                Undirected (Mutual)
              </button>
              <button
                type="button"
                onClick={() => setIsDirected(true)}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  isDirected
                    ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)]"
                    : "border-[var(--border)] text-[var(--text-muted)]"
                }`}
              >
                <ArrowRight className="w-4 h-4" />
                Directed (A → B)
              </button>
            </div>
          </div>

          {/* Color */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Line Color
            </label>
            <div className="flex gap-2">
              {EDGE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    color === c ? "scale-125 ring-2 ring-offset-2 ring-[var(--primary)]" : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Description
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Met at college hackathon 2024"
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional context or story..."
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-2">
            {editConnection ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--danger)] hover:bg-red-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--text-main)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-medium disabled:opacity-60"
              >
                {saving ? "Saving..." : editConnection ? "Update" : "Connect"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
