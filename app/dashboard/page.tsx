"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  employeeAPI,
  attendanceAPI,
  leaveAPI,
  getAllViolations,
  getAllSalaries,
} from "@/lib/api";
import {
  BentoGrid,
  BentoTile,
  StatTile,
  StatusText,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

interface Stats {
  totalEmployees: number;
  todayPresent: number;
  todayLate: number;
  todayAbsent: number;
  pendingLeaves: number;
  totalViolations: number;
  monthlyPayroll: number;
  unpaidSalaries: number;
}

const fmtCurrency = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n);

const isStatus = (s: string, ...matches: string[]) =>
  matches.some((m) => s?.toUpperCase() === m.toUpperCase());

function formatAttendanceStatusLabel(status: string): string {
  const up = (status || "").toUpperCase();
  if (up === "HADIR" || up === "PRESENT") return "Hadir";
  if (up === "SETENGAH_HARI" || up === "SETENGAH HARI") return "Setengah hari";
  if (up === "LEMBUR") return "Lembur";
  if (up === "TERLAMBAT" || up === "LATE") return "Terlambat";
  if (up === "IZIN") return "Izin";
  if (up === "SAKIT") return "Sakit";
  if (up === "ALPA" || up === "TIDAK_HADIR" || up === "TIDAK HADIR" || up === "ABSENT") {
    return "Tidak hadir";
  }
  if (up === "OFF" || up === "LIBUR") return "Libur";
  if (up === "CUTI") return "Cuti";
  return status || "-";
}

function getAttendanceTone(status: string): "ok" | "warn" | "danger" | "plain" {
  if (isStatus(status, "Hadir", "Present", "HADIR", "LEMBUR")) return "plain";
  if (isStatus(status, "Setengah Hari", "SETENGAH_HARI", "Terlambat", "Late", "TERLAMBAT")) {
    return "warn";
  }
  return "danger";
}

