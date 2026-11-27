import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Dashboard } from "@/components/Dashboard";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}
