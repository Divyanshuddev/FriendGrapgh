import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  theme: "light" | "dark";
  fetchMe: () => Promise<User | null>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setTheme: (theme: "light" | "dark", persist?: boolean) => Promise<void>;
  updateUser: (patch: { name?: string; theme_preference?: "light" | "dark" }) => Promise<User>;
}

function applyThemeClass(theme: "light" | "dark") {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  try {
    localStorage.setItem("fg_theme", theme);
  } catch {
    // ignore storage restriction
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  initialized: false,
  theme: "light",

  fetchMe: async () => {
    set({ loading: true });
    try {
      const session = await apiFetch<{ authenticated: boolean; user: User | null }>(
        "/api/auth/session"
      );
      if (session.authenticated && session.user) {
        const theme = session.user.theme_preference === "dark" ? "dark" : "light";
        applyThemeClass(theme);
        set({ user: session.user, theme, loading: false, initialized: true });
        return session.user;
      }
    } catch {
      // fall through to unauthenticated state
    }
    let savedTheme: "light" | "dark" = "light";
    try {
      if (localStorage.getItem("fg_theme") === "dark") savedTheme = "dark";
    } catch {
      // ignore
    }
    applyThemeClass(savedTheme);
    set({ user: null, theme: savedTheme, loading: false, initialized: true });
    return null;
  },

  login: async (email, password) => {
    const user = await apiFetch<User>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const theme = user.theme_preference === "dark" ? "dark" : "light";
    applyThemeClass(theme);
    set({ user, theme, loading: false, initialized: true });
    return user;
  },

  register: async (name, email, password) => {
    const user = await apiFetch<User>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    applyThemeClass("light");
    set({ user, theme: "light", loading: false, initialized: true });
    return user;
  },

  logout: async () => {
    try {
      await apiFetch<void>("/api/auth/logout", { method: "POST" });
    } finally {
      set({ user: null });
    }
  },

  setTheme: async (theme, persist = true) => {
    applyThemeClass(theme);
    set({ theme });
    const { user } = get();
    if (persist && user) {
      try {
        const updated = await apiFetch<User>("/api/auth/me", {
          method: "PUT",
          body: JSON.stringify({ theme_preference: theme }),
        });
        set({ user: updated });
      } catch {
        // non-fatal
      }
    }
  },

  updateUser: async (patch) => {
    const updated = await apiFetch<User>("/api/auth/me", {
      method: "PUT",
      body: JSON.stringify(patch),
    });
    const theme = updated.theme_preference === "dark" ? "dark" : "light";
    applyThemeClass(theme);
    set({ user: updated, theme });
    return updated;
  },
}));
