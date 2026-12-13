"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";
import Logo from "@/app/image/png.png";

const menuItems = [
  { title: "Dashboard", url: "/dashboard", short: "DB" },
  { title: "Karyawan", url: "/dashboard/employees", short: "KY" },
  { title: "Absensi", url: "/dashboard/attendance", short: "AB" },
  { title: "Cuti", url: "/dashboard/leave", short: "CT" },
  { title: "Pelanggaran", url: "/dashboard/violations", short: "PL" },
  { title: "Galeri", url: "/dashboard/galeri", short: "GL" },
  { title: "Arsip", url: "/dashboard/arsip", short: "AR" },
  { title: "Template PKB", url: "/dashboard/pkb-template", short: "PK" },
];

const gajiMenuItems = [
  { title: "Gaji Staff & Bulanan", url: "/dashboard/salary/staff", short: "GS" },
  { title: "Gaji Non-Staff", url: "/dashboard/salary/non-staff", short: "GN" },
  { title: "Rekapan Pembayaran", url: "/dashboard/salary/rekapan", short: "RK" },
  { title: "Piutang Karyawan", url: "/dashboard/salary/loans", short: "PT" },
];

const settingsMenuItems = [
  { title: "Master Divisi", url: "/dashboard/settings/divisi", short: "DV" },
  { title: "Manajemen User", url: "/dashboard/settings/users", short: "US" },
  { title: "Backup & Restore", url: "/dashboard/settings", short: "ST" },
];

export function AppSidebar({
  collapsed,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { theme, toggleTheme } = useTheme();
  const [accountOpen, setAccountOpen] = useState(false);

  const user = (session?.user as { name?: string; role?: string } | undefined) || {
    name: "Admin",
    role: "ADMIN",
  };
  const isAccounting = user.role === "AKUNTANSI";

  const isActive = (url: string) => {
    if (url === "/dashboard") return pathname === "/dashboard";
    if (url === "/dashboard/settings") return pathname === "/dashboard/settings";
    return pathname === url || pathname.startsWith(url + "/");
  };

  const handleLogout = async () => {
    localStorage.removeItem("hrd_token");
    await signOut({ callbackUrl: "/" });
  };

  const roleLabel =
    user.role === "ADMIN"
      ? "Administrator"
      : user.role === "HRD"
        ? "HRD"
        : user.role === "AKUNTANSI"
          ? "Akuntansi"
          : user.role || "Pengguna";

  return (
    <aside className="hrd-side" aria-label="Navigasi samping">
      <div className={cn("hrd-brand", collapsed && "justify-center px-0")}>
        <Link
          href={isAccounting ? "/dashboard/salary/staff" : "/dashboard"}
          className={cn("flex items-center gap-2.5 min-w-0", collapsed && "justify-center")}
          title="PT Padud Jaya Putera"
        >
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-1 flex items-center justify-center">
            <Image
              src={Logo}
              alt="Logo PT Padud Jaya Putera"
              width={32}
              height={32}
              className="h-full w-full object-contain"
              priority
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <b className="truncate">PT Padud Jaya Putera</b>
              <span className="truncate">Employee Monitoring System</span>
            </div>
          )}
        </Link>
      </div>

      <nav className="hrd-nav" aria-label="Menu utama">
        {!isAccounting && (
          <>
            {!collapsed && <div className="hrd-nav-group">Menu Utama</div>}
            {menuItems.map((item) => {
              const active = isActive(item.url);
              return (
                <Link
                  key={item.url}
                  href={item.url}
                  aria-current={active ? "page" : undefined}
                  title={item.title}
                  className={cn(collapsed && "justify-center px-0")}
                >
                  {collapsed ? item.short : item.title}
                </Link>
              );
            })}
            <div className="hrd-nav-sep" aria-hidden="true" />
          </>
        )}

        {!collapsed && <div className="hrd-nav-group">Penggajian</div>}
        {gajiMenuItems.map((item) => {
          const active = isActive(item.url);
          return (
            <Link
              key={item.url}
              href={item.url}
              aria-current={active ? "page" : undefined}
              title={item.title}
              className={cn(collapsed && "justify-center px-0")}
            >
              {collapsed ? item.short : item.title}
            </Link>
          );
        })}

        {!isAccounting && (
          <>
            <div className="hrd-nav-sep" aria-hidden="true" />
            {!collapsed && <div className="hrd-nav-group">Pengaturan</div>}
            {settingsMenuItems.map((item) => {
              const active = isActive(item.url);
              return (
                <Link
                  key={item.url}
                  href={item.url}
                  aria-current={active ? "page" : undefined}
                  title={item.title}
                  className={cn(collapsed && "justify-center px-0")}
                >
                  {collapsed ? item.short : item.title}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      <div className={cn("hrd-side-foot", collapsed && "justify-items-center px-0")}>
        {!collapsed ? (
          <>
            <button
              type="button"
              className="hrd-link-btn flex w-full items-center justify-between text-left"
              onClick={() => setAccountOpen((o) => !o)}
              aria-expanded={accountOpen}
            >
              <div>
                <b className="block text-[15px] text-[var(--ink)]">{user.name || "admin"}</b>
                <span className="dim text-[14px]">{roleLabel}</span>
              </div>
              <span className="dim text-[14px]">{accountOpen ? "Tutup" : "Akun"}</span>
            </button>

            {accountOpen && (
              <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-2 grid gap-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hrd-btn danger sm w-full"
                >
                  Keluar
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                className="hrd-link-btn"
                onClick={toggleTheme}
              >
                Tema: {theme === "dark" ? "Gelap" : "Terang"}
              </button>
              <button
                type="button"
                className="hrd-link-btn hidden md:inline-flex items-center"
                onClick={onToggleCollapse}
                title="Perkecil sidebar"
              >
                Perkecil
              </button>
            </div>
          </>
        ) : (
          <div className="grid gap-1 w-full justify-items-center">
            <button
              type="button"
              className="hrd-btn sm w-full"
              onClick={onToggleCollapse}
              title="Perbesar sidebar"
            >
              Buka
            </button>
            <button
              type="button"
              className="hrd-btn sm w-full"
              onClick={toggleTheme}
              title={`Tema: ${theme === "dark" ? "Gelap" : "Terang"}`}
            >
              {theme === "dark" ? "Glp" : "Trg"}
            </button>
            <button
              type="button"
              className="hrd-btn danger sm w-full"
              onClick={handleLogout}
              title="Keluar"
            >
              Out
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
