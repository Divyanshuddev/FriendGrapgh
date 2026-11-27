"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Clock,
  FolderKanban,
  Link2,
  Loader2,
  MapPin,
  Network as NetworkIcon,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useAuthStore } from "@/store/useAuthStore";
import type { Person, PersonListResponse } from "@/types";
import { AddPersonDialog } from "./AddPersonDialog";
import { Avatar } from "./Avatar";
import { GroupManager } from "./GroupManager";
import { Sidebar, type DashboardTab } from "./Sidebar";

export function Dashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const { user, initialized, loading: authLoading } = useAuthStore();
  const { networks, groups, fetchNetworks, fetchGroups, createNetwork, setActiveNetworkId } =
    useAppStore();

  const activeTab = (searchParams.get("tab") as DashboardTab) || "dashboard";
  const [people, setPeople] = useState<Person[]>([]);
  const [totalPeople, setTotalPeople] = useState(0);
  const [trashedPeople, setTrashedPeople] = useState<Person[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterGroupId, setFilterGroupId] = useState("");
  const [pageOffset, setPageOffset] = useState(0);
  const [loadingData, setLoadingData] = useState(true);

  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [editPerson, setEditPerson] = useState<Person | null>(null);
  const [newNetOpen, setNewNetOpen] = useState(false);
  const [newNetName, setNewNetName] = useState("");
  const [newNetDesc, setNewNetDesc] = useState("");

  useEffect(() => {
    if (initialized && !authLoading && !user) {
      router.replace("/login");
    }
  }, [initialized, authLoading, user, router]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const params = new URLSearchParams({ limit: "30", offset: String(pageOffset) });
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (filterGroupId) params.set("group_id", filterGroupId);
    if (activeTab === "favorites") params.set("favorites_only", "true");
    if (activeTab === "recent") params.set("recently_added", "true");

    const [peopleRes, trashRes] = await Promise.all([
      apiFetch<PersonListResponse>(`/api/people?${params.toString()}`),
      apiFetch<PersonListResponse>("/api/people?trashed=true&limit=100"),
      fetchNetworks(),
      fetchGroups(),
    ]);
    setPeople(peopleRes.items);
    setTotalPeople(peopleRes.total);
    setTrashedPeople(trashRes.items);
    setLoadingData(false);
  }, [user, pageOffset, searchQuery, filterGroupId, activeTab, fetchNetworks, fetchGroups]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  if (!initialized || authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  const totalConnections = networks.reduce((sum, n) => sum + (n.connection_count || 0), 0);
  const favoriteContacts = people.filter((p) => p.is_favorite);
  const recentlyAdded = [...people]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);
  const recentlyUpdated = [...people]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5);

  const handleCreateNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNetName.trim()) return;
    const created = await createNetwork(newNetName.trim(), newNetDesc.trim());
    setNewNetName("");
    setNewNetDesc("");
    setNewNetOpen(false);
    router.push(`/network?id=${created.id}`);
  };

  const handleToggleFavorite = async (person: Person) => {
    if (person.is_favorite) {
      await apiFetch(`/api/people/${person.id}/favorite`, { method: "DELETE" });
    } else {
      await apiFetch(`/api/people/${person.id}/favorite`, { method: "POST" });
    }
    void loadData();
  };

  const handleTrash = async (person: Person) => {
    await apiFetch(`/api/people/${person.id}`, { method: "DELETE" });
    void loadData();
  };

  const handleRestore = async (person: Person) => {
    await apiFetch(`/api/people/${person.id}/restore`, { method: "POST" });
    void loadData();
  };

  const handlePermanentDelete = async (person: Person) => {
    if (!confirm(`Permanently delete "${person.name}"? This cannot be undone.`)) return;
    await apiFetch(`/api/people/${person.id}?permanent=true`, { method: "DELETE" });
    void loadData();
  };

  const openCanvas = (networkId?: string, extra?: string) => {
    const id = networkId || networks[0]?.id;
    if (id) setActiveNetworkId(id);
    router.push(`/network${id ? `?id=${id}${extra ? `&${extra}` : ""}` : ""}`);
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-main)] text-[var(--text-main)]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setPageOffset(0);
          router.replace(`/dashboard?tab=${tab}`);
        }}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-8 pt-16 lg:pt-8 max-w-7xl mx-auto w-full space-y-8">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Your People. Your Connections. One Visual Space.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                setEditPerson(null);
                setAddPersonOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-sm font-medium"
            >
              <UserPlus className="w-4 h-4 text-[var(--primary)]" /> Quick Add Friend
            </button>
            <button
              onClick={() => openCanvas()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-semibold shadow-sm transition-all"
            >
              <NetworkIcon className="w-4 h-4" />
              Open Relationship Canvas
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[240px] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] focus-within:border-[var(--primary)]">
            <Search className="w-4 h-4 text-[var(--text-muted)]" />
            <input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPageOffset(0);
              }}
              placeholder="Search contacts by name, nickname, company, city, phone, or notes..."
              className="flex-1 bg-transparent text-sm focus:outline-none"
            />
          </div>
          {activeTab !== "groups" && activeTab !== "trash" && (
            <select
              value={filterGroupId}
              onChange={(e) => {
                setFilterGroupId(e.target.value);
                setPageOffset(0);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-sm"
            >
              <option value="">All Groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "dashboard" && (
          <div className="space-y-8">
            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  label: "Total Friends",
                  value: totalPeople,
                  icon: <Users className="w-5 h-5 text-[var(--primary)]" />,
                  bg: "bg-[var(--secondary)]",
                },
                {
                  label: "Total Connections",
                  value: totalConnections,
                  icon: <Link2 className="w-5 h-5 text-[var(--success)]" />,
                  bg: "bg-emerald-500/15",
                },
                {
                  label: "Total Groups",
                  value: groups.length,
                  icon: <FolderKanban className="w-5 h-5 text-sky-500" />,
                  bg: "bg-sky-500/15",
                },
              ].map((card, i) => (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">{card.label}</p>
                    <p className="text-3xl font-bold mt-1">{card.value}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-2xl ${card.bg} flex items-center justify-center`}>
                    {card.icon}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Networks Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Your Relationship Networks</h2>
                <button
                  onClick={() => setNewNetOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--secondary)] text-[var(--primary)] text-xs font-semibold hover:bg-[var(--primary)] hover:text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Create New Network
                </button>
              </div>

              {newNetOpen && (
                <form
                  onSubmit={handleCreateNetwork}
                  className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] flex flex-wrap gap-3 items-end"
                >
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Network Name *
                    </label>
                    <input
                      required
                      value={newNetName}
                      onChange={(e) => setNewNetName(e.target.value)}
                      placeholder="e.g. College Friends, Office Network"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm"
                    />
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Description
                    </label>
                    <input
                      value={newNetDesc}
                      onChange={(e) => setNewNetDesc(e.target.value)}
                      placeholder="Optional description"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[var(--primary)] text-white text-sm font-semibold"
                  >
                    Create & Open
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {networks.map((net) => (
                  <div
                    key={net.id}
                    onClick={() => openCanvas(net.id)}
                    className="cursor-pointer group p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--primary)] transition-all flex flex-col justify-between gap-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-base group-hover:text-[var(--primary)] transition-colors">
                          {net.name}
                        </h3>
                        <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:translate-x-0.5 group-hover:text-[var(--primary)] transition-all" />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">
                        {net.description || "Interactive relationship network canvas"}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border)]">
                      <span>{net.node_count} people</span>
                      <span>{net.connection_count} connections</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 3 Columns: Favorites, Recently Added, Recently Updated */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {[
                {
                  title: "Favorite Contacts",
                  icon: <Star className="w-4 h-4 text-amber-500" />,
                  items: favoriteContacts.slice(0, 5),
                  empty: "Star important people to pin them here.",
                },
                {
                  title: "Recently Added",
                  icon: <Clock className="w-4 h-4 text-[var(--primary)]" />,
                  items: recentlyAdded,
                  empty: "No contacts added yet.",
                },
                {
                  title: "Recently Updated",
                  icon: <Users className="w-4 h-4 text-[var(--success)]" />,
                  items: recentlyUpdated,
                  empty: "No recent updates yet.",
                },
              ].map((panel) => (
                <div
                  key={panel.title}
                  className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-3"
                >
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    {panel.icon} {panel.title}
                  </h3>
                  {panel.items.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-4">{panel.empty}</p>
                  ) : (
                    <div className="space-y-2">
                      {panel.items.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-[var(--bg-muted)] transition-colors"
                        >
                          <button
                            onClick={() => {
                              setEditPerson(p);
                              setAddPersonOpen(true);
                            }}
                            className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                          >
                            <Avatar name={p.name} photoUrl={p.photo_url} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{p.name}</p>
                              <p className="text-[11px] text-[var(--text-muted)] truncate">
                                {p.relationship_category || p.location || "Contact"}
                              </p>
                            </div>
                          </button>
                          {p.network_ids[0] && (
                            <Link
                              href={`/network?id=${p.network_ids[0]}&person=${p.id}`}
                              className="text-[11px] font-medium text-[var(--primary)] hover:underline shrink-0"
                            >
                              Canvas
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ALL FRIENDS / FAVORITES / RECENTLY ADDED TABS */}
        {(activeTab === "friends" ||
          activeTab === "favorites" ||
          activeTab === "recent") && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold capitalize">
                {activeTab === "friends"
                  ? `All Friends (${totalPeople})`
                  : activeTab === "favorites"
                  ? `Favorites (${totalPeople})`
                  : "Recently Added"}
              </h2>
            </div>

            {loadingData ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
              </div>
            ) : people.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] text-center space-y-3">
                <p className="text-sm text-[var(--text-muted)]">No contacts match your filter.</p>
                <button
                  onClick={() => {
                    setEditPerson(null);
                    setAddPersonOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold"
                >
                  + Add Person
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {people.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] flex flex-col justify-between gap-3 hover:border-[var(--primary)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={p.name} photoUrl={p.photo_url} size="md" />
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm truncate">{p.name}</h3>
                          <p className="text-xs text-[var(--primary)] font-medium">
                            {p.relationship_category || "Contact"}
                          </p>
                          {p.location && (
                            <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3" /> {p.location}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handleToggleFavorite(p)}
                        className="p-1.5 rounded-lg hover:bg-[var(--bg-muted)]"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            p.is_favorite ? "fill-amber-400 text-amber-400" : "text-[var(--text-muted)]"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="text-xs text-[var(--text-muted)] space-y-0.5">
                      {p.email && <p className="truncate">{p.email}</p>}
                      {p.phone && <p>{p.phone}</p>}
                      {p.company && (
                        <p className="truncate">
                          {p.job_title ? `${p.job_title} at ` : ""}
                          {p.company}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditPerson(p);
                            setAddPersonOpen(true);
                          }}
                          className="font-medium text-[var(--text-main)] hover:text-[var(--primary)]"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleTrash(p)}
                          className="font-medium text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          Trash
                        </button>
                      </div>
                      <button
                        onClick={() =>
                          openCanvas(p.network_ids[0] || networks[0]?.id, `person=${p.id}`)
                        }
                        className="font-semibold text-[var(--primary)] hover:underline"
                      >
                        View on Canvas →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {totalPeople > 30 && (
              <div className="flex justify-center gap-2 pt-2">
                <button
                  disabled={pageOffset === 0}
                  onClick={() => setPageOffset((o) => Math.max(0, o - 30))}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={pageOffset + 30 >= totalPeople}
                  onClick={() => setPageOffset((o) => o + 30)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </section>
        )}

        {/* GROUPS TAB */}
        {activeTab === "groups" && (
          <GroupManager
            people={people}
            onMembersChanged={() => void loadData()}
            onOpenGroupOnCanvas={(gid) => openCanvas(networks[0]?.id, `group=${gid}`)}
          />
        )}

        {/* TRASH TAB */}
        {activeTab === "trash" && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">Trash ({trashedPeople.length})</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Restore deleted contacts or remove them permanently.
              </p>
            </div>
            {trashedPeople.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] text-center text-sm text-[var(--text-muted)]">
                Trash is empty.
              </div>
            ) : (
              <div className="space-y-2">
                {trashedPeople.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={p.name} photoUrl={p.photo_url} size="sm" />
                      <div>
                        <p className="text-sm font-semibold">{p.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {p.relationship_category || p.email || "Contact"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRestore(p)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--bg-muted)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                      <button
                        onClick={() => handlePermanentDelete(p)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-[var(--danger)] text-xs font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Forever
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {addPersonOpen && (
        <AddPersonDialog
          key={editPerson?.id || "new"}
          open={addPersonOpen}
          onClose={() => setAddPersonOpen(false)}
          networkId={editPerson ? null : networks[0]?.id}
          editPerson={editPerson}
          onSaved={() => void loadData()}
        />
      )}
    </div>
  );
}
