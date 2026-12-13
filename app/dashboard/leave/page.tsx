"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/overlay/dropdown-menu";
import { leaveAPI } from "@/lib/api";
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
  // State dan hooks HARUS di dalam function component
  const [leaveData, setLeaveData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [employeeLeaveInfo, setEmployeeLeaveInfo] = useState<{
    [key: string]: any;
  }>({});
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    setLoading(true);
    leaveAPI
      .getAll()
      .then(async (data) => {
        setLeaveData(data);
        setFilteredData(data);

        // Ambil informasi cuti untuk setiap karyawan
        const leaveInfoMap: { [key: string]: any } = {};
        for (const leave of data) {
          if (leave.karyawan?.id && !leaveInfoMap[leave.karyawan.id]) {
            try {
              const info = await leaveAPI.getEmployeeLeaveInfo(
                leave.karyawan.id.toString()
              );
              leaveInfoMap[leave.karyawan.id] = info;
            } catch (err) {
              console.error(
                "Gagal mengambil informasi cuti untuk karyawan:",
                leave.karyawan.id
              );
            }
          }
        }
        setEmployeeLeaveInfo(leaveInfoMap);
      })
      .catch(() => setError("Gagal memuat data cuti"))
      .finally(() => setLoading(false));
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
      await leaveAPI.approve(id);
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
    } catch {}
  };
  const handleReject = async () => {
    if (!rejectId || !rejectReason.trim()) return;
    try {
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
    } catch {}
    setRejectId(null);
    setRejectReason("");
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
          <ErrorBanner message={error} onRetry={() => window.location.reload()} />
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
                        {employeeLeaveInfo[leave.karyawan?.id] ? (
                          (() => {
                            const info = employeeLeaveInfo[leave.karyawan?.id];
                            const batas = Math.max(
                              1,
                              Number(info?.batasMaksimal || 1)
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
                              <div className="min-w-[110px]">
                                <span className="text-[14px] font-medium">
                                  {sisa}/{batas} hari
                                </span>
                                <div className="hrd-prog">
                                  <i style={{ width: `${persen}%` }} />
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <span className="dim">-</span>
                        )}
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
    </div>
  );
}
