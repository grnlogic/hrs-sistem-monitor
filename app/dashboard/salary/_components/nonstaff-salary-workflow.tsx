"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Alert, AlertDescription } from "@/components/ui/feedback/alert";
import {
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
} from "@/components/ui/hrd";
import {
  attendanceAPI,
  employeeAPI,
  generateSalaryAPI,
  salaryAPI,
  setAuthToken,
  type LokasiCode,
  type CompanyFilter,
} from "@/lib/api";
import {
  exportNonStaffRekapPdf,
  exportNonStaffSlipGabunganPdf,
  getNonStaffRekapBlob,
  getNonStaffSlipGabunganBlob,
  type NonStaffSlipExportPayload,
} from "@/lib/salary-slip-pdf";
import { formatCurrency } from "@/lib/utils";

// Shared types and utilities
import {
  type Step,
  type SalaryItem,
  type EmployeeRow,
  type AttendanceSummary,
  type SnapshotRow,
  type GajiPeriodIndex,
  type InputState,
  type RekapPopupState,
  type CalculatedSnapshot,
  type FallbackContainerCandidate,
  DEFAULT_POTONGAN,
  toNumber,
  buildDefaultInputState,
  isPiutangCheckedInStep3,
  pickFallbackContainerRow,
} from "./nonstaff-salary-shared";
import { calcGajiBersih } from "@/lib/salary-utils";
import { getDefaultCurrentWeekRange } from "@/lib/staff-salary-utils";

// Extracted step / dialog / popup components
import { NonStaffStep1Review } from "./nonstaff-step1-review";
import { NonStaffStep2BonusPotongan } from "./nonstaff-step2-bonus-potongan";
import { NonStaffStep3Export } from "./nonstaff-step3-export";
import { NonStaffInputDialog } from "./nonstaff-input-dialog";
import { NonStaffRekapPopup } from "./nonstaff-rekap-popup";
import { NonStaffSignatureDialog } from "./nonstaff-signature-dialog";
import { NonStaffPreviewPdfDialog } from "./nonstaff-preview-pdf-dialog";

/* ---------- Helper functions (stay in parent) ---------- */

function normalizeDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function formatPeriod(startDate: string, endDate: string): string {
  const format = (iso: string) => {
    const date = new Date(iso);
    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };
  return `${format(startDate)} s/d ${format(endDate)}`;
}

function toApiDate(value: string): string {
  if (!value) return value;
  return value.length >= 10 ? value.slice(0, 10) : value;
}

function toPeriodKey(karyawanId: string, periodeAwal: string, periodeAkhir: string): string {
  return `${karyawanId}|${toApiDate(periodeAwal)}|${toApiDate(periodeAkhir)}`;
}

function isNonStaff(employee: EmployeeRow): boolean {
  if (Number((employee as EmployeeRow & { gajiPerBulan?: number }).gajiPerBulan || 0) > 0) return false;
  const status = employee.statusKaryawan.toLowerCase();
  const divisi = employee.departemen.toLowerCase();
  if (status.includes("non")) return true;
  return !status.includes("staff") && !divisi.includes("staff");
}

function isNonStaffByLabels(statusKaryawan: string, departemen: string, gajiPerBulan?: number): boolean {
  if (Number(gajiPerBulan || 0) > 0) return false;
  const status = statusKaryawan.toLowerCase();
  const divisi = departemen.toLowerCase();
  if (status.includes("non")) return true;
  return !status.includes("staff") && !divisi.includes("staff");
}

function normalizeLokasi(value: unknown): LokasiCode | null {
  const raw = String(value || "").trim().toUpperCase();
  if (raw === "PJP" || raw === "SP" || raw === "PRIMA") {
    return raw;
  }
  return null;
}

type LokasiBreakdownItem = {
  lokasi: LokasiCode;
  hariHadir: number;
  setengahHari: number;
  lembur: number;
  hariEfektif: number;
};

function buildAttendanceSummary(
  employees: EmployeeRow[],
  attendanceRows: any[],
  startDate: string,
  endDate: string,
  companyFilter: CompanyFilter
): AttendanceSummary[] {
  const start = new Date(startDate);
  const end = new Date(endDate);

  const byEmployee = new Map<string, AttendanceSummary>();
  const breakdownByEmployeeLokasi = new Map<string, LokasiBreakdownItem>();
  const latestAttendanceTimestampByEmployee = new Map<string, number>();

  for (const employee of employees) {
    byEmployee.set(employee.id, {
      karyawanId: employee.id,
      nama: employee.namaLengkap,
      divisi: employee.departemen || "-",
      lokasiSlip: employee.lokasiDefault || normalizeLokasi(employee.lokasiKerja),
      lokasiDefault: employee.lokasiDefault || normalizeLokasi(employee.lokasiKerja),
      lokasiBreakdown: [],
      hariHadir: 0,
      setengahHari: 0,
      lembur: 0,
      hariEfektif: 0,
      upahHarian: employee.gajiPerHari,
    });
  }

  for (const row of attendanceRows) {
    const tanggal = new Date(row.tanggal || row.date);
    if (Number.isNaN(tanggal.getTime()) || tanggal < start || tanggal > end) {
      continue;
    }

    const karyawanId = String(row.karyawanId || row.karyawan?.id || "");
    if (!karyawanId || !byEmployee.has(karyawanId)) {
      continue;
    }

    const summary = byEmployee.get(karyawanId)!;
    const rowLokasi = normalizeLokasi(row.lokasi || row.location) || summary.lokasiSlip || "PJP";
    // Scope: HANYA record absensi yang lokasinya cocok dengan company terpilih
    // (selaras dengan BE generate-nonstaff-mingguan yang filter lokasi di record absensi).
    if (companyFilter && rowLokasi !== companyFilter) {
      continue;
    }
    const status = String(row.status || "").toUpperCase();
    const breakdownKey = `${karyawanId}|${rowLokasi}`;
    const currentBreakdown = breakdownByEmployeeLokasi.get(breakdownKey) || {
      lokasi: rowLokasi,
      hariHadir: 0,
      setengahHari: 0,
      lembur: 0,
      hariEfektif: 0,
    };

    // Ikuti kebijakan: lokasi slip ditentukan dari lokasi absensi terakhir dalam periode.
    const currentTimestamp = tanggal.getTime();
    const prevTimestamp = latestAttendanceTimestampByEmployee.get(karyawanId) ?? Number.NEGATIVE_INFINITY;
    if (rowLokasi && currentTimestamp >= prevTimestamp) {
      summary.lokasiSlip = rowLokasi;
      latestAttendanceTimestampByEmployee.set(karyawanId, currentTimestamp);
    }

    if (status === "HADIR") {
      summary.hariHadir += 1;
      currentBreakdown.hariHadir += 1;
    }
    if (status === "SETENGAH_HARI") {
      summary.setengahHari += 1;
      currentBreakdown.setengahHari += 1;
    }
    if (Boolean(row.isLembur)) {
      summary.lembur += 1;
      currentBreakdown.lembur += 1;
    }

    const hariEfektifDb = toNumber(row.hariEfektif);
    if (hariEfektifDb > 0) {
      summary.hariEfektif += hariEfektifDb;
      currentBreakdown.hariEfektif += hariEfektifDb;
      breakdownByEmployeeLokasi.set(breakdownKey, currentBreakdown);
      continue;
    }

    const normalizedStatus = String(row.status || "").toUpperCase().replace(/\s+/g, "_");
    const isLembur = Boolean(row.isLembur);
    let hariEfektifCalculated = 0;

    if (normalizedStatus === "HADIR") {
      hariEfektifCalculated = 1;
    } else if (normalizedStatus === "SETENGAH_HARI") {
      hariEfektifCalculated = 0.5;
    }

    if (isLembur) {
      hariEfektifCalculated += 1;
    }

    summary.hariEfektif += hariEfektifCalculated;
    currentBreakdown.hariEfektif += hariEfektifCalculated;
    breakdownByEmployeeLokasi.set(breakdownKey, currentBreakdown);
  }

  return Array.from(byEmployee.values())
    // Exclude karyawan tanpa hari kerja sama sekali di company terpilih
    // (selaras dgn BE generate yang meng-exclude 0-hari dari output).
    .filter((summary) => summary.hariEfektif > 0)
    .map((summary) => {
      const lokasiBreakdown = Array.from(breakdownByEmployeeLokasi.entries())
        .filter(([key]) => key.startsWith(`${summary.karyawanId}|`))
        .map(([, value]) => value)
        .sort((a, b) => b.hariEfektif - a.hariEfektif);

      return {
        ...summary,
        lokasiBreakdown,
      };
    });
}

/* ---------- Main component ---------- */

function shouldAutoCheckSisaPiutang(params: {
  piutangInfo?: { sisaSaldo?: number | string; jumlahCicilan?: number | string; aktif?: boolean } | null;
  bayarMingguIni?: boolean;
  nominalCicilan?: number | null;
  sudahBayarDiLokasiLain?: boolean;
}): boolean {
  if (!params.piutangInfo || params.piutangInfo.aktif === false) return false;
  if (Number(params.piutangInfo.sisaSaldo || 0) <= 0) return false;
  if (params.sudahBayarDiLokasiLain) return false;
  if (params.bayarMingguIni === false) return false;
  const nominal =
    params.nominalCicilan != null
      ? Number(params.nominalCicilan)
      : Number(params.piutangInfo.jumlahCicilan || 0);
  return nominal > 0;
}