function getHeroHeading(nonHadirCount: number): string {
  if (nonHadirCount === 0) return "Semua catatan absensi terbaru hadir.";
  if (nonHadirCount === 1) return "Satu catatan absensi perlu dicek.";
  if (nonHadirCount === 2) return "Dua catatan absensi perlu dicek.";
  return `${nonHadirCount} catatan absensi perlu dicek.`;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recentEmployees, setRecentEmployees] = useState<any[]>([]);
  const [recentAttendance, setRecentAttendance] = useState<any[]>([]);
  const [recentLeaves, setRecentLeaves] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [emps, atts, sals, lvs, viols] = await Promise.all([
        employeeAPI.getAll().catch(() => []),
        attendanceAPI.getAll().catch(() => []),
        getAllSalaries().catch(() => []),
        leaveAPI.getAll().catch(() => []),
        getAllViolations().catch(() => []),
      ]);

      setEmployees(emps || []);
      setRecentEmployees((emps || []).slice(0, 5));
      setRecentLeaves((lvs || []).slice(0, 4));

      const sortedAttendance = (atts || [])
        .slice()
        .sort((a: any, b: any) => {
          const da = new Date(a.tanggal || a.date || a.createdAt || 0).getTime();
          const db = new Date(b.tanggal || b.date || b.createdAt || 0).getTime();
          return db - da;
        });
      setRecentAttendance(sortedAttendance.slice(0, 6));

      const present = (atts || []).filter((a: any) =>
        isStatus(a.status, "Hadir", "Present", "HADIR", "LEMBUR")
      ).length;
      const late = (atts || []).filter((a: any) =>
        isStatus(a.status, "Terlambat", "Late", "TERLAMBAT")
      ).length;
      const absent = (atts || []).filter((a: any) =>
        isStatus(
          a.status,
          "Sakit",
          "Alpha",
          "Cuti",
          "Absent",
          "SAKIT",
          "ALPA",
          "CUTI",
          "TIDAK HADIR",
          "TIDAK_HADIR",
          "OFF",
          "IZIN"
        )
      ).length;

      const now = new Date();
      const monthPayroll = (sals || [])
        .filter((s: any) => {
          const d = new Date(s.periodeAkhir || s.tanggalGaji || s.createdAt);
          return (
            !isNaN(d.getTime()) &&
            d.getMonth() === now.getMonth() &&
            d.getFullYear() === now.getFullYear()
          );
        })
        .reduce((t: number, s: any) => t + (Number(s.totalGaji) || Number(s.totalGajiBersih) || 0), 0);

      const unpaid = (sals || []).filter(
        (s: any) => (s.statusPembayaran || "").toLowerCase() !== "dibayar"
      ).length;

      const pending = (lvs || []).filter(
        (l: any) => (l.status || "").toLowerCase() === "pending"
      ).length;

      setStats({
        totalEmployees: (emps || []).length,
        todayPresent: present,
        todayLate: late,
        todayAbsent: absent,
        pendingLeaves: pending,
        totalViolations: (viols || []).length,
        monthlyPayroll: monthPayroll,
        unpaidSalaries: unpaid,
      });
    } catch (err: any) {
      setError(err.message || "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const empName = (id: any) => {
    const e = employees.find((emp) => String(emp.id) === String(id));
    return e?.namaLengkap || e?.name || "-";
  };

  if (loading) {
    return <LoadingSkeleton variant="dashboard" />;
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={loadData} />;
  }

  const flaggedAttendance = recentAttendance.filter(
    (a: any) => !isStatus(a.status, "HADIR", "PRESENT")
  );
  const flaggedSummary = flaggedAttendance
    .slice(0, 3)
    .map((a: any) => {
      const name = empName(a.karyawanId || a.karyawan?.id);
      const label = formatAttendanceStatusLabel(a.status).toLowerCase();
      const dt = new Date(a.tanggal || a.date || a.createdAt).toLocaleDateString("id-ID");
      return `${name} (${label}, ${dt})`;
    })
    .join(", ");

  const leaveSummary =
    (stats?.pendingLeaves || 0) === 0
      ? "Tidak ada pengajuan cuti yang menunggu."
      : `${stats?.pendingLeaves} pengajuan cuti sedang menunggu persetujuan.`;

  const todayFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <BentoGrid>
      <section className="hrd-tile hrd-c7">
        <p className="dim m-0 mb-1.5 text-[14px] capitalize">{todayFormatted}</p>
        <h1 className="m-0 text-[clamp(28px,3.4vw,42px)] font-bold leading-[1.12] tracking-[-0.02em]">
          {getHeroHeading(flaggedAttendance.length)}
        </h1>
        <p className="dim m-0 mt-3 text-[17px]">
          {flaggedSummary ? `${flaggedSummary}. ` : ""}
          {leaveSummary}
        </p>
        <div className="hrd-actions mt-5">
          <Link href="/dashboard/employees/new" className="hrd-btn primary">
            Tambah karyawan
          </Link>
          <Link href="/dashboard/attendance/new" className="hrd-btn">
            Input absensi massal
          </Link>
          <Link href="/dashboard/attendance" className="hrd-btn">
            Export laporan harian
          </Link>
          <Link href="/dashboard/salary" className="hrd-btn">
            Proses gaji
          </Link>
        </div>
      </section>

      <StatTile
        span={5}
        tone="accent"
        label="Payroll bulan ini"
        value={fmtCurrency(stats?.monthlyPayroll || 0)}
        note={`${stats?.unpaidSalaries || 0} belum dibayar`}
      />

      <StatTile
        span={3}
        label="Karyawan aktif"
        value={stats?.totalEmployees || 0}
        note="Total data karyawan"
      />

      <StatTile
        span={5}
        label="Total kehadiran"
        value={stats?.todayPresent || 0}
        note={`Terlambat ${stats?.todayLate || 0}, tidak hadir ${stats?.todayAbsent || 0}`}
      />

      <StatTile
        span={4}
        label="Cuti pending"
        value={stats?.pendingLeaves || 0}
        note={
          (stats?.pendingLeaves || 0) === 0
            ? `Tidak ada yang menunggu · ${stats?.totalViolations || 0} pelanggaran`
            : `${stats?.totalViolations || 0} catatan pelanggaran`
        }
      />

      <BentoTile
        span={7}
        title="Absensi terbaru"
        topRight={<Link href="/dashboard/attendance">Lihat semua</Link>}
      >
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Karyawan</th>
                <th>Tanggal</th>
                <th>Masuk</th>
                <th>Pulang</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentAttendance.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={5}>Belum ada data absensi terbaru.</td>
                </tr>
              ) : (
                recentAttendance.map((a: any) => {
                  const tone = getAttendanceTone(a.status);
                  const rowFlagClass =
                    tone === "warn"
                      ? "row-flag"
                      : tone === "danger"
                        ? "row-flag danger"
                        : "";
                  return (
                    <tr key={a.id} className={rowFlagClass}>
                      <td className="cap strong">
                        {(empName(a.karyawanId || a.karyawan?.id) || "-").toLowerCase()}
                      </td>
                      <td className="dim">
                        {new Date(a.tanggal || a.date || a.createdAt).toLocaleDateString("id-ID")}
                      </td>
                      <td className="dim">{a.waktuMasuk || a.checkIn || "–"}</td>
                      <td className="dim">{a.waktuPulang || a.checkOut || "–"}</td>
                      <td>
                        <StatusText tone={tone}>
                          {formatAttendanceStatusLabel(a.status)}
                        </StatusText>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </BentoTile>

      <div className="hrd-stack hrd-c5">
        <BentoTile
          span={12}
          title="Karyawan terbaru"
          topRight={<Link href="/dashboard/employees">Lihat semua</Link>}
        >
          {recentEmployees.length === 0 ? (
            <EmptyState
              title="Belum ada data karyawan."
              description="Data karyawan baru akan muncul di sini."
            />
          ) : (
            <ul className="hrd-list">
              {recentEmployees.map((emp: any) => (
                <li key={emp.id}>
                  <span className="cap">
                    {(emp.namaLengkap || emp.name || "-").toLowerCase()}
                  </span>
                  <span className="dim">
                    {emp.jabatan || emp.position || "-"},{" "}
                    {(emp.statusKaryawan || emp.status || "Aktif").toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </BentoTile>

        <BentoTile
          span={12}
          title="Cuti terbaru"
          topRight={<Link href="/dashboard/leave">Lihat semua</Link>}
        >
          {recentLeaves.length === 0 ? (
            <EmptyState
              title="Belum ada pengajuan cuti."
              description="Pengajuan baru akan muncul di sini."
            />
          ) : (
            <ul className="hrd-list">
              {recentLeaves.map((c: any) => (
                <li key={c.id}>
                  <span className="cap">
                    {(empName(c.karyawanId || c.karyawan?.id) || "-").toLowerCase()}
                  </span>
                  <span className="dim">
                    {c.jenisCuti || c.type || "-"} · {c.status || "-"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </BentoTile>
      </div>
    </BentoGrid>
  );
}
