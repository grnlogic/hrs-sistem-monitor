"use client";

import React, { useState, useEffect, useCallback } from "react";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import type { CompanyFilter } from "@/lib/api/core";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Checkbox } from "@/components/ui/form/checkbox";
import {
  BentoGrid,
  BentoTile,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatTile,
  Tag,
} from "@/components/ui/hrd";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/overlay/dialog";
import { salaryAPI, generateSalaryAPI } from "@/lib/api";
import {
  exportNonStaffSlipGabunganPdf,
  exportNonStaffRekapPdf,
} from "@/lib/salary-slip-pdf";
import { formatCurrency } from "@/lib/utils";

type RekapHeader = {
  id: string;
  periodeAwal: string;
  periodeAkhir: string;
  lokasi: string;
  dibuatOleh: string;
  diketahuiOleh: string;
  catatan?: string;
  hidden?: boolean;
  createdAt: string;
  updatedAt: string;
  jumlahKaryawan: number;
  totalNominal: number;
  jumlahGajiRecord?: number;
};

type GajiItemDetail = {
  id: string;
  karyawanId: string;
  periodeAwal: string;
  periodeAkhir: string;
  totalHariMasuk: number;
  totalHariSetengahHari: number;
  totalHariEfektif: number;
  bonus: number;
  potongan: number;
  gajiPokok: number;
  totalGaji: number;
  totalGajiBersih: number;
  statusPembayaran: string;
  lokasi: string;
  sisaPiutang?: number | null;
  karyawan?: {
    id: string;
    namaLengkap: string;
    departemen: string;
    nik?: string;
    gajiPerHari?: number;
  };
  absensi?: Array<{
    id: string;
    tanggal: string;
    status: string;
    isLembur?: boolean;
    hariEfektif?: number;
    divisiKerja?: string;
  }>;
  gajiBonus?: Array<{ id: string; judul: string; nominal: number }>;
  gajiPotongan?: Array<{ id: string; judul: string; nominal: number; isDefault?: boolean }>;
  bonusItems?: Array<{ id?: string; label?: string; judul?: string; nominal: number }>;
  potonganItems?: Array<{ id?: string; label?: string; judul?: string; nominal: number; isDefault?: boolean }>;
  piutangCicilan?: Array<{ id: string; piutangId: string; jumlahDipotong: number; sisaSaldoSetelah: number }>;
  bonusPotonganRowCount?: number;
  duplicateBonusPotonganRowCount?: number;
};

type RekapDetailData = RekapHeader & {
  duplicateBonusPotonganTotalRows?: number;
  duplicateBonusPotonganEmployeesCount?: number;
  gaji: GajiItemDetail[];
};

type ItemRowState = {
  id?: string;
  judul: string;
  nominal: number;
  isDefault?: boolean;
};

