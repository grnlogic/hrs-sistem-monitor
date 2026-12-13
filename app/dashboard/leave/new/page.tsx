"use client";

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
import { leaveAPI, employeeAPI } from "@/lib/api";
import { PageHeader, BentoGrid, BentoTile, ErrorBanner } from "@/components/ui/hrd";

export default function NewLeavePage() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedLeaveType, setSelectedLeaveType] = useState("");
  const [customLeaveLabel, setCustomLeaveLabel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [leaveDays, setLeaveDays] = useState(0);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [leaveInfo, setLeaveInfo] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    employeeAPI
      .getAll()
      .then((data) => setEmployees(data))
      .catch(() => setEmployees([]));
  }, []);

  const handleEmployeeChange = async (employeeNik: string) => {
    const employee = employees.find((emp) => emp.nik === employeeNik);
    setSelectedEmployee(employee);

    if (employee && employee.id) {
      try {
        const info = await leaveAPI.getEmployeeLeaveInfo(employee.id.toString());
        setLeaveInfo(info);
      } catch (err) {
        console.error("Gagal mengambil informasi cuti:", err);
        setLeaveInfo(null);
      }
    } else {
      setLeaveInfo(null);
    }
  };

  const refreshLeaveInfo = async (karyawanId: string) => {
    const info = await leaveAPI.getEmployeeLeaveInfo(karyawanId);
    setLeaveInfo(info);
  };

  const calculateLeaveDays = (start: string, end: string) => {
    if (start && end) {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const timeDiff = endDate.getTime() - startDate.getTime();
      const dayDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
      setLeaveDays(dayDiff > 0 ? dayDiff : 0);
    } else {
      setLeaveDays(0);
    }
  };

  const handleStartDateChange = (date: string) => {
    setStartDate(date);
    calculateLeaveDays(date, endDate);
  };

  const handleEndDateChange = (date: string) => {
    setEndDate(date);
    calculateLeaveDays(startDate, date);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess("");

    const formData = new FormData(e.currentTarget);
    const employeeNik = formData.get("employeeNik") as string;
    const employee = employees.find((emp) => emp.nik === employeeNik);
    if (!employee || !employee.id) {
      setError("Karyawan tidak ditemukan atau ID karyawan tidak valid.");
      setIsLoading(false);
      return;
    }
    if (!selectedLeaveType) {
      setError("Jenis cuti wajib dipilih.");
      setIsLoading(false);
      return;
    }
    if (selectedLeaveType === "CUTI_LAINNYA" && !customLeaveLabel.trim()) {
      setError("Nama jenis cuti wajib diisi untuk jenis Lainnya.");
      setIsLoading(false);
      return;
    }
    if (
      selectedLeaveType === "CUTI_TAHUNAN" &&
      leaveInfo &&
      leaveDays > Number(leaveInfo.sisaCuti || 0)
    ) {
      setError(
        `Durasi cuti (${leaveDays} hari) melebihi sisa kuota (${leaveInfo.sisaCuti} hari).`
      );
      setIsLoading(false);
      return;
    }
    const leaveData = {
      karyawanId: employee.id,
      jenisCuti: selectedLeaveType,
      ...(selectedLeaveType === "CUTI_LAINNYA"
        ? { labelCustom: customLeaveLabel.trim() }
        : {}),
      tanggalMulai: formData.get("startDate") as string,
      tanggalSelesai: formData.get("endDate") as string,
      keterangan: formData.get("reason") as string,
    };
    try {
      await leaveAPI.create(leaveData);
      await refreshLeaveInfo(employee.id.toString());
      setSuccess("Pengajuan cuti berhasil disubmit!");
      setTimeout(() => {
        router.push("/dashboard/leave");
      }, 2000);
    } catch (err: any) {
      let msg = "Gagal mengajukan cuti. Silakan coba lagi.";
      if (err && err.message) msg = err.message;
      setError(msg);
      console.error("Leave submit error", { leaveData, err });
    } finally {
      setIsLoading(false);
    }
  };

  const leavePercent = leaveInfo
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((Number(leaveInfo.sisaCuti) || 0) /
              Math.max(1, Number(leaveInfo.batasMaksimal) || 1)) *
              100
          )
        )
      )
    : 0;

  return (
    <div>
      <PageHeader
        backHref="/dashboard/leave"
        backLabel="Kembali ke cuti"
        title="Ajukan Cuti"
        description="Buat pengajuan cuti baru"
      />

      <form onSubmit={handleSubmit}>
        {error && (
          <div className="mb-3.5">
            <ErrorBanner message={error} />
          </div>
        )}

        {success && (
          <div className="hrd-tile mb-3.5 border-[var(--ok)] text-[var(--ok)] text-[14px]">
            {success}
          </div>
        )}

        <BentoGrid>
          <BentoTile
            span={8}
            title="Informasi cuti"
            subtitle="Masukkan detail pengajuan cuti"
          >
            <div className="hrd-form">
              <div className="hrd-field">
                <label htmlFor="employeeNik">Karyawan *</label>
                <select
                  id="employeeNik"
                  name="employeeNik"
                  required
                  className="hrd-select"
                  defaultValue=""
                  onChange={(e) => handleEmployeeChange(e.target.value)}
                >
                  <option value="">Pilih karyawan</option>
                  {employees.map((employee) => (
                    <option key={employee.nik} value={employee.nik}>
                      {employee.nik} - {employee.namaLengkap}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hrd-field">
                <label>Jenis cuti *</label>
                <Select
                  name="leaveType"
                  required
                  value={selectedLeaveType}
                  onValueChange={setSelectedLeaveType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih jenis cuti" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CUTI_TAHUNAN">Cuti Tahunan</SelectItem>
                    <SelectItem value="CUTI_MELAHIRKAN">Cuti Melahirkan</SelectItem>
                    <SelectItem value="CUTI_LAINNYA">Lainnya...</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {selectedLeaveType === "CUTI_LAINNYA" && (
                <div className="hrd-field full">
                  <label htmlFor="customLeaveType">Nama jenis cuti *</label>
                  <Input
                    id="customLeaveType"
                    value={customLeaveLabel}
                    onChange={(e) => setCustomLeaveLabel(e.target.value)}
                    placeholder="Contoh: Cuti Pernikahan, Cuti Duka"
                    required
                  />
                </div>
              )}

              <div className="hrd-field">
                <label htmlFor="startDate">Tanggal mulai *</label>
                <Input
                  id="startDate"
                  name="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  required
                />
              </div>

              <div className="hrd-field">
                <label htmlFor="endDate">Tanggal selesai *</label>
                <Input
                  id="endDate"
                  name="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  required
                />
              </div>

              <div className="hrd-field">
                <label htmlFor="leaveDays">Durasi cuti</label>
                <input
                  id="leaveDays"
                  type="text"
                  className="hrd-input"
                  value={`${leaveDays} hari`}
                  readOnly
                />
              </div>
              <div />

              <div className="hrd-field full">
                <label htmlFor="reason">Alasan cuti *</label>
                <textarea
                  id="reason"
                  name="reason"
                  className="hrd-textarea"
                  placeholder="Jelaskan alasan pengajuan cuti"
                  rows={3}
                  required
                />
              </div>
            </div>

            {selectedLeaveType === "CUTI_TAHUNAN" && leaveInfo && (
              <p
                className={`mt-3 mb-0 text-[14px] ${
                  Number(leaveInfo.sisaCuti || 0) > 0
                    ? "text-[var(--ok)]"
                    : "text-[var(--danger)]"
                }`}
              >
                Sisa jatah cuti tahunan: {Number(leaveInfo.sisaCuti || 0)} hari
              </p>
            )}

            {selectedLeaveType === "CUTI_MELAHIRKAN" && (
              <p className="hrd-hint mt-3 mb-0">
                Cuti melahirkan tidak memotong jatah cuti tahunan.
              </p>
            )}

            <div className="hrd-form-foot">
              <button
                type="button"
                className="hrd-btn"
                onClick={() => router.back()}
              >
                Batal
              </button>
              <button
                type="submit"
                className="hrd-btn primary"
                disabled={
                  isLoading ||
                  leaveDays === 0 ||
                  (selectedLeaveType === "CUTI_TAHUNAN" &&
                    leaveInfo &&
                    (leaveInfo.sisaCuti === 0 || leaveDays > leaveInfo.sisaCuti))
                }
              >
                {isLoading ? "Mengajukan..." : "Ajukan cuti"}
              </button>
            </div>
          </BentoTile>

          <BentoTile span={4} title="Kuota cuti">
            <div className="hrd-kv mt-3">
              <div>
                <span>Batas maksimal</span>
                <b>
                  {leaveInfo ? `${leaveInfo.batasMaksimal} hari kerja per tahun` : "12 hari kerja per tahun"}
                </b>
              </div>
              <div>
                <span>Sisa kuota karyawan terpilih</span>
                {leaveInfo ? (
                  <>
                    <b>{leaveInfo.sisaCuti} hari kerja</b>
                    <div className="hrd-prog">
                      <i style={{ width: `${leavePercent}%` }} />
                    </div>
                    <span>
                      {leavePercent}% tersisa · {leaveInfo.jumlahCutiTahunIni} hari diambil
                    </span>
                  </>
                ) : (
                  <b>Pilih karyawan terlebih dahulu</b>
                )}
              </div>
              <div>
                <span>Ketentuan</span>
                <span className="hrd-hint">
                  Jatah cuti tahunan 12 hari per tahun dan reset pada tahun baru.
                </span>
              </div>
            </div>

            {selectedLeaveType === "CUTI_TAHUNAN" &&
              leaveInfo &&
              leaveInfo.sisaCuti === 0 && (
                <p className="mt-3 mb-0 text-[14px] text-[var(--danger)]" role="alert">
                  Karyawan ini telah mencapai batas maksimal cuti tahunan (
                  {leaveInfo.batasMaksimal} hari kerja).
                </p>
              )}
          </BentoTile>
        </BentoGrid>
      </form>
    </div>
  );
}
