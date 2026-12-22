import { StatusText, Tag } from "@/components/ui/hrd";

export function getStatusBadge(status: string) {
  switch (status) {
    case "Aktif":
    case "Hadir":
    case "Disetujui":
    case "Dibayar":
      return <StatusText tone="ok">{status}</StatusText>;
    case "Terlambat":
    case "Pending":
    case "Setengah Hari":
    case "SETENGAH_HARI":
      return <StatusText tone="warn">{status === "SETENGAH_HARI" ? "Setengah hari" : status}</StatusText>;
    case "Sakit":
    case "Ditolak":
    case "Alpa":
    case "Tidak Hadir":
    case "TIDAK_HADIR":
      return <StatusText tone="danger">{status === "TIDAK_HADIR" ? "Tidak hadir" : status}</StatusText>;
    case "Tidak Ada Absensi":
      return <StatusText tone="warn">Tidak ada absensi</StatusText>;
    default:
      return <StatusText tone="plain">{status}</StatusText>;
  }
}

export function getLokasiBadge(lokasi?: string | null) {
  const norm = String(lokasi || "").trim().toUpperCase();
  return <Tag>{norm || lokasi || "Tidak diketahui"}</Tag>;
}

export function getSalaryEffectiveLocation(salary: any): string {
  if (salary?.lokasiEfektif) return salary.lokasiEfektif;
  if (salary?.lokasi) return salary.lokasi;
  if (salary?.rekap?.lokasi) return salary.rekap.lokasi;
  return "Tidak diketahui";
}

export function determineSubStatus(status: string, keterangan?: string): string {
  const normStatus = String(status || "").trim().toUpperCase();
  const ket = String(keterangan || "").trim().toLowerCase();

  if (normStatus === "SETENGAH_HARI") return "SETENGAH_HARI";
  if (normStatus === "HADIR") return "HADIR";

  if (ket.includes("sakit")) return "SAKIT";
  if (ket.includes("libur")) return "LIBUR";
  if (ket.includes("alpa")) return "ALPA";
  if (ket.includes("izin")) return "IZIN";

  if (normStatus === "IZIN") return "IZIN";
  if (normStatus === "TIDAK_HADIR") return "ALPA";

  return "ALPA";
}

export function renderIzinSakitBadge(status?: string, keterangan?: string) {
  const sub = determineSubStatus(status || "", keterangan || "");

  if (sub === "IZIN") return <StatusText tone="warn">Izin</StatusText>;
  if (sub === "SAKIT") return <StatusText tone="warn">Sakit</StatusText>;
  if (sub === "ALPA") return <StatusText tone="danger">Alpa</StatusText>;
  if (sub === "LIBUR") return <StatusText tone="plain">Libur/Off</StatusText>;
  return <StatusText tone="plain">-</StatusText>;
}

export function renderLeaveTypeLabel(leave: any) {
  if (leave?.jenisCuti === "CUTI_TAHUNAN") return "Cuti Tahunan";
  if (leave?.jenisCuti === "CUTI_MELAHIRKAN") return "Cuti Melahirkan";
  if (leave?.jenisCuti === "CUTI_LAINNYA") return leave?.labelCustom || "Cuti Lainnya";
  return leave?.jenisCuti || "-";
}

export function renderLeaveStatusBadge(status?: string) {
  const normalized = String(status || "").toUpperCase();
  if (normalized === "PENDING") return <StatusText tone="warn">Menunggu</StatusText>;
  if (normalized === "APPROVED") return <StatusText tone="ok">Disetujui</StatusText>;
  if (normalized === "REJECTED") return <StatusText tone="danger">Ditolak</StatusText>;
  return <StatusText tone="plain">-</StatusText>;
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

export function formatPeriodeGaji(periodeAwal?: string | null, periodeAkhir?: string | null) {
  if (!periodeAwal || !periodeAkhir) return "-";

  const start = new Date(periodeAwal);
  const end = new Date(periodeAkhir);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${periodeAwal} - ${periodeAkhir}`;
  }

  const startLabel = start.toLocaleDateString("id-ID");
  const endLabel = end.toLocaleDateString("id-ID");
  return startLabel === endLabel ? startLabel : `${startLabel} - ${endLabel}`;
}

export function getSalaryRowKey(salary: any, index: number) {
  const idPart = salary?.id ? String(salary.id) : "no-id";
  const startPart = salary?.periodeAwal ? String(salary.periodeAwal) : "no-start";
  const endPart = salary?.periodeAkhir ? String(salary.periodeAkhir) : "no-end";
  return `${idPart}-${startPart}-${endPart}-${index}`;
}

export function formatIzinSakitTanggal(tanggal?: string) {
  if (!tanggal) return "-";
  const date = new Date(tanggal);
  if (Number.isNaN(date.getTime())) return "-";

  const isSunday = date.getDay() === 0;
  const formatted = date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return isSunday ? `${formatted} (MINGGU)` : formatted;
}

export function formatDateRangeLabel(startDate: string, endDate: string): string {
  if (startDate && endDate) return `${startDate} s/d ${endDate}`;
  if (startDate) return `Mulai ${startDate}`;
  if (endDate) return `Sampai ${endDate}`;
  return "Semua periode";
}

export function filterAttendanceRowsByRangeAndLocation<
  T extends { tanggal?: string | null; lokasi?: string | null },
>(rows: T[], startDate: string, endDate: string, locationFilter: string): T[] {
  return rows.filter((item) => {
    if (
      locationFilter !== "ALL" &&
      String(item.lokasi || "").toUpperCase() !== locationFilter
    ) {
      return false;
    }
    const dateStr = item?.tanggal
      ? new Date(item.tanggal).toISOString().slice(0, 10)
      : "";
    if (startDate && dateStr && dateStr < startDate) return false;
    if (endDate && dateStr && dateStr > endDate) return false;
    return true;
  });
}
