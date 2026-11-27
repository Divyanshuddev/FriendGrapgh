"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { GraphCanvas } from "@/components/GraphCanvas";
import { useAuthStore } from "@/store/useAuthStore";

function NetworkPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, initialized, loading } = useAuthStore();

  const networkId = searchParams.get("id");
  const groupId = searchParams.get("group");
  const personId = searchParams.get("person");

  useEffect(() => {
    if (initialized && !loading && !user) {
      router.replace("/login");
    }
  }, [initialized, loading, user, router]);

  if (!initialized || loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  return (
    <GraphCanvas
      initialNetworkId={networkId}
      initialGroupId={groupId}
      focusPersonId={personId}
    />
  );
}

export default function NetworkPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
        </div>
      }
    >
      <NetworkPageInner />
    </Suspense>
  );
}
