"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  GitBranch,
  Layers,
  Lock,
  Network,
  Route,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";

export default function HomePage() {
  const router = useRouter();
  const { user, initialized } = useAuthStore();

  useEffect(() => {
    if (initialized && user) {
      router.replace("/dashboard");
    }
  }, [initialized, user, router]);

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] flex flex-col">
      {/* Header */}
      <header className="px-6 py-4 border-b border-[var(--border)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary)] flex items-center justify-center text-white shadow-sm">
              <Network className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">FRIENDGRAPH</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-semibold shadow-xs transition-colors"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-6 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-6"
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--secondary)] text-[var(--primary)] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Visual Relationship & Knowledge Graph
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Your People. Your Connections.{" "}
              <span className="text-[var(--primary)]">One Visual Space.</span>
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-muted)] leading-relaxed">
              Map your friends, family, classmates, and colleagues on an interactive,
              n8n-inspired node canvas. Store rich contact details, trace mutual paths,
              organize overlapping groups, and access your network from anywhere.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-semibold shadow-md transition-all"
              >
                Create Your Network <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--primary)] font-semibold transition-colors"
              >
                Sign In to Canvas
              </Link>
            </div>
          </motion.div>

          {/* Visual Node Canvas Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="relative rounded-3xl bg-[var(--bg-canvas)] border border-[var(--border)] p-6 shadow-xl overflow-hidden min-h-[360px]"
            style={{
              backgroundImage:
                "radial-gradient(var(--border) 1.5px, transparent 1.5px)",
              backgroundSize: "20px 20px",
            }}
          >
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 500 360"
            >
              <path
                d="M 135 160 C 195 160, 210 90, 270 90"
                stroke="#635BDB"
                strokeWidth="2.5"
                fill="none"
              />
              <path
                d="M 135 175 C 195 175, 210 250, 270 250"
                stroke="#28A879"
                strokeWidth="2.5"
                fill="none"
              />
              <path
                d="M 375 90 C 410 90, 410 175, 385 175"
                stroke="#0EA5E9"
                strokeWidth="2.5"
                fill="none"
              />
            </svg>

            <div className="relative z-10 grid grid-cols-2 gap-6 pt-4">
              <div className="col-span-1 mt-16 bg-[var(--bg-surface)] border-2 border-[var(--primary)] rounded-2xl p-3.5 shadow-md max-w-[180px]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[#635BDB] text-white flex items-center justify-center font-bold text-xs">
                    P1
                  </div>
                  <div>
                    <p className="text-xs font-bold">Core Contact</p>
                    <p className="text-[10px] text-[var(--primary)] font-semibold">
                      College Friend
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-2">Location · 2 links</p>
              </div>

              <div className="space-y-12">
                <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-3.5 shadow-md max-w-[180px]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#28A879] text-white flex items-center justify-center font-bold text-xs">
                      P2
                    </div>
                    <div>
                      <p className="text-xs font-bold">Inner Circle</p>
                      <p className="text-[10px] text-[#28A879] font-semibold">Best Friend</p>
                    </div>
                  </div>
                </div>

                <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-3.5 shadow-md max-w-[180px]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center font-bold text-xs">
                      P3
                    </div>
                    <div>
                      <p className="text-xs font-bold">Work Contact</p>
                      <p className="text-[10px] text-[#0EA5E9] font-semibold">Colleague</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Feature Grid */}
        <section className="max-w-6xl mx-auto px-6 pb-20 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: <GitBranch className="w-5 h-5 text-[var(--primary)]" />,
              title: "n8n-Style Infinite Canvas",
              desc: "Drag people onto an infinite grid, snap nodes, draw directed or mutual links, and autosave every position to PostgreSQL.",
            },
            {
              icon: <Route className="w-5 h-5 text-[var(--success)]" />,
              title: "Path & Mutual Discovery",
              desc: "Ask 'How are these two people connected?', find shortest social paths, spot hubs, and reveal 2nd-degree mutual contacts.",
            },
            {
              icon: <Layers className="w-5 h-5 text-sky-500" />,
              title: "Multiple Networks & Groups",
              desc: "Separate College, Office, and Family canvases while sharing underlying contact records without duplication.",
            },
            {
              icon: <Users className="w-5 h-5 text-violet-500" />,
              title: "Rich Personal Profiles",
              desc: "Store birthdays, notes, tags, social links, custom fields, and private profile photos in one searchable space.",
            },
            {
              icon: <Share2 className="w-5 h-5 text-amber-500" />,
              title: "CSV, JSON, PNG, SVG & PDF",
              desc: "Import contacts with duplicate previews and export high-resolution canvas snapshots or printable summaries.",
            },
            {
              icon: <Lock className="w-5 h-5 text-rose-500" />,
              title: "Private & Secure by Design",
              desc: "Argon2 password hashing, HTTP-only session cookies, CSRF protection, and strict per-user data isolation.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-2.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] flex items-center justify-center">
                {f.icon}
              </div>
              <h3 className="font-bold text-base">{f.title}</h3>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
