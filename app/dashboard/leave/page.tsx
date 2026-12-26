"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/overlay/dropdown-menu";
import { leaveAPI } from "@/lib/api";
import { normalizeRole } from "@/lib/auth/roles";
import {
  formatDateDdMmYyyy,
  getLeaveScheduleProgress,
  getTodayWibDateStr,
  isAnnualLeaveType,
  toLeaveDateKey,
} from "@/lib/cuti-display";
import {
  PageHeader,
  BentoGrid,
  BentoTile,
  StatTile,
  StatusText,
  Tag,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

export default function LeavePage() {
  const { data: session } = useSession();
  const [leaveData, setLeaveData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [employeeLeaveInfo, setEmployeeLeaveInfo] = useState<{
    [key: string]: any;
  }>({});
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [endEarlyTarget, setEndEarlyTarget] = useState<any | null>(null);
  const [endEarlyReturnDate, setEndEarlyReturnDate] = useState("");
  const [endEarlyNote, setEndEarlyNote] = useState("");
  const [submittingEndEarly, setSubmittingEndEarly] = useState(false);
  const [endEarlyError, setEndEarlyError] = useState("");

  const isHRD = useMemo(() => {
    if (session?.user?.role) {
      return normalizeRole(session.user.role) === "HRD";
    }
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("user");
        if (raw) {
          const parsed = JSON.parse(raw);
          return normalizeRole(parsed?.role || parsed?.roles) === "HRD";
        }
      } catch {
        return false;
      }
    }
    return false;
  }, [session?.user?.role]);

  const todayWibKey = getTodayWibDateStr();

  const fetchLeaves = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await leaveAPI.getAll();
      setLeaveData(data);
      setFilteredData(data);

      const uniqueKaryawanIds: string[] = Array.from(
        new Set<string>(
          (data || [])
            .map((l: any) => l?.karyawan?.id)
            .filter(Boolean)
            .map((id: any) => String(id))
        )
      );

      const entries = await Promise.all(
        uniqueKaryawanIds.map(async (kId) => {
          try {
            const info = await leaveAPI.getEmployeeLeaveInfo(kId);
            return [kId, info] as const;
          } catch {
            return [kId, null] as const;
          }
        })
      );

      const leaveInfoMap: { [key: string]: any } = {};
      for (const [kId, info] of entries) {
        if (info) leaveInfoMap[kId] = info;
      }
      setEmployeeLeaveInfo(leaveInfoMap);
    } catch {
      setError("Gagal memuat data cuti");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLeaves();
  }, []);

  // Handler
  const handleSearch = (term: string) => {
    setSearchTerm(term);
    filterData(term, typeFilter, statusFilter);
  };

  const filterData = (search: string, type: string, status: string) => {
    let filtered = leaveData;
    if (search) {
      filtered = filtered.filter(
        (item) =>
          item.karyawan?.nama?.toLowerCase().includes(search.toLowerCase()) ||
          item.karyawan?.nip?.toLowerCase().includes(search.toLowerCase())
      );
    }
    if (type !== "all") {
      filtered = filtered.filter((item) =>
        item.jenisCuti.toLowerCase().includes(type.toLowerCase())
      );
    }
    if (status !== "all") {
      filtered = filtered.filter(
        (item) => item.status.toLowerCase() === status.toLowerCase()
      );
    }
    setFilteredData(filtered);
  };

  useEffect(() => {
    filterData(searchTerm, typeFilter, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, statusFilter, leaveData]);

  const handleApprove = async (id: string) => {
    try {
      setError("");
      setActionSuccess("");
      await leaveAPI.approve(id);
      const target = leaveData.find((item) => item.id === id);
      setLeaveData((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "APPROVED" } : item
        )
      );
      setFilteredData((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "APPROVED" } : item
        )
      );
      if (target?.karyawan?.id) {
        try {
          const info = await leaveAPI.getEmployeeLeaveInfo(
            String(target.karyawan.id)
          );
          setEmployeeLeaveInfo((prev) => ({
            ...prev,
            [String(target.karyawan.id)]: info,
          }));
        } catch {}
      }
      setActionSuccess("Pengajuan cuti berhasil disetujui.");
    } catch (err: any) {
      setError(err?.message || "Gagal menyetujui pengajuan cuti");
    }
  };
  const handleReject = async () => {
    if (!rejectId || !rejectReason.trim()) return;
    try {
      setError("");
      setActionSuccess("");
      await leaveAPI.reject(rejectId, rejectReason);
      setLeaveData((prev) =>
        prev.map((item) =>
          item.id === rejectId
            ? { ...item, status: "REJECTED", alasan: rejectReason }
            : item
        )
      );
      setFilteredData((prev) =>
        prev.map((item) =>
          item.id === rejectId
            ? { ...item, status: "REJECTED", alasan: rejectReason }
            : item
        )
      );
      setActionSuccess("Pengajuan cuti telah ditolak.");
    } catch (err: any) {
      setError(err?.message || "Gagal menolak pengajuan cuti");
    }
    setRejectId(null);
    setRejectReason("");
  };

  const openEndEarlyModal = (leave: any) => {
    const startKey = toLeaveDateKey(leave.tanggalMulai) || todayWibKey;
    const endKey = toLeaveDateKey(leave.tanggalSelesai) || todayWibKey;
    const defaultReturn =
      todayWibKey >= startKey && todayWibKey <= endKey ? todayWibKey : startKey;
    setEndEarlyTarget(leave);
    setEndEarlyReturnDate(defaultReturn);
    setEndEarlyNote("");
    setEndEarlyError("");
  };

  const handleConfirmEndEarly = async () => {
    if (!endEarlyTarget || !endEarlyReturnDate) return;
    setSubmittingEndEarly(true);
    setEndEarlyError("");
    setError("");
    setActionSuccess("");
    try {
      const res = await leaveAPI.endEarly(String(endEarlyTarget.id), {
        tanggalMasukKembali: endEarlyReturnDate,
        catatan: endEarlyNote.trim() || undefined,
      });

      setLeaveData((prev) =>
        prev.map((item) =>
          String(item.id) === String(endEarlyTarget.id)
            ? {
                ...item,
                status: res.cuti.status,
                tanggalSelesai: res.cuti.tanggalSelesai,
                jumlahHari: res.cuti.jumlahHari,
                keterangan: res.cuti.keterangan ?? item.keterangan,
                alasan: res.cuti.alasan ?? item.alasan,
              }
            : item
        )
      );

      if (res.updatedQuota && endEarlyTarget?.karyawan?.id) {
        const kId = String(endEarlyTarget.karyawan.id);
        setEmployeeLeaveInfo((prev) => ({
          ...prev,
          [kId]: {
            ...(prev[kId] || {}),
            jumlahCutiTahunIni: res.updatedQuota!.terpakai,
            terpakai: res.updatedQuota!.terpakai,
            sisaCuti: res.updatedQuota!.sisa,
            batasMaksimal: res.updatedQuota!.jatahAwal,
            tahun: res.updatedQuota!.tahun,
          },
        }));
      }

      const absensiReminder =
        res.existingAbsensiCount > 0
          ? ` Catatan: terdapat ${res.existingAbsensiCount} absensi tercatat pada rentang tanggal masuk kembali — silakan sesuaikan ke Hadir di halaman Absensi bila perlu.`
          : "";
      const quotaReminder =
        res.updatedQuota && res.updatedQuota.returnedDays > 0
          ? ` (${res.updatedQuota.returnedDays} hari kuota tahunan dikembalikan)`
          : "";
      setActionSuccess(`${res.message}${quotaReminder}${absensiReminder}`);
      setEndEarlyTarget(null);
      setEndEarlyReturnDate("");
      setEndEarlyNote("");
    } catch (err: any) {
      setEndEarlyError(
        err?.message || "Gagal mengakhiri cuti lebih awal"
      );
    } finally {
      setSubmittingEndEarly(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "APPROVED":
        return <StatusText tone="ok">Disetujui</StatusText>;
      case "PENDING":
        return <StatusText tone="warn">Pending</StatusText>;
      case "REJECTED":
        return <StatusText tone="danger">Ditolak</StatusText>;
      default:
        return <StatusText tone="plain">{status}</StatusText>;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "CUTI_TAHUNAN":
        return <Tag>Cuti Tahunan</Tag>;
      case "CUTI_MELAHIRKAN":
        return <Tag>Cuti Melahirkan</Tag>;
      case "CUTI_LAINNYA":
        return <Tag>Cuti Lainnya</Tag>;
      default:
        return <Tag>{type}</Tag>;
    }
  };

  const leaveStats = {
    total: leaveData.length,
    approved: leaveData.filter((item) => item.status === "APPROVED").length,
    pending: leaveData.filter((item) => item.status === "PENDING").length,
    rejected: leaveData.filter((item) => item.status === "REJECTED").length,
    totalDays: leaveData
      .filter((item) => item.status === "APPROVED")
      .reduce(
        (sum, item) =>
          sum +
          (new Date(item.tanggalSelesai).getTime() -
            new Date(item.tanggalMulai).getTime()) /
            (1000 * 3600 * 24) +
          1,
        0
      ),
  };

  const maxConfiguredLimit = Math.max(
    0,
    ...Object.values(employeeLeaveInfo).map((info: any) =>
      Number(info?.batasMaksimal || 0)
    )
  );

  if (loading) {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Cuti"
        description="Kelola pengajuan cuti karyawan"
        actions={
          <Link href="/dashboard/leave/new" className="hrd-btn primary">
            Ajukan cuti
          </Link>
        }
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} onRetry={() => void fetchLeaves()} />
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="hrd-tile mb-3.5 border-l-2 border-l-[var(--ok)] text-[14px] text-[var(--ink)]"
        >
          {actionSuccess}
        </div>
      )}

      <BentoGrid>
        <StatTile
          span={2}
          label="Total pengajuan"
          value={leaveStats.total}
          note="Bulan ini"
        />
        <StatTile
          span={2}
          label="Disetujui"
          value={leaveStats.approved}
          valueTone="ok"
          note="Pengajuan"
        />
        <StatTile
          span={2}
          label="Pending"
          value={leaveStats.pending}
          valueTone="warn"
          note="Pengajuan"
        />
        <StatTile
          span={2}
          label="Ditolak"
          value={leaveStats.rejected}
          valueTone="danger"
          note="Pengajuan"
        />
        <StatTile
          span={2}
          label="Total hari cuti"
          value={leaveStats.totalDays}
          note="Hari kerja"
        />
        <StatTile
          span={2}
          label="Batas cuti/tahun"
          value={maxConfiguredLimit || 12}
          note="Maksimal kuota aktif"
        />

        <BentoTile
          span={12}
          title="Daftar pengajuan cuti"
          subtitle="Kelola dan setujui pengajuan cuti karyawan"
        >
          <div className="hrd-bar mb-3.5">
            <div className="grow">
              <input
                type="text"
                className="hrd-input"
                placeholder="Cari berdasarkan nama atau NIP"
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter jenis cuti"
              className="hrd-select w-auto min-w-[170px]"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Semua jenis</option>
              <option value="tahunan">Cuti tahunan</option>
              <option value="melahirkan">Cuti melahirkan</option>
              <option value="lainnya">Cuti lainnya</option>
            </select>
            <select
              aria-label="Filter status cuti"
              className="hrd-select w-auto min-w-[155px]"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Semua status</option>
              <option value="disetujui">Disetujui</option>
              <option value="pending">Pending</option>
              <option value="ditolak">Ditolak</option>
            </select>
          </div>

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th>Jenis cuti</th>
                  <th>Tanggal mulai</th>
                  <th>Tanggal selesai</th>
                  <th>Durasi</th>
                  <th>Alasan</th>
                  <th>Status</th>
                  <th>Sisa hari</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length === 0 ? (
                  <tr className="empty-row">
                    <td colSpan={9}>Tidak ada data cuti yang ditemukan.</td>
                  </tr>
                ) : (
                  filteredData.map((leave) => (
                    <tr key={leave.id}>
                      <td>
                        <b className="strong block">{leave.karyawan?.nama || "-"}</b>
                        <span className="dim mono text-[14px]">
                          {leave.karyawan?.nip || "-"}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {getTypeBadge(leave.jenisCuti)}
                          {leave.jenisCuti === "CUTI_LAINNYA" &&
                          leave.labelCustom ? (
                            <span className="dim">({leave.labelCustom})</span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        {new Date(leave.tanggalMulai).toLocaleDateString("id-ID")}
                      </td>
                      <td>
                        {new Date(leave.tanggalSelesai).toLocaleDateString("id-ID")}
                      </td>
                      <td>
                        {Math.ceil(
                          (new Date(leave.tanggalSelesai).getTime() -
                            new Date(leave.tanggalMulai).getTime()) /
                            (1000 * 3600 * 24)
                        ) + 1}{" "}
                        hari
                      </td>
                      <td className="max-w-[220px] truncate">{leave.alasan}</td>
                      <td>{getStatusBadge(leave.status)}</td>
                      <td>
                        {(() => {
                          const isTahunan = isAnnualLeaveType(leave.jenisCuti);
                          const schedule = getLeaveScheduleProgress(leave);
                          const info = employeeLeaveInfo[leave.karyawan?.id];

                          if (isTahunan) {
                            const batas = Math.max(
                              1,
                              Number(info?.batasMaksimal || 12)
                            );
                            const sisa = Math.max(
                              0,
                              Number(info?.sisaCuti || 0)
                            );
                            const persen = Math.max(
                              0,
                              Math.min(100, (sisa / batas) * 100)
                            );
                            return (
                              <div className="min-w-[165px]">
                                {info ? (
                                  <>
                                    <span className="text-[14px] font-medium tabular-nums">
                                      {sisa}/{batas} hari
                                    </span>
                                    <div className="hrd-prog">
                                      <i style={{ width: `${persen}%` }} />
                                    </div>
                                    <span className="dim block mt-0.5 text-[11px]">
                                      Kuota cuti tahunan {info.tahun || ""}
                                    </span>
                                  </>
                                ) : (
                                  <span className="dim">-</span>
                                )}
                                {schedule?.phase === "ACTIVE" && (
                                  <Tag className="mt-1.5 border-[var(--warn)] text-[var(--warn)]">
                                    Berjalan · sisa {schedule.remainingDays} hari lagi s/d{" "}
                                    {schedule.endDateFormatted}
                                  </Tag>
                                )}
                                {schedule?.phase === "UPCOMING" && (
                                  <span className="dim block mt-1 text-[12px]">
                                    Mulai {schedule.daysUntilStart} hari lagi
                                  </span>
                                )}
                              </div>
                            );
                          }

                          if (schedule?.phase === "ACTIVE") {
                            return (
                              <div className="min-w-[175px]">
                                <span className="block text-[14px] font-semibold text-[var(--warn)] tabular-nums">
                                  {schedule.remainingDays === 0
                                    ? "Hari terakhir cuti"
                                    : `Sisa ${schedule.remainingDays} hari lagi`}
                                </span>
                                <div className="hrd-prog">
                                  <i
                                    style={{
                                      width: `${schedule.remainingPercent}%`,
                                      background: "var(--warn)",
                                    }}
                                  />
                                </div>
                                <span className="dim block mt-0.5 text-[12px] tabular-nums">
                                  s/d {schedule.endDateFormatted} · {schedule.totalDays} hari total
                                </span>
                                <span className="dim block text-[11px]">
                                  Tidak potong kuota tahunan
                                </span>
                              </div>
                            );
                          }

                          if (schedule?.phase === "UPCOMING") {
                            return (
                              <div className="min-w-[165px]">
                                <span className="block text-[14px] font-medium tabular-nums">
                                  Mulai {schedule.daysUntilStart} hari lagi
                                </span>
                                <span className="dim block text-[12px]">
                                  {schedule.totalDays} hari · Tidak potong kuota tahunan
                                </span>
                              </div>
                            );
                          }

                          if (schedule?.phase === "ENDED") {
                            return (
                              <div className="min-w-[165px]">
                                <span className="block text-[14px] text-[var(--ink2)]">
                                  Selesai ({schedule.totalDays} hari)
                                </span>
                                <span className="dim block text-[11px]">
                                  Tidak potong kuota tahunan
                                </span>
                              </div>
                            );
                          }

                          return (
                            <div className="min-w-[165px]">
                              <span className="dim block text-[14px]">
                                {schedule ? `${schedule.totalDays} hari` : "-"}
                              </span>
                              <span className="dim block text-[11px]">
                                Tidak potong kuota tahunan
                              </span>
                            </div>
                          );
                        })()}
                      </td>
                      <td>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="hrd-btn sm">
                              Aksi
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                            {leave.karyawan?.id && (
                              <DropdownMenuItem asChild>
                                <Link
                                  href={`/dashboard/employees/${leave.karyawan.id}`}
                                >
                                  Lihat detail karyawan
                                </Link>
                              </DropdownMenuItem>
                            )}
                            {isHRD &&
                              leave.status === "APPROVED" &&
                              (() => {
                                const endKey = toLeaveDateKey(leave.tanggalSelesai);
                                return Boolean(endKey && todayWibKey <= endKey);
                              })() && (
                                <DropdownMenuItem
                                  onClick={() => openEndEarlyModal(leave)}
                                >
                                  Akhiri cuti lebih awal
                                </DropdownMenuItem>
                              )}
                            {leave.status === "PENDING" && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => handleApprove(leave.id)}
                                >
                                  Setujui
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-[var(--danger)]"
                                  onClick={() => {
                                    setRejectId(leave.id);
                                    setRejectReason("");
                                  }}
                                >
                                  Tolak
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </BentoTile>
      </BentoGrid>

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section className="hrd-tile w-[min(460px,100%)]">
            <div className="hrd-tile-top">
              <h2>Tolak pengajuan cuti</h2>
            </div>
            <p className="dim m-0 mb-3 text-[14px]">
              Masukkan alasan penolakan untuk karyawan ini.
            </p>
            <div className="hrd-field">
              <label htmlFor="reject-reason">Alasan penolakan</label>
              <textarea
                id="reject-reason"
                className="hrd-textarea"
                placeholder="Alasan penolakan..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                autoFocus
              />
            </div>
            <div className="hrd-form-foot">
              <button
                type="button"
                className="hrd-btn"
                onClick={() => {
                  setRejectId(null);
                  setRejectReason("");
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="hrd-btn danger"
                onClick={handleReject}
                disabled={!rejectReason.trim()}
              >
                Tolak cuti
              </button>
            </div>
          </section>
        </div>
      )}

      {endEarlyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section className="hrd-tile w-[min(520px,100%)] space-y-3">
            <div className="hrd-tile-top">
              <div>
                <h2>Akhiri cuti lebih awal</h2>
                <span className="dim text-[13px]">
                  {endEarlyTarget.karyawan?.nama || "-"} ·{" "}
                  {endEarlyTarget.jenisCuti === "CUTI_MELAHIRKAN"
                    ? "Cuti Melahirkan"
                    : endEarlyTarget.jenisCuti === "CUTI_LAINNYA"
                      ? endEarlyTarget.labelCustom || "Cuti Lainnya"
                      : "Cuti Tahunan"}
                </span>
              </div>
            </div>

            {(() => {
              const startKey = toLeaveDateKey(endEarlyTarget.tanggalMulai) || "";
              const endKey = toLeaveDateKey(endEarlyTarget.tanggalSelesai) || "";
              const prevDayKey = (() => {
                if (!endEarlyReturnDate) return "";
                const ms = new Date(`${endEarlyReturnDate}T00:00:00.000Z`).getTime() - 86400000;
                return new Date(ms).toISOString().slice(0, 10);
              })();
              const isFullCancel = Boolean(
                endEarlyReturnDate && startKey && endEarlyReturnDate === startKey
              );

              return (
                <div className="space-y-3 text-[14px]">
                  <p className="dim m-0">
                    Rentang cuti tercatat:{" "}
                    <strong className="text-[var(--ink)]">
                      {formatDateDdMmYyyy(startKey)} s/d {formatDateDdMmYyyy(endKey)}
                    </strong>
                  </p>

                  <div className="hrd-field">
                    <label htmlFor="end-early-date">
                      Tanggal mulai masuk kerja kembali
                    </label>
                    <input
                      id="end-early-date"
                      type="date"
                      className="hrd-input"
                      min={startKey}
                      max={endKey}
                      value={endEarlyReturnDate}
                      onChange={(e) => setEndEarlyReturnDate(e.target.value)}
                      disabled={submittingEndEarly}
                    />
                  </div>

                  {endEarlyReturnDate && (
                    <div className="border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-3.5 py-2.5 text-[13px] text-[var(--ink)]">
                      {isFullCancel ? (
                        <p className="m-0">
                          Karyawan masuk tepat pada hari pertama cuti (
                          <strong>{formatDateDdMmYyyy(endEarlyReturnDate)}</strong>)
                          → pengajuan cuti ini akan dibatalkan penuh dan absensi
                          mulai tanggal tersebut terbuka untuk Hadir.
                        </p>
                      ) : (
                        <p className="m-0">
                          Tanggal selesai cuti dipotong menjadi{" "}
                          <strong>{formatDateDdMmYyyy(prevDayKey)}</strong>. Mulai{" "}
                          <strong>{formatDateDdMmYyyy(endEarlyReturnDate)}</strong>,
                          absensi otomatis terbuka untuk diinput Hadir.
                        </p>
                      )}
                      {isAnnualLeaveType(endEarlyTarget.jenisCuti) && (
                        <p className="m-0 mt-1 text-[var(--ink2)]">
                          Sisa kuota cuti tahunan untuk hari kerja yang batal
                          akan dikembalikan otomatis.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="hrd-field">
                    <label htmlFor="end-early-note">Catatan (opsional)</label>
                    <input
                      id="end-early-note"
                      type="text"
                      className="hrd-input"
                      placeholder="Misal: Masuk kerja lebih cepat sesuai konfirmasi"
                      value={endEarlyNote}
                      onChange={(e) => setEndEarlyNote(e.target.value)}
                      maxLength={120}
                      disabled={submittingEndEarly}
                    />
                  </div>
                </div>
              );
            })()}

            {endEarlyError && (
              <p className="m-0 text-[13px] text-[var(--danger)]" role="alert">
                {endEarlyError}
              </p>
            )}

            <div className="hrd-form-foot">
              <button
                type="button"
                className="hrd-btn"
                disabled={submittingEndEarly}
                onClick={() => {
                  setEndEarlyTarget(null);
                  setEndEarlyReturnDate("");
                  setEndEarlyNote("");
                  setEndEarlyError("");
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="hrd-btn primary"
                disabled={submittingEndEarly || !endEarlyReturnDate}
                onClick={handleConfirmEndEarly}
              >
                {submittingEndEarly ? "Menyimpan..." : "Simpan & Buka Absensi"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
