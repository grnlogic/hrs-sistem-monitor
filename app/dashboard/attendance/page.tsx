"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import type { CompanyFilter } from "@/lib/api/core";
import { Input } from "@/components/ui/form/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/form/select";
import { attendanceAPI, employeeAPI, leaveAPI } from "@/lib/api";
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

const normalizeStatus = (status?: string) => {
  const value = String(status || "").trim().toUpperCase().replace(/\s+/g, "_");
  if (value === "SETENGAH_HARI") return "SETENGAH_HARI";
  if (value === "HADIR") return "HADIR";
  if (value === "IZIN") return "IZIN";
  if (value === "TIDAK_HADIR") return "TIDAK_HADIR";
  if (value === "LEMBUR") return "HADIR";
  if (value === "SAKIT" || value === "ALPA" || value === "ALPHA" || value === "OFF") return "TIDAK_HADIR";
  return value || "TIDAK_HADIR";
};

const getDetailedStatus = (rec: any) => {
  if (!rec) return "BELUM_ABSEN";
  const normStatus = String(rec.status || "").trim().toUpperCase();
  const ket = String(rec.notes || rec.keterangan || "").trim().toLowerCase();
  if (normStatus === "SETENGAH_HARI") return "SETENGAH_HARI";
  if (normStatus === "HADIR") return "HADIR";
  if (ket.includes("sakit")) return "SAKIT";
  if (ket.includes("libur")) return "LIBUR";
  if (ket.includes("alpa")) return "ALPA";
  if (ket.includes("izin")) return "IZIN";
  if (normStatus === "IZIN") return "IZIN";
  if (normStatus === "TIDAK_HADIR") return "ALPA";
  return "ALPA";
};

const isPresentStatus = (status?: string) => {
  const normalized = normalizeStatus(status);
  return normalized === "HADIR" || normalized === "SETENGAH_HARI";
};

const getStatusLabel = (status?: string) => {
  const normalized = normalizeStatus(status);
  if (normalized === "HADIR") return "Hadir";
  if (normalized === "SETENGAH_HARI") return "Setengah Hari";
  if (normalized === "IZIN") return "Tidak Hadir (Izin)";
  if (status === "BELUM_ABSEN") return "Belum Absen";
  return "Tidak Hadir";
};

const hitungHariEfektif = (status?: string, isLembur?: boolean) => {
  const normalized = normalizeStatus(status);
  let hari = 0;
  if (normalized === "HADIR") hari = 1;
  if (normalized === "SETENGAH_HARI") hari = 0.5;
  if (isLembur) hari += 1;
  return hari;
};

const getMonday = (d: Date) => {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
};

const getDatesInRange = (startStr: string, endStr: string): string[] => {
  const dates: string[] = [];
  const start = new Date(startStr);
  const end = new Date(endStr);
  const current = new Date(start);
  
  while (current <= end) {
    dates.push(current.toLocaleDateString("en-CA"));
    current.setDate(current.getDate() + 1);
  }
  return dates;
};

