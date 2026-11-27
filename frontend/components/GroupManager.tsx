"use client";

import React, { useState } from "react";
import { FolderPlus, Trash2, Users, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import type { Group, Person } from "@/types";
import { Avatar } from "./Avatar";

const GROUP_COLORS = [
  "#635BDB",
  "#0EA5E9",
  "#8B5CF6",
  "#28A879",
  "#EC4899",
  "#F59E0B",
  "#0D9488",
  "#64748B",
];

interface GroupManagerProps {
  people: Person[];
  onOpenGroupOnCanvas?: (groupId: string) => void;
  onMembersChanged?: () => void;
}

export function GroupManager({
  people,
  onOpenGroupOnCanvas,
  onMembersChanged,
}: GroupManagerProps) {
  const { groups, fetchGroups } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#635BDB");
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<Group>("/api/groups", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          color,
          icon: "Users",
        }),
      });
      await fetchGroups();
      setName("");
      setDescription("");
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (group: Group) => {
    if (!confirm(`Delete group "${group.name}"? People in this group will not be deleted.`)) return;
    await apiFetch<void>(`/api/groups/${group.id}`, { method: "DELETE" });
    await fetchGroups();
    onMembersChanged?.();
  };

  const openManageMembers = (group: Group) => {
    setEditingGroup(group);
    setSelectedMembers(group.member_ids || []);
  };

  const saveMembers = async () => {
    if (!editingGroup) return;
    setBusy(true);
    try {
      await apiFetch<Group>(`/api/groups/${editingGroup.id}/members`, {
        method: "PUT",
        body: JSON.stringify({ person_ids: selectedMembers }),
      });
      await fetchGroups();
      setEditingGroup(null);
      onMembersChanged?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-main)]">Relationship Groups</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Organize people into overlapping circles like College Friends, Family, or Business Network.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((s) => !s)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-medium shadow-xs"
        >
          <FolderPlus className="w-4 h-4" /> New Custom Group
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-4 shadow-sm"
        >
          {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Group Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Weekend Trekkers"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Description
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Who belongs here?"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm text-[var(--text-main)]"
              />
            </div>
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">Color:</span>
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full ${
                    color === c ? "ring-2 ring-offset-2 ring-[var(--primary)] scale-110" : ""
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs font-medium"
              >
                {busy ? "Creating..." : "Create Group"}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {groups.map((g) => (
          <div
            key={g.id}
            className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] flex flex-col justify-between gap-4 hover:border-[var(--primary)] transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ backgroundColor: `${g.color}20`, color: g.color }}
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                  >
                    <Users className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-sm text-[var(--text-main)]">{g.name}</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {g.member_count} {g.member_count === 1 ? "member" : "members"}
                    </p>
                  </div>
                </div>
                {!g.is_default && (
                  <button
                    onClick={() => handleDelete(g)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                    title="Delete group"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {g.description && (
                <p className="mt-2.5 text-xs text-[var(--text-muted)]">{g.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
              <button
                onClick={() => openManageMembers(g)}
                className="flex-1 py-1.5 px-3 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
              >
                Manage Members
              </button>
              {onOpenGroupOnCanvas && (
                <button
                  onClick={() => onOpenGroupOnCanvas(g.id)}
                  className="py-1.5 px-3 rounded-lg bg-[var(--secondary)] text-[var(--primary)] text-xs font-medium hover:bg-[var(--primary)] hover:text-white transition-colors"
                >
                  Highlight on Canvas
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Manage Members Modal */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-sm text-[var(--text-main)]">
                  Members of {editingGroup.name}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Contacts can belong to multiple groups
                </p>
              </div>
              <button
                onClick={() => setEditingGroup(null)}
                className="p-1 rounded-lg text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {people.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-6">
                  Add people to your contacts first to assign them to groups.
                </p>
              ) : (
                people.map((p) => {
                  const checked = selectedMembers.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center justify-between p-2 rounded-xl hover:bg-[var(--bg-muted)] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.name} photoUrl={p.photo_url} size="sm" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-main)]">{p.name}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {p.relationship_category || p.location || "Contact"}
                          </p>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedMembers((prev) =>
                            checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                          )
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                    </label>
                  );
                })
              )}
            </div>
            <div className="px-5 py-3 border-t border-[var(--border)] flex justify-end gap-2">
              <button
                onClick={() => setEditingGroup(null)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={saveMembers}
                disabled={busy}
                className="px-4 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs font-medium"
              >
                {busy ? "Saving..." : "Save Members"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
