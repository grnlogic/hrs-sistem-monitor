"use client";

import React, { useMemo, useState } from "react";
import {
  BentoGrid,
  BentoTile,
  EmptyState,
  ErrorBanner,
  StatTile,
  StatusText,
  Tag,
} from "@/components/ui/hrd";
import { employeeAPI, salaryAPI } from "@/lib/api";
import {
  formatCurrency,
  formatPeriodeGaji,
  getLokasiBadge,
  getSalaryEffectiveLocation,
  getSalaryRowKey,
  getStatusBadge,
} from "./utils";

export interface SalarySummaryBucket {
  count: number;
  gajiPokok: number;
  bonus: number;
  potongan: number;
  totalGajiBersih: number;
}

export interface SalarySummaryData {
  karyawanId: string;
  isStaff: boolean;
  filter: {
    startDate: string | null;
    endDate: string | null;
    lokasi: string;
  };
  total: SalarySummaryBucket;
  dibayar: SalarySummaryBucket;
  belumDibayar: SalarySummaryBucket;
  hasStaffFullPeriodOverflow: boolean;
  staffFullPeriodRows: Array<{
    gajiId: string;
    periodeAwal: string;
    periodeAkhir: string;
    statusPembayaran: string;
  }>;
  piutang: {
    jumlahPiutangAktif: number;
    sisaPiutangAktif: number;
    cicilanPerMingguAktif: number;
    cicilanTerpotongDalamRentang: number;
    cicilanDalamRentangCount: number;
    cicilanSlipGajiDalamRentang: number;
    cicilanUangPribadiDalamRentang: number;
  };
}

interface SalaryRincianData {
  id: string;
  karyawanId: string;
  periodeAwal: string;
  periodeAkhir: string;
  lokasi: string | null;
  lokasiEfektif: string;
  statusPembayaran: string;
  rekapId: string | null;
  rekap: {
    id: string;
    lokasi: string;
    periodeAwal: string;
    periodeAkhir: string;
    dibuatOleh: string;
    diketahuiOleh: string;
  } | null;
  totalHariMasuk: number;
  totalHariSetengahHari: number;
  totalHariEfektif: number;
  gajiPokok: number;
  bonus: number;
  potongan: number;
  totalGaji: number;
  totalGajiBersih: number;
  totalGajiBersihSebelumBulat: number | null;
  potonganPinjaman: number;
  potonganBpjs: number;
  potonganKeterlambatan: number;
  pajakPph21: number;
  potonganSumbangan: number;
  potonganUndangan: number;
  thr: number;
  sisaPiutang: number | null;
  slipGaji: string | null;
  slipGajiUrl: string | null;
  bonusItems: Array<{ id: string; judul: string; nominal: number }>;
  potonganItems: Array<{
    id: string;
    judul: string;
    nominal: number;
    isDefault: boolean;
  }>;
  piutangCicilan: Array<{
    id: string;
    piutangId: string;
    tanggal: string;
    jumlahDipotong: number;
    sisaSaldoSetelah: number;
    pakaiUangPribadi: boolean;
    keterangan: string | null;
  }>;
}

interface SalaryTabProps {
  employeeId: string;
  isStaffEmployee: boolean;
  filteredSalaryHistory: any[];
  salaryRangeStart: string;
  salaryRangeEnd: string;
  setSalaryRangeStart: (value: string) => void;
  setSalaryRangeEnd: (value: string) => void;
  salaryLocationFilter?: string;
  setSalaryLocationFilter?: (val: string) => void;
  salarySummary: SalarySummaryData | null;
  salarySummaryLoading: boolean;
  salarySummaryError: string;
  onRetrySalarySummary: () => void;
  onPreviewSlip?: (fileInfo: {
    nama: string;
    kategori: string;
    tipe: string;
    path: string;
    url: string;
  }) => void;
}

function getFileTypeFromPath(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp") ||
    lower.endsWith(".gif")
  ) {
    return "image";
  }
  if (lower.endsWith(".pdf")) return "pdf";
  return "file";
}