export default function AttendancePage() {
  const [company, setCompany] = useState<CompanyFilter>("");
  const [attendanceData, setAttendanceData] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  
  const today = new Date();
  const mondayString = getMonday(new Date(today)).toLocaleDateString("en-CA");
  const todayString = today.toLocaleDateString("en-CA");

  const [startDate, setStartDate] = useState(todayString);
  const [endDate, setEndDate] = useState(todayString);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [statsTab, setStatsTab] = useState<"today" | "all">("today");
  const [editingItem, setEditingItem] = useState<any>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [modalActiveLeave, setModalActiveLeave] = useState<{
    jenisCutiLabel: string;
    tanggalMulai: string;
    tanggalSelesai: string;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState("");
  const [pdfFileName, setPdfFileName] = useState("");

  const loadedScopeRef = useRef<{ company: CompanyFilter; start: string; end: string } | null>(null);

  useEffect(() => {
    if (!startDate || !endDate || endDate < startDate) return;
    const reqStart = startDate < todayString ? startDate : todayString;
    const reqEnd = endDate > todayString ? endDate : todayString;
    const loaded = loadedScopeRef.current;
    const alreadyCovered =
      loaded &&
      loaded.company === company &&
      reqStart >= loaded.start &&
      reqEnd <= loaded.end;
    if (!alreadyCovered) {
      fetchData(false, reqStart, reqEnd);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company, startDate, endDate]);

  useEffect(() => {
    filterData();
  }, [attendanceData, searchTerm, statusFilter, startDate, endDate, departmentFilter]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) {
        URL.revokeObjectURL(pdfPreviewUrl);
      }
    };
  }, [pdfPreviewUrl]);

  const fetchData = async (force = true, overrideStart?: string, overrideEnd?: string) => {
    const fetchStart = overrideStart || (startDate < todayString ? startDate : todayString);
    const fetchEnd = overrideEnd || (endDate > todayString ? endDate : todayString);
    try {
      setIsLoading(true);
      const loaded = loadedScopeRef.current;
      const needEmployees = force || !loaded || loaded.company !== company || employees.length === 0;
      const [employeesResponse, allAttendance] = await Promise.all([
        needEmployees ? employeeAPI.getAll(company) : Promise.resolve(null),
        attendanceAPI.getAll(company, fetchStart, fetchEnd),
      ]);
      if (employeesResponse) {
        const mappedEmployees = employeesResponse.map((emp: any) => ({
          ...emp,
          namaLengkap: emp.namaLengkap || emp.name || "",
          nik: emp.nik || emp.nip || "",
        }));
        setEmployees(mappedEmployees);
      }
      loadedScopeRef.current = { company, start: fetchStart, end: fetchEnd };
      setAttendanceData(
        allAttendance.map((a: any) => ({
          id: a.id,
          karyawanId: a.karyawanId,
          tanggal: a.tanggal,
          status: normalizeStatus(a.status),
          hadir: a.hadir,
          setengahHari: normalizeStatus(a.status) === "SETENGAH_HARI",
          isLembur: Boolean(a.isLembur),
          hariEfektif: Number(a.hariEfektif ?? hitungHariEfektif(a.status, a.isLembur)),
          lokasi: a.lokasi,
          checkIn: a.waktuMasuk || a.checkIn || "-",
          checkOut: a.waktuPulang || a.checkOut || "-",
          notes: a.keterangan || a.notes || "-",
        }))
      );
    } catch (err) {
      setError("Gagal memuat data absensi");
    } finally {
      setIsLoading(false);
    }
  };

  const filterData = () => {
    const rangeRecords = attendanceData.filter((rec) => {
      const itemDate = new Date(rec.tanggal || rec.date).toLocaleDateString("en-CA");
      return itemDate >= startDate && itemDate <= endDate;
    });

    let filteredEmployees = employees.filter((emp) => {
      const isNotNonactive = 
        emp.statusKaryawan !== "NONAKTIF" && 
        emp.statusKaryawan !== "TIDAK_AKTIF" && 
        emp.statusKaryawan !== "NON_AKTIF";
      return isNotNonactive;
    });

    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filteredEmployees = filteredEmployees.filter((emp) =>
        emp.namaLengkap?.toLowerCase().includes(searchLower) ||
        emp.nik?.toLowerCase().includes(searchLower)
      );
    }

    if (departmentFilter !== "all") {
      filteredEmployees = filteredEmployees.filter((emp) => emp.departemen === departmentFilter);
    }

    let aggregated = filteredEmployees.map((emp) => {
      const empRecords = rangeRecords.filter((rec) => Number(rec.karyawanId) === Number(emp.id));
      
      let totalHadir = 0;
      let totalSetengahHari = 0;
      let totalIzin = 0;
      let totalSakit = 0;
      let totalAlpa = 0;
      let totalLibur = 0;
      const totalLembur = empRecords.filter((rec) => Boolean(rec.isLembur)).length;

      empRecords.forEach((rec) => {
        const sub = getDetailedStatus(rec);
        if (sub === "HADIR") totalHadir++;
        else if (sub === "SETENGAH_HARI") totalSetengahHari++;
        else if (sub === "IZIN") totalIzin++;
        else if (sub === "SAKIT") totalSakit++;
        else if (sub === "ALPA") totalAlpa++;
        else if (sub === "LIBUR") totalLibur++;
      });

      const totalHariEfektif = empRecords.reduce((sum, rec) => {
        return sum + (Number(rec.hariEfektif) || 0);
      }, 0);

      return {
        id: emp.id,
        employee: emp,
        records: empRecords,
        totalHadir,
        totalSetengahHari,
        totalIzin,
        totalSakit,
        totalAlpa,
        totalLibur,
        totalLembur,
        totalHariEfektif,
      };
    });

    if (statusFilter !== "all") {
      if (statusFilter === "LEMBUR") {
        aggregated = aggregated.filter((item) => item.totalLembur > 0);
      } else {
        aggregated = aggregated.filter((item) =>
          item.records.some((rec) => getDetailedStatus(rec) === statusFilter)
        );
      }
    }

    setFilteredData(aggregated);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Hadir":
        return <StatusText tone="ok">Hadir</StatusText>;
      case "Alpha":
        return <StatusText tone="danger">Alpha</StatusText>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const statsSource =
    statsTab === "today"
      ? attendanceData.filter(
          (item) =>
            new Date(item.tanggal || item.date).toLocaleDateString("en-CA") ===
            todayString
        )
      : attendanceData.filter((item) => {
          const itemDate = new Date(item.tanggal || item.date).toLocaleDateString("en-CA");
          return itemDate >= startDate && itemDate <= endDate;
        });

  const attendanceStats = {
    total: statsSource.length,
    hadir: statsSource.filter((item) => isPresentStatus(item.status)).length,
    lembur: statsSource.filter((item) => Boolean(item.isLembur)).length,
    setengahHari: statsSource.filter((item) => normalizeStatus(item.status) === "SETENGAH_HARI").length,
    tidakHadir: statsSource.filter((item) => normalizeStatus(item.status) === "TIDAK_HADIR").length,
    izin: statsSource.filter((item) => normalizeStatus(item.status) === "IZIN").length,
  };

  // Get unique departments for filter
  const departments = Array.from(
    new Set(employees.map((emp) => emp.departemen).filter(Boolean))
  );

  const reportDate = startDate;
  const attendanceTodayByEmployeeId = attendanceData
    .filter(
      (item) =>
        new Date(item.tanggal || item.date).toLocaleDateString("en-CA") === reportDate
    )
    .reduce((acc, item) => {
      acc.set(Number(item.karyawanId), item);
      return acc;
    }, new Map<number, any>());

  const dailyDepartmentReports = departments
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .map((departemen) => {
      const deptEmployees = employees.filter(
        (emp) => emp.departemen === departemen && 
                 emp.statusKaryawan !== "NONAKTIF" && 
                 emp.statusKaryawan !== "TIDAK_AKTIF" &&
                 emp.statusKaryawan !== "NON_AKTIF"
      );
      const exceptions = deptEmployees
        .map((emp) => {
          const attendance = attendanceTodayByEmployeeId.get(Number(emp.id));
          const status = attendance?.status || "BELUM_ABSEN";
          return {
            id: Number(emp.id),
            namaLengkap: emp.namaLengkap || "(Tanpa Nama)",
            nik: emp.nik || "-",
            status,
            notes: attendance?.notes || attendance?.keterangan || "-",
          };
        })
        .filter((item) => !isPresentStatus(item.status));

      const hadirCount = deptEmployees.reduce((count, emp) => {
        const attendance = attendanceTodayByEmployeeId.get(Number(emp.id));
        return isPresentStatus(attendance?.status) ? count + 1 : count;
      }, 0);

      return {
        departemen,
        totalKaryawan: deptEmployees.length,
        hadirCount,
        exceptions,
      };
    });

  const syncModalLeaveLock = async (karyawanId: string | number, dateStr: string) => {
    try {
      const res = await leaveAPI.getActive({ tanggal: dateStr });
      const found = (res?.items || []).find(
        (item) => String(item.karyawanId) === String(karyawanId)
      );
      if (found) {
        const info = {
          jenisCutiLabel: found.jenisCutiLabel || "Cuti",
          tanggalMulai: found.tanggalMulai,
          tanggalSelesai: found.tanggalSelesai,
        };
        setModalActiveLeave(info);
        setEditingItem((prev: any) => {
          if (!prev || prev.selectedDate !== dateStr) return prev;
          return {
            ...prev,
            status: "IZIN",
            isLembur: false,
            notes: prev.notes && prev.notes.trim() ? prev.notes : `Cuti: ${info.jenisCutiLabel}`,
            lokasi: prev.lokasi || prev.employee?.lokasiDefault || "PJP",
          };
        });
      } else {
        setModalActiveLeave(null);
      }
    } catch {
      setModalActiveLeave(null);
    }
  };

  const handleEdit = (item: any) => {
    const dates = getDatesInRange(startDate, endDate);
    const defaultDate = dates.includes(todayString) ? todayString : dates[0];
    
    const existingRecord = item.records.find((rec: any) => {
      return new Date(rec.tanggal).toLocaleDateString("en-CA") === defaultDate;
    });

    setModalActiveLeave(null);
    setEditingItem({
      employee: item.employee,
      datesInRange: dates,
      selectedDate: defaultDate,
      id: existingRecord ? existingRecord.id : null,
      status: existingRecord ? getDetailedStatus(existingRecord) : "BELUM_ABSEN",
      hadir: existingRecord ? existingRecord.hadir : false,
      isLembur: existingRecord ? Boolean(existingRecord.isLembur) : false,
      notes: existingRecord ? (existingRecord.notes || existingRecord.keterangan || "") : "",
      lokasi: existingRecord ? (existingRecord.lokasi || "") : "",
      divisiKerja: existingRecord ? (existingRecord.divisiKerja || "") : "",
      divisiKerjaKedua: existingRecord ? (existingRecord.divisiKerjaKedua || "") : "",
      allEmployeeRecords: item.records
    });
    setModalError("");
    setShowEditModal(true);
    void syncModalLeaveLock(item.employee.id, defaultDate);
  };

  const handleDateChangeInModal = (dateStr: string) => {
    if (!editingItem) return;
    setModalError("");
    setModalActiveLeave(null);
    
    const existingRecord = editingItem.allEmployeeRecords.find((rec: any) => {
      return new Date(rec.tanggal).toLocaleDateString("en-CA") === dateStr;
    });

    setEditingItem({
      ...editingItem,
      selectedDate: dateStr,
      id: existingRecord ? existingRecord.id : null,
      status: existingRecord ? getDetailedStatus(existingRecord) : "BELUM_ABSEN",
      hadir: existingRecord ? existingRecord.hadir : false,
      isLembur: existingRecord ? Boolean(existingRecord.isLembur) : false,
      notes: existingRecord ? (existingRecord.notes || existingRecord.keterangan || "") : "",
      lokasi: existingRecord ? (existingRecord.lokasi || "") : "",
      divisiKerja: existingRecord ? (existingRecord.divisiKerja || "") : "",
      divisiKerjaKedua: existingRecord ? (existingRecord.divisiKerjaKedua || "") : "",
    });
    void syncModalLeaveLock(editingItem.employee.id, dateStr);
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;

    if (!editingItem.lokasi) {
      setModalError("Lokasi absensi wajib dipilih sebelum menyimpan");
      return;
    }

    try {
      setModalError("");
      setIsLoading(true);

      let submitStatus = modalActiveLeave ? "IZIN" : editingItem.status;
      let submitKeterangan = editingItem.notes?.trim() || "";

      if (modalActiveLeave) {
        submitStatus = "IZIN";
        if (!submitKeterangan) {
          submitKeterangan = `Cuti: ${modalActiveLeave.jenisCutiLabel}`;
        }
      } else if (editingItem.status === "SAKIT") {
        submitStatus = "TIDAK_HADIR";
        if (!submitKeterangan.toLowerCase().includes("sakit")) {
          submitKeterangan = "Sakit" + (submitKeterangan ? ` - ${submitKeterangan}` : "");
        }
      } else if (editingItem.status === "ALPA") {
        submitStatus = "TIDAK_HADIR";
        if (!submitKeterangan.toLowerCase().includes("alpa")) {
          submitKeterangan = "Alpa" + (submitKeterangan ? ` - ${submitKeterangan}` : "");
        }
      } else if (editingItem.status === "LIBUR") {
        submitStatus = "TIDAK_HADIR";
        if (!submitKeterangan.toLowerCase().includes("libur")) {
          submitKeterangan = "Libur" + (submitKeterangan ? ` - ${submitKeterangan}` : "");
        }
      } else if (editingItem.status === "IZIN") {
        submitStatus = "IZIN";
        if (!submitKeterangan.toLowerCase().includes("izin")) {
          submitKeterangan = "Izin" + (submitKeterangan ? ` - ${submitKeterangan}` : "");
        }
      }

      const isPresent = submitStatus === "HADIR" || submitStatus === "SETENGAH_HARI";

      if (editingItem.id) {
        if (!modalActiveLeave && editingItem.status === "BELUM_ABSEN") {
          await attendanceAPI.delete(editingItem.id);
        } else {
          await attendanceAPI.update(editingItem.id, {
            hadir: isPresent,
            status: submitStatus,
            setengahHari: submitStatus === "SETENGAH_HARI",
            isLembur: modalActiveLeave ? false : Boolean(editingItem.isLembur),
            keterangan: submitKeterangan,
            lokasi: editingItem.lokasi,
            divisiKerja: editingItem.divisiKerja || null,
            divisiKerjaKedua: editingItem.divisiKerjaKedua || null,
          });
        }
      } else {
        if (modalActiveLeave || editingItem.status !== "BELUM_ABSEN") {
          await attendanceAPI.createJson({
            karyawanId: Number(editingItem.employee.id),
            tanggal: editingItem.selectedDate,
            hadir: isPresent,
            status: submitStatus,
            setengahHari: submitStatus === "SETENGAH_HARI",
            isLembur: modalActiveLeave ? false : Boolean(editingItem.isLembur),
            keterangan: submitKeterangan,
            lokasi: editingItem.lokasi,
            divisiKerja: editingItem.divisiKerja || null,
            divisiKerjaKedua: editingItem.divisiKerjaKedua || null,
          });
        }
      }

      await fetchData();
      setModalError("");
      setShowEditModal(false);
      setEditingItem(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Gagal mengupdate data absensi");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deleteConfirm !== id) {
      setDeleteConfirm(id);
      return;
    }

    try {
      setIsLoading(true);
      await attendanceAPI.delete(id);
      await fetchData();
      setDeleteConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus data absensi");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteToday = async () => {
    const todayString = new Date().toLocaleDateString("en-CA");
    const confirmDelete = window.confirm(
      "Yakin ingin menghapus semua data absensi hari ini?"
    );
    if (!confirmDelete) return;

    try {
      setIsLoading(true);
      await attendanceAPI.deleteToday();
      await fetchData();
    } catch (err) {
      setError("Gagal menghapus data absensi hari ini");
    } finally {
      setIsLoading(false);
    }
  };

  const closePdfPreview = () => {
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
    }
    setPdfPreviewUrl("");
    setPdfFileName("");
  };

  const handleDownloadPreviewedPdf = () => {
    if (!pdfPreviewUrl || !pdfFileName) return;
    const link = document.createElement("a");
    link.href = pdfPreviewUrl;
    link.download = pdfFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportDailyReportPDF = async () => {
    const rows = filteredData.map((item) => {
      const { employee, totalHadir, totalSetengahHari, totalIzin, totalSakit, totalAlpa, totalLibur, totalLembur } = item;
      const notesList = item.records
        .filter((rec: any) => rec.notes && rec.notes !== "-" && rec.notes !== "")
        .map((rec: any) => {
          const dateObj = new Date(rec.tanggal);
          const dateStr = dateObj.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
          return `${dateStr}: ${rec.notes}`;
        })
        .join("; ");
      return {
        nama: employee?.namaLengkap || "(Tanpa Nama)",
        nik: employee?.nik || "-",
        departemen: employee?.departemen || "-",
        hadir: String(totalHadir),
        setengahHari: String(totalSetengahHari),
        lembur: String(totalLembur),
        izin: String(totalIzin),
        sakit: String(totalSakit),
        alpa: String(totalAlpa),
        libur: String(totalLibur),
        catatan: notesList || "-",
      };
    });

    if (rows.length === 0) {
      setError("Belum ada data absensi untuk diekspor");
      return;
    }

    try {
      setError("");
      const jsPDF = (await import("jspdf")).default;
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      doc.setFontSize(14);
      doc.text("Rekapan Periodik Absensi Karyawan", 14, 14);
      doc.setFontSize(10);
      doc.text(
        `Periode: ${new Date(startDate).toLocaleDateString("id-ID")} s/d ${new Date(endDate).toLocaleDateString("id-ID")}`,
        14,
        21
      );

      autoTable(doc, {
        startY: 28,
        head: [["Nama Karyawan", "NIK", "Departemen", "Hadir", "Setengah", "Lembur", "Izin", "Sakit", "Alpa", "Libur", "Catatan"]],
        body: rows.map((row) => [
          row.nama,
          row.nik,
          row.departemen,
          row.hadir,
          row.setengahHari,
          row.lembur,
          row.izin,
          row.sakit,
          row.alpa,
          row.libur,
          row.catatan,
        ]),
        styles: { fontSize: 8 },
        margin: { left: 14, right: 14 },
      });

      const blob = doc.output("blob");
      const nextPreviewUrl = URL.createObjectURL(blob);
      if (pdfPreviewUrl) {
        URL.revokeObjectURL(pdfPreviewUrl);
      }
      setPdfPreviewUrl(nextPreviewUrl);
      setPdfFileName(`laporan-periodik-absensi-${startDate}-to-${endDate}.pdf`);
    } catch (err) {
      setError("Gagal export PDF laporan");
    }
  };

  if (isLoading) {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Absensi"
        description="Pantau kehadiran dan absensi karyawan harian"
        actions={
          <>
            <CompanySwitcher value={company} onChange={setCompany} />
            <button
              type="button"
              className="hrd-btn"
              onClick={handleExportDailyReportPDF}
            >
              Export PDF
            </button>
            <button
              type="button"
              className="hrd-btn danger"
              onClick={handleDeleteToday}
            >
              Hapus absensi hari ini
            </button>
            <Link href="/dashboard/attendance/new" className="hrd-btn primary">
              Tambah
            </Link>
          </>
        }
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} onRetry={() => fetchData(true)} />
        </div>
      )}

      <BentoGrid>
        <BentoTile
          span={12}
          title="Scope statistik"
          subtitle={
            statsTab === "today"
              ? "Menampilkan statistik absensi hari ini"
              : "Menampilkan statistik absensi dalam rentang tanggal terpilih"
          }
          topRight={
            <div className="hrd-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-current={statsTab === "today" ? "true" : undefined}
                onClick={() => setStatsTab("today")}
              >
                Hari ini
              </button>
              <button
                type="button"
                role="tab"
                aria-current={statsTab === "all" ? "true" : undefined}
                onClick={() => setStatsTab("all")}
              >
                Rentang terpilih
              </button>
            </div>
          }
        >
          <span className="sr-only">Pilih cakupan statistik absensi</span>
        </BentoTile>

        <StatTile
          span={2}
          label="Total absensi"
          value={attendanceStats.total}
          note="Data"
        />
        <StatTile
          span={2}
          label="Hadir"
          value={attendanceStats.hadir}
          valueTone="ok"
          note="Karyawan"
        />
        <StatTile
          span={2}
          label="Setengah hari"
          value={attendanceStats.setengahHari}
          note="Karyawan"
        />
        <StatTile
          span={2}
          label="Lembur"
          value={attendanceStats.lembur}
          note="Karyawan"
        />
        <StatTile
          span={2}
          label="Izin"
          value={attendanceStats.izin}
          note="Karyawan"
        />
        <StatTile
          span={2}
          label="Tidak hadir"
          value={attendanceStats.tidakHadir}
          valueTone={attendanceStats.tidakHadir > 0 ? "danger" : "default"}
          note="Karyawan"
        />

        <BentoTile
          span={12}
          title="Rekap absensi karyawan"
          subtitle="Data kehadiran dan absensi harian karyawan"
        >
          <div className="hrd-filter-box mb-3.5">
            <b>Filter dan pencarian data</b>
            <div className="hrd-bar">
              <div className="grow">
                <input
                  type="text"
                  className="hrd-input"
                  placeholder="Cari nama atau NIK"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <input
                type="date"
                className="hrd-input w-auto"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                title="Tanggal mulai"
              />
              <span className="dim">s/d</span>
              <input
                type="date"
                className="hrd-input w-auto"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                title="Tanggal selesai"
              />
              <select
                aria-label="Filter status"
                className="hrd-select w-auto min-w-[160px]"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Semua status</option>
                <option value="HADIR">Hadir</option>
                <option value="SETENGAH_HARI">Setengah hari</option>
                <option value="IZIN">Izin</option>
                <option value="SAKIT">Sakit</option>
                <option value="ALPA">Alpa</option>
                <option value="LIBUR">Libur/off</option>
                <option value="LEMBUR">Lembur</option>
              </select>
              <select
                aria-label="Filter departemen"
                className="hrd-select w-auto min-w-[170px]"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                <option value="all">Semua departemen</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            {(searchTerm ||
              startDate ||
              endDate ||
              statusFilter !== "all" ||
              departmentFilter !== "all") && (
              <span className="dim text-[14px]">
                Menampilkan {filteredData.length} karyawan
                {searchTerm && ` · Pencarian: "${searchTerm}"`}
                {startDate &&
                  endDate &&
                  ` · Periode ${new Date(startDate).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                  })} s/d ${new Date(endDate).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}`}
                {statusFilter !== "all" && ` · Status: ${statusFilter}`}
                {departmentFilter !== "all" &&
                  ` · Departemen: ${departmentFilter}`}
              </span>
            )}
          </div>

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th>Departemen</th>
                  <th>Rincian kehadiran</th>
                  <th>Lembur</th>
                  <th>Catatan periode</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length === 0 ? (
                  <tr className="empty-row">
                    <td colSpan={6}>
                      {searchTerm ||
                      startDate ||
                      endDate ||
                      statusFilter !== "all" ||
                      departmentFilter !== "all"
                        ? "Tidak ada data absensi ditemukan. Coba ubah filter pencarian."
                        : "Belum ada data absensi."}
                    </td>
                  </tr>
                ) : (
                  filteredData.map((item) => {
                    const {
                      employee,
                      totalHadir,
                      totalSetengahHari,
                      totalIzin,
                      totalSakit,
                      totalAlpa,
                      totalLibur,
                      totalLembur,
                    } = item;
                    const initials = (employee?.namaLengkap || "?")
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((n: string) => n[0])
                      .join("")
                      .toUpperCase();

                    const notesList = item.records
                      .filter(
                        (rec: any) =>
                          rec.notes && rec.notes !== "-" && rec.notes !== ""
                      )
                      .map((rec: any) => {
                        const dateObj = new Date(rec.tanggal);
                        const dateStr = dateObj.toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                        });
                        return `${dateStr}: ${rec.notes}`;
                      });

                    return (
                      <tr key={employee.id}>
                        <td>
                          <div className="hrd-who">
                            <span className="hrd-avatar">
                              {employee?.avatar ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={employee.avatar}
                                  alt={employee?.namaLengkap}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </span>
                            <div>
                              <b className="cap strong block">
                                {(employee?.namaLengkap || "-").toLowerCase()}
                              </b>
                              <span className="sub mono">{employee?.nik}</span>
                            </div>
                          </div>
                        </td>
                        <td>{employee?.departemen || "-"}</td>
                        <td>
                          {totalHadir === 0 &&
                          totalSetengahHari === 0 &&
                          totalIzin === 0 &&
                          totalSakit === 0 &&
                          totalAlpa === 0 &&
                          totalLibur === 0 ? (
                            <span className="dim">
                              <i>Belum ada absensi</i>
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {totalHadir > 0 && (
                                <StatusText tone="ok">
                                  Hadir: {totalHadir}
                                </StatusText>
                              )}
                              {totalSetengahHari > 0 && (
                                <StatusText tone="warn">
                                  Setengah: {totalSetengahHari}
                                </StatusText>
                              )}
                              {totalIzin > 0 && (
                                <Tag>Izin: {totalIzin}</Tag>
                              )}
                              {totalSakit > 0 && (
                                <StatusText tone="warn">
                                  Sakit: {totalSakit}
                                </StatusText>
                              )}
                              {totalAlpa > 0 && (
                                <StatusText tone="danger">
                                  Alpa: {totalAlpa}
                                </StatusText>
                              )}
                              {totalLibur > 0 && (
                                <Tag>Libur: {totalLibur}</Tag>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          {totalLembur > 0 ? (
                            <Tag>{totalLembur} kali</Tag>
                          ) : (
                            <span className="dim">-</span>
                          )}
                        </td>
                        <td className="max-w-[220px]">
                          {notesList.length === 0 ? (
                            <span className="dim">-</span>
                          ) : (
                            <div className="grid gap-1 max-h-[68px] overflow-y-auto text-[14px]">
                              {notesList.map((note: string, idx: number) => (
                                <div key={idx} className="truncate" title={note}>
                                  {note}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </button>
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

      {showEditModal && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section className="hrd-tile w-[min(520px,100%)]">
            <div className="hrd-tile-top">
              <h2>Edit absensi karyawan</h2>
            </div>

            <div className="grid gap-3.5">
              <div className="hrd-filter-box">
                <b>{editingItem.employee?.namaLengkap}</b>
                <span className="dim text-[14px]">
                  NIK: {editingItem.employee?.nik} · Departemen:{" "}
                  {editingItem.employee?.departemen}
                </span>
              </div>

              <div className="hrd-field">
                <label htmlFor="edit-att-date">Pilih tanggal absensi</label>
                <Select
                  value={editingItem.selectedDate}
                  onValueChange={handleDateChangeInModal}
                >
                  <SelectTrigger id="edit-att-date">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {editingItem.datesInRange.map((dateStr: string) => {
                      const hasRecord = editingItem.allEmployeeRecords.some(
                        (rec: any) =>
                          new Date(rec.tanggal).toLocaleDateString("en-CA") ===
                          dateStr
                      );
                      const dateObj = new Date(dateStr);
                      const formattedDate = dateObj.toLocaleDateString("id-ID", {
                        weekday: "long",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      });
                      return (
                        <SelectItem key={dateStr} value={dateStr}>
                          {formattedDate} {hasRecord ? "(Tercatat)" : "(Belum absen)"}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {modalActiveLeave && (
                <div className="border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-3 py-2 text-[14px] text-[var(--ink)]">
                  <Tag className="mr-2 border-[var(--warn)] text-[var(--warn)]">
                    Cuti aktif: {modalActiveLeave.jenisCutiLabel}
                  </Tag>
                  <span>
                    Absensi pada tanggal ini dikunci ke status <b>Izin</b> tanpa lembur (s/d {modalActiveLeave.tanggalSelesai}).
                  </span>
                </div>
              )}

              <div className="hrd-field">
                <label htmlFor="edit-att-status">Status kehadiran</label>
                <Select
                  value={modalActiveLeave ? "IZIN" : editingItem.status}
                  disabled={Boolean(modalActiveLeave)}
                  onValueChange={(value) =>
                    setEditingItem({ ...editingItem, status: value })
                  }
                >
                  <SelectTrigger id="edit-att-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BELUM_ABSEN">
                      Belum absen / Hapus data hari ini
                    </SelectItem>
                    <SelectItem value="HADIR">Hadir</SelectItem>
                    <SelectItem value="SETENGAH_HARI">Setengah hari</SelectItem>
                    <SelectItem value="IZIN">Izin</SelectItem>
                    <SelectItem value="SAKIT">Sakit</SelectItem>
                    <SelectItem value="ALPA">Alpa</SelectItem>
                    <SelectItem value="LIBUR">Libur/Off</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {editingItem.status !== "BELUM_ABSEN" && (
                <>
                  <div className="hrd-field">
                    <label htmlFor="edit-att-loc">Lokasi</label>
                    <Select
                      value={editingItem.lokasi}
                      onValueChange={(value) =>
                        setEditingItem({ ...editingItem, lokasi: value })
                      }
                    >
                      <SelectTrigger id="edit-att-loc">
                        <SelectValue placeholder="Pilih lokasi" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PJP">PJP</SelectItem>
                        <SelectItem value="SP">SP</SelectItem>
                        <SelectItem value="PRIMA">PRIMA</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="hrd-field">
                    <label htmlFor="edit-att-notes">Keterangan</label>
                    <Input
                      id="edit-att-notes"
                      value={editingItem.notes || ""}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, notes: e.target.value })
                      }
                      placeholder="Tambahkan keterangan..."
                    />
                  </div>

                  <label className="hrd-check" htmlFor="edit-lembur">
                    <input
                      type="checkbox"
                      checked={modalActiveLeave ? false : Boolean(editingItem.isLembur)}
                      disabled={Boolean(modalActiveLeave)}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          isLembur: e.target.checked,
                        })
                      }
                      id="edit-lembur"
                    />
                    <span>Lembur (+1 hari efektif)</span>
                  </label>
                </>
              )}
            </div>

            {modalError && (
              <p className="mt-3 text-[14px] text-[var(--danger)]" role="alert">
                {modalError}
              </p>
            )}

            <div className="hrd-form-foot">
              <button
                type="button"
                className="hrd-btn"
                onClick={() => {
                  setModalError("");
                  setShowEditModal(false);
                  setEditingItem(null);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="hrd-btn primary"
                onClick={handleSaveEdit}
              >
                Simpan
              </button>
            </div>
          </section>
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section className="hrd-tile flex h-[90vh] w-[min(1080px,100%)] flex-col">
            <div className="hrd-tile-top">
              <div>
                <h2>Preview laporan PDF</h2>
                <span className="dim text-[14px]">
                  Cek data terlebih dahulu sebelum download file.
                </span>
              </div>
              <div className="hrd-actions">
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={closePdfPreview}
                >
                  Tutup
                </button>
                <button
                  type="button"
                  className="hrd-btn primary"
                  onClick={handleDownloadPreviewedPdf}
                >
                  Download PDF
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--line)] bg-white">
              <iframe
                src={pdfPreviewUrl}
                title="Preview laporan absensi"
                className="h-full w-full border-0"
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
