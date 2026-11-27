"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Moon, Sun, Trash2 } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

export default function SettingsPage() {
  const router = useRouter();
  const { user, initialized, loading, theme, setTheme, updateUser, logout } =
    useAuthStore();

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialized && !loading && !user) {
      router.replace("/login");
    }
  }, [initialized, loading, user, router]);

  const name = nameDraft ?? user?.name ?? "";

  if (!initialized || loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await updateUser({ name: name.trim() });
      setSavedMsg("Profile updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportAllData = async () => {
    const res = await fetch("/api/auth/export-data", { credentials: "include" });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "friendgraph-personal-data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (
      !confirm(
        "Are you sure you want to permanently delete your FriendGraph account and all networks, contacts, and connections? This cannot be undone."
      )
    ) {
      return;
    }
    await apiFetch<void>("/api/auth/account", { method: "DELETE" });
    await logout();
    router.replace("/");
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-main)] text-[var(--text-main)]">
      <Sidebar activeTab="settings" />
      <main className="flex-1 p-4 sm:p-8 pt-16 lg:pt-8 max-w-3xl mx-auto w-full space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Account & Appearance Settings</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Manage your profile, theme, personal data export, and privacy.
          </p>
        </div>

        {/* Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-4"
        >
          <h2 className="text-base font-semibold">Profile Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Display Name
              </label>
              <input
                value={name}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-main)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Email Address
              </label>
              <input
                disabled
                value={user.email}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-main)] text-sm opacity-60"
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            {savedMsg ? (
              <span className="text-xs font-medium text-[var(--success)]">{savedMsg}</span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>

        {/* Theme */}
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Interface Theme</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Synced to your account across devices
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => void setTheme("light")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium ${
                theme === "light"
                  ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)]"
                  : "border-[var(--border)]"
              }`}
            >
              <Sun className="w-4 h-4" /> Light
            </button>
            <button
              onClick={() => void setTheme("dark")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium ${
                theme === "dark"
                  ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)]"
                  : "border-[var(--border)]"
              }`}
            >
              <Moon className="w-4 h-4" /> Dark
            </button>
          </div>
        </div>

        {/* Privacy & Data Export */}
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-4">
          <h2 className="text-base font-semibold">Privacy & Personal Data</h2>
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
            <div>
              <p className="text-sm font-medium">Export All Personal Data</p>
              <p className="text-xs text-[var(--text-muted)]">
                Download every network, contact, note, group, and connection as JSON.
              </p>
            </div>
            <button
              onClick={handleExportAllData}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-muted)] text-xs font-semibold"
            >
              <Download className="w-4 h-4" /> Download JSON Archive
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[var(--danger)]">Delete Account</p>
              <p className="text-xs text-[var(--text-muted)]">
                Permanently erase your user record and all private relationship data.
              </p>
            </div>
            <button
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-[var(--danger)] text-xs font-semibold hover:bg-red-500/20"
            >
              <Trash2 className="w-4 h-4" /> Delete My Account
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