export function NonStaffSalaryWorkflow() {
  const { data: session, status } = useSession();

  const defaultWeekRange = useMemo(() => getDefaultCurrentWeekRange(), []);
  const [startDate, setStartDate] = useState(defaultWeekRange.startDate);
  const [endDate, setEndDate] = useState(defaultWeekRange.endDate);
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>([]);
  const [company, setCompany] = useState<CompanyFilter>("");

  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [reviewRows, setReviewRows] = useState<AttendanceSummary[]>([]);
  const [manualHariEfektif, setManualHariEfektif] = useState<Record<string, number>>({});
  const [savedHariEfektifByKaryawanId, setSavedHariEfektifByKaryawanId] = useState<Record<string, number>>({});
  const [reviewGajiIdByKaryawanId, setReviewGajiIdByKaryawanId] = useState<Record<string, string>>({});
  const [savingHariEfektifByKaryawanId, setSavingHariEfektifByKaryawanId] = useState<Record<string, boolean>>({});
  const [selectedKaryawanIds, setSelectedKaryawanIds] = useState<string[]>([]);
  const [manualUpahHarian, setManualUpahHarian] = useState<Record<string, number>>({});
  const [snapshotRows, setSnapshotRows] = useState<SnapshotRow[]>([]);
  const [gajiByEmployeePeriod, setGajiByEmployeePeriod] = useState<GajiPeriodIndex>({});

  const [selectedSalaryId, setSelectedSalaryId] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const [inputsBySalaryId, setInputsBySalaryId] = useState<Record<string, InputState>>({});
  const [doneBySalaryId, setDoneBySalaryId] = useState<Record<string, boolean>>({});
  const [showSisaPiutangMap, setShowSisaPiutangMap] = useState<Record<string, boolean>>({});
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const simpanRekapanInFlight = useRef(false);
  const [rekapPopup, setRekapPopup] = useState<RekapPopupState>({
    open: false,
    title: "",
    message: "",
    type: "loading",
  });

  const [signatures, setSignatures] = useState({
    diketahuiOleh: "SELVIE GUSTIARINI",
    dibuatOleh: "SUCI",
    catatan: "",
    kikipingOleh: "",
    kikipingNominal: 0,
  });
  const [signatureSubmitted, setSignatureSubmitted] = useState(false);
  const [isSignatureDialogOpen, setIsSignatureDialogOpen] = useState(false);
  // Daftar nama karyawan yang di-skip ke Fase 2 karena statusnya sudah "Dibayar"
  const [paidSkippedEmployees, setPaidSkippedEmployees] = useState<string[]>([]);
  const [paidOtherLocationWarnings, setPaidOtherLocationWarnings] = useState<
    Array<{ karyawanId: string; nama: string; tanggal: string; lokasi: string; rekapId: string | null }>
  >([]);
  const [duplicateBonusPotonganWarnings, setDuplicateBonusPotonganWarnings] = useState<
    Array<{
      gajiId: string;
      karyawanId: string;
      nama: string;
      rows: Array<{ id: string; tanggal: string; bonus: number; potongan: number }>;
    }>
  >([]);
  const [overlappingDraftWarnings, setOverlappingDraftWarnings] = useState<
    Array<{
      karyawanId: string;
      nama: string;
      periods: Array<{ gajiId: string; periodeAwal: string; periodeAkhir: string; rekapId: string | null }>;
    }>
  >([]);

  useEffect(() => {
    if (status === "authenticated" && session?.accessToken) {
      setAuthToken(session.accessToken);
    }
  }, [session?.accessToken, status]);

  useEffect(() => {
    if (step === 3 && !signatureSubmitted) {
      const loadSavedRekap = async () => {
        try {
          const res = await salaryAPI.getNonStaffRekap({
            periodeAwal: toApiDate(startDate),
            periodeAkhir: toApiDate(endDate),
            lokasi: company,
          });
          if (res) {
            setSignatures({
              diketahuiOleh: res.diketahuiOleh || "SELVIE GUSTIARINI",
              dibuatOleh: res.dibuatOleh || "SUCI",
              catatan: res.catatan || "",
              kikipingOleh: res.kikipingOleh || "",
              kikipingNominal: res.kikipingNominal != null ? Number(res.kikipingNominal) : 0,
            });
            setSignatureSubmitted(true);
          } else {
            setIsSignatureDialogOpen(true);
          }
        } catch (err) {
          console.error("Gagal memuat data rekap", err);
          setIsSignatureDialogOpen(true);
        }
      };
      loadSavedRekap();
    }
  }, [step, signatureSubmitted, startDate, endDate, company]);

  // Reset seleksi checkbox karyawan + filter divisi SETIAP kali admin berpindah
  // step (maju ke step berikutnya MAUPUN kembali ke step sebelumnya). State ini
  // hidup di parent (workflow), jadi tanpa reset ini centangan/filter dari step 1
  // masih kebawa saat admin kembali dari step 2. Reset dilakukan setelah render
  // berikutnya — seleksi yang dikonsumsi handleConfirmAndContinue (generate draft)
  // sudah terbaca sebelum setStep(2) dipanggil, jadi aman.
  // doneBySalaryId/inputsBySalaryId sengaja TIDAK direset (progress per karyawan).
  const isFirstStepRender = useRef(true);
  useEffect(() => {
    if (isFirstStepRender.current) {
      isFirstStepRender.current = false;
      return;
    }
    setSelectedKaryawanIds([]);
    setSelectedDivisions([]);
  }, [step, setSelectedKaryawanIds, setSelectedDivisions]);

  // Reset pilihan tampilan sisa piutang di slip HANYA saat ganti periode/entitas
  useEffect(() => {
    setShowSisaPiutangMap({});
  }, [company, startDate, endDate]);

  const handleCompanyChange = useCallback((nextCompany: CompanyFilter) => {
    setCompany(nextCompany);
    setReviewRows([]);
    setSelectedDivisions([]);
    setSelectedKaryawanIds([]);
    setManualHariEfektif({});
    setSavedHariEfektifByKaryawanId({});
    setReviewGajiIdByKaryawanId({});
    setSavingHariEfektifByKaryawanId({});
    setManualUpahHarian({});
    setGajiByEmployeePeriod({});
    setError("");
    setMessage("");
  }, []);

  const canEditSalary = true;

  const effectiveReviewRows = useMemo(() => {
    return reviewRows.map((row) => {
      const override = manualHariEfektif[row.karyawanId];
      const hariEfektif = override ?? row.hariEfektif;
      const upahOverride = manualUpahHarian[row.karyawanId];
      const upahHarian = upahOverride ?? row.upahHarian;
      return {
        ...row,
        hariEfektif,
        upahHarian,
        gajiPokok: Math.round(hariEfektif * upahHarian),
      };
    });
  }, [reviewRows, manualHariEfektif, manualUpahHarian]);

  const selectedSnapshot = useMemo(
    () => snapshotRows.find((row) => row.gajiId === selectedSalaryId),
    [snapshotRows, selectedSalaryId]
  );

  const updateManualGajiBersih = useCallback((salaryId: string, value: number | null) => {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      return {
        ...prev,
        [salaryId]: {
          ...current,
          manualGajiBersih: value,
        },
      };
    });
  }, []);

  function calculatedForSnapshot(row: SnapshotRow): CalculatedSnapshot {
    const input = inputsBySalaryId[row.gajiId] || buildDefaultInputState();
    const totalBonus = input.bonusItems.reduce((sum, item) => sum + toNumber(item.nominal), 0);
    const effectivePotonganItems =
      input.bayarMingguIni === false || input.pakaiUangPribadi
        ? input.potonganItems.filter((item) => item.judul.toLowerCase() !== "pinjaman")
        : input.potonganItems;
    const totalPotongan = effectivePotonganItems.reduce((sum, item) => sum + toNumber(item.nominal), 0);
    const { gajiBersih, gajiBersihSebelumBulat } = calcGajiBersih(
      row.gajiPokok + totalBonus,
      totalPotongan,
      input.manualGajiBersih
    );
    return {
      totalBonus,
      totalPotongan,
      gajiBersih,
      gajiBersihSebelumBulat,
    };
  }

  const allDone = snapshotRows.length > 0 && snapshotRows.every((row) => doneBySalaryId[row.gajiId]);

  const completedStep = useMemo(() => {
    if (step === 3) return 3;
    if (allDone && snapshotRows.length > 0) return 2;
    if (snapshotRows.length > 0) return 1;
    return 0;
  }, [step, allDone, snapshotRows.length]);

  function showToast(type: "success" | "error", text: string) {
    setToast({ type, message: text });
    window.setTimeout(() => {
      setToast((current) => (current?.message === text ? null : current));
    }, 2200);
  }

  function getErrorText(error: unknown): string {
    if (error instanceof Error) return error.message;
    return String(error || "");
  }

  async function updateStatusForSnapshotRows(rows: SnapshotRow[]) {
    const latestGaji = await salaryAPI.getGajiByDateRange(startDate, endDate, undefined, undefined, company);
    const latestRows = Array.isArray(latestGaji) ? latestGaji : [];
    const selectedStart = toApiDate(startDate);
    const selectedEnd = toApiDate(endDate);

    const rowsByKaryawanId: Record<string, Array<{ id: string; periodeAwal: string; periodeAkhir: string; statusPembayaran?: string }>> = {};
    latestRows.forEach((item: any) => {
      const karyawanId = String(item?.karyawan?.id || item?.karyawanId || "");
      const rowStart = toApiDate(String(item?.periodeAwal || item?.periode_awal || ""));
      const rowEnd = toApiDate(String(item?.periodeAkhir || item?.periode_akhir || ""));
      if (!karyawanId || !rowStart || !rowEnd) return;
      if (rowStart < selectedStart || rowEnd > selectedEnd) return;

      if (!rowsByKaryawanId[karyawanId]) {
        rowsByKaryawanId[karyawanId] = [];
      }
      rowsByKaryawanId[karyawanId].push({
        id: String(item.id),
        periodeAwal: rowStart,
        periodeAkhir: rowEnd,
        statusPembayaran: item.statusPembayaran || item.status_pembayaran || "",
      });
    });

    const unresolvedNames = new Set<string>();
    const skippedNoAbsensiNames = new Set<string>();
    const tasks: Array<{ name: string; promise: Promise<any> }> = [];
    const usedTaskKeys = new Set<string>();

    for (const row of rows) {
      const matches = rowsByKaryawanId[row.karyawanId] || [];
      if (matches.length === 0) {
        unresolvedNames.add(row.nama);
        continue;
      }

      for (const match of matches) {
        if (match.statusPembayaran === "Tidak Ada Absensi") {
          skippedNoAbsensiNames.add(row.nama);
          continue;
        }

        const taskKey = `${match.id}|${match.periodeAwal}|${match.periodeAkhir}`;
        if (usedTaskKeys.has(taskKey)) continue;
        usedTaskKeys.add(taskKey);

        tasks.push({
          name: row.nama,
          promise: salaryAPI.updateStatusPembayaranWithPeriod({
            gajiId: match.id,
            statusPembayaran: "Dibayar",
            periodeAwal: match.periodeAwal,
            periodeAkhir: match.periodeAkhir,
          }),
        });
      }
    }

    const settled = await Promise.allSettled(tasks.map((item) => item.promise));
    let successCount = 0;
    let forbiddenCount = 0;
    let conflictCount = 0;
    let otherErrorCount = 0;

    settled.forEach((result) => {
      if (result.status === "fulfilled") {
        successCount += 1;
        return;
      }

      const errorText = getErrorText(result.reason).toLowerCase();
      if (errorText.includes("lintas lokasi") || errorText.includes("akses ditolak")) {
        forbiddenCount += 1;
      } else if (errorText.includes("periode awal tidak cocok") || errorText.includes("periode akhir tidak cocok")) {
        conflictCount += 1;
      } else {
        otherErrorCount += 1;
      }
    });

    return {
      successCount,
      forbiddenCount,
      conflictCount,
      otherErrorCount,
      unresolvedCount: unresolvedNames.size,
      skippedNoAbsensiCount: skippedNoAbsensiNames.size,
    };
  }

  async function handleHariEfektifBlur(row: AttendanceSummary) {
    const newHariEfektif = manualHariEfektif[row.karyawanId] ?? row.hariEfektif;
    const oldHariEfektif = savedHariEfektifByKaryawanId[row.karyawanId] ?? row.hariEfektif;

    if (newHariEfektif === oldHariEfektif) {
      return;
    }

    if (newHariEfektif < 0) {
      setManualHariEfektif((prev) => ({
        ...prev,
        [row.karyawanId]: oldHariEfektif,
      }));
      showToast("error", "Hari efektif tidak boleh negatif");
      return;
    }

    const gajiId = reviewGajiIdByKaryawanId[row.karyawanId];
    if (!gajiId) {
      setManualHariEfektif((prev) => ({
        ...prev,
        [row.karyawanId]: oldHariEfektif,
      }));
      showToast("error", "Data gaji periode ini belum tersedia");
      return;
    }

    const gajiPokokBaru = Math.round(newHariEfektif * row.upahHarian);

    setSavingHariEfektifByKaryawanId((prev) => ({ ...prev, [row.karyawanId]: true }));
    try {
      await salaryAPI.koreksiHariEfektifNonStaff({
        gaji_id: gajiId,
        karyawan_id: row.karyawanId,
        total_hari_efektif: newHariEfektif,
        gaji_pokok: gajiPokokBaru,
      });

      setSavedHariEfektifByKaryawanId((prev) => ({
        ...prev,
        [row.karyawanId]: newHariEfektif,
      }));

      setReviewRows((prev) =>
        prev.map((item) =>
          item.karyawanId === row.karyawanId
            ? {
                ...item,
                hariEfektif: newHariEfektif,
              }
            : item
        )
      );

      showToast("success", "Koreksi disimpan");
    } catch (saveErr) {
      console.error(saveErr);
      setManualHariEfektif((prev) => ({
        ...prev,
        [row.karyawanId]: oldHariEfektif,
      }));
      showToast("error", "Gagal menyimpan koreksi");
    } finally {
      setSavingHariEfektifByKaryawanId((prev) => ({ ...prev, [row.karyawanId]: false }));
    }
  }

  async function handleShowData() {
    setError("");
    setMessage("");
    setSelectedKaryawanIds([]);
    setManualUpahHarian({});

    if (!startDate || !endDate) {
      setError("Tanggal mulai dan tanggal akhir wajib diisi.");
      return;
    }

    if (new Date(endDate) < new Date(startDate)) {
      setError("Tanggal akhir tidak boleh lebih kecil dari tanggal mulai.");
      return;
    }

    try {
      setLoading(true);
      const [employeeRes, attendanceRes, gajiRes] = await Promise.all([
        // Karyawan TIDAK lagi di-scope lokasiDefault (selaras dgn BE generate yang
        // memfilter di record absensi, bukan di karyawan). Exclude 0-hari dilakukan
        // di buildAttendanceSummary.
        employeeAPI.getAll(),
        attendanceAPI.getAll(company),
        salaryAPI.getGajiByDateRange(startDate, endDate, undefined, undefined, company),
      ]);

      const employees: EmployeeRow[] = (Array.isArray(employeeRes) ? employeeRes : [])
        .map((row: any) => ({
          id: String(row.id),
          namaLengkap: String(row.namaLengkap || row.nama_lengkap || "-"),
          departemen: String(row.departemen || "-"),
          statusKaryawan: String(row.statusKaryawan || row.status_karyawan || "-"),
          gajiPerHari: toNumber(row.gajiPerHari ?? row.gaji_per_hari),
          lokasiDefault: normalizeLokasi(row.lokasiDefault || row.lokasi_default),
          lokasiKerja: String(row.lokasiKerja || row.lokasi_kerja || ""),
        }))
        .filter((employee) => employee.statusKaryawan !== "NON_AKTIF" && employee.statusKaryawan !== "TIDAK_AKTIF" && employee.statusKaryawan !== "NONAKTIF")
        .filter((employee) => isNonStaff(employee))
        .filter((employee) => selectedDivisions.length === 0 || selectedDivisions.includes(employee.departemen));

      const summary = buildAttendanceSummary(
        employees,
        Array.isArray(attendanceRes) ? attendanceRes : [],
        startDate,
        endDate,
        company
      );

      const gajiByKaryawanId: Record<string, string> = {};
      const gajiByPeriodIndex: GajiPeriodIndex = {};
      const totalHariEfektifByKaryawanId: Record<string, number> = {};
      const gajiCountByKaryawanId: Record<string, number> = {};
      const statusPembayaranByKaryawanId: Record<string, string> = {};

      (Array.isArray(gajiRes) ? gajiRes : []).forEach((item: any) => {
        const karyawanId = String(item?.karyawan?.id || item?.karyawanId || "");
        const departemen = String(item?.karyawan?.departemen || "-").toLowerCase();
        const statusKaryawan = String(item?.karyawan?.statusKaryawan || item?.karyawan?.status_karyawan || "-").toLowerCase();

        const empGajiBulan = toNumber(item?.karyawan?.gajiPerBulan ?? item?.karyawan?.gaji_per_bulan);
        const isNonStaffRecord = isNonStaffByLabels(statusKaryawan, departemen, empGajiBulan);
        if (!karyawanId || !isNonStaffRecord) {
          return;
        }

        const rowStart = toApiDate(String(item?.periodeAwal || item?.periode_awal || ""));
        const rowEnd = toApiDate(String(item?.periodeAkhir || item?.periode_akhir || ""));
        const statusPembayaran = item.statusPembayaran || item.status_pembayaran || "";
        const recordLokasi = normalizeLokasi(item.lokasi || item.rekap?.lokasi);

        // Hanya tandai statusPembayaran jika lokasi record gaji cocok dengan company filter yang aktif
        const isLocationMatch = !company || recordLokasi === company;
        if (isLocationMatch && statusPembayaran && (statusPembayaran.toLowerCase() === "dibayar" || !statusPembayaranByKaryawanId[karyawanId])) {
          statusPembayaranByKaryawanId[karyawanId] = statusPembayaran;
        }

        if (rowStart && rowEnd) {
          gajiByPeriodIndex[toPeriodKey(karyawanId, rowStart, rowEnd)] = {
            id: String(item.id),
            periodeAwal: rowStart,
            periodeAkhir: rowEnd,
          };
        }

        gajiCountByKaryawanId[karyawanId] = (gajiCountByKaryawanId[karyawanId] || 0) + 1;

        // Simpan gajiId pertama sebagai fallback untuk proses fase berikutnya.
        if (!gajiByKaryawanId[karyawanId]) {
          gajiByKaryawanId[karyawanId] = String(item.id);
        }

        // Akumulasi hari efektif dari seluruh row dalam periode.
        totalHariEfektifByKaryawanId[karyawanId] =
          (totalHariEfektifByKaryawanId[karyawanId] || 0) +
          toNumber(item.totalHariEfektif ?? item.total_hari_efektif ?? item.totalHariMasuk ?? item.total_hari_masuk);
      });

      const summaryWithSavedValue = summary.map((item) => {
        const statusPembayaran = statusPembayaranByKaryawanId[item.karyawanId];
        // Jika ada banyak row gaji (model harian), pakai hasil agregasi absensi fase review.
        // Nilai tersimpan hanya dipakai saat benar-benar 1 row per karyawan untuk periode ini.
        if ((gajiCountByKaryawanId[item.karyawanId] || 0) !== 1) {
          return {
            ...item,
            statusPembayaran,
          };
        }

        const savedValue = totalHariEfektifByKaryawanId[item.karyawanId];
        if (Number.isFinite(savedValue) && savedValue >= 0) {
          return {
            ...item,
            hariEfektif: savedValue,
            statusPembayaran,
          };
        }
        return {
          ...item,
          statusPembayaran,
        };
      });

      const savedMap: Record<string, number> = {};
      summaryWithSavedValue.forEach((item) => {
        savedMap[item.karyawanId] = item.hariEfektif;
      });

      setReviewRows(summaryWithSavedValue);
      setManualHariEfektif({});
      setSavedHariEfektifByKaryawanId(savedMap);
      setReviewGajiIdByKaryawanId(gajiByKaryawanId);
      setGajiByEmployeePeriod(gajiByPeriodIndex);
      setSavingHariEfektifByKaryawanId({});
      setStep(1);
      setMessage(`Data Non-Staff berhasil ditampilkan.`);
    } catch (loadErr) {
      console.error(loadErr);
      setError("Gagal memuat data review absensi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmAndContinue() {
    setError("");
    setMessage("");

    if (effectiveReviewRows.length === 0) {
      setError("Belum ada data untuk dikonfirmasi.");
      return;
    }

    try {
      setSubmitting(true);
      // Draft dibuat/di-refresh saat konfirmasi agar flow tidak bergantung tombol terpisah.
      const res = await generateSalaryAPI.generateNonStaffMingguan(
        startDate,
        endDate,
        selectedDivisions,
        selectedKaryawanIds,
        manualUpahHarian,
        company,
        "json"
      );
      const toastMessage = typeof res === "object" && res?.message
        ? res.message
        : String(res || "Generate gaji non-staff selesai.");
      showToast("success", toastMessage);

      const generated = await salaryAPI.getGajiByDateRange(startDate, endDate, undefined, undefined, company);
      const generatedRows = Array.isArray(generated) ? generated : [];
      const selectedStart = toApiDate(startDate);
      const selectedEnd = toApiDate(endDate);

      const exactRowByKaryawanId: Record<string, FallbackContainerCandidate> = {};
      const fallbackRowByKaryawanId: Record<string, FallbackContainerCandidate> = {};
      const allGajiIdsByKaryawanId: Record<string, string[]> = {};

      generatedRows.forEach((row: any) => {
        const karyawanId = String(row.karyawan?.id || row.karyawanId || "");
        const departemen = String(row.karyawan?.departemen || "-");
        const statusKaryawan = String(row.karyawan?.statusKaryawan || row.karyawan?.status_karyawan || "-");
        const empGajiBulan = toNumber(row.karyawan?.gajiPerBulan ?? row.karyawan?.gaji_per_bulan);
        const isNonStaffRow = isNonStaffByLabels(statusKaryawan, departemen, empGajiBulan);
        if (!karyawanId || !isNonStaffRow) return;

        // BUG FIX: Hanya index row yang lokasinya sesuai company yang sedang diproses.
        // Tanpa filter ini, record "Dibayar" dari lokasi lain (misal SP) bisa salah
        // men-exclude karyawan yang seharusnya diproses di lokasi ini (misal PJP).
        if (company) {
          const rowLokasi = normalizeLokasi(
            row.lokasi ||
            row.karyawan?.lokasiDefault ||
            row.karyawan?.lokasi_default ||
            ""
          );
          // Rekap terhubung ke lokasi via rekap.lokasi; jika row sudah di-rekap
          // ambil lokasi rekap. Jika tidak ada info lokasi sama sekali, lewati.
          const rekapLokasi = normalizeLokasi(row.rekap?.lokasi || "");
          const effectiveLokasi = rekapLokasi || rowLokasi;
          if (effectiveLokasi && effectiveLokasi !== company) return;
        }

        const rowStart = toApiDate(String(row.periodeAwal || row.periode_awal || ""));
        const rowEnd = toApiDate(String(row.periodeAkhir || row.periode_akhir || ""));
        const isWithinSelectedRange = rowStart >= selectedStart && rowEnd <= selectedEnd;
        const isExactRange = rowStart === selectedStart && rowEnd === selectedEnd;
        const statusPembayaran = row.statusPembayaran || row.status_pembayaran || "";

        if (!isWithinSelectedRange && !isExactRange) {
          return;
        }

        // Kumpulkan SEMUA ID gaji harian karyawan yang lolos filter lokasi & periode ini
        if (!allGajiIdsByKaryawanId[karyawanId]) {
          allGajiIdsByKaryawanId[karyawanId] = [];
        }
        const strId = String(row.id);
        if (!allGajiIdsByKaryawanId[karyawanId].includes(strId)) {
          allGajiIdsByKaryawanId[karyawanId].push(strId);
        }

        const rowPokok = toNumber(row.gajiPokok ?? row.gaji_pokok);
        if (isExactRange) {
          exactRowByKaryawanId[karyawanId] = {
            id: strId,
            periodeAwal: rowStart,
            periodeAkhir: rowEnd,
            statusPembayaran,
            gajiPokok: rowPokok,
          };
          return;
        }

        fallbackRowByKaryawanId[karyawanId] = pickFallbackContainerRow(
          fallbackRowByKaryawanId[karyawanId],
          {
            id: strId,
            periodeAwal: rowStart,
            periodeAkhir: rowEnd,
            statusPembayaran,
            gajiPokok: rowPokok,
          }
        );
      });

      const skippedOtherDetails: Array<{
        karyawanId: string;
        nama: string;
        tanggal: string;
        lokasi: string;
        rekapId: string | null;
      }> =
        typeof res === "object" && Array.isArray(res?.skippedPaidOtherLocationDetails)
          ? res.skippedPaidOtherLocationDetails
          : [];
      const skippedOtherKaryawanIds = new Set(skippedOtherDetails.map((d) => String(d.karyawanId)));

      const missingEmployees: string[] = [];
      const localPaidSkipped: string[] = [];
      let fallbackUsedCount = 0;
      const targetReviewRows =
        selectedKaryawanIds.length > 0
          ? effectiveReviewRows.filter((review) =>
              selectedKaryawanIds.includes(review.karyawanId)
            )
          : effectiveReviewRows;

      const unpaidTargetReviewRows = targetReviewRows.filter((review) => {
        const isPaidReview = (review.statusPembayaran || "").toLowerCase() === "dibayar";
        const matchedRow = exactRowByKaryawanId[review.karyawanId] || fallbackRowByKaryawanId[review.karyawanId];
        const isPaidMatched = (matchedRow?.statusPembayaran || "").toLowerCase() === "dibayar";

        if (isPaidReview || isPaidMatched) {
          localPaidSkipped.push(review.nama);
          return false;
        }
        return true;
      });
      // Simpan ke state agar bisa ditampilkan di Fase 2
      setPaidSkippedEmployees(localPaidSkipped);
      setPaidOtherLocationWarnings(skippedOtherDetails);

      const normalizedSnapshots: SnapshotRow[] = unpaidTargetReviewRows
        .map((review) => {
          const matchedRow = exactRowByKaryawanId[review.karyawanId] || fallbackRowByKaryawanId[review.karyawanId];

          if (!matchedRow) {
            if (!skippedOtherKaryawanIds.has(String(review.karyawanId))) {
              missingEmployees.push(review.nama);
            }
            return null;
          }

          if (!exactRowByKaryawanId[review.karyawanId] && fallbackRowByKaryawanId[review.karyawanId]) {
            fallbackUsedCount += 1;
          }

          const gajiPokok = Math.round(review.hariEfektif * review.upahHarian);
          const employeeGajiIds = allGajiIdsByKaryawanId[review.karyawanId] || [matchedRow.id];

          return {
            gajiId: matchedRow.id,
            gajiIds: employeeGajiIds,
            karyawanId: review.karyawanId,
            nama: review.nama,
            divisi: review.divisi,
            lokasiSlip: review.lokasiSlip,
            lokasiDefault: review.lokasiDefault,
            lokasiBreakdown: review.lokasiBreakdown,
            periodeAwal: matchedRow.periodeAwal,
            periodeAkhir: matchedRow.periodeAkhir,
            hariHadir: review.hariHadir,
            setengahHari: review.setengahHari,
            lembur: review.lembur,
            hariEfektif: review.hariEfektif,
            upahHarian: review.upahHarian,
            gajiPokok,
            statusPembayaran: matchedRow.statusPembayaran || undefined,
          } as SnapshotRow;
        })
        .filter((row): row is SnapshotRow => row !== null);

      if (normalizedSnapshots.length === 0) {
        if (skippedOtherDetails.length > 0) {
          const detailMessages = skippedOtherDetails.map((d: any) => {
            const rekapStr = d.rekapId ? `Rekap #${d.rekapId}` : "tanpa nomor rekap";
            return `${d.nama} (${d.tanggal}): Sudah dibayar di ${d.lokasi}, ${rekapStr}`;
          });
          const uniqueLocRekaps = Array.from(
            new Set(
              skippedOtherDetails.map((d: any) => {
                const rekapStr = d.rekapId ? `Rekap #${d.rekapId}` : "-";
                return `${d.lokasi} (${rekapStr})`;
              })
            )
          ).join(", ");

          setError(
            `Tidak ada draft gaji baru yang dapat diproses ke Fase 2. Gaji karyawan terpilih sudah dibayar di lokasi lain: ${uniqueLocRekaps}.\nDetail:\n• ` +
            detailMessages.slice(0, 5).join("\n• ") +
            (detailMessages.length > 5 ? `\n...dan ${detailMessages.length - 5} lainnya` : "")
          );
        } else if (localPaidSkipped.length > 0) {
          setError(
            `Semua (${localPaidSkipped.length}) karyawan terpilih gajinya sudah berstatus Dibayar untuk periode ini dan tidak ditarik ke Fase 2.`
          );
        } else {
          setError("Data gaji periode ini belum tersedia setelah proses generate draft otomatis.");
        }
        return;
      }

      setSnapshotRows(normalizedSnapshots);
      setDoneBySalaryId({});
      setInputsBySalaryId({});
      setDuplicateBonusPotonganWarnings([]);
      setOverlappingDraftWarnings([]);
      setStep(2);

      void Promise.all(
        normalizedSnapshots.map(async (row) => {
          try {
            const detail = await salaryAPI.getBonusPotonganDetail(row.gajiId, {
              scopeGajiIds: row.gajiIds && row.gajiIds.length > 0 ? row.gajiIds : [row.gajiId],
              periodeAwal: startDate,
              periodeAkhir: endDate,
              lokasi: company || row.lokasiSlip || undefined,
            });
            if (Array.isArray(detail?.duplicateBonusPotonganRows) && detail.duplicateBonusPotonganRows.length > 1) {
              setDuplicateBonusPotonganWarnings((prev) => [
                ...prev.filter((w) => w.karyawanId !== row.karyawanId),
                {
                  gajiId: row.gajiId,
                  karyawanId: row.karyawanId,
                  nama: row.nama,
                  rows: detail.duplicateBonusPotonganRows,
                },
              ]);
            }
            if (
              detail?.overlappingDraftWarning &&
              Array.isArray(detail.overlappingDraftWarning.periods) &&
              detail.overlappingDraftWarning.periods.length > 0
            ) {
              setOverlappingDraftWarnings((prev) => [
                ...prev.filter((w) => w.karyawanId !== row.karyawanId),
                {
                  karyawanId: row.karyawanId,
                  nama: row.nama,
                  periods: detail.overlappingDraftWarning.periods,
                },
              ]);
            }
            const isDraftSaved = Boolean(detail?.isDraftSaved || detail?.isBonusSaved);

            const bonusFromApi: SalaryItem[] = Array.isArray(detail?.bonusItems)
              ? detail.bonusItems.map((item: any) => ({
                  id: item.id ? String(item.id) : undefined,
                  judul: String(item.judul || ""),
                  nominal: toNumber(item.nominal),
                }))
              : [];
            const normalizedBonus = isDraftSaved
              ? bonusFromApi
              : (bonusFromApi.length > 0 ? bonusFromApi : buildDefaultInputState().bonusItems);

            const potonganFromApi: SalaryItem[] = Array.isArray(detail?.potonganItems)
              ? detail.potonganItems.map((item: any) => ({
                  id: item.id ? String(item.id) : undefined,
                  judul: String(item.judul || ""),
                  nominal: toNumber(item.nominal),
                  isDefault: Boolean(item.isDefault),
                }))
              : [];

            const normalizedPotongan = isDraftSaved
              ? potonganFromApi
              : (() => {
                  const result = [...DEFAULT_POTONGAN.map((item) => ({ ...item }))];
                  for (const potongan of potonganFromApi) {
                    const targetIndex = result.findIndex(
                      (base) => base.judul.toLowerCase() === potongan.judul.toLowerCase()
                    );
                    if (targetIndex >= 0) {
                      result[targetIndex] = {
                        ...result[targetIndex],
                        id: potongan.id,
                        nominal: potongan.nominal,
                        isDefault: true,
                      };
                    } else {
                      result.push({ ...potongan, isDefault: false });
                    }
                  }
                  return result;
                })();

            const pakaiUangPribadi = Boolean(detail?.pakaiUangPribadi || detail?.piutangPlan?.pakaiUangPribadi);
            const sudahBayarDiLokasiLain = Boolean(detail?.sudahBayarDiLokasiLain);
            const defaultBayarMingguIni = sudahBayarDiLokasiLain ? false : true;
            const bayarMingguIni = detail?.piutangPlan?.bayarMingguIni ?? defaultBayarMingguIni;
            const infoCicilanLain = detail?.infoCicilanLain || null;

            const effectiveNominalCicilan =
              detail?.cicilanNominal != null
                ? Number(detail.cicilanNominal)
                : detail?.piutangPlan?.nominalCicilan != null
                  ? Number(detail.piutangPlan.nominalCicilan)
                  : detail?.piutang?.jumlahCicilan != null
                    ? Number(detail.piutang.jumlahCicilan)
                    : null;

            setInputsBySalaryId((prev) => ({
              ...prev,
              [row.gajiId]: {
                bonusItems: normalizedBonus,
                potonganItems: normalizedPotongan,
                sisaPiutang: detail?.sisaPiutang !== undefined ? detail.sisaPiutang : null,
                bayarMingguIni,
                nominalCicilan: effectiveNominalCicilan,
                pakaiUangPribadi,
                piutangInfo: detail?.piutang || null,
                piutangKonflik: Boolean(detail?.piutangKonflik),
                piutangAktifCount: Number(detail?.piutangAktifCount || 0),
                isDraftSaved,
                isBonusSaved: isDraftSaved,
                sudahBayarDiLokasiLain,
                infoCicilanLain,
              },
            }));

            // Inisialisasi auto-centang sisa piutang di Fase 3 jika belum pernah diset secara manual
            const autoCheckSisaPiutang = shouldAutoCheckSisaPiutang({
              piutangInfo: detail?.piutang || null,
              bayarMingguIni,
              nominalCicilan: effectiveNominalCicilan,
              sudahBayarDiLokasiLain,
            });
            setShowSisaPiutangMap((prev) => {
              if (prev[row.gajiId] !== undefined) return prev;
              return { ...prev, [row.gajiId]: autoCheckSisaPiutang };
            });

            // Jika data bonus/potongan sudah pernah disimpan sebelumnya, otomatis tandai Selesai
            if (isDraftSaved) {
              setDoneBySalaryId((prev) => ({ ...prev, [row.gajiId]: true }));
            }
          } catch (e) {
            console.error("Error prefetching detail for gajiId", row.gajiId, e);
          }
        })
      );

      const noAbsensiCount = normalizedSnapshots.filter((row) => row.statusPembayaran === "Tidak Ada Absensi").length;
      const normalCount = normalizedSnapshots.length - noAbsensiCount;

      let msg = `Snapshot periode tersimpan untuk ${normalCount} karyawan.`;
      if (localPaidSkipped.length > 0) {
        msg += ` ${localPaidSkipped.length} karyawan berstatus Dibayar dilewati (tidak ditarik ke Fase 2).`;
      }
      if (skippedOtherDetails.length > 0) {
        msg += ` ${skippedOtherDetails.length} data hari kerja dilewati karena sudah Dibayar di lokasi lain.`;
      }
      if (noAbsensiCount > 0) {
        msg += ` ${noAbsensiCount} karyawan dengan status "Tidak Ada Absensi" terdeteksi (perlu dicek).`;
      }
      if (missingEmployees.length > 0) {
        msg += ` ${missingEmployees.length} karyawan belum punya data gaji periode ini.`;
      } else if (fallbackUsedCount > 0) {
        msg += ` ${fallbackUsedCount} karyawan menggunakan data gaji model harian.`;
      }
      setMessage(msg);
    } catch (confirmErr) {
      console.error(confirmErr);
      const messageText = confirmErr instanceof Error ? confirmErr.message : "Gagal konfirmasi data.";
      setError(messageText);
    } finally {
      setSubmitting(false);
    }
  }

  async function openInputDialog(row: SnapshotRow) {
    setSelectedSalaryId(row.gajiId);
    setDialogOpen(true);

    if (inputsBySalaryId[row.gajiId]) {
      return;
    }

    try {
      const detail = await salaryAPI.getBonusPotonganDetail(row.gajiId, {
        scopeGajiIds: row.gajiIds && row.gajiIds.length > 0 ? row.gajiIds : [row.gajiId],
        periodeAwal: startDate,
        periodeAkhir: endDate,
        lokasi: company || row.lokasiSlip || undefined,
      });
      const isDraftSaved = Boolean(detail?.isDraftSaved || detail?.isBonusSaved);

      const bonusFromApi: SalaryItem[] = Array.isArray(detail?.bonusItems)
        ? detail.bonusItems.map((item: any) => ({
            id: item.id ? String(item.id) : undefined,
            judul: String(item.judul || ""),
            nominal: toNumber(item.nominal),
          }))
        : [];
      const normalizedBonus = isDraftSaved
        ? bonusFromApi
        : (bonusFromApi.length > 0 ? bonusFromApi : buildDefaultInputState().bonusItems);

      const potonganFromApi: SalaryItem[] = Array.isArray(detail?.potonganItems)
        ? detail.potonganItems.map((item: any) => ({
            id: item.id ? String(item.id) : undefined,
            judul: String(item.judul || ""),
            nominal: toNumber(item.nominal),
            isDefault: Boolean(item.isDefault),
          }))
        : [];

      const normalizedPotongan = isDraftSaved
        ? potonganFromApi
        : (() => {
            const result = [...DEFAULT_POTONGAN.map((item) => ({ ...item }))];
            for (const potongan of potonganFromApi) {
              const targetIndex = result.findIndex(
                (base) => base.judul.toLowerCase() === potongan.judul.toLowerCase()
              );
              if (targetIndex >= 0) {
                result[targetIndex] = {
                  ...result[targetIndex],
                  id: potongan.id,
                  nominal: potongan.nominal,
                  isDefault: true,
                };
              } else {
                result.push({ ...potongan, isDefault: false });
              }
            }
            return result;
          })();

      const pakaiUangPribadi = Boolean(detail?.pakaiUangPribadi || detail?.piutangPlan?.pakaiUangPribadi);
      const sudahBayarDiLokasiLain = Boolean(detail?.sudahBayarDiLokasiLain);
      const defaultBayarMingguIni = sudahBayarDiLokasiLain ? false : true;
      const bayarMingguIni = detail?.piutangPlan?.bayarMingguIni ?? defaultBayarMingguIni;
      const infoCicilanLain = detail?.infoCicilanLain || null;

      const effectiveNominalCicilan =
        detail?.cicilanNominal != null
          ? Number(detail.cicilanNominal)
          : detail?.piutangPlan?.nominalCicilan != null
            ? Number(detail.piutangPlan.nominalCicilan)
            : detail?.piutang?.jumlahCicilan != null
              ? Number(detail.piutang.jumlahCicilan)
              : null;

      setInputsBySalaryId((prev) => ({
        ...prev,
        [row.gajiId]: {
          bonusItems: normalizedBonus,
          potonganItems: normalizedPotongan,
          sisaPiutang: detail?.sisaPiutang !== undefined ? detail.sisaPiutang : null,
          bayarMingguIni,
          nominalCicilan: effectiveNominalCicilan,
          pakaiUangPribadi,
          piutangInfo: detail?.piutang || null,
          piutangKonflik: Boolean(detail?.piutangKonflik),
          piutangAktifCount: Number(detail?.piutangAktifCount || 0),
          isDraftSaved,
          isBonusSaved: isDraftSaved,
          sudahBayarDiLokasiLain,
          infoCicilanLain,
        },
      }));

      // Inisialisasi auto-centang sisa piutang di Fase 3 jika belum pernah diset secara manual
      const autoCheckSisaPiutang = shouldAutoCheckSisaPiutang({
        piutangInfo: detail?.piutang || null,
        bayarMingguIni,
        nominalCicilan: effectiveNominalCicilan,
        sudahBayarDiLokasiLain,
      });
      setShowSisaPiutangMap((prev) => {
        if (prev[row.gajiId] !== undefined) return prev;
        return { ...prev, [row.gajiId]: autoCheckSisaPiutang };
      });

      if (isDraftSaved) {
        setDoneBySalaryId((prev) => ({ ...prev, [row.gajiId]: true }));
      }
    } catch (detailErr) {
      console.error(detailErr);
      setInputsBySalaryId((prev) => ({
        ...prev,
        [row.gajiId]: buildDefaultInputState(),
      }));
    }
  }

  function updateItem(
    salaryId: string,
    key: "bonusItems" | "potonganItems",
    index: number,
    field: "judul" | "nominal",
    value: string
  ) {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      const list = [...current[key]];
      const updated = { ...list[index] };

      if (field === "judul") {
        updated.judul = value;
      } else {
        updated.nominal = toNumber(value);
      }

      list[index] = updated;
      return {
        ...prev,
        [salaryId]: {
          ...current,
          [key]: list,
        },
      };
    });
  }

  function updatePakaiUangPribadi(salaryId: string, value: boolean) {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      return {
        ...prev,
        [salaryId]: {
          ...current,
          pakaiUangPribadi: value,
        },
      };
    });
  }

  function updateBayarMingguIni(salaryId: string, value: boolean) {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      return {
        ...prev,
        [salaryId]: {
          ...current,
          bayarMingguIni: value,
          // Skip minggu ini → reset override agar tidak nyangkut.
          nominalCicilan: value ? current.nominalCicilan : null,
        },
      };
    });
  }

  function updateNominalCicilan(salaryId: string, value: number | null) {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      return {
        ...prev,
        [salaryId]: {
          ...current,
          nominalCicilan: value,
        },
      };
    });
  }

  /** Sinkronkan item potongan "Pinjaman" dengan kontrol panel piutang:
   *  bayar + nominal > 0 → set/upsert item (nilai override, clamp di dialog),
   *  skip → hapus item. Dipakai dialog via useEffect agar tabel & preview
   *  slip selalu konsisten dengan kontrol, tidak menunggu save. */
  const upsertPinjamanItem = useCallback(
    (salaryId: string, nominal: number, present: boolean) => {
      setInputsBySalaryId((prev) => {
        const current = prev[salaryId] || buildDefaultInputState();
        const idx = current.potonganItems.findIndex(
          (i) => i.judul.toLowerCase() === "pinjaman"
        );
        let list = [...current.potonganItems];
        if (!present) {
          if (idx >= 0) list = list.filter((_, k) => k !== idx);
        } else if (idx >= 0) {
          list[idx] = { ...list[idx], nominal };
        } else {
          list = [...list, { judul: "Pinjaman", nominal }];
        }
        return {
          ...prev,
          [salaryId]: { ...current, potonganItems: list },
        };
      });
    },
    []
  );

  function addItem(salaryId: string, key: "bonusItems" | "potonganItems") {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      return {
        ...prev,
        [salaryId]: {
          ...current,
          [key]: [...current[key], { judul: "", nominal: 0 }],
        },
      };
    });
  }

  function deleteItem(salaryId: string, key: "bonusItems" | "potonganItems", index: number) {
    setInputsBySalaryId((prev) => {
      const current = prev[salaryId] || buildDefaultInputState();
      const target = current[key][index];
      if (target?.isDefault) {
        return prev;
      }

      return {
        ...prev,
        [salaryId]: {
          ...current,
          [key]: current[key].filter((_, rowIndex) => rowIndex !== index),
        },
      };
    });
  }

  async function saveInputSalary(salaryId: string, finalState: InputState) {
    if (!selectedSnapshot || selectedSnapshot.gajiId !== salaryId) {
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      await salaryAPI.saveBonusPotongan({
        gajiId: selectedSnapshot.gajiId,
        karyawanId: selectedSnapshot.karyawanId,
        bonusItems: finalState.bonusItems.filter((item) => item.judul.trim()),
        potonganItems: finalState.potonganItems.filter((item) => item.judul.trim()),
        sisaPiutang: finalState.sisaPiutang,
        pakaiUangPribadi: finalState.pakaiUangPribadi,
        bayarMingguIni: finalState.bayarMingguIni !== false,
        nominalCicilan: finalState.nominalCicilan ?? null,
        scopeGajiIds:
          selectedSnapshot.gajiIds && selectedSnapshot.gajiIds.length > 0
            ? selectedSnapshot.gajiIds
            : [selectedSnapshot.gajiId],
        periodeAwal: startDate,
        periodeAkhir: endDate,
        lokasi: company || selectedSnapshot.lokasiSlip || undefined,
      });
      setDuplicateBonusPotonganWarnings((prev) =>
        prev.filter((w) => w.karyawanId !== selectedSnapshot.karyawanId)
      );

      setInputsBySalaryId((prev) => ({
        ...prev,
        [salaryId]: {
          ...finalState,
          isDraftSaved: true,
          isBonusSaved: true,
        },
      }));

      // Sinkronkan auto-centang sisa piutang untuk karyawan yang baru disimpan
      const autoCheckSisaPiutang = shouldAutoCheckSisaPiutang({
        piutangInfo: finalState.piutangInfo,
        bayarMingguIni: finalState.bayarMingguIni !== false,
        nominalCicilan: finalState.nominalCicilan,
        sudahBayarDiLokasiLain: finalState.sudahBayarDiLokasiLain,
      });
      setShowSisaPiutangMap((prev) => ({
        ...prev,
        [salaryId]: autoCheckSisaPiutang,
      }));

      setDoneBySalaryId((prev) => ({ ...prev, [salaryId]: true }));
      setDialogOpen(false);
      setMessage(`Input ${selectedSnapshot.nama} berhasil disimpan.`);
    } catch (saveErr) {
      console.error(saveErr);
      setError("Gagal menyimpan bonus dan potongan.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleMarkAllDone() {
    const nextDoneMap: Record<string, boolean> = {};
    snapshotRows.forEach((row) => {
      nextDoneMap[row.gajiId] = true;
    });
    setDoneBySalaryId(nextDoneMap);
  }

  function handleToggleSisaPiutang(gajiId: string) {
    const input = inputsBySalaryId[gajiId];
    const currentlyChecked = isPiutangCheckedInStep3(gajiId, input, showSisaPiutangMap);
    setShowSisaPiutangMap((prev) => ({
      ...prev,
      [gajiId]: !currentlyChecked,
    }));
  }

  function handleToggleAllSisaPiutang() {
    const allChecked =
      snapshotRows.length > 0 &&
      snapshotRows.every((r) =>
        isPiutangCheckedInStep3(r.gajiId, inputsBySalaryId[r.gajiId], showSisaPiutangMap)
      );

    const nextMap: Record<string, boolean> = {};
    const nextVal = !allChecked;
    snapshotRows.forEach((r) => {
      nextMap[r.gajiId] = nextVal;
    });
    setShowSisaPiutangMap(nextMap);
  }

  const prepareSlipExportPayload = useCallback((): NonStaffSlipExportPayload[] => {
    const payload: NonStaffSlipExportPayload[] = [];

    snapshotRows.forEach((row) => {
      const input = inputsBySalaryId[row.gajiId] || buildDefaultInputState();
      const calc = calculatedForSnapshot(row);
      const effectivePotonganItems =
        input.bayarMingguIni === false || input.pakaiUangPribadi
          ? input.potonganItems.filter((item) => item.judul.toLowerCase() !== "pinjaman")
          : input.potonganItems;

      const pinjamanItem = effectivePotonganItems.find(
        (item) => item.judul.toLowerCase() === "pinjaman" && Number(item.nominal) > 0
      );
      const pinjamanDeducted = pinjamanItem ? Number(pinjamanItem.nominal) : 0;

      // Hitung cicilan tunai jika bayar pakai uang pribadi
      const cicilanTunai =
        input.pakaiUangPribadi && input.bayarMingguIni !== false
          ? input.nominalCicilan != null
            ? Number(input.nominalCicilan)
            : Number(input.piutangInfo?.jumlahCicilan || 0)
          : 0;
      const totalCicilanDibayar = pinjamanDeducted + cicilanTunai;

      let exportSisaPiutang: number | null = null;
      if (input.piutangInfo && Number(input.piutangInfo.sisaSaldo) > 0) {
        const currentSaldo = Number(input.piutangInfo.sisaSaldo);
        exportSisaPiutang =
          totalCicilanDibayar > 0
            ? Math.max(0, currentSaldo - totalCicilanDibayar)
            : currentSaldo;
      } else if (input.sisaPiutang != null) {
        exportSisaPiutang =
          totalCicilanDibayar > 0
            ? input.sisaPiutang
            : input.piutangInfo
              ? Number(input.piutangInfo.sisaSaldo)
              : input.sisaPiutang;
      }

      const isChecked = isPiutangCheckedInStep3(row.gajiId, input, showSisaPiutangMap);
      const finalSisaPiutang = isChecked ? exportSisaPiutang : null;

      const breakdown = (row.lokasiBreakdown || []).filter((item) => item.hariEfektif > 0);

      if (breakdown.length <= 1 || row.hariEfektif <= 0) {
        payload.push({
          companyLocation: row.lokasiSlip || company,
          periodStart: startDate,
          periodEnd: endDate,
          nama: row.nama,
          divisi: row.divisi,
          hariEfektif: row.hariEfektif,
          upahHarian: row.upahHarian,
          gajiPokok: row.gajiPokok,
          totalBonus: calc.totalBonus,
          totalPotongan: calc.totalPotongan,
          gajiBersih: calc.gajiBersih,
          bonusItems: input.bonusItems,
          potonganItems: effectivePotonganItems,
          sisaPiutang: finalSisaPiutang,
        });
        return;
      }

      let usedGajiPokok = 0;
      let usedBonus = 0;
      let usedPotongan = 0;

      breakdown.forEach((part, index) => {
        const ratio = part.hariEfektif / row.hariEfektif;
        const isLast = index === breakdown.length - 1;
        const partGajiPokok = isLast ? row.gajiPokok - usedGajiPokok : Math.round(row.gajiPokok * ratio);
        const partBonus = isLast ? calc.totalBonus - usedBonus : Math.round(calc.totalBonus * ratio);
        const partPotongan = isLast ? calc.totalPotongan - usedPotongan : Math.round(calc.totalPotongan * ratio);

        usedGajiPokok += partGajiPokok;
        usedBonus += partBonus;
        usedPotongan += partPotongan;

        payload.push({
          companyLocation: part.lokasi,
          periodStart: startDate,
          periodEnd: endDate,
          nama: `${row.nama} (${part.lokasi})`,
          divisi: row.divisi,
          hariEfektif: Number(part.hariEfektif.toFixed(2)),
          upahHarian: row.upahHarian,
          gajiPokok: partGajiPokok,
          totalBonus: partBonus,
          totalPotongan: partPotongan,
          gajiBersih: partGajiPokok + partBonus - partPotongan,
          bonusItems: input.bonusItems,
          potonganItems: effectivePotonganItems,
          sisaPiutang: finalSisaPiutang,
        });
      });
    });

    return payload;
  }, [snapshotRows, inputsBySalaryId, calculatedForSnapshot, showSisaPiutangMap, company, startDate, endDate]);

  const prepareRekapExportData = useCallback(() => {
    const rows = snapshotRows.map((row) => {
      const input = inputsBySalaryId[row.gajiId] || buildDefaultInputState();
      const calc = calculatedForSnapshot(row);
      const effectivePotonganItems =
        input.bayarMingguIni === false || input.pakaiUangPribadi
          ? input.potonganItems.filter((item) => item.judul.toLowerCase() !== "pinjaman")
          : input.potonganItems;
      return {
        nama: row.nama,
        divisi: row.divisi,
        hariEfektif: row.hariEfektif,
        upahHarian: row.upahHarian,
        gajiPokok: row.gajiPokok,
        totalBonus: calc.totalBonus,
        totalPotongan: calc.totalPotongan,
        gajiBersih: calc.gajiBersih,
        bonusItems: input.bonusItems,
        potonganItems: effectivePotonganItems,
      };
    });

    const activeBonusCols = new Set<string>();
    const activePotonganCols = new Set<string>();
    snapshotRows.forEach((row) => {
      const input = inputsBySalaryId[row.gajiId];
      input?.bonusItems?.forEach((item) => {
        if (item.judul.trim() && toNumber(item.nominal) > 0) activeBonusCols.add(item.judul.trim());
      });
      const effectivePotongan = input?.bayarMingguIni === false
        ? input.potonganItems.filter((item) => item.judul.toLowerCase() !== "pinjaman")
        : (input?.potonganItems || []);
      effectivePotongan.forEach((item) => {
        if (item.judul.trim() && toNumber(item.nominal) > 0) activePotonganCols.add(item.judul.trim());
      });
    });

    const meta = {
      location: company,
      periodLabel: formatPeriod(startDate, endDate),
      bonusColumns: Array.from(activeBonusCols),
      potonganColumns: Array.from(activePotonganCols),
      diketahuiOleh: signatures.diketahuiOleh,
      dibuatOleh: signatures.dibuatOleh,
      catatan: signatures.catatan,
      kikipingOleh: signatures.kikipingOleh,
      kikipingNominal: signatures.kikipingNominal,
    };

    return { rows, meta };
  }, [snapshotRows, inputsBySalaryId, calculatedForSnapshot, company, startDate, endDate, signatures]);

  const handleGenerateSlipBlob = useCallback(async () => {
    const payload = prepareSlipExportPayload();
    return await getNonStaffSlipGabunganBlob(payload);
  }, [prepareSlipExportPayload]);

  const handleGenerateRekapBlob = useCallback(async () => {
    const { rows, meta } = prepareRekapExportData();
    return await getNonStaffRekapBlob(rows, meta);
  }, [prepareRekapExportData]);

  async function downloadKeduaPdf() {
    const slipPayload = prepareSlipExportPayload();
    const { rows, meta } = prepareRekapExportData();
    const slipFileName = `slip-gaji-nonstaff-${startDate}_${endDate}.pdf`;
    const rekapFileName = `rekap-gaji-nonstaff-${startDate}_${endDate}.pdf`;

    // 1. Download Slip Gabungan (PDF)
    await exportNonStaffSlipGabunganPdf(slipPayload, slipFileName);

    // Jeda 600ms agar browser Chromium/Brave dapat memproses unduhan pertama sebelum mengunduh yang kedua
    await new Promise((resolve) => setTimeout(resolve, 600));

    // 2. Download Rekap Semua (PDF)
    await exportNonStaffRekapPdf(rows, meta, rekapFileName);
  }

  async function handleDownloadKeduaPdfOnly() {
    try {
      setSubmitting(true);
      setError("");
      await downloadKeduaPdf();
      setMessage("Kedua file PDF resmi (Slip dan Rekap) berhasil diunduh ulang.");
    } catch (err) {
      console.error("Gagal mengunduh ulang kedua PDF:", err);
      setError("Gagal mengunduh ulang PDF. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEksekusiSimpanBayarkan() {
    if (simpanRekapanInFlight.current || submitting) {
      return;
    }

    setPreviewDialogOpen(false);
    simpanRekapanInFlight.current = true;

    try {
      setSubmitting(true);
      setError("");
      setRekapPopup({
        open: true,
        title: "Menyimpan Rekapan",
        message: "Sedang memperbarui status pembayaran dan memotong piutang periode ini. Mohon tunggu...",
        type: "loading",
      });

      const flattenedGajiIds = Array.from(
        new Set(
          snapshotRows.flatMap((r) =>
            r.gajiIds && r.gajiIds.length > 0 ? r.gajiIds : [r.gajiId]
          )
        )
      );

      // Langkah 1: Simpan ke database
      const result = await salaryAPI.saveNonStaffRekap({
        periodeAwal: toApiDate(startDate),
        periodeAkhir: toApiDate(endDate),
        lokasi: company,
        diketahuiOleh: signatures.diketahuiOleh,
        dibuatOleh: signatures.dibuatOleh,
        catatan: signatures.catatan,
        kikipingOleh: signatures.kikipingOleh,
        kikipingNominal: signatures.kikipingNominal,
        gajiIds: flattenedGajiIds,
        // Plan cicilan piutang per karyawan dari dialog Fase 2 — dieksekusi FINAL di endpoint rekap.
        piutangPlans: snapshotRows.map((r) => {
          const input = inputsBySalaryId[r.gajiId] || buildDefaultInputState();
          return {
            gajiId: r.gajiId,
            bayarMingguIni: input.bayarMingguIni !== false,
            nominalCicilan: input.nominalCicilan ?? null,
            pakaiUangPribadi: Boolean(input.pakaiUangPribadi),
          };
        }),
      });

      // Langkah 2: Update status lokal di UI secara langsung tanpa reload manual
      setSnapshotRows((prev) =>
        prev.map((row) => {
          if ((row.statusPembayaran || "").toLowerCase() !== "tidak ada absensi") {
            return { ...row, statusPembayaran: "Dibayar" };
          }
          return row;
        })
      );

      // Langkah 3: BARU setelah penyimpanan BERHASIL, otomatis download kedua PDF
      try {
        await downloadKeduaPdf();
      } catch (dlErr) {
        console.error("Unduhan otomatis PDF tertahan peramban:", dlErr);
      }

      let msg = `Data rekapan berhasil disimpan ke database dan status gaji diubah menjadi Dibayar untuk ${result.successCount} data. Berkas Slip dan Rekap sedang diunduh otomatis. (Catatan: Jika peramban Anda menahan unduhan otomatis, tekan 'Keep' / 'Simpan' pada bar unduhan, atau gunakan tombol 'Download kembali kedua PDF' di bawah).`;
      if (result.skippedNoAbsensiCount > 0) {
        msg += ` ${result.skippedNoAbsensiCount} data dengan status "Tidak Ada Absensi" dilewati.`;
      }
      if (result.totalPinjamanDipotong != null && result.totalPinjamanDipotong > 0) {
        msg += ` Potongan pinjaman periode ini: ${formatCurrency(result.totalPinjamanDipotong)}.`;
      }

      setMessage(
        `Rekapan diproses. Berhasil: ${result.successCount}` +
          (result.skippedNoAbsensiCount > 0 ? `, Tanpa Absensi dilewati: ${result.skippedNoAbsensiCount}` : "")
      );

      setRekapPopup({
        open: true,
        title: "Berhasil Disimpan & Dibayarkan",
        message: msg,
        type: "success",
      });
    } catch (saveErr) {
      console.error(saveErr);
      const detailMsg = getErrorText(saveErr);
      setError(detailMsg);
      setRekapPopup({
        open: true,
        title: "Gagal Menyimpan",
        message: detailMsg || "Terjadi kendala saat update status pembayaran. Data tidak tersimpan dan file tidak diunduh. Silakan coba lagi.",
        type: "error",
      });
    } finally {
      simpanRekapanInFlight.current = false;
      setSubmitting(false);
    }
  }

  const divisionSummary = useMemo(() => {
    const summaryMap = new Map<string, number>();
    for (const row of snapshotRows) {
      const calc = calculatedForSnapshot(row);
      summaryMap.set(row.divisi, (summaryMap.get(row.divisi) || 0) + calc.gajiBersih);
    }
    return Array.from(summaryMap.entries()).map(([divisi, total]) => ({ divisi, total }));
  }, [snapshotRows, inputsBySalaryId]);

  if (status === "loading") {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Gaji Non-Staff"
        description={
          <span>
            Upah mingguan karyawan pabrik berdasarkan kehadiran harian · Periode aktif:{" "}
            <strong className="font-medium text-[var(--ink)]">
              {formatPeriod(startDate, endDate)}
            </strong>
          </span>
        }
      />

      <ol className="hrd-steps">
        {[
          { id: 1, label: "Review data" },
          { id: 2, label: "Bonus & potongan" },
          { id: 3, label: "Finalisasi & export" },
        ].map((s) => {
          const active = step === s.id;
          const done = completedStep >= s.id;
          const clickable = done || active;
          return (
            <li
              key={s.id}
              className={active ? "cur" : done ? "done" : ""}
            >
              <button
                type="button"
                disabled={!clickable}
                onClick={() => {
                  if (!clickable) return;
                  setStep(s.id as Step);
                }}
                className="flex w-full items-center gap-2 text-left text-inherit disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <b>{String(s.id).padStart(2, "0")}</b>
                <span>/ {s.label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {error ? <ErrorBanner message={error} /> : null}

      {message ? (
        <section
          role="status"
          className="hrd-tile border-l-2 border-l-[var(--accent)]"
        >
          <p className="text-[14px] text-[var(--ink)]">{message}</p>
        </section>
      ) : null}

      {toast ? (
        <div className="fixed right-5 top-5 z-50">
          <div
            className="border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-[14px] text-[var(--ink)]"
            style={{
              borderLeftWidth: 3,
              borderLeftColor:
                toast.type === "success" ? "var(--ok)" : "var(--danger)",
            }}
          >
            {toast.message}
          </div>
        </div>
      ) : null}

      <NonStaffRekapPopup rekapPopup={rekapPopup} setRekapPopup={setRekapPopup} />

      {step === 1 && (
        <NonStaffStep1Review
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          selectedDivisions={selectedDivisions}
          setSelectedDivisions={setSelectedDivisions}
          loading={loading}
          effectiveReviewRows={effectiveReviewRows}
          manualHariEfektif={manualHariEfektif}
          setManualHariEfektif={setManualHariEfektif}
          selectedKaryawanIds={selectedKaryawanIds}
          setSelectedKaryawanIds={setSelectedKaryawanIds}
          manualUpahHarian={manualUpahHarian}
          setManualUpahHarian={setManualUpahHarian}
          savingHariEfektifByKaryawanId={savingHariEfektifByKaryawanId}
          canEditSalary={canEditSalary}
          submitting={submitting}
          company={company}
          onCompanyChange={handleCompanyChange}
          handleShowData={handleShowData}
          handleHariEfektifBlur={handleHariEfektifBlur}
          handleConfirmAndContinue={handleConfirmAndContinue}
        />
      )}

      {step === 2 ? (
        <NonStaffStep2BonusPotongan
          snapshotRows={snapshotRows}
          inputsBySalaryId={inputsBySalaryId}
          doneBySalaryId={doneBySalaryId}
          calculatedForSnapshot={calculatedForSnapshot}
          openInputDialog={openInputDialog}
          allDone={allDone}
          setStep={setStep}
          onMarkAllDone={handleMarkAllDone}
          paidSkippedEmployees={paidSkippedEmployees}
          paidOtherLocationWarnings={paidOtherLocationWarnings}
          duplicateBonusPotonganWarnings={duplicateBonusPotonganWarnings}
          overlappingDraftWarnings={overlappingDraftWarnings}
        />
      ) : null}

      {step === 3 ? (
        <NonStaffStep3Export
          snapshotRows={snapshotRows}
          calculatedForSnapshot={calculatedForSnapshot}
          divisionSummary={divisionSummary}
          submitting={submitting}
          handleSimpanRekapan={() => setPreviewDialogOpen(true)}
          handleDownloadKeduaPdfOnly={handleDownloadKeduaPdfOnly}
          signatures={signatures}
          onEditSignatures={() => setIsSignatureDialogOpen(true)}
          inputsBySalaryId={inputsBySalaryId}
          showSisaPiutangMap={showSisaPiutangMap}
          onToggleSisaPiutang={handleToggleSisaPiutang}
          onToggleAllSisaPiutang={handleToggleAllSisaPiutang}
        />
      ) : null}

      <NonStaffInputDialog
        dialogOpen={dialogOpen}
        setDialogOpen={setDialogOpen}
        selectedSnapshot={selectedSnapshot}
        startDate={startDate}
        endDate={endDate}
        inputsBySalaryId={inputsBySalaryId}
        canEditSalary={canEditSalary}
        submitting={submitting}
        saveInputSalary={saveInputSalary}
      />

      <NonStaffSignatureDialog
        isOpen={isSignatureDialogOpen}
        onClose={() => setIsSignatureDialogOpen(false)}
        signatures={signatures}
        onSave={(vals) => {
          setSignatures({
            diketahuiOleh: vals.diketahuiOleh,
            dibuatOleh: vals.dibuatOleh,
            catatan: vals.catatan,
            kikipingOleh: vals.kikipingOleh || "",
            kikipingNominal: vals.kikipingNominal ?? 0,
          });
          setSignatureSubmitted(true);
        }}
        onCancel={() => {
          setIsSignatureDialogOpen(false);
          setStep(2);
        }}
      />

      <NonStaffPreviewPdfDialog
        isOpen={previewDialogOpen}
        onClose={() => setPreviewDialogOpen(false)}
        onConfirmBayar={handleEksekusiSimpanBayarkan}
        onGenerateSlipBlob={handleGenerateSlipBlob}
        onGenerateRekapBlob={handleGenerateRekapBlob}
        submitting={submitting}
      />

    </div>
  );
}
