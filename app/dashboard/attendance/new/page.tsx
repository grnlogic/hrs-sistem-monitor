"use client";

import type React from "react";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/form/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/form/select";
import { attendanceAPI, employeeAPI, leaveAPI } from "@/lib/api";
import { NAMA_PT } from "@/lib/constants/perusahaan";
import {
  PageHeader,
  BentoGrid,
  BentoTile,
  StatTile,
  StickyActionBar,
  Tag,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

type AbsensiStatus = "HADIR" | "SETENGAH_HARI" | "IZIN" | "TIDAK_HADIR" | "SAKIT" | "ALPA" | "LIBUR";

type EmployeeOption = {
  id: number;
  nik: string;
  namaLengkap: string;
  departemen: string;
  jabatan: string;
  lokasiDefault: "PJP" | "SP" | "PRIMA";
};

import { divisiAPI, MasterDivisiItem } from "@/lib/api/divisi";

type AbsensiDraft = {
  status: AbsensiStatus;
  lembur: boolean;
  keterangan: string;
  lokasi: "" | "PJP" | "SP" | "PRIMA";
  divisiKerja?: string;
  divisiKerjaKedua?: string;
};

type SaveToast = {
  type: "success" | "error";
  message: string;
} | null;

const LOKASI_OPTIONS: Array<{ value: "PJP" | "SP" | "PRIMA"; label: string }> = [
  { value: "PJP", label: NAMA_PT.PJP },
  { value: "SP", label: NAMA_PT.SP },
  { value: "PRIMA", label: NAMA_PT.PRIMA },
];

const ABSENSI_STATUS_OPTIONS: Array<{ value: AbsensiStatus; label: string }> = [
  { value: "HADIR", label: "Hadir" },
  { value: "SETENGAH_HARI", label: "Setengah Hari" },
  { value: "IZIN", label: "Izin" },
  { value: "SAKIT", label: "Sakit" },
  { value: "ALPA", label: "Alpa" },
  { value: "LIBUR", label: "Libur/Off" },
];

const getTodayDate = () => new Date().toLocaleDateString("en-CA");

const formatStatusLabel = (status: AbsensiStatus) => {
  if (status === "HADIR") return "Hadir";
  if (status === "SETENGAH_HARI") return "Setengah Hari";
  if (status === "IZIN") return "Izin";
  if (status === "SAKIT") return "Sakit";
  if (status === "ALPA") return "Alpa";
  if (status === "LIBUR") return "Libur/Off";
  return "Tidak Hadir";
};

const hitungHariEfektif = (status: AbsensiStatus, isLembur: boolean) => {
  let hari = 0;
  if (status === "HADIR") hari = 1;
  if (status === "SETENGAH_HARI") hari = 0.5;
  if (isLembur) hari += 1;
  return hari;
};

const isBlendingDept = (dept?: string | null): boolean => {
  const d = (dept || "").trim().toUpperCase();
  return d.includes("BLEND") || d.includes("BLAND");
};

export default function NewAttendancePage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedDate, setSelectedDate] = useState(getTodayDate());
  const [selectedDept, setSelectedDept] = useState("all");
  const [searchName, setSearchName] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AbsensiStatus>("all");
  const [showFilteredEmployees, setShowFilteredEmployees] = useState(false);
  const [appliedEmployeeIds, setAppliedEmployeeIds] = useState<number[]>([]);
  const [absensiMap, setAbsensiMap] = useState<Record<number, AbsensiDraft>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(true);
  const [error, setError] = useState("");
  const [saveToast, setSaveToast] = useState<SaveToast>(null);
  const [masterDivisiList, setMasterDivisiList] = useState<MasterDivisiItem[]>([]);
  const [activeLeaveByKaryawanId, setActiveLeaveByKaryawanId] = useState<
    Record<
      number,
      {
        jenisCutiLabel: string;
        tanggalMulai: string;
        tanggalSelesai: string;
      }
    >
  >({});
  const [submitStats, setSubmitStats] = useState<{
    successCount: number;
    failCount: number;
    hadirCount: number;
    setengahHariCount: number;
    lemburCount: number;
    izinCount: number;
    tidakHadirCount: number;
  } | null>(null);

  useEffect(() => {
    fetchEmployees();
    divisiAPI.getAll().then((list) => setMasterDivisiList(list)).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadActiveLeaves() {
      if (!selectedDate) {
        setActiveLeaveByKaryawanId({});
        return;
      }
      try {
        const res = await leaveAPI.getActive({ tanggal: selectedDate });
        if (cancelled) return;
        const map: Record<
          number,
          { jenisCutiLabel: string; tanggalMulai: string; tanggalSelesai: string }
        > = {};
        for (const item of res?.items || []) {
          const kid = Number(item.karyawanId);
          if (!Number.isFinite(kid)) continue;
          map[kid] = {
            jenisCutiLabel: item.jenisCutiLabel || "Cuti",
            tanggalMulai: item.tanggalMulai,
            tanggalSelesai: item.tanggalSelesai,
          };
        }
        setActiveLeaveByKaryawanId(map);
      } catch {
        if (!cancelled) {
          setActiveLeaveByKaryawanId({});
        }
      }
    }
    void loadActiveLeaves();
    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  useEffect(() => {
    if (employees.length === 0) return;
    setAbsensiMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const emp of employees) {
        const leave = activeLeaveByKaryawanId[emp.id];
        if (!leave) continue;
        const autoKet = `Cuti: ${leave.jenisCutiLabel}`;
        const cur = next[emp.id] || {
          status: "IZIN" as AbsensiStatus,
          lembur: false,
          keterangan: autoKet,
          lokasi: emp.lokasiDefault,
          divisiKerja: "",
          divisiKerjaKedua: "",
        };
        const lockedLokasi = cur.lokasi || emp.lokasiDefault;
        if (
          cur.status !== "IZIN" ||
          cur.lembur !== false ||
          cur.keterangan !== autoKet ||
          cur.lokasi !== lockedLokasi
        ) {
          next[emp.id] = {
            ...cur,
            status: "IZIN",
            lembur: false,
            keterangan: autoKet,
            lokasi: lockedLokasi,
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [employees, activeLeaveByKaryawanId]);

  const buildInitialAbsensiMap = (employeeList: EmployeeOption[]) => {
    const initialMap: Record<number, AbsensiDraft> = {};
    employeeList.forEach((emp) => {
      const leave = activeLeaveByKaryawanId[emp.id];
      if (leave) {
        initialMap[emp.id] = {
          status: "IZIN",
          lembur: false,
          keterangan: `Cuti: ${leave.jenisCutiLabel}`,
          lokasi: emp.lokasiDefault,
          divisiKerja: "",
          divisiKerjaKedua: "",
        };
        return;
      }
      const isBlending = isBlendingDept(emp.departemen);
      initialMap[emp.id] = {
        status: "HADIR",
        lembur: false,
        keterangan: "",
        lokasi: isBlending ? emp.lokasiDefault : "",
        divisiKerja: "",
        divisiKerjaKedua: "",
      };
    });
    return initialMap;
  };

  const showSaveToast = (type: "success" | "error", message: string) => {
    setSaveToast({ type, message });
    window.setTimeout(() => {
      setSaveToast((current) => (current?.message === message ? null : current));
    }, 2500);
  };

  const resetAttendanceForm = () => {
    setSelectedDate(getTodayDate());
    setSelectedDept("all");
    setSearchName("");
    setStatusFilter("all");
    setAppliedEmployeeIds([]);
    setShowFilteredEmployees(false);
    setSubmitStats(null);
    setAbsensiMap(buildInitialAbsensiMap(employees));
  };

  const fetchEmployees = async () => {
    try {
      setIsLoadingEmployees(true);
      const data = await employeeAPI.getAll();
      const mappedEmployees: EmployeeOption[] = data
        .filter((emp: any) => emp.statusKaryawan !== "NONAKTIF" && emp.statusKaryawan !== "TIDAK_AKTIF" && emp.statusKaryawan !== "NON_AKTIF")
        .map((emp: any) => {
          const rawLoc = emp.lokasiDefault || emp.lokasiKerja || emp.lokasi || "";
          return {
            id: Number(emp.id),
            namaLengkap: emp.namaLengkap || emp.name || "(Tanpa Nama)",
            nik: emp.nik || emp.nip || "(Tanpa NIK)",
            departemen: emp.departemen || "Lainnya",
            jabatan: emp.jabatan || emp.position || "-",
            lokasiDefault: ["PJP", "SP", "PRIMA"].includes(String(rawLoc).toUpperCase())
              ? (String(rawLoc).toUpperCase() as "PJP" | "SP" | "PRIMA")
              : "PJP",
          };
        });

      setEmployees(mappedEmployees);
      setAbsensiMap(buildInitialAbsensiMap(mappedEmployees));
    } catch (err) {
      setError("Gagal memuat data karyawan");
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  const uniqueDepartments = Array.from(
    new Set(employees.map((emp) => emp.departemen).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const filteredEmployees = employees.filter((emp) => {
    if (selectedDept !== "all" && emp.departemen !== selectedDept) return false;
    if (
      searchName &&
      !emp.namaLengkap.toLowerCase().includes(searchName.toLowerCase()) &&
      !emp.nik.toLowerCase().includes(searchName.toLowerCase())
    ) {
      return false;
    }
    if (statusFilter !== "all") {
      const status = absensiMap[emp.id]?.status || "HADIR";
      if (status !== statusFilter) return false;
    }
    return true;
  });

  const displayedEmployees = showFilteredEmployees
    ? employees.filter((emp) => appliedEmployeeIds.includes(emp.id))
    : [];

  const summary = displayedEmployees.reduce(
    (acc, emp) => {
      const currentStatus = absensiMap[emp.id]?.status || "HADIR";
      const isLembur = Boolean(absensiMap[emp.id]?.lembur);
      acc.total += 1;
      if (currentStatus === "HADIR") acc.hadir += 1;
      if (currentStatus === "SETENGAH_HARI") acc.setengahHari += 1;
      if (currentStatus === "IZIN") acc.izin += 1;
      if (currentStatus === "SAKIT") acc.sakit += 1;
      if (currentStatus === "ALPA") acc.alpa += 1;
      if (currentStatus === "LIBUR") acc.libur += 1;
      if (isLembur) acc.lembur += 1;
      return acc;
    },
    { total: 0, hadir: 0, setengahHari: 0, lembur: 0, izin: 0, sakit: 0, alpa: 0, libur: 0 }
  );

  const applyFilter = () => {
    setAppliedEmployeeIds(filteredEmployees.map((emp) => emp.id));
    setShowFilteredEmployees(true);
    setSubmitStats(null);
  };

  const resetFilter = () => {
    setSelectedDept("all");
    setSearchName("");
    setStatusFilter("all");
    setAppliedEmployeeIds([]);
    setShowFilteredEmployees(false);
  };

  const updateAbsensi = (employeeId: number, patch: Partial<AbsensiDraft>) => {
    const lockedLeave = activeLeaveByKaryawanId[employeeId];
    setAbsensiMap((prev) => {
      const emp = employees.find((e) => e.id === employeeId);
      const isBlending = emp ? (isBlendingDept(emp.departemen) || isBlendingDept(patch.divisiKerja)) : false;
      const current = prev[employeeId] || {
        status: (lockedLeave ? "IZIN" : "HADIR") as AbsensiStatus,
        lembur: false,
        keterangan: lockedLeave ? `Cuti: ${lockedLeave.jenisCutiLabel}` : "",
        lokasi: (lockedLeave || isBlending) && emp ? emp.lokasiDefault : "",
        divisiKerja: "",
        divisiKerjaKedua: "",
      };

      const next: AbsensiDraft = lockedLeave
        ? {
            ...current,
            ...patch,
            status: "IZIN",
            lembur: false,
            keterangan: `Cuti: ${lockedLeave.jenisCutiLabel}`,
          }
        : { ...current, ...patch };

      if (!next.lokasi && patch.divisiKerja && isBlendingDept(patch.divisiKerja) && emp) {
        next.lokasi = emp.lokasiDefault;
      }

      return {
        ...prev,
        [employeeId]: next,
      };
    });
  };

  const setAllStatusForDisplayed = (status: AbsensiStatus) => {
    setAbsensiMap((prev) => {
      const next = { ...prev };
      displayedEmployees.forEach((emp) => {
        if (activeLeaveByKaryawanId[emp.id]) return;
        const isBlending = isBlendingDept(emp.departemen);
        const prevData = next[emp.id] || {
          status: "HADIR" as AbsensiStatus,
          lembur: false,
          keterangan: "",
          lokasi: isBlending ? emp.lokasiDefault : "",
          divisiKerja: "",
          divisiKerjaKedua: "",
        };
        next[emp.id] = {
          ...prevData,
          status,
        };
      });
      return next;
    });
  };

  const exportPDF = async () => {
    if (!showFilteredEmployees || displayedEmployees.length === 0) {
      setError("Tidak ada data terfilter untuk diekspor");
      return;
    }

    try {
      const jsPDF = (await import("jspdf")).default;
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      doc.setFontSize(14);
      doc.text("Laporan Absensi Divisi", 14, 14);
      doc.setFontSize(10);
      doc.text(`Tanggal: ${selectedDate}`, 14, 21);
      doc.text(`Divisi: ${selectedDept === "all" ? "Semua Divisi" : selectedDept}`, 14, 27);

      autoTable(doc, {
        startY: 32,
        head: [["Ringkasan", "Jumlah"]],
        body: [
          ["Total Karyawan Diisi", String(summary.total)],
          ["Hadir", String(summary.hadir)],
          ["Setengah Hari", String(summary.setengahHari)],
          ["Lembur", String(summary.lembur)],
          ["Izin", String(summary.izin)],
          ["Sakit", String(summary.sakit)],
          ["Alpa", String(summary.alpa)],
          ["Libur/Off", String(summary.libur)],
        ],
        styles: { fontSize: 9 },
      });

      const rows = displayedEmployees
        .map((emp) => {
          const isBlending = isBlendingDept(emp.departemen);
          const item = absensiMap[emp.id] || {
            status: "HADIR" as AbsensiStatus,
            lembur: false,
            keterangan: "",
            lokasi: isBlending ? emp.lokasiDefault : "",
          };

          return {
            tanggal: selectedDate,
            nama: emp.namaLengkap,
            status: formatStatusLabel(item.status),
            lembur: item.lembur ? "Lembur" : "-",
            hariEfektif: String(hitungHariEfektif(item.status, item.lembur)),
            keterangan: item.keterangan?.trim() || "-",
          };
        });

      if (rows.length > 0) {
        autoTable(doc, {
          startY: (doc as any).lastAutoTable.finalY + 8,
          head: [["Tanggal", "Nama", "Status Kehadiran", "Lembur", "Hari Efektif", "Keterangan"]],
          body: rows.map((row) => [
            row.tanggal,
            row.nama,
            row.status,
            row.lembur,
            row.hariEfektif,
            row.keterangan,
          ]),
          styles: { fontSize: 9 },
        });
      }

      doc.save(`laporan-absensi-${selectedDate}.pdf`);
      setError("");
    } catch (err) {
      setError("Gagal mengekspor PDF");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!showFilteredEmployees || displayedEmployees.length === 0) {
      const message = "Terapkan filter dulu lalu pastikan ada karyawan yang ditampilkan";
      setError(message);
      showSaveToast("error", message);
      return;
    }

    const missingLokasi = displayedEmployees.filter(
      (emp) => !absensiMap[emp.id]?.lokasi
    );
    if (missingLokasi.length > 0) {
      const first = missingLokasi[0];
      const message = `Lokasi absensi wajib dipilih (${missingLokasi.length} karyawan belum diisi, mis. ${first.namaLengkap})`;
      setError(message);
      showSaveToast("error", message);
      return;
    }

    setIsLoading(true);
    setError("");
    setSaveToast(null);
    setSubmitStats(null);

    try {
      const dataToSubmit = displayedEmployees.map((emp) => {
        const lockedLeave = activeLeaveByKaryawanId[emp.id];
        const draftStatus = lockedLeave ? "IZIN" : (absensiMap[emp.id]?.status || "HADIR");
        let submitStatus = draftStatus;
        let draftKeterangan = lockedLeave
          ? `Cuti: ${lockedLeave.jenisCutiLabel}`
          : (absensiMap[emp.id]?.keterangan?.trim() || "");

        if (draftStatus === "SAKIT") {
          submitStatus = "TIDAK_HADIR";
          if (!draftKeterangan.toLowerCase().includes("sakit")) {
            draftKeterangan = "Sakit" + (draftKeterangan ? ` - ${draftKeterangan}` : "");
          }
        } else if (draftStatus === "ALPA") {
          submitStatus = "TIDAK_HADIR";
          if (!draftKeterangan.toLowerCase().includes("alpa")) {
            draftKeterangan = "Alpa" + (draftKeterangan ? ` - ${draftKeterangan}` : "");
          }
        } else if (draftStatus === "LIBUR") {
          submitStatus = "TIDAK_HADIR";
          if (!draftKeterangan.toLowerCase().includes("libur")) {
            draftKeterangan = "Libur" + (draftKeterangan ? ` - ${draftKeterangan}` : "");
          }
        } else if (draftStatus === "IZIN" && !lockedLeave) {
          submitStatus = "IZIN";
          if (!draftKeterangan.toLowerCase().includes("izin")) {
            draftKeterangan = "Izin" + (draftKeterangan ? ` - ${draftKeterangan}` : "");
          }
        }

        return {
          karyawanId: emp.id,
          status: submitStatus,
          isLembur: lockedLeave ? false : Boolean(absensiMap[emp.id]?.lembur),
          lokasi: (absensiMap[emp.id]?.lokasi || (lockedLeave ? emp.lokasiDefault : "")) as "PJP" | "SP" | "PRIMA",
          divisiKerja: absensiMap[emp.id]?.divisiKerja || null,
          divisiKerjaKedua: absensiMap[emp.id]?.divisiKerjaKedua || null,
          keterangan: draftKeterangan || undefined,
        };
      });

      await attendanceAPI.submitBulk({
        tanggal: selectedDate,
        data: dataToSubmit,
      });

      const successCount = displayedEmployees.length;
      const failCount = 0;

      setSubmitStats({
        successCount,
        failCount,
        hadirCount: summary.hadir,
        setengahHariCount: summary.setengahHari,
        lemburCount: summary.lembur,
        izinCount: summary.izin,
        tidakHadirCount: summary.sakit + summary.alpa + summary.libur,
      });

      if (successCount > 0) {
        showSaveToast("success", "Absensi berhasil disimpan");
        resetAttendanceForm();
      }

    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal mencatat absensi. Silakan coba lagi.";
      setError(message);
      showSaveToast("error", message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoadingEmployees) {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div>
      <PageHeader
        backHref="/dashboard/attendance"
        backLabel="Kembali ke absensi"
        title="Input Absensi Massal"
        description="Optimasi absensi untuk jumlah karyawan besar"
      />

      <form onSubmit={handleSubmit}>
        {error && (
          <div className="mb-3.5">
            <ErrorBanner message={error} />
          </div>
        )}

        {submitStats && (
          <div className="hrd-tile mb-3.5 border-[var(--ok)] text-[var(--ok)] text-[14px]">
            Rekap kirim: Hadir {submitStats.hadirCount}, Setengah Hari{" "}
            {submitStats.setengahHariCount}, Lembur {submitStats.lemburCount}, Izin{" "}
            {submitStats.izinCount}, Tidak Hadir {submitStats.tidakHadirCount}.
          </div>
        )}

        <BentoGrid>
          <BentoTile
            span={12}
            title="Informasi absensi"
            subtitle="Filter dulu agar input lebih cepat, lalu kirim absensi dalam batch"
          >
            <div className="hrd-form cols4">
              <div className="hrd-field">
                <label htmlFor="tanggal">Tanggal absensi *</label>
                <Input
                  id="tanggal"
                  name="tanggal"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                />
              </div>

              <div className="hrd-field">
                <label>Filter divisi</label>
                <Select
                  value={selectedDept}
                  onValueChange={(value) => {
                    setSelectedDept(value);
                    setAppliedEmployeeIds([]);
                    setShowFilteredEmployees(false);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih divisi" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua divisi</SelectItem>
                    {uniqueDepartments.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="hrd-field">
                <label htmlFor="search-name">Cari karyawan</label>
                <Input
                  id="search-name"
                  value={searchName}
                  onChange={(e) => {
                    setSearchName(e.target.value);
                    setAppliedEmployeeIds([]);
                    setShowFilteredEmployees(false);
                  }}
                  placeholder="Nama atau NIK"
                />
              </div>

              <div className="hrd-field">
                <label>Filter status</label>
                <Select
                  value={statusFilter}
                  onValueChange={(value) => {
                    setStatusFilter(value as "all" | AbsensiStatus);
                    setAppliedEmployeeIds([]);
                    setShowFilteredEmployees(false);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Semua status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua status</SelectItem>
                    {ABSENSI_STATUS_OPTIONS.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="hrd-bar mt-3.5">
              <button type="button" className="hrd-btn" onClick={applyFilter}>
                Terapkan filter
              </button>
              <button type="button" className="hrd-btn" onClick={resetFilter}>
                Reset filter
              </button>
              <button
                type="button"
                className="hrd-btn"
                onClick={() => setAllStatusForDisplayed("HADIR")}
                disabled={displayedEmployees.length === 0}
              >
                Set semua hadir
              </button>
              <button
                type="button"
                className="hrd-btn"
                onClick={() => setAllStatusForDisplayed("ALPA")}
                disabled={displayedEmployees.length === 0}
              >
                Set semua alpa
              </button>
              <button
                type="button"
                className="hrd-btn"
                onClick={() => setAllStatusForDisplayed("LIBUR")}
                disabled={displayedEmployees.length === 0}
              >
                Set semua libur
              </button>
              <button
                type="button"
                className="hrd-btn"
                onClick={exportPDF}
                disabled={displayedEmployees.length === 0}
              >
                Export PDF
              </button>
            </div>
          </BentoTile>

          <StatTile span={3} size="sm" label="Total diisi" value={summary.total} />
          <StatTile
            span={3}
            size="sm"
            label="Hadir"
            value={summary.hadir}
            valueTone="ok"
          />
          <StatTile
            span={3}
            size="sm"
            label="Setengah hari"
            value={summary.setengahHari}
          />
          <StatTile span={3} size="sm" label="Lembur" value={summary.lembur} />
          <StatTile span={3} size="sm" label="Izin" value={summary.izin} />
          <StatTile
            span={3}
            size="sm"
            label="Sakit"
            value={summary.sakit}
            valueTone={summary.sakit > 0 ? "warn" : "default"}
          />
          <StatTile
            span={3}
            size="sm"
            label="Alpa"
            value={summary.alpa}
            valueTone={summary.alpa > 0 ? "danger" : "default"}
          />
          <StatTile span={3} size="sm" label="Libur/off" value={summary.libur} />

          <BentoTile span={12}>
            <div className="hrd-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Karyawan</th>
                    <th>Status</th>
                    <th>Lokasi</th>
                    <th>Divisi kerja</th>
                    <th>Split 50/50 divisi 2</th>
                    <th>Lembur</th>
                    <th>Hari efektif</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {!showFilteredEmployees ? (
                    <tr className="empty-row">
                      <td colSpan={8}>
                        Gunakan filter lalu klik Terapkan filter untuk menampilkan daftar.
                      </td>
                    </tr>
                  ) : displayedEmployees.length === 0 ? (
                    <tr className="empty-row">
                      <td colSpan={8}>Tidak ada karyawan sesuai filter.</td>
                    </tr>
                  ) : (
                    displayedEmployees.map((employee) => {
                      const isBlending = isBlendingDept(employee.departemen);
                      const lockedLeave = activeLeaveByKaryawanId[employee.id];
                      const rowData = absensiMap[employee.id] || {
                        status: (lockedLeave ? "IZIN" : "HADIR") as AbsensiStatus,
                        lembur: false,
                        keterangan: lockedLeave ? `Cuti: ${lockedLeave.jenisCutiLabel}` : "",
                        lokasi: isBlending || lockedLeave ? employee.lokasiDefault : "",
                        divisiKerja: "",
                        divisiKerjaKedua: "",
                      };

                      return (
                        <tr key={employee.id}>
                          <td className="min-w-[180px]">
                            <div className="grid gap-1">
                              <b className="cap strong block">
                                {(employee.namaLengkap || "-").toLowerCase()}
                              </b>
                              <span className="dim text-[14px]">
                                {employee.jabatan}, {employee.departemen}
                              </span>
                              {lockedLeave && (
                                <Tag className="w-fit border-[var(--warn)] text-[var(--warn)]">
                                  Cuti aktif: {lockedLeave.jenisCutiLabel}
                                </Tag>
                              )}
                            </div>
                          </td>
                          <td className="min-w-[140px]">
                            <Select
                              value={lockedLeave ? "IZIN" : rowData.status}
                              disabled={Boolean(lockedLeave)}
                              onValueChange={(value) =>
                                updateAbsensi(employee.id, {
                                  status: value as AbsensiStatus,
                                })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ABSENSI_STATUS_OPTIONS.map((status) => (
                                  <SelectItem key={status.value} value={status.value}>
                                    {status.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="min-w-[185px]">
                            <Select
                              value={rowData.lokasi}
                              onValueChange={(value: "PJP" | "SP" | "PRIMA") =>
                                updateAbsensi(employee.id, { lokasi: value })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Pilih lokasi" />
                              </SelectTrigger>
                              <SelectContent>
                                {LOKASI_OPTIONS.map((lokasi) => (
                                  <SelectItem key={lokasi.value} value={lokasi.value}>
                                    {lokasi.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="min-w-[165px]">
                            <Select
                              value={rowData.divisiKerja || "__DEFAULT__"}
                              onValueChange={(value) =>
                                updateAbsensi(employee.id, {
                                  divisiKerja: value === "__DEFAULT__" ? "" : value,
                                })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Default" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__DEFAULT__">
                                  (Default: {employee.departemen})
                                </SelectItem>
                                {masterDivisiList.map((div) => (
                                  <SelectItem key={div.id} value={div.nama}>
                                    {div.nama}{" "}
                                    {div.gajiPerHari
                                      ? `(Rp ${div.gajiPerHari.toLocaleString("id-ID")})`
                                      : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="min-w-[165px]">
                            <Select
                              value={rowData.divisiKerjaKedua || "__NONE__"}
                              onValueChange={(value) =>
                                updateAbsensi(employee.id, {
                                  divisiKerjaKedua: value === "__NONE__" ? "" : value,
                                })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Tidak split" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__NONE__">(Tidak split)</SelectItem>
                                {masterDivisiList.map((div) => (
                                  <SelectItem key={div.id} value={div.nama}>
                                    {div.nama}{" "}
                                    {div.gajiPerHari
                                      ? `(Rp ${div.gajiPerHari.toLocaleString("id-ID")})`
                                      : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Lembur ${employee.namaLengkap}`}
                              checked={lockedLeave ? false : Boolean(rowData.lembur)}
                              disabled={Boolean(lockedLeave)}
                              onChange={(e) =>
                                updateAbsensi(employee.id, {
                                  lembur: e.target.checked,
                                })
                              }
                              className="h-[18px] w-[18px]"
                              style={{ accentColor: "var(--accent)" }}
                            />
                          </td>
                          <td>
                            <span className="hrd-tag">
                              {hitungHariEfektif(lockedLeave ? "IZIN" : rowData.status, lockedLeave ? false : rowData.lembur)}
                            </span>
                          </td>
                          <td className="min-w-[180px]">
                            {["IZIN", "SAKIT", "ALPA", "LIBUR"].includes(
                              lockedLeave ? "IZIN" : rowData.status
                            ) ? (
                              <Input
                                value={lockedLeave ? `Cuti: ${lockedLeave.jenisCutiLabel}` : rowData.keterangan}
                                disabled={Boolean(lockedLeave)}
                                onChange={(e) =>
                                  updateAbsensi(employee.id, {
                                    keterangan: e.target.value,
                                  })
                                }
                                placeholder="Keterangan (opsional)"
                              />
                            ) : (
                              <span className="dim">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </BentoTile>
        </BentoGrid>

        <StickyActionBar>
          <button
            type="button"
            className="hrd-btn"
            onClick={() => router.back()}
          >
            Batal
          </button>
          <button
            type="button"
            className="hrd-btn"
            onClick={() => router.push("/dashboard/attendance")}
          >
            Lihat data absensi
          </button>
          <button
            type="submit"
            className="hrd-btn primary"
            disabled={isLoading || displayedEmployees.length === 0}
          >
            {isLoading ? "Mengirim..." : "Simpan absensi massal"}
          </button>
        </StickyActionBar>
      </form>

      {saveToast && (
        <div
          role="status"
          className={`hrd-tile fixed right-5 top-5 z-50 text-[14px] ${
            saveToast.type === "success"
              ? "border-[var(--ok)] text-[var(--ok)]"
              : "border-[var(--danger)] text-[var(--danger)]"
          }`}
        >
          {saveToast.message}
        </div>
      )}
    </div>
  );
}
