"use client";

import React, { useEffect, useState } from "react";
import {
  Briefcase,
  Calendar,
  Edit3,
  Globe,
  GraduationCap,
  Link2,
  Mail,
  MapPin,
  Palette,
  Phone,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type {
  Connection,
  MutualConnectionsResponse,
  NodeShape,
  NodeSize,
  NodeStyle,
  Person,
} from "@/types";
import { Avatar } from "./Avatar";

const NODE_COLORS = [
  "#635BDB",
  "#28A879",
  "#0EA5E9",
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#0D9488",
  "#334155",
];

interface PersonDetailsPanelProps {
  person: Person | null;
  networkId: string;
  nodeStyle: NodeStyle;
  connections: Connection[];
  peopleById: Record<string, Person>;
  onClose: () => void;
  onEdit: (person: Person) => void;
  onConnect: (person: Person) => void;
  onToggleFavorite: (person: Person) => void;
  onDelete: (person: Person) => void;
  onSelectPerson: (personId: string) => void;
  onUpdateNodeStyle: (personId: string, style: NodeStyle) => void;
  onEditConnection: (conn: Connection) => void;
}

export function PersonDetailsPanel({
  person,
  networkId,
  nodeStyle,
  connections,
  peopleById,
  onClose,
  onEdit,
  onConnect,
  onToggleFavorite,
  onDelete,
  onSelectPerson,
  onUpdateNodeStyle,
  onEditConnection,
}: PersonDetailsPanelProps) {
  const [tab, setTab] = useState<"details" | "connections" | "style">("details");
  const [mutualData, setMutualData] = useState<MutualConnectionsResponse | null>(null);
  const personId = person?.id ?? null;

  useEffect(() => {
    if (!personId || !networkId) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch<MutualConnectionsResponse>(
          `/api/networks/${networkId}/mutual-connections?person_id=${personId}`
        );
        if (!cancelled) setMutualData(res);
      } catch {
        if (!cancelled) setMutualData(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [personId, networkId, connections.length]);

  const activeMutualData = mutualData?.person_id === personId ? mutualData : null;

  if (!person) return null;

  const directLinks = connections.filter(
    (c) => c.source_person_id === person.id || c.target_person_id === person.id
  );

  return (
    <aside className="w-full sm:w-96 bg-[var(--bg-surface)] border-l border-[var(--border)] h-full flex flex-col shadow-xl z-20 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar
            name={person.name}
            photoUrl={person.photo_url}
            size="lg"
            accentColor={nodeStyle.color}
          />
          <div className="min-w-0">
            <h3 className="font-semibold text-base text-[var(--text-main)] truncate">
              {person.name}
            </h3>
            {person.nickname && (
              <p className="text-xs text-[var(--text-muted)]">“{person.nickname}”</p>
            )}
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--secondary)] text-[var(--primary)]">
              {person.relationship_category || "Contact"}
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Action bar */}
      <div className="px-4 py-2.5 border-b border-[var(--border)] flex items-center gap-1.5 bg-[var(--bg-main)]">
        <button
          onClick={() => onEdit(person)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
        >
          <Edit3 className="w-3.5 h-3.5" /> Edit
        </button>
        <button
          onClick={() => onConnect(person)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[var(--primary)] text-white text-xs font-medium hover:bg-[var(--primary-hover)]"
        >
          <Link2 className="w-3.5 h-3.5" /> Connect
        </button>
        <button
          onClick={() => onToggleFavorite(person)}
          title={person.is_favorite ? "Remove favorite" : "Mark favorite"}
          className={`p-1.5 rounded-lg border transition-colors ${
            person.is_favorite
              ? "bg-amber-500/15 border-amber-500/40 text-amber-500"
              : "bg-[var(--bg-surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-amber-500"
          }`}
        >
          <Star className={`w-4 h-4 ${person.is_favorite ? "fill-amber-500" : ""}`} />
        </button>
        <button
          onClick={() => onDelete(person)}
          title="Delete person"
          className="p-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--danger)] hover:border-red-500/30"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="px-4 pt-2 border-b border-[var(--border)] flex gap-4 text-xs font-medium">
        {[
          { id: "details", label: "Profile" },
          { id: "connections", label: `Connections (${directLinks.length})` },
          { id: "style", label: "Node Style" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as "details" | "connections" | "style")}
            className={`pb-2 border-b-2 transition-colors ${
              tab === t.id
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
        {tab === "details" && (
          <>
            <div className="space-y-2.5">
              {person.phone && (
                <div className="flex items-center gap-2.5 text-xs">
                  <Phone className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span className="text-[var(--text-main)]">{person.phone}</span>
                </div>
              )}
              {person.email && (
                <div className="flex items-center gap-2.5 text-xs">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <a
                    href={`mailto:${person.email}`}
                    className="text-[var(--primary)] hover:underline truncate"
                  >
                    {person.email}
                  </a>
                </div>
              )}
              {(person.location || person.address) && (
                <div className="flex items-start gap-2.5 text-xs">
                  <MapPin className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                  <span className="text-[var(--text-main)]">
                    {[person.location, person.address].filter(Boolean).join(" — ")}
                  </span>
                </div>
              )}
              {(person.company || person.job_title) && (
                <div className="flex items-center gap-2.5 text-xs">
                  <Briefcase className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span className="text-[var(--text-main)]">
                    {[person.job_title, person.company].filter(Boolean).join(" at ")}
                  </span>
                </div>
              )}
              {person.education && (
                <div className="flex items-center gap-2.5 text-xs">
                  <GraduationCap className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span className="text-[var(--text-main)]">{person.education}</span>
                </div>
              )}
              {person.birthday && (
                <div className="flex items-center gap-2.5 text-xs">
                  <Calendar className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span className="text-[var(--text-main)]">Birthday: {person.birthday}</span>
                </div>
              )}
              {person.personal_website && (
                <div className="flex items-center gap-2.5 text-xs">
                  <Globe className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <a
                    href={person.personal_website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--primary)] hover:underline truncate"
                  >
                    {person.personal_website}
                  </a>
                </div>
              )}
            </div>

            {person.groups.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Groups
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {person.groups.map((g) => (
                    <span
                      key={g.id}
                      style={{ backgroundColor: `${g.color}20`, color: g.color }}
                      className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                    >
                      {g.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {person.tags.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {person.tags.map((t, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-[var(--bg-muted)] text-[var(--text-muted)] text-xs"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {person.important_dates?.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Important Dates
                </p>
                <div className="space-y-1">
                  {person.important_dates.map((d, i) => (
                    <div key={i} className="flex justify-between text-xs bg-[var(--bg-main)] px-2.5 py-1.5 rounded-lg">
                      <span className="text-[var(--text-muted)]">{d.label}</span>
                      <span className="font-medium text-[var(--text-main)]">{d.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {person.custom_fields?.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Custom Fields
                </p>
                <div className="space-y-1">
                  {person.custom_fields.map((f, i) => (
                    <div key={i} className="flex justify-between text-xs bg-[var(--bg-main)] px-2.5 py-1.5 rounded-lg">
                      <span className="text-[var(--text-muted)]">{f.label}</span>
                      <span className="font-medium text-[var(--text-main)]">{f.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Object.keys(person.social_links || {}).length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Social Profiles
                </p>
                <div className="space-y-1">
                  {Object.entries(person.social_links).map(([k, v]) => {
                    const isUrl =
                      v.startsWith("http://") ||
                      v.startsWith("https://") ||
                      /^[a-z0-9-]+\.[a-z]{2,}/i.test(v);
                    const href = v.startsWith("http") ? v : `https://${v}`;
                    return (
                      <div key={k} className="flex justify-between items-center text-xs bg-[var(--bg-main)] px-2.5 py-1.5 rounded-lg gap-2">
                        <span className="capitalize text-[var(--text-muted)] shrink-0">{k}</span>
                        {isUrl ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[var(--primary)] hover:underline truncate max-w-[190px]"
                          >
                            {v}
                          </a>
                        ) : (
                          <span className="font-medium text-[var(--primary)] truncate max-w-[190px]">
                            {v}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {person.notes && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Notes
                </p>
                <p className="text-xs text-[var(--text-main)] whitespace-pre-wrap bg-[var(--bg-main)] p-3 rounded-xl border border-[var(--border)]">
                  {person.notes}
                </p>
              </div>
            )}
          </>
        )}

        {tab === "connections" && (
          <div className="space-y-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Connected People
              </p>
              {directLinks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-main)] p-3 rounded-xl">
                  No connections in this network yet. Drag a handle from this node or click Connect.
                </p>
              ) : (
                <div className="space-y-2">
                  {directLinks.map((c) => {
                    const otherId =
                      c.source_person_id === person.id
                        ? c.target_person_id
                        : c.source_person_id;
                    const other = peopleById[otherId];
                    if (!other) return null;
                    return (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors"
                      >
                        <button
                          onClick={() => onSelectPerson(other.id)}
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                        >
                          <Avatar name={other.name} photoUrl={other.photo_url} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                              {other.name}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {c.relationship_type}
                              {c.is_directed
                                ? c.source_person_id === person.id
                                  ? " (outgoing)"
                                  : " (incoming)"
                                : ""}
                            </p>
                          </div>
                        </button>
                        <button
                          onClick={() => onEditConnection(c)}
                          className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-muted)] text-[11px]"
                          title="Edit connection"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {activeMutualData && activeMutualData.second_degree_suggestions.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" /> 2nd-Degree Reachable
                </p>
                <div className="space-y-2">
                  {activeMutualData.second_degree_suggestions.slice(0, 6).map((s) => (
                    <button
                      key={s.person.id}
                      onClick={() => onSelectPerson(s.person.id)}
                      className="w-full flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] hover:border-[var(--primary)] text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={s.person.name} photoUrl={s.person.photo_url} size="xs" />
                        <span className="text-xs font-medium text-[var(--text-main)] truncate">
                          {s.person.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--primary)] font-medium shrink-0">
                        {s.mutual_count} mutual
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "style" && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" /> Accent Color
              </p>
              <div className="flex flex-wrap gap-2">
                {NODE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() =>
                      onUpdateNodeStyle(person.id, { ...nodeStyle, color: c })
                    }
                    style={{ backgroundColor: c }}
                    className={`w-7 h-7 rounded-full transition-transform ${
                      (nodeStyle.color || "#635BDB") === c
                        ? "scale-115 ring-2 ring-offset-2 ring-[var(--primary)]"
                        : ""
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
                Node Style / Shape
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "rounded", label: "Rounded Card" },
                    { id: "profile", label: "Profile Card" },
                    { id: "compact", label: "Compact Pill" },
                    { id: "circle", label: "Circle Avatar" },
                  ] as { id: NodeShape; label: string }[]
                ).map((shape) => (
                  <button
                    key={shape.id}
                    onClick={() =>
                      onUpdateNodeStyle(person.id, { ...nodeStyle, shape: shape.id })
                    }
                    className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      (nodeStyle.shape || "rounded") === shape.id
                        ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)]"
                        : "border-[var(--border)] text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {shape.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Node Size</p>
              <div className="grid grid-cols-3 gap-2">
                {(["sm", "md", "lg"] as NodeSize[]).map((sz) => (
                  <button
                    key={sz}
                    onClick={() =>
                      onUpdateNodeStyle(person.id, { ...nodeStyle, size: sz })
                    }
                    className={`py-1.5 rounded-lg border text-xs font-medium uppercase ${
                      (nodeStyle.size || "md") === sz
                        ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)]"
                        : "border-[var(--border)] text-[var(--text-main)]"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Custom Node Badge Label
              </label>
              <input
                value={nodeStyle.badgeText || ""}
                onChange={(e) =>
                  onUpdateNodeStyle(person.id, { ...nodeStyle, badgeText: e.target.value })
                }
                placeholder={person.relationship_category || "e.g. Inner Circle"}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-xs text-[var(--text-main)]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[var(--text-main)] cursor-pointer">
              <input
                type="checkbox"
                checked={nodeStyle.showDetails !== false}
                onChange={(e) =>
                  onUpdateNodeStyle(person.id, {
                    ...nodeStyle,
                    showDetails: e.target.checked,
                  })
                }
                className="accent-[var(--primary)]"
              />
              Show location & connection indicator details
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
