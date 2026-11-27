import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import type { Group, Network } from "@/types";

export type SaveStatus = "idle" | "saving" | "saved" | "failed";

interface AppState {
  networks: Network[];
  groups: Group[];
  activeNetworkId: string | null;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;

  fetchNetworks: () => Promise<Network[]>;
  fetchGroups: () => Promise<Group[]>;
  setActiveNetworkId: (id: string | null) => void;
  setSaveStatus: (status: SaveStatus) => void;
  createNetwork: (name: string, description?: string) => Promise<Network>;
  deleteNetwork: (id: string) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  networks: [],
  groups: [],
  activeNetworkId: null,
  saveStatus: "idle",
  lastSavedAt: null,

  fetchNetworks: async () => {
    const networks = await apiFetch<Network[]>("/api/networks");
    const current = get().activeNetworkId;
    const nextActive =
      current && networks.some((n) => n.id === current)
        ? current
        : networks[0]?.id ?? null;
    set({ networks, activeNetworkId: nextActive });
    return networks;
  },

  fetchGroups: async () => {
    const groups = await apiFetch<Group[]>("/api/groups");
    set({ groups });
    return groups;
  },

  setActiveNetworkId: (id) => set({ activeNetworkId: id }),

  setSaveStatus: (status) =>
    set({
      saveStatus: status,
      lastSavedAt: status === "saved" ? new Date().toLocaleTimeString() : get().lastSavedAt,
    }),

  createNetwork: async (name, description) => {
    const created = await apiFetch<Network>("/api/networks", {
      method: "POST",
      body: JSON.stringify({ name, description: description || null }),
    });
    set((s) => ({
      networks: [created, ...s.networks],
      activeNetworkId: created.id,
    }));
    return created;
  },

  deleteNetwork: async (id) => {
    await apiFetch<void>(`/api/networks/${id}`, { method: "DELETE" });
    set((s) => {
      const remaining = s.networks.filter((n) => n.id !== id);
      return {
        networks: remaining,
        activeNetworkId:
          s.activeNetworkId === id ? remaining[0]?.id ?? null : s.activeNetworkId,
      };
    });
  },
}));
