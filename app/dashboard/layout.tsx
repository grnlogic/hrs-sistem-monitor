"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SessionTokenSync } from "@/components/auth/session-token-sync";
import { LoadingSkeleton } from "@/components/ui/hrd";
import { cn } from "@/lib/utils";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { status } = useSession();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hrd-sidebar-collapsed");
      if (saved === "true") setCollapsed(true);
    } catch {
      // Ignore
    }
  }, []);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("hrd-sidebar-collapsed", String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6">
        <div className="mx-auto max-w-[1440px]">
          <LoadingSkeleton variant="dashboard" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("hrd-shell", collapsed && "is-collapsed")}>
      <SessionTokenSync />
      <AppSidebar collapsed={collapsed} onToggleCollapse={handleToggleCollapse} />
      <main className="hrd-main">{children}</main>
    </div>
  );
}