function formatRangeDescription(
  startDate: string,
  endDate: string,
  lokasi: string
) {
  const parts: string[] = [];
  if (startDate && endDate) {
    parts.push(`${startDate} s/d ${endDate}`);
  } else if (startDate) {
    parts.push(`Mulai ${startDate}`);
  } else if (endDate) {
    parts.push(`Sampai ${endDate}`);
  } else {
    parts.push("Semua periode");
  }
  parts.push(lokasi === "ALL" ? "Semua lokasi" : `Lokasi ${lokasi}`);
  return parts.join(" · ");
}

export function SalaryTab({
  employeeId,
  isStaffEmployee,
  filteredSalaryHistory,
  salaryRangeStart,
  salaryRangeEnd,
  setSalaryRangeStart,
  setSalaryRangeEnd,
  salaryLocationFilter = "ALL",
  setSalaryLocationFilter,
  salarySummary,
  salarySummaryLoading,
  salarySummaryError,
  onRetrySalarySummary,
  onPreviewSlip,
}: SalaryTabProps) {
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [rincianById, setRincianById] = useState<
    Record<string, SalaryRincianData>
  >({});
  const [rincianLoading, setRincianLoading] = useState<Record<string, boolean>>(
    {}
  );
  const [rincianError, setRincianError] = useState<Record<string, string>>({});

  const loadRincian = async (gajiId: string) => {
    setRincianLoading((prev) => ({ ...prev, [gajiId]: true }));
    setRincianError((prev) => ({ ...prev, [gajiId]: "" }));
    try {
      const data = await salaryAPI.getRincianById(gajiId);
      setRincianById((prev) => ({ ...prev, [gajiId]: data }));
    } catch (err) {
      setRincianError((prev) => ({
        ...prev,
        [gajiId]:
          err instanceof Error ? err.message : "Gagal memuat rincian gaji",
      }));
    } finally {
      setRincianLoading((prev) => ({ ...prev, [gajiId]: false }));
    }
  };

  const toggleExpandRow = (rowKey: string, gajiId?: string | number) => {
    const nextExpanded = !expandedRows[rowKey];
    setExpandedRows((prev) => ({ ...prev, [rowKey]: nextExpanded }));

    if (nextExpanded && gajiId !== undefined && gajiId !== null) {
      const idStr = String(gajiId);
      if (!rincianById[idStr] && !rincianLoading[idStr]) {
        void loadRincian(idStr);
      }
    }
  };

  const handleOpenSlip = async (
    rincian: SalaryRincianData,
    mode: "preview" | "download"
  ) => {
    if (!rincian.slipGaji) return;
    const serveUrl = employeeAPI.getFileServeUrl(employeeId, rincian.slipGaji);
    const tipe = getFileTypeFromPath(rincian.slipGaji);
    const periodeLabel = formatPeriodeGaji(
      rincian.periodeAwal,
      rincian.periodeAkhir
    );

    if (mode === "preview" && onPreviewSlip && (tipe === "pdf" || tipe === "image")) {
      onPreviewSlip({
        nama: `Slip Gaji (${periodeLabel})`,
        kategori: "Slip Gaji",
        tipe,
        path: rincian.slipGaji,
        url: serveUrl,
      });
      return;
    }

    try {
      const blob = await employeeAPI.fetchProtectedFileBlob(serveUrl);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      const ext = rincian.slipGaji.split(".").pop() || "pdf";
      link.download = `slip-gaji-${rincian.id}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      alert("Gagal mengunduh file slip gaji");
    }
  };

  const isRowOverflowingFilter = (salary: any) => {
    if (!isStaffEmployee && !salarySummary?.isStaff) return false;
    if (!salaryRangeStart && !salaryRangeEnd) return false;
    const periodStart = salary?.periodeAwal
      ? new Date(String(salary.periodeAwal).slice(0, 10) + "T00:00:00.000Z")
      : null;
    const periodEnd = salary?.periodeAkhir
      ? new Date(String(salary.periodeAkhir).slice(0, 10) + "T00:00:00.000Z")
      : null;
    if (!periodStart || !periodEnd) return false;
    const filterStart = salaryRangeStart
      ? new Date(salaryRangeStart + "T00:00:00.000Z")
      : null;
    const filterEnd = salaryRangeEnd
      ? new Date(salaryRangeEnd + "T00:00:00.000Z")
      : null;
    return (
      Boolean(filterStart && periodStart < filterStart) ||
      Boolean(filterEnd && periodEnd > filterEnd)
    );
  };

  // Hitung read-only jumlah baris bonus/potongan ganda per grup (rekapId atau minggu+lokasi) untuk Non-Staff
  const duplicateBonusPotonganCountByRowKey = useMemo(() => {
    const map = new Map<string, number>();
    if (isStaffEmployee || salarySummary?.isStaff) return map;

    const getGroupKey = (salary: any): string | null => {
      const lokasi = String(getSalaryEffectiveLocation(salary) || "").toUpperCase();
      if (salary?.rekapId) return `rekap:${salary.rekapId}:${lokasi}`;
      const startStr = salary?.periodeAwal ? String(salary.periodeAwal).slice(0, 10) : "";
      const endStr = salary?.periodeAkhir ? String(salary.periodeAkhir).slice(0, 10) : "";
      if (!startStr || startStr !== endStr) return null;
      const d = new Date(`${startStr}T00:00:00.000Z`);
      if (Number.isNaN(d.getTime())) return null;
      // Anchor ke hari Minggu awal minggu (sama dengan pola periode Minggu–Sabtu Non-Staff)
      const sunday = new Date(d);
      sunday.setUTCDate(d.getUTCDate() - d.getUTCDay());
      return `week:${sunday.toISOString().slice(0, 10)}:${lokasi}`;
    };

    const hasBonusPotongan = (salary: any) =>
      Number(salary?.bonus || 0) > 0 ||
      Number(salary?.potongan || 0) > 0 ||
      Number(salary?.potonganPinjaman || 0) > 0 ||
      Number(salary?.potonganBpjs || 0) > 0;

    const countsByGroup = new Map<string, number>();
    const rowGroupKeys: Array<{ rowKey: string; groupKey: string }> = [];

    filteredSalaryHistory.forEach((salary, idx) => {
      const rowKey = getSalaryRowKey(salary, idx);
      const groupKey = getGroupKey(salary);
      if (!groupKey || !hasBonusPotongan(salary)) return;
      countsByGroup.set(groupKey, (countsByGroup.get(groupKey) || 0) + 1);
      rowGroupKeys.push({ rowKey, groupKey });
    });

    for (const { rowKey, groupKey } of rowGroupKeys) {
      const cnt = countsByGroup.get(groupKey) || 0;
      if (cnt > 1) {
        map.set(rowKey, cnt);
      }
    }
    return map;
  }, [filteredSalaryHistory, isStaffEmployee, salarySummary?.isStaff]);

  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Filter riwayat gaji"
        subtitle="Histori pembayaran gaji karyawan"
      >
        <div className="hrd-form cols4 items-end">
          <div className="hrd-field">
            <label htmlFor="salary-start">Dari tanggal</label>
            <input
              id="salary-start"
              type="date"
              className="hrd-input"
              value={salaryRangeStart}
              onChange={(event) => setSalaryRangeStart(event.target.value)}
            />
          </div>
          <div className="hrd-field">
            <label htmlFor="salary-end">Sampai tanggal</label>
            <input
              id="salary-end"
              type="date"
              className="hrd-input"
              value={salaryRangeEnd}
              onChange={(event) => setSalaryRangeEnd(event.target.value)}
            />
          </div>
          <div className="hrd-field">
            <label htmlFor="salary-loc">Filter lokasi</label>
            <select
              id="salary-loc"
              className="hrd-select"
              value={salaryLocationFilter}
              onChange={(event) =>
                setSalaryLocationFilter &&
                setSalaryLocationFilter(event.target.value)
              }
            >
              <option value="ALL">Semua lokasi</option>
              <option value="PJP">PJP</option>
              <option value="SP">SP</option>
              <option value="PRIMA">PRIMA</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="hrd-btn"
              onClick={() => {
                setSalaryRangeStart("");
                setSalaryRangeEnd("");
                if (setSalaryLocationFilter) setSalaryLocationFilter("ALL");
              }}
            >
              Reset filter
            </button>
          </div>
        </div>
      </BentoTile>

      <BentoTile
        span={7}
        title="Daftar periode gaji"
        subtitle="Klik Detail pada baris mana pun (Dibayar, Draft, maupun Belum Dibayar) untuk membuka rincian lengkap"
      >
        <div
          className="hrd-tbl"
          tabIndex={0}
          role="region"
          aria-label="Daftar periode gaji"
        >
          <table>
            <thead>
              <tr>
                <th>Periode</th>
                <th>Lokasi</th>
                <th className="right">Gaji pokok</th>
                <th className="right">Gaji bersih</th>
                <th>Status</th>
                <th className="right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredSalaryHistory.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={6}>
                    Tidak ada data gaji untuk periode terpilih.
                  </td>
                </tr>
              ) : (
                filteredSalaryHistory.map((salary, idx) => {
                  const rowKey = getSalaryRowKey(salary, idx);
                  const gajiIdStr =
                    salary?.id !== undefined && salary?.id !== null
                      ? String(salary.id)
                      : "";
                  const lokasiGaji = getSalaryEffectiveLocation(salary);
                  const hasMismatch =
                    Array.isArray(salary.mismatches) &&
                    salary.mismatches.length > 0;
                  const isExpanded = Boolean(expandedRows[rowKey]);
                  const rincian = gajiIdStr ? rincianById[gajiIdStr] : undefined;
                  const isLoadingDetail = gajiIdStr
                    ? Boolean(rincianLoading[gajiIdStr])
                    : false;
                  const detailError = gajiIdStr
                    ? rincianError[gajiIdStr] || ""
                    : "";
                  const statusLabel = salary.statusPembayaran || "Belum Dibayar";
                  const overflowsRange = isRowOverflowingFilter(salary);
                  const duplicateBonusPotonganRowsCount =
                    duplicateBonusPotonganCountByRowKey.get(rowKey) || 0;

                  return (
                    <React.Fragment key={rowKey}>
                      <tr className={hasMismatch ? "row-flag" : undefined}>
                        <td className="strong">
                          <div className="grid gap-1">
                            <span className="whitespace-nowrap tabular-nums">
                              {formatPeriodeGaji(
                                salary.periodeAwal,
                                salary.periodeAkhir
                              )}
                            </span>
                            {overflowsRange && (
                              <Tag className="w-fit">mencakup periode penuh</Tag>
                            )}
                            {duplicateBonusPotonganRowsCount > 1 && (
                              <Tag className="w-fit border-[var(--warn)] text-[var(--warn)]">
                                Bonus/potongan ganda terdeteksi pada {duplicateBonusPotonganRowsCount} baris
                              </Tag>
                            )}
                          </div>
                        </td>
                        <td>{getLokasiBadge(lokasiGaji)}</td>
                        <td className="right whitespace-nowrap tabular-nums">
                          {formatCurrency(Number(salary.gajiPokok) || 0)}
                        </td>
                        <td className="right strong whitespace-nowrap tabular-nums">
                          {formatCurrency(Number(salary.totalGajiBersih) || 0)}
                        </td>
                        <td>
                          <div className="grid gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Tag className="whitespace-nowrap">
                                {getStatusBadge(statusLabel)}
                              </Tag>
                              {salary.rekapId && (
                                <span className="dim text-[12px] whitespace-nowrap">
                                  Rekap #{salary.rekapId}
                                </span>
                              )}
                            </div>
                            {hasMismatch && (
                              <span className="text-[13px] text-[var(--warn)]">
                                Absensi di{" "}
                                {salary.mismatches
                                  .map((m: any) => m.lokasiAbsensi)
                                  .join(", ")}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="right whitespace-nowrap">
                          <button
                            type="button"
                            className="hrd-btn sm"
                            aria-expanded={isExpanded}
                            onClick={() => toggleExpandRow(rowKey, salary?.id)}
                          >
                            {isExpanded ? "Tutup" : "Detail"}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr
                          key={`${rowKey}-detail`}
                          className="hover:!bg-transparent"
                        >
                          <td
                            colSpan={6}
                            className="!p-0 border-b border-[var(--line)]"
                          >
                            <div className="bg-[var(--sunken)] p-3 sm:p-4">
                              {isLoadingDetail ? (
                                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4 dim text-[14px]">
                                  Memuat rincian gaji...
                                </div>
                              ) : detailError ? (
                                <div className="rounded-lg border border-[var(--danger)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                                  <span className="text-[var(--danger)]">
                                    {detailError}
                                  </span>
                                  {gajiIdStr && (
                                    <button
                                      type="button"
                                      className="hrd-btn sm"
                                      onClick={() => loadRincian(gajiIdStr)}
                                    >
                                      Muat ulang
                                    </button>
                                  )}
                                </div>
                              ) : rincian ? (
                                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4 grid gap-3.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <b className="text-[15px]">
                                        Rincian Gaji #{rincian.id}
                                      </b>
                                      <Tag>
                                        {getStatusBadge(rincian.statusPembayaran)}
                                      </Tag>
                                      {rincian.rekap && (
                                        <span className="dim text-[13px]">
                                          Rekap #{rincian.rekap.id} · Dibuat:{" "}
                                          {rincian.rekap.dibuatOleh} · Diketahui:{" "}
                                          {rincian.rekap.diketahuiOleh}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {rincian.slipGaji ? (
                                        <>
                                          {(getFileTypeFromPath(
                                            rincian.slipGaji
                                          ) === "pdf" ||
                                            getFileTypeFromPath(
                                              rincian.slipGaji
                                            ) === "image") && (
                                            <button
                                              type="button"
                                              className="hrd-btn sm"
                                              onClick={() =>
                                                handleOpenSlip(
                                                  rincian,
                                                  "preview"
                                                )
                                              }
                                            >
                                              Lihat slip gaji
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            className="hrd-btn sm primary"
                                            onClick={() =>
                                              handleOpenSlip(
                                                rincian,
                                                "download"
                                              )
                                            }
                                          >
                                            Unduh slip gaji
                                          </button>
                                        </>
                                      ) : (
                                        <Tag className="dim">
                                          Slip belum tersedia
                                        </Tag>
                                      )}
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3">
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Gaji pokok
                                      </span>
                                      <b className="tabular-nums">
                                        {formatCurrency(rincian.gajiPokok)}
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Total bonus
                                      </span>
                                      <b className="tabular-nums text-[var(--ok)]">
                                        + {formatCurrency(rincian.bonus)}
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Total potongan
                                      </span>
                                      <b className="tabular-nums text-[var(--danger)]">
                                        - {formatCurrency(rincian.potongan)}
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Gaji bersih
                                      </span>
                                      <b className="tabular-nums">
                                        {formatCurrency(
                                          rincian.totalGajiBersih
                                        )}
                                      </b>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-[13px] px-1">
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Hari masuk
                                      </span>
                                      <b className="tabular-nums">
                                        {rincian.totalHariMasuk} hari
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Setengah hari
                                      </span>
                                      <b className="tabular-nums">
                                        {rincian.totalHariSetengahHari} hari
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Hari efektif
                                      </span>
                                      <b className="tabular-nums">
                                        {rincian.totalHariEfektif} hari
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        THR
                                      </span>
                                      <b className="tabular-nums">
                                        {formatCurrency(rincian.thr)}
                                      </b>
                                    </div>
                                    <div>
                                      <span className="dim block text-[12px]">
                                        Sebelum dibulatkan
                                      </span>
                                      <b className="tabular-nums">
                                        {rincian.totalGajiBersihSebelumBulat !==
                                        null
                                          ? formatCurrency(
                                              rincian.totalGajiBersihSebelumBulat
                                            )
                                          : "-"}
                                      </b>
                                    </div>
                                  </div>

                                  <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3">
                                    <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide dim">
                                      Potongan spesifik
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
                                      <div>
                                        <span className="dim block text-[12px]">
                                          Pinjaman
                                        </span>
                                        <b className="tabular-nums">
                                          {formatCurrency(
                                            rincian.potonganPinjaman
                                          )}
                                        </b>
                                      </div>
                                      <div>
                                        <span className="dim block text-[12px]">
                                          BPJS
                                        </span>
                                        <b className="tabular-nums">
                                          {formatCurrency(rincian.potonganBpjs)}
                                        </b>
                                      </div>
                                      <div>
                                        <span className="dim block text-[12px]">
                                          Keterlambatan
                                        </span>
                                        <b className="tabular-nums">
                                          {formatCurrency(
                                            rincian.potonganKeterlambatan
                                          )}
                                        </b>
                                      </div>
                                      <div>
                                        <span className="dim block text-[12px]">
                                          Pajak PPh 21
                                        </span>
                                        <b className="tabular-nums">
                                          {formatCurrency(rincian.pajakPph21)}
                                        </b>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3">
                                      <div className="mb-2 flex items-center justify-between border-b border-[var(--line)] pb-1.5 text-[13px]">
                                        <b>Rincian bonus</b>
                                        <b className="tabular-nums">
                                          {formatCurrency(rincian.bonus)}
                                        </b>
                                      </div>
                                      {rincian.bonusItems.length === 0 ? (
                                        <p className="dim m-0 text-[13px]">
                                          Tidak ada item di tabel bonus.
                                        </p>
                                      ) : (
                                        <ul className="hrd-list">
                                          {rincian.bonusItems.map((b) => (
                                            <li key={`bonus-item-${b.id}`}>
                                              <span>{b.judul}</span>
                                              <b className="tabular-nums">
                                                {formatCurrency(b.nominal)}
                                              </b>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>

                                    <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3">
                                      <div className="mb-2 flex items-center justify-between border-b border-[var(--line)] pb-1.5 text-[13px]">
                                        <b className="text-[var(--danger)]">
                                          Rincian potongan
                                        </b>
                                        <b className="tabular-nums text-[var(--danger)]">
                                          {formatCurrency(rincian.potongan)}
                                        </b>
                                      </div>
                                      {rincian.potonganItems.length === 0 ? (
                                        <p className="dim m-0 text-[13px]">
                                          Tidak ada item di tabel potongan.
                                        </p>
                                      ) : (
                                        <ul className="hrd-list">
                                          {rincian.potonganItems.map((p) => (
                                            <li key={`potongan-item-${p.id}`}>
                                              <span>
                                                {p.judul}
                                                {p.isDefault ? " (default)" : ""}
                                              </span>
                                              <b className="tabular-nums text-[var(--danger)]">
                                                {formatCurrency(p.nominal)}
                                              </b>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  </div>

                                  {rincian.piutangCicilan.length > 0 && (
                                    <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3">
                                      <div className="mb-1.5 text-[13px] font-semibold">
                                        Cicilan piutang tercatat pada gaji ini
                                      </div>
                                      <ul className="hrd-list">
                                        {rincian.piutangCicilan.map((c) => (
                                          <li key={`gaji-cicilan-${c.id}`}>
                                            <span>
                                              {new Date(
                                                c.tanggal
                                              ).toLocaleDateString("id-ID")}{" "}
                                              ·{" "}
                                              {c.pakaiUangPribadi
                                                ? "Uang pribadi"
                                                : "Slip gaji"}
                                            </span>
                                            <b className="tabular-nums">
                                              {formatCurrency(c.jumlahDipotong)}{" "}
                                              <span className="dim font-normal">
                                                (sisa{" "}
                                                {formatCurrency(
                                                  c.sisaSaldoSetelah
                                                )}
                                                )
                                              </span>
                                            </b>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </BentoTile>

      <div className="hrd-stack hrd-c5">
        {salarySummaryError ? (
          <ErrorBanner
            message={salarySummaryError}
            onRetry={onRetrySalarySummary}
          />
        ) : salarySummaryLoading && !salarySummary ? (
          <BentoTile
            title="Ringkasan gaji &amp; saldo"
            subtitle="Memuat ringkasan..."
          >
            <div className="h-[240px] rounded-lg border border-[var(--line)] bg-[var(--sunken)]" />
          </BentoTile>
        ) : salarySummary ? (
          <>
            <StatTile
              span={12}
              tone="accent"
              label="Total gaji bersih (rentang terpilih)"
              value={formatCurrency(salarySummary.total.totalGajiBersih)}
              note={
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    {salarySummary.total.count} baris gaji ·{" "}
                    {formatRangeDescription(
                      salaryRangeStart,
                      salaryRangeEnd,
                      salaryLocationFilter
                    )}
                  </span>
                  {salarySummary.hasStaffFullPeriodOverflow && (
                    <Tag>mencakup periode penuh</Tag>
                  )}
                </div>
              }
            />

            <BentoTile
              span={12}
              title="Ringkasan gaji"
              subtitle="Akumulasi angka tersimpan sesuai filter tanggal dan lokasi"
            >
              <div className="grid gap-3.5">
                <div className="hrd-kv">
                  <div>
                    <span>Total gaji pokok</span>
                    <b>{formatCurrency(salarySummary.total.gajiPokok)}</b>
                  </div>
                  <div>
                    <span>Total bonus</span>
                    <b>+ {formatCurrency(salarySummary.total.bonus)}</b>
                  </div>
                  <div>
                    <span>Total potongan</span>
                    <b className="text-[var(--danger)]">
                      - {formatCurrency(salarySummary.total.potongan)}
                    </b>
                  </div>
                  <div>
                    <span>Total gaji bersih</span>
                    <b className="strong">
                      {formatCurrency(salarySummary.total.totalGajiBersih)}
                    </b>
                  </div>
                </div>

                <div className="hrd-filter-box grid gap-2">
                  <div className="flex items-center justify-between text-[14px]">
                    <span className="flex items-center gap-2">
                      <StatusText tone="ok">Dibayar</StatusText>
                      <span className="dim">
                        ({salarySummary.dibayar.count} entri)
                      </span>
                    </span>
                    <b>
                      {formatCurrency(salarySummary.dibayar.totalGajiBersih)}
                    </b>
                  </div>
                  <div className="flex items-center justify-between text-[14px]">
                    <span className="flex items-center gap-2">
                      <StatusText tone="warn">Draft / Belum Dibayar</StatusText>
                      <span className="dim">
                        ({salarySummary.belumDibayar.count} entri)
                      </span>
                    </span>
                    <b>
                      {formatCurrency(
                        salarySummary.belumDibayar.totalGajiBersih
                      )}
                    </b>
                  </div>
                </div>

                {salarySummary.hasStaffFullPeriodOverflow && (
                  <div className="hrd-filter-box text-[13px]">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Tag>mencakup periode penuh</Tag>
                      <span className="dim">
                        Baris gaji Staff diikutkan penuh karena overlap
                        rentang:
                      </span>
                    </div>
                    <ul className="hrd-list">
                      {salarySummary.staffFullPeriodRows.map((row) => (
                        <li key={`overflow-${row.gajiId}`}>
                          <span>
                            {formatPeriodeGaji(
                              row.periodeAwal,
                              row.periodeAkhir
                            )}
                          </span>
                          <Tag>{row.statusPembayaran}</Tag>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </BentoTile>

            <BentoTile
              span={12}
              title="Piutang &amp; cicilan"
              subtitle="Saldo pinjaman aktif dan potongan dalam rentang tanggal"
            >
              <div className="hrd-kv">
                <div>
                  <span>Sisa piutang aktif</span>
                  <b
                    className={
                      salarySummary.piutang.sisaPiutangAktif > 0
                        ? "text-[var(--danger)]"
                        : undefined
                    }
                  >
                    {salarySummary.piutang.sisaPiutangAktif > 0
                      ? formatCurrency(salarySummary.piutang.sisaPiutangAktif)
                      : "Tidak ada piutang aktif"}
                  </b>
                  {salarySummary.piutang.jumlahPiutangAktif > 0 && (
                    <span className="dim block text-[12px]">
                      {salarySummary.piutang.jumlahPiutangAktif} pinjaman aktif
                      · cicilan{" "}
                      {formatCurrency(
                        salarySummary.piutang.cicilanPerMingguAktif
                      )}
                      /minggu
                    </span>
                  )}
                </div>
                <div>
                  <span>Cicilan terpotong (rentang)</span>
                  <b>
                    {formatCurrency(
                      salarySummary.piutang.cicilanTerpotongDalamRentang
                    )}
                  </b>
                  <span className="dim block text-[12px]">
                    {salarySummary.piutang.cicilanDalamRentangCount} transaksi
                    {salarySummary.piutang.cicilanDalamRentangCount > 0 &&
                      ` (Slip: ${formatCurrency(
                        salarySummary.piutang.cicilanSlipGajiDalamRentang
                      )} · Pribadi: ${formatCurrency(
                        salarySummary.piutang.cicilanUangPribadiDalamRentang
                      )})`}
                  </span>
                </div>
              </div>
            </BentoTile>
          </>
        ) : (
          <BentoTile title="Ringkasan gaji &amp; saldo">
            <EmptyState
              title="Ringkasan belum tersedia"
              description="Data ringkasan gaji untuk karyawan ini belum tersedia."
            />
          </BentoTile>
        )}
      </div>
    </BentoGrid>
  );
}
