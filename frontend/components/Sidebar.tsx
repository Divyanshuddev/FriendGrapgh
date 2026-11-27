"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clock,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Settings,
  Star,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppStore } from "@/store/useAppStore";

export type DashboardTab =
  | "dashboard"
  | "friends"
  | "groups"
  | "favorites"
  | "recent"
  | "trash"
  | "settings";

interface SidebarProps {
  activeTab?: DashboardTab;
  onSelectTab?: (tab: DashboardTab) => void;
}

export function Sidebar({ activeTab = "dashboard", onSelectTab }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, theme, setTheme, logout } = useAuthStore();
  const activeNetworkId = useAppStore((s) => s.activeNetworkId);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isNetworkPage = pathname.startsWith("/network");
  const isSettingsPage = pathname.startsWith("/settings");

  const handleNav = (tab: DashboardTab) => {
    setMobileOpen(false);
    if (tab === "settings") {
      router.push("/settings");
      return;
    }
    if (onSelectTab && pathname === "/dashboard") {
      onSelectTab(tab);
    } else {
      router.push(`/dashboard?tab=${tab}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const navItems: { id: DashboardTab; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "friends", label: "All Friends", icon: <Users className="w-4 h-4" /> },
    { id: "groups", label: "Groups", icon: <FolderKanban className="w-4 h-4" /> },
    { id: "favorites", label: "Favorites", icon: <Star className="w-4 h-4" /> },
    { id: "recent", label: "Recently Added", icon: <Clock className="w-4 h-4" /> },
    { id: "trash", label: "Trash", icon: <Trash2 className="w-4 h-4" /> },
    { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
  ];

  const content = (
    <div className="flex flex-col h-full bg-[var(--bg-surface)] border-r border-[var(--border)] w-64 select-none">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--primary)] flex items-center justify-center text-white font-bold shadow-sm">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold tracking-tight text-[var(--text-main)] text-base block leading-none">
              FRIENDGRAPH
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">Relationship Canvas</span>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary CTA */}
      <div className="p-3">
        <Link
          href={activeNetworkId ? `/network?id=${activeNetworkId}` : "/network"}
          onClick={() => setMobileOpen(false)}
          className={`flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl font-medium text-sm transition-all shadow-xs ${
            isNetworkPage
              ? "bg-[var(--primary)] text-white"
              : "bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white"
          }`}
        >
          <Network className="w-4 h-4" />
          <span>My Network</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active =
            !isNetworkPage &&
            ((item.id === "settings" && isSettingsPage) ||
              (!isSettingsPage && activeTab === item.id));
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-[var(--secondary)] text-[var(--primary)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer user + theme */}
      <div className="p-3 border-t border-[var(--border)] space-y-2">
        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[var(--bg-main)]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-main)] truncate">
              {user?.name || "User"}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">{user?.email || ""}</p>
          </div>
          <button
            onClick={() => void setTheme(theme === "dark" ? "light" : "dark")}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-main)]"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:bg-red-500/10 hover:text-[var(--danger)] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top toggle */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-3 left-3 z-40 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] shadow-sm text-[var(--text-main)]"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