export default function RekapanPage() {
  const [company, setCompany] = useState<CompanyFilter>("");
  const [includeHidden, setIncludeHidden] = useState<boolean>(false);
  const [rekapanList, setRekapanList] = useState<RekapHeader[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, totalPages: 1, totalCount: 0 });
  const [loading, setLoading] = useState<boolean>(true);

  // Selected Detail State
  const [selectedRekapId, setSelectedRekapId] = useState<string | null>(null);
  const [rekapDetail, setRekapDetail] = useState<RekapDetailData | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  // Edit Bonus/Potongan Modal State (Itemized)
  const [editingGaji, setEditingGaji] = useState<GajiItemDetail | null>(null);
  const [draftBonusItems, setDraftBonusItems] = useState<ItemRowState[]>([]);
  const [draftPotonganItems, setDraftPotonganItems] = useState<ItemRowState[]>([]);
  const [draftCicilanPinjaman, setDraftCicilanPinjaman] = useState<number | null>(null);
  const [hasPiutang, setHasPiutang] = useState<boolean>(false);
  const [submittingEdit, setSubmittingEdit] = useState<boolean>(false);
  const [confirmingSaveEdit, setConfirmingSaveEdit] = useState<boolean>(false);

  // Rekap Ulang Confirmation State
  const [confirmingRekapUlang, setConfirmingRekapUlang] = useState<boolean>(false);
  const [rekapUlangSubmitting, setRekapUlangSubmitting] = useState<boolean>(false);

  // Delete Absensi Confirmation State
  const [deletingAbsensiId, setDeletingAbsensiId] = useState<string | null>(null);
  const [deletingAbsensiSubmitting, setDeletingAbsensiSubmitting] = useState<boolean>(false);

  // PDF Exporting states
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [exportingRekapPdf, setExportingRekapPdf] = useState<boolean>(false);
  const [selectedGajiIds, setSelectedGajiIds] = useState<string[]>([]);
  const [exportingRekapTerpilihPdf, setExportingRekapTerpilihPdf] = useState<boolean>(false);
  const [exportingSlipsTerpilih, setExportingSlipsTerpilih] = useState<boolean>(false);

  // Global Messages
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");

  const fetchRekapList = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const res = await salaryAPI.getRekapList(company, pagination.page, pagination.limit, includeHidden);
      setRekapanList(res.items || []);
      setPagination((prev) => ({
        ...prev,
        totalPages: res.pagination?.totalPages || 1,
        totalCount: res.pagination?.totalCount || 0,
      }));
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal mengambil daftar rekapan");
    } finally {
      setLoading(false);
    }
  }, [company, pagination.page, pagination.limit, includeHidden]);

  const handleToggleHide = async (e: React.MouseEvent, rekapId: string, currentHidden: boolean) => {
    e.stopPropagation();
    try {
      setErrorMsg("");
      await salaryAPI.toggleHideRekap(rekapId, !currentHidden);
      setSuccessMsg(!currentHidden ? "Rekapan berhasil disembunyikan" : "Rekapan berhasil ditampilkan kembali");
      fetchRekapList();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal mengubah status rekapan");
    }
  };

  const fetchRekapDetail = useCallback(async (id: string) => {
    try {
      setLoadingDetail(true);
      setErrorMsg("");
      const res = await salaryAPI.getRekapDetail(id);
      setRekapDetail(res);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal mengambil detail rekapan");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    fetchRekapList();
  }, [fetchRekapList]);

  useEffect(() => {
    setSelectedGajiIds([]);
    if (selectedRekapId) {
      fetchRekapDetail(selectedRekapId);
    } else {
      setRekapDetail(null);
    }
  }, [selectedRekapId, fetchRekapDetail]);

  const handleSelectRekap = (rekap: RekapHeader) => {
    setSelectedRekapId(rekap.id);
  };

  const handleBackToList = () => {
    setSelectedRekapId(null);
    setRekapDetail(null);
    setSelectedGajiIds([]);
  };

  // Open Edit Bonus/Potongan/Pinjaman Dialog (Itemized)
  const handleOpenEdit = (gaji: GajiItemDetail) => {
    setEditingGaji(gaji);

    // 1. Parse Bonus Items
    let bItems: ItemRowState[] = [];
    if (Array.isArray(gaji.bonusItems) && gaji.bonusItems.length > 0) {
      bItems = gaji.bonusItems.map((b) => ({
        id: b.id,
        judul: String(b.judul || b.label || "Bonus"),
        nominal: Number(b.nominal || 0),
      }));
    } else if (Array.isArray(gaji.gajiBonus) && gaji.gajiBonus.length > 0) {
      bItems = gaji.gajiBonus.map((b) => ({
        id: String(b.id),
        judul: String(b.judul || "Bonus"),
        nominal: Number(b.nominal || 0),
      }));
    } else if (Number(gaji.bonus || 0) > 0) {
      bItems = [{ judul: "Bonus", nominal: Number(gaji.bonus) }];
    }
    setDraftBonusItems(bItems);

    // 2. Parse Potongan Items
    let pItems: ItemRowState[] = [];
    if (Array.isArray(gaji.potonganItems) && gaji.potonganItems.length > 0) {
      pItems = gaji.potonganItems.map((p) => ({
        id: p.id,
        judul: String(p.judul || p.label || "Potongan"),
        nominal: Number(p.nominal || 0),
        isDefault: p.isDefault,
      }));
    } else if (Array.isArray(gaji.gajiPotongan) && gaji.gajiPotongan.length > 0) {
      pItems = gaji.gajiPotongan.map((p) => ({
        id: String(p.id),
        judul: String(p.judul || "Potongan"),
        nominal: Number(p.nominal || 0),
        isDefault: p.isDefault,
      }));
    } else if (Number(gaji.potongan || 0) > 0) {
      pItems = [{ judul: "Potongan", nominal: Number(gaji.potongan) }];
    }
    setDraftPotonganItems(pItems);

    // 3. Parse Pinjaman / Cicilan
    let cicilanVal = 0;
    let piutangExists = false;
    if (Array.isArray(gaji.piutangCicilan) && gaji.piutangCicilan.length > 0) {
      cicilanVal = Number(gaji.piutangCicilan[0].jumlahDipotong || 0);
      piutangExists = true;
    } else if (gaji.sisaPiutang != null) {
      cicilanVal = 0;
      piutangExists = true;
    }

    setDraftCicilanPinjaman(piutangExists ? cicilanVal : null);
    setHasPiutang(piutangExists);
  };

  // Handlers for draft items
  const handleAddBonusItem = () => {
    setDraftBonusItems((prev) => [...prev, { judul: "", nominal: 0 }]);
  };

  const handleUpdateBonusItem = (index: number, field: "judul" | "nominal", val: any) => {
    setDraftBonusItems((prev) => {
      const list = [...prev];
      list[index] = { ...list[index], [field]: val };
      return list;
    });
  };

  const handleRemoveBonusItem = (index: number) => {
    setDraftBonusItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddPotonganItem = () => {
    setDraftPotonganItems((prev) => [...prev, { judul: "", nominal: 0 }]);
  };

  const handleUpdatePotonganItem = (index: number, field: "judul" | "nominal", val: any) => {
    setDraftPotonganItems((prev) => {
      const list = [...prev];
      list[index] = { ...list[index], [field]: val };
      return list;
    });
  };

  const handleRemovePotonganItem = (index: number) => {
    setDraftPotonganItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Save Itemized Bonus, Potongan & Pinjaman (with explicit user confirmation)
  const handleSaveBonusPotonganSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGaji) return;
    setConfirmingSaveEdit(true);
  };

  const handleExecuteSaveBonusPotongan = async () => {
    if (!editingGaji) return;
    setErrorMsg("");
    setSuccessMsg("");

    const validBonus = draftBonusItems
      .map((b) => ({
        ...b,
        judul: b.judul.trim(),
        nominal: Number(b.nominal || 0),
      }))
      .filter((b) => Boolean(b.judul));

    const validPotongan = draftPotonganItems
      .map((p) => ({
        ...p,
        judul: p.judul.trim(),
        nominal: Number(p.nominal || 0),
      }))
      .filter((p) => Boolean(p.judul));

    try {
      setSubmittingEdit(true);
      await salaryAPI.updateBonusPotonganRekap(editingGaji.id, {
        bonusItems: validBonus,
        potonganItems: validPotongan,
        cicilanPinjaman: hasPiutang ? Number(draftCicilanPinjaman || 0) : null,
      });

      setSuccessMsg("Bonus, potongan & cicilan pinjaman berhasil disimpan ke database!");
      setConfirmingSaveEdit(false);
      setEditingGaji(null);
      if (selectedRekapId) {
        await fetchRekapDetail(selectedRekapId);
      }
      fetchRekapList();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengupdate rincian bonus & potongan");
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Delete Single Absensi with Recalculate
  const handleConfirmDeleteAbsensi = async () => {
    if (!deletingAbsensiId) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      setDeletingAbsensiSubmitting(true);
      await salaryAPI.deleteAbsensiWithRecalculate(deletingAbsensiId);
      setSuccessMsg("Record absensi berhasil dihapus dan gaji dihitung ulang!");
      setDeletingAbsensiId(null);
      if (selectedRekapId) {
        await fetchRekapDetail(selectedRekapId);
      }
      fetchRekapList();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus absensi");
    } finally {
      setDeletingAbsensiSubmitting(false);
    }
  };

  // Trigger Rekap Ulang for all employees in this rekap batch (Button 1)
  const handleConfirmRekapUlang = async () => {
    if (!rekapDetail) return;
    setErrorMsg("");
    setSuccessMsg("");

    try {
      setRekapUlangSubmitting(true);
      const karyawanIds = Array.from(new Set(rekapDetail.gaji.map((g) => g.karyawanId)));
      const periodeAwalStr = rekapDetail.periodeAwal.slice(0, 10);
      const periodeAkhirStr = rekapDetail.periodeAkhir.slice(0, 10);

      await generateSalaryAPI.generateNonStaffMingguan(
        periodeAwalStr,
        periodeAkhirStr,
        undefined,
        karyawanIds,
        undefined,
        (rekapDetail.lokasi as CompanyFilter) || company
      );

      setSuccessMsg("Proses rekap ulang absensi berhasil dieksekusi!");
      setConfirmingRekapUlang(false);
      await fetchRekapDetail(rekapDetail.id);
      fetchRekapList();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal merekap ulang absensi");
    } finally {
      setRekapUlangSubmitting(false);
    }
  };

  // Helper to build rows for Rekap PDF
  const buildRekapPdfRows = (gajiList: GajiItemDetail[]) => {
    return gajiList.map((g) => {
      const bonusItems = Array.isArray(g.bonusItems) && g.bonusItems.length > 0
        ? g.bonusItems.map((b) => ({ judul: String(b.judul || b.label || "Bonus"), nominal: Number(b.nominal || 0) }))
        : Array.isArray(g.gajiBonus) && g.gajiBonus.length > 0
        ? g.gajiBonus.map((b) => ({ judul: String(b.judul || "Bonus"), nominal: Number(b.nominal || 0) }))
        : Number(g.bonus || 0) > 0
        ? [{ judul: "Bonus", nominal: Number(g.bonus) }]
        : [];

      const potonganItems = Array.isArray(g.potonganItems) && g.potonganItems.length > 0
        ? g.potonganItems.map((p) => ({ judul: String(p.judul || p.label || "Potongan"), nominal: Number(p.nominal || 0) }))
        : Array.isArray(g.gajiPotongan) && g.gajiPotongan.length > 0
        ? g.gajiPotongan.map((p) => ({ judul: String(p.judul || "Potongan"), nominal: Number(p.nominal || 0) }))
        : Number(g.potongan || 0) > 0
        ? [{ judul: "Potongan", nominal: Number(g.potongan) }]
        : [];

      const gajiPokok = Number(g.gajiPokok || g.totalGaji || 0);

      return {
        nama: g.karyawan?.namaLengkap || "Karyawan",
        divisi: g.karyawan?.departemen || "-",
        hariEfektif: Number(g.totalHariEfektif || 0),
        upahHarian: Number(g.karyawan?.gajiPerHari || 0),
        gajiPokok,
        totalBonus: Number(g.bonus || 0),
        totalPotongan: Number(g.potongan || 0),
        gajiBersih: Number(g.totalGajiBersih || 0),
        bonusItems,
        potonganItems,
      };
    });
  };

  // Generic Rekap PDF Runner (Full or Filtered)
  const runExportRekapPdf = async (targetGajiList: GajiItemDetail[], isPartial: boolean) => {
    if (!rekapDetail || targetGajiList.length === 0) {
      setErrorMsg("Tidak ada data gaji untuk diexport.");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");

    const setExporting = isPartial ? setExportingRekapTerpilihPdf : setExportingRekapPdf;

    try {
      setExporting(true);
      const rows = buildRekapPdfRows(targetGajiList);

      const activeBonusCols = new Set<string>();
      const activePotonganCols = new Set<string>();

      rows.forEach((r) => {
        r.bonusItems.forEach((b) => {
          if (b.judul.trim() && b.nominal > 0) activeBonusCols.add(b.judul.trim());
        });
        r.potonganItems.forEach((p) => {
          if (p.judul.trim() && p.nominal > 0) activePotonganCols.add(p.judul.trim());
        });
      });

      const periodeAwalStr = rekapDetail.periodeAwal.slice(0, 10);
      const periodeAkhirStr = rekapDetail.periodeAkhir.slice(0, 10);
      const subLabel = isPartial
        ? `Rekap sebagian: ${rows.length} dari ${rekapDetail.gaji.length} karyawan`
        : undefined;
      const fileName = isPartial
        ? `rekap-gaji-nonstaff-${periodeAwalStr}_${periodeAkhirStr}-terpilih-${rows.length}-karyawan.pdf`
        : `rekap-gaji-nonstaff-${periodeAwalStr}_${periodeAkhirStr}.pdf`;

      await exportNonStaffRekapPdf(
        rows,
        {
          location: rekapDetail.lokasi,
          periodLabel: `${new Date(rekapDetail.periodeAwal).toLocaleDateString("id-ID")} s/d ${new Date(rekapDetail.periodeAkhir).toLocaleDateString("id-ID")}`,
          bonusColumns: Array.from(activeBonusCols),
          potonganColumns: Array.from(activePotonganCols),
          diketahuiOleh: rekapDetail.diketahuiOleh || "-",
          dibuatOleh: rekapDetail.dibuatOleh || "-",
          catatan: rekapDetail.catatan || undefined,
          subLabel,
        },
        fileName
      );

      setSuccessMsg(
        isPartial
          ? `File PDF Rekap Terpilih (${rows.length} karyawan) berhasil diexport!`
          : "File PDF Rekap Semua berhasil diexport!"
      );
    } catch (err: any) {
      console.error("Export rekap PDF error:", err);
      setErrorMsg(err.message || "Gagal mengexport PDF Rekap");
    } finally {
      setExporting(false);
    }
  };

  // Export Rekap Semua PDF (Button 2)
  const handleExportRekapSemuaPdf = () => {
    runExportRekapPdf(rekapDetail?.gaji || [], false);
  };

  // Export Rekap Terpilih PDF (Button 2b)
  const handleExportRekapTerpilihPdf = () => {
    if (!rekapDetail?.gaji) return;
    const selected = rekapDetail.gaji.filter((g) => selectedGajiIds.includes(g.id));
    runExportRekapPdf(selected, true);
  };

  // Generic Slip PDF Runner (Full or Filtered)
  const runGeneratePdfSlips = async (targetGajiList?: GajiItemDetail[]) => {
    if (!selectedRekapId || !rekapDetail) return;
    setErrorMsg("");
    setSuccessMsg("");

    const isPartial = Boolean(targetGajiList && targetGajiList.length > 0);
    const setExporting = isPartial ? setExportingSlipsTerpilih : setExportingPdf;

    try {
      setExporting(true);
      const res = await salaryAPI.getRekapSlipPayload(selectedRekapId);
      let rawPayloads = res.payloads || [];

      if (isPartial && targetGajiList) {
        const allowedGajiIds = new Set(targetGajiList.map((g) => String(g.id)));
        const allowedKaryawanIds = new Set(targetGajiList.map((g) => String(g.karyawanId)));
        rawPayloads = rawPayloads.filter(
          (p: any) =>
            allowedGajiIds.has(String(p.gajiId)) ||
            allowedKaryawanIds.has(String(p.karyawanId))
        );
      }

      if (rawPayloads.length === 0) {
        setErrorMsg("Tidak ada data slip yang tersedia untuk direkap ke PDF.");
        return;
      }

      const periodeAwalStr = rekapDetail.periodeAwal.slice(0, 10);
      const periodeAkhirStr = rekapDetail.periodeAkhir.slice(0, 10);

      const payloads = rawPayloads.map((p: any) => {
        const gajiPokok = Number(p.gajiPokok || 0);
        const totalBonus = Number(p.totalBonus || 0);
        const totalPotongan = Number(p.totalPotongan || 0);
        const hariEfektif = Number(p.hariEfektif ?? p.totalEffectiveDays ?? 0);
        const upahHarian = Number(p.upahHarian ?? p.dailyRate ?? 0);
        const gajiBersih = Number(
          p.gajiBersih ?? p.netSalary ?? Math.max(0, gajiPokok + totalBonus - totalPotongan)
        );
        return {
          ...p,
          companyLocation: p.companyLocation || p.location || rekapDetail.lokasi,
          periodStart: p.periodStart || p.startDate || periodeAwalStr,
          periodEnd: p.periodEnd || p.endDate || periodeAkhirStr,
          nama: p.nama || p.employeeName || "Karyawan",
          employeeName: p.employeeName || p.nama || "Karyawan",
          divisi: p.divisi || p.division || "-",
          division: p.division || p.divisi || "-",
          hariEfektif,
          totalEffectiveDays: hariEfektif,
          upahHarian,
          dailyRate: upahHarian,
          gajiPokok,
          totalBonus,
          totalPotongan,
          gajiBersih,
          netSalary: gajiBersih,
          bonusItems: p.bonusItems || [],
          potonganItems: p.potonganItems || [],
          sisaPiutang: p.sisaPiutang ?? null,
        };
      });

      const fileName = isPartial
        ? `slip-gaji-nonstaff-${periodeAwalStr}_${periodeAkhirStr}-terpilih-${payloads.length}-karyawan.pdf`
        : res.fileName || `slip-gaji-nonstaff-${periodeAwalStr}_${periodeAkhirStr}.pdf`;

      await exportNonStaffSlipGabunganPdf(payloads, fileName);
      setSuccessMsg(
        isPartial
          ? `File PDF slip gaji terpilih (${payloads.length} karyawan) berhasil dibuat & di-download!`
          : "File PDF slip gaji berhasil dibuat & di-download!"
      );
    } catch (err: any) {
      console.error("Export slip PDF error:", err);
      setErrorMsg(err.message || "Gagal mengexport PDF slip gaji");
    } finally {
      setExporting(false);
    }
  };

  // Generate & Download PDF Slips - Semua (Button 3)
  const handleGeneratePdfSlips = () => {
    runGeneratePdfSlips();
  };

  // Generate & Download PDF Slips - Terpilih (Button 3b)
  const handleGeneratePdfSlipsTerpilih = () => {
    if (!rekapDetail?.gaji) return;
    const selected = rekapDetail.gaji.filter((g) => selectedGajiIds.includes(g.id));
    runGeneratePdfSlips(selected);
  };

  // Live Summary Calculations for Dialog
  const liveTotalBonus = draftBonusItems.reduce((sum, item) => sum + (Number(item.nominal) || 0), 0);
  const liveTotalPotonganItems = draftPotonganItems.reduce((sum, item) => sum + (Number(item.nominal) || 0), 0);
  const liveCicilan = hasPiutang ? (Number(draftCicilanPinjaman) || 0) : 0;
  const liveTotalPotonganOverall = liveTotalPotonganItems + liveCicilan;
  const gajiPokokVal = Number(editingGaji?.gajiPokok || editingGaji?.totalGaji || 0);
  const liveGajiBersih = Math.max(0, gajiPokokVal + liveTotalBonus - liveTotalPotonganOverall);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Rekapan Pembayaran"
        description={
          selectedRekapId
            ? `Detail rekapan periode ${
                rekapDetail
                  ? `${new Date(rekapDetail.periodeAwal).toLocaleDateString("id-ID")} - ${new Date(rekapDetail.periodeAkhir).toLocaleDateString("id-ID")}`
                  : "..."
              }`
            : "Arsip batch rekapan pembayaran gaji non-staff per periode dan lokasi."
        }
        actions={
          <>
            {selectedRekapId && (
              <button
                type="button"
                className="hrd-btn"
                onClick={handleBackToList}
              >
                Kembali
              </button>
            )}
            {!selectedRekapId && (
              <>
                <CompanySwitcher value={company} onChange={setCompany} />
                <label className="hrd-check border border-[var(--line)] bg-[var(--surface)] px-3 py-2 min-h-[42px]">
                  <Checkbox
                    checked={includeHidden}
                    onCheckedChange={(checked) => setIncludeHidden(Boolean(checked))}
                  />
                  <span>Tampilkan yang disembunyikan</span>
                </label>
              </>
            )}
            <button
              type="button"
              className="hrd-btn"
              onClick={() =>
                selectedRekapId
                  ? fetchRekapDetail(selectedRekapId)
                  : fetchRekapList()
              }
              disabled={loading || loadingDetail}
            >
              {loading || loadingDetail ? "Memuat..." : "Refresh"}
            </button>

            {selectedRekapId && rekapDetail && (
              <>
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={() => setConfirmingRekapUlang(true)}
                >
                  Rekap Ulang
                </button>
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={handleExportRekapSemuaPdf}
                  disabled={exportingRekapPdf}
                >
                  {exportingRekapPdf ? "Exporting..." : "Export Rekap Semua (PDF)"}
                </button>
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={handleExportRekapTerpilihPdf}
                  disabled={
                    selectedGajiIds.length === 0 || exportingRekapTerpilihPdf
                  }
                  title={
                    selectedGajiIds.length === 0
                      ? "Pilih karyawan di tabel terlebih dahulu untuk mengexport rekap terpilih"
                      : `Export PDF untuk ${selectedGajiIds.length} karyawan terpilih`
                  }
                >
                  {exportingRekapTerpilihPdf
                    ? "Exporting..."
                    : `Export Rekap Terpilih${selectedGajiIds.length > 0 ? ` (${selectedGajiIds.length})` : ""}`}
                </button>
                <button
                  type="button"
                  className="hrd-btn primary"
                  onClick={handleGeneratePdfSlips}
                  disabled={exportingPdf}
                >
                  {exportingPdf ? "Membuat PDF..." : "Generate Ulang Slip PDF"}
                </button>
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={handleGeneratePdfSlipsTerpilih}
                  disabled={
                    selectedGajiIds.length === 0 || exportingSlipsTerpilih
                  }
                  title={
                    selectedGajiIds.length === 0
                      ? "Pilih karyawan di tabel terlebih dahulu untuk membuat slip terpilih"
                      : `Generate slip PDF untuk ${selectedGajiIds.length} karyawan terpilih`
                  }
                >
                  {exportingSlipsTerpilih
                    ? "Membuat Slip..."
                    : `Generate Slip Terpilih${selectedGajiIds.length > 0 ? ` (${selectedGajiIds.length})` : ""}`}
                </button>
              </>
            )}
          </>
        }
      />

      {errorMsg && <ErrorBanner message={errorMsg} />}
      {successMsg && (
        <section
          role="status"
          className="hrd-tile border-l-2 border-l-[var(--ok)]"
        >
          <p className="text-[14px] text-[var(--ink)]">{successMsg}</p>
        </section>
      )}

      {!selectedRekapId ? (
        loading ? (
          <LoadingSkeleton variant="cards" />
        ) : rekapanList.length === 0 ? (
          <EmptyState
            title="Belum Ada Rekapan Pembayaran"
            description="Rekapan pembayaran akan muncul secara otomatis di sini setelah proses simpan rekapan dieksekusi."
          />
        ) : (
          <BentoTile span={12}>
            <div className="hrd-cards grid-cols-[repeat(auto-fill,minmax(310px,1fr))]">
              {rekapanList.map((rekap) => {
                const isHidden = Boolean(rekap.hidden);
                return (
                  <article
                    key={rekap.id}
                    onClick={() => handleSelectRekap(rekap)}
                    className={`hrd-card min-w-0 cursor-pointer ${
                      isHidden ? "border-dashed opacity-75" : ""
                    }`}
                  >
                    <div className="top items-center">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <Tag>{rekap.lokasi}</Tag>
                        <span className="text-[14px] text-[var(--ink2)] tabular-nums">
                          #{rekap.id}
                        </span>
                        {isHidden && (
                          <Tag className="border-[var(--warn)] text-[var(--warn)]">
                            Disembunyikan
                          </Tag>
                        )}
                      </div>
                      <div
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="hrd-btn sm"
                          onClick={(e) => handleToggleHide(e, rekap.id, isHidden)}
                        >
                          {isHidden ? "Tampilkan" : "Sembunyikan"}
                        </button>
                      </div>
                    </div>

                    <h3 className="text-[18px] font-bold leading-snug text-[var(--ink)]">
                      {new Date(rekap.periodeAwal).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      -{" "}
                      {new Date(rekap.periodeAkhir).toLocaleDateString(
                        "id-ID",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </h3>

                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-y border-[var(--line)] py-3">
                      <div className="min-w-0">
                        <p className="text-[14px] text-[var(--ink2)]">
                          Total karyawan
                        </p>
                        <p className="mt-0.5 text-[18px] font-bold tabular-nums text-[var(--ink)]">
                          {rekap.jumlahKaryawan} orang
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] text-[var(--ink2)]">
                          Total nominal
                        </p>
                        <p className="mt-0.5 text-[18px] font-bold tabular-nums text-[var(--ink)] break-words">
                          {formatCurrency(rekap.totalNominal)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1 text-[14px] text-[var(--ink2)]">
                      <p className="flex items-baseline justify-between gap-3 min-w-0">
                        <span className="shrink-0">Dibuat oleh</span>
                        <span className="font-medium text-[var(--ink)] text-right break-words min-w-0">
                          {rekap.dibuatOleh}
                        </span>
                      </p>
                      <p className="flex items-baseline justify-between gap-3 min-w-0">
                        <span className="shrink-0">Diketahui oleh</span>
                        <span className="font-medium text-[var(--ink)] text-right break-words min-w-0">
                          {rekap.diketahuiOleh}
                        </span>
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </BentoTile>
        )
      ) : loadingDetail || !rekapDetail ? (
        <LoadingSkeleton variant="detail" />
      ) : (
        <BentoGrid>
          <StatTile
            span={3}
            size="sm"
            label="Perusahaan / Lokasi"
            value={rekapDetail.lokasi}
          />
          <StatTile
            span={3}
            size="sm"
            label="Rentang Periode"
            value={`${new Date(rekapDetail.periodeAwal).toLocaleDateString(
              "id-ID"
            )} - ${new Date(rekapDetail.periodeAkhir).toLocaleDateString(
              "id-ID"
            )}`}
          />
          <StatTile
            span={3}
            size="sm"
            label="Jumlah Karyawan"
            value={`${rekapDetail.jumlahKaryawan} orang`}
          />
          <StatTile
            span={3}
            size="sm"
            tone="accent"
            label="Total Nominal Gaji"
            value={formatCurrency(rekapDetail.totalNominal)}
          />

          {(() => {
            const sumHariEfektif = rekapDetail.gaji.reduce(
              (s, g) => s + Number(g.totalHariEfektif || 0),
              0
            );
            const sumPokok = rekapDetail.gaji.reduce(
              (s, g) => s + Number(g.gajiPokok || g.totalGaji || 0),
              0
            );
            const sumBonus = rekapDetail.gaji.reduce(
              (s, g) => s + Number(g.bonus || 0),
              0
            );
            const sumBruto = sumPokok + sumBonus;
            const sumBersih = rekapDetail.gaji.reduce(
              (s, g) => s + Number(g.totalGajiBersih || 0),
              0
            );
            const sumPinjaman = rekapDetail.gaji.reduce((s, g) => {
              let cicilan = 0;
              if (
                Array.isArray(g.piutangCicilan) &&
                g.piutangCicilan.length > 0
              ) {
                cicilan = Number(g.piutangCicilan[0].jumlahDipotong || 0);
              }
              return s + cicilan;
            }, 0);

            return (
              <>
                <StatTile
                  span={3}
                  size="sm"
                  label="Total Gaji Pokok"
                  value={formatCurrency(sumPokok)}
                  note={`${sumHariEfektif} hari efektif`}
                />
                <StatTile
                  span={3}
                  size="sm"
                  label="Total Semua Bonus"
                  value={`+${formatCurrency(sumBonus)}`}
                  valueTone="ok"
                  note="Akumulasi seluruh item bonus"
                />
                <StatTile
                  span={2}
                  size="sm"
                  label="Total Bruto"
                  value={formatCurrency(sumBruto)}
                  note="Pokok + bonus"
                />
                <StatTile
                  span={2}
                  size="sm"
                  label="Rekapan Pinjaman"
                  value={formatCurrency(sumPinjaman)}
                  valueTone="warn"
                  note="Total cicilan"
                />
                <StatTile
                  span={2}
                  size="sm"
                  label="Total Upah Diterima"
                  value={formatCurrency(sumBersih)}
                  note="Gaji bersih"
                />
              </>
            );
          })()}

          <BentoTile
            span={12}
            title="Rincian Gaji Karyawan"
            topRight={
              <div className="flex flex-wrap items-center gap-2">
                {Number(rekapDetail.duplicateBonusPotonganTotalRows || 0) > 0 && (
                  <Tag className="border-[var(--warn)] text-[var(--warn)]">
                    Bonus/potongan ganda terdeteksi pada {rekapDetail.duplicateBonusPotonganTotalRows} baris
                  </Tag>
                )}
                {selectedGajiIds.length > 0 && (
                  <Tag className="border-[var(--warn)] text-[var(--warn)]">
                    {selectedGajiIds.length} dipilih
                  </Tag>
                )}
                <Tag>{rekapDetail.gaji.length} baris data</Tag>
              </div>
            }
          >
            <p className="mb-3 text-[14px] text-[var(--ink2)]">
              Kelola absensi harian, bonus/potongan, dan nominal gaji per karyawan pada rekapan ini.
            </p>

            <div className="mb-4 flex flex-wrap items-center gap-3 border border-[var(--line)] bg-[var(--sunken)] px-3 py-2 text-[14px] text-[var(--ink2)]">
              <span className="font-medium text-[var(--ink)]">
                Keterangan absensi:
              </span>
              <Tag className="border-[var(--ok)] text-[var(--ok)]">
                1 = Hadir
              </Tag>
              <Tag className="border-[var(--warn)] text-[var(--warn)]">
                0.5 = Setengah Hari
              </Tag>
              <Tag className="border-[var(--accent)] text-[var(--accent)]">
                2 = Hadir + Lembur
              </Tag>
              <Tag className="border-[var(--danger)] text-[var(--danger)]">
                0 = Tidak Hadir / Off
              </Tag>
            </div>

            <div className="hrd-tbl">
              <table>
                <thead>
                  <tr>
                    <th className="w-10">
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer align-middle"
                        checked={Boolean(
                          rekapDetail.gaji.length > 0 &&
                            selectedGajiIds.length === rekapDetail.gaji.length
                        )}
                        ref={(el) => {
                          if (el) {
                            el.indeterminate =
                              selectedGajiIds.length > 0 &&
                              selectedGajiIds.length < rekapDetail.gaji.length;
                          }
                        }}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedGajiIds(
                              rekapDetail.gaji.map((g) => g.id)
                            );
                          } else {
                            setSelectedGajiIds([]);
                          }
                        }}
                        title={
                          selectedGajiIds.length === rekapDetail.gaji.length
                            ? "Batal pilih semua"
                            : "Pilih semua karyawan"
                        }
                      />
                    </th>
                    <th>Karyawan &amp; Divisi</th>
                    <th>Absensi Harian</th>
                    <th className="right tabular-nums">Hari Efektif</th>
                    <th className="right tabular-nums">Gaji Pokok</th>
                    <th className="right tabular-nums">Bonus</th>
                    <th className="right tabular-nums">Gaji Bruto</th>
                    <th className="right tabular-nums">Potongan</th>
                    <th className="right tabular-nums">Gaji Bersih</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rekapDetail.gaji.map((gajiItem) => {
                    const pokVal = Number(
                      gajiItem.gajiPokok || gajiItem.totalGaji || 0
                    );
                    const bonVal = Number(gajiItem.bonus || 0);
                    const brutoVal = pokVal + bonVal;
                    const isSelected = selectedGajiIds.includes(gajiItem.id);

                    return (
                      <tr
                        key={gajiItem.id}
                        className={isSelected ? "sel" : ""}
                      >
                        <td>
                          <input
                            type="checkbox"
                            className="h-4 w-4 cursor-pointer align-middle"
                            checked={isSelected}
                            onChange={(e) => {
                              const id = gajiItem.id;
                              setSelectedGajiIds((prev) =>
                                e.target.checked
                                  ? [...prev, id]
                                  : prev.filter((x) => x !== id)
                              );
                            }}
                          />
                        </td>
                        <td>
                          <div>
                            <p className="font-medium text-[var(--ink)]">
                              {gajiItem.karyawan?.namaLengkap || "Karyawan"}
                            </p>
                            <p className="text-[14px] text-[var(--ink2)]">
                              {gajiItem.karyawan?.departemen || "-"}
                            </p>
                          </div>
                        </td>
                        <td className="max-w-[280px]">
                          {!gajiItem.absensi ||
                          gajiItem.absensi.length === 0 ? (
                            <span className="text-[14px] text-[var(--ink2)]">
                              Tidak ada log absensi
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {gajiItem.absensi.map((abs) => (
                                <div
                                  key={abs.id}
                                  className="inline-flex items-center gap-1.5 border border-[var(--line)] bg-[var(--sunken)] px-2 py-1 text-[14px]"
                                >
                                  <span className="font-medium text-[var(--ink)]">
                                    {new Date(abs.tanggal).toLocaleDateString(
                                      "id-ID",
                                      {
                                        day: "2-digit",
                                        month: "short",
                                      }
                                    )}
                                  </span>
                                  <span
                                    className="font-bold tabular-nums"
                                    style={{
                                      color:
                                        abs.isLembur ||
                                        Number(abs.hariEfektif || 0) > 1
                                          ? "var(--accent)"
                                          : abs.status === "HADIR"
                                          ? "var(--ok)"
                                          : abs.status === "SETENGAH_HARI"
                                          ? "var(--warn)"
                                          : "var(--danger)",
                                    }}
                                    title={
                                      abs.isLembur
                                        ? "Hadir + Lembur (2 Hari Efektif)"
                                        : undefined
                                    }
                                  >
                                    {Number(
                                      abs.hariEfektif ??
                                        (abs.isLembur
                                          ? 2
                                          : abs.status === "HADIR"
                                          ? 1
                                          : abs.status === "SETENGAH_HARI"
                                          ? 0.5
                                          : 0)
                                    )}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingAbsensiId(abs.id)}
                                    className="px-1 text-[var(--ink2)] hover:text-[var(--danger)] cursor-pointer"
                                    title="Hapus Absensi Hari Ini"
                                    aria-label="Hapus Absensi Hari Ini"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="right tabular-nums">
                          <Tag>
                            {Number(gajiItem.totalHariEfektif || 0)} hari
                          </Tag>
                        </td>
                        <td className="right tabular-nums">{formatCurrency(pokVal)}</td>
                        <td className="right tabular-nums text-[var(--ok)]">
                          {formatCurrency(bonVal)}
                        </td>
                        <td className="right tabular-nums font-medium text-[var(--ink)]">
                          {formatCurrency(brutoVal)}
                        </td>
                        <td className="right tabular-nums text-[var(--danger)]">
                          {formatCurrency(gajiItem.potongan)}
                        </td>
                        <td className="right tabular-nums font-bold text-[var(--ink)]">
                          {formatCurrency(gajiItem.totalGajiBersih)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={() => handleOpenEdit(gajiItem)}
                            title="Edit Bonus, Potongan & Pinjaman"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {(() => {
                    const sumHariEfektif = rekapDetail.gaji.reduce(
                      (s, g) => s + Number(g.totalHariEfektif || 0),
                      0
                    );
                    const sumPokok = rekapDetail.gaji.reduce(
                      (s, g) => s + Number(g.gajiPokok || g.totalGaji || 0),
                      0
                    );
                    const sumBonus = rekapDetail.gaji.reduce(
                      (s, g) => s + Number(g.bonus || 0),
                      0
                    );
                    const sumBruto = sumPokok + sumBonus;
                    const sumPotongan = rekapDetail.gaji.reduce(
                      (s, g) => s + Number(g.potongan || 0),
                      0
                    );
                    const sumBersih = rekapDetail.gaji.reduce(
                      (s, g) => s + Number(g.totalGajiBersih || 0),
                      0
                    );
                    const sumPinjaman = rekapDetail.gaji.reduce((s, g) => {
                      let cicilan = 0;
                      if (
                        Array.isArray(g.piutangCicilan) &&
                        g.piutangCicilan.length > 0
                      ) {
                        cicilan = Number(g.piutangCicilan[0].jumlahDipotong || 0);
                      }
                      return s + cicilan;
                    }, 0);

                    return (
                      <tr className="bg-[var(--sunken)] font-bold">
                        <td colSpan={3} className="text-[var(--ink)]">
                          TOTAL SUMMARY
                        </td>
                        <td className="right tabular-nums text-[var(--ink)]">
                          {sumHariEfektif} hari
                        </td>
                        <td className="right tabular-nums text-[var(--ink)]">
                          {formatCurrency(sumPokok)}
                        </td>
                        <td className="right tabular-nums text-[var(--ok)]">
                          {formatCurrency(sumBonus)}
                        </td>
                        <td className="right tabular-nums text-[var(--ink)]">
                          {formatCurrency(sumBruto)}
                        </td>
                        <td
                          className="right tabular-nums text-[var(--danger)]"
                          title={
                            sumPinjaman > 0
                              ? `Termasuk total cicilan pinjaman: ${formatCurrency(
                                  sumPinjaman
                                )}`
                              : undefined
                          }
                        >
                          <div>
                            {formatCurrency(sumPotongan)}
                            {sumPinjaman > 0 && (
                              <p className="font-normal text-[14px]">
                                Pinjaman: {formatCurrency(sumPinjaman)}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="right tabular-nums text-[var(--ink)]">
                          {formatCurrency(sumBersih)}
                        </td>
                        <td />
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </BentoTile>
        </BentoGrid>
      )}

      <Dialog
        open={Boolean(editingGaji)}
        onOpenChange={(open) => !open && setEditingGaji(null)}
      >
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Rincian Bonus, Potongan &amp; Pinjaman</DialogTitle>
            <DialogDescription>
              Kelola rincian item bonus, potongan, dan cicilan pinjaman untuk{" "}
              <strong className="font-medium text-[var(--ink)]">
                {editingGaji?.karyawan?.namaLengkap}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBonusPotonganSubmit} className="space-y-5 pt-2">
            <div className="space-y-3 border border-[var(--line)] bg-[var(--sunken)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-medium text-[var(--ok)]">
                  Item Bonus
                </h3>
                <button
                  type="button"
                  onClick={handleAddBonusItem}
                  className="hrd-btn sm"
                >
                  Tambah Bonus
                </button>
              </div>

              {draftBonusItems.length === 0 ? (
                <p className="text-[14px] text-[var(--ink2)]">
                  Belum ada item bonus.
                </p>
              ) : (
                <div className="space-y-2">
                  {draftBonusItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        type="text"
                        placeholder="Nama Bonus (mis: Kerajinan)"
                        value={item.judul}
                        onChange={(e) =>
                          handleUpdateBonusItem(idx, "judul", e.target.value)
                        }
                        className="flex-1"
                        required
                      />
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={item.nominal || ""}
                        onChange={(e) =>
                          handleUpdateBonusItem(
                            idx,
                            "nominal",
                            Number(e.target.value)
                          )
                        }
                        className="w-36 text-right tabular-nums"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveBonusItem(idx)}
                        className="hrd-btn sm danger"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 border border-[var(--line)] bg-[var(--sunken)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-medium text-[var(--danger)]">
                  Item Potongan
                </h3>
                <button
                  type="button"
                  onClick={handleAddPotonganItem}
                  className="hrd-btn sm"
                >
                  Tambah Potongan
                </button>
              </div>

              {draftPotonganItems.length === 0 ? (
                <p className="text-[14px] text-[var(--ink2)]">
                  Belum ada item potongan.
                </p>
              ) : (
                <div className="space-y-2">
                  {draftPotonganItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        type="text"
                        placeholder="Nama Potongan (mis: Keterlambatan)"
                        value={item.judul}
                        onChange={(e) =>
                          handleUpdatePotonganItem(idx, "judul", e.target.value)
                        }
                        className="flex-1"
                        required
                      />
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={item.nominal || ""}
                        onChange={(e) =>
                          handleUpdatePotonganItem(
                            idx,
                            "nominal",
                            Number(e.target.value)
                          )
                        }
                        className="w-36 text-right tabular-nums"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePotonganItem(idx)}
                        className="hrd-btn sm danger"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 border border-[var(--line)] bg-[var(--sunken)] p-4">
              <h3 className="text-[14px] font-medium text-[var(--warn)]">
                Potongan Pinjaman (Cicilan)
              </h3>

              {hasPiutang || draftCicilanPinjaman !== null ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <label className="flex-1 text-[14px] font-medium text-[var(--ink)]">
                      Cicilan Piutang Minggu Ini:
                    </label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={draftCicilanPinjaman ?? 0}
                      onChange={(e) =>
                        setDraftCicilanPinjaman(
                          Math.max(0, Number(e.target.value))
                        )
                      }
                      className="w-40 text-right tabular-nums"
                    />
                  </div>
                  <p className="text-[14px] text-[var(--ink2)]">
                    Mengubah nominal ini akan otomatis menyesuaikan sisa saldo pada piutang induk karyawan.
                  </p>
                </div>
              ) : (
                <p className="text-[14px] text-[var(--ink2)]">
                  Karyawan ini tidak memiliki catatan piutang / cicilan pinjaman aktif pada periode ini.
                </p>
              )}
            </div>

            <div className="space-y-1.5 border border-[var(--line)] bg-[var(--surface)] p-4 text-[14px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--ink2)]">
                  Gaji Pokok ({editingGaji?.totalHariEfektif || 0} hari):
                </span>
                <span className="font-medium text-[var(--ink)]">
                  {formatCurrency(gajiPokokVal)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--ok)]">
                <span>Total Bonus:</span>
                <span className="font-medium">
                  +{formatCurrency(liveTotalBonus)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--danger)]">
                <span>Total Potongan (termasuk Pinjaman):</span>
                <span className="font-medium">
                  -{formatCurrency(liveTotalPotonganOverall)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--line)] pt-2 font-bold text-[var(--ink)]">
                <span>Estimasi Gaji Bersih:</span>
                <span>{formatCurrency(liveGajiBersih)}</span>
              </div>
            </div>

            <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingGaji(null)}
                disabled={submittingEdit}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submittingEdit}>
                {submittingEdit ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmingRekapUlang} onOpenChange={setConfirmingRekapUlang}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--warn)]">
              Konfirmasi Rekap Ulang Absensi
            </DialogTitle>
            <DialogDescription>
              Tindakan ini akan mengkalkulasi ulang data absensi terbaru untuk semua karyawan dalam rekapan ini. Data yang belum dikunci akan diperbarui.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmingRekapUlang(false)}
              disabled={rekapUlangSubmitting}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleConfirmRekapUlang}
              disabled={rekapUlangSubmitting}
            >
              {rekapUlangSubmitting ? "Merekap Ulang..." : "Ya, Rekap Ulang Absensi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deletingAbsensiId)}
        onOpenChange={(open) => !open && setDeletingAbsensiId(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--danger)]">
              Konfirmasi Hapus Absensi
            </DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus record absensi hari ini? Gaji pokok dan total hari efektif karyawan akan otomatis dihitung ulang.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingAbsensiId(null)}
              disabled={deletingAbsensiSubmitting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteAbsensi}
              disabled={deletingAbsensiSubmitting}
            >
              {deletingAbsensiSubmitting ? "Menghapus..." : "Ya, Hapus Absensi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmingSaveEdit} onOpenChange={setConfirmingSaveEdit}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi Simpan ke Database</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menyimpan perubahan rincian bonus, potongan, dan pinjaman untuk{" "}
              <strong className="font-medium text-[var(--ink)]">
                {editingGaji?.karyawan?.namaLengkap}
              </strong>{" "}
              ke Database?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmingSaveEdit(false)}
              disabled={submittingEdit}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleExecuteSaveBonusPotongan}
              disabled={submittingEdit}
            >
              {submittingEdit ? "Menyimpan..." : "Ya, Simpan ke Database"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
