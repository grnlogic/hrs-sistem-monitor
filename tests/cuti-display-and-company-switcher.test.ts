import { describe, expect, it } from "vitest";
import {
  getActiveLeaveCountdown,
  getLeaveCountdownForRecord,
  getLeaveScheduleProgress,
  getTodayWibDateStr,
  isAnnualLeaveType,
} from "@/lib/cuti-display";
import { getCompanySwitcherOptions } from "@/components/layout/company-switcher";

describe("cuti-display helper (Point 7)", () => {
  it("menghitung hari ini berdasarkan zona waktu Asia/Jakarta (WIB)", () => {
    // 2026-12-17 18:00:00 UTC = 2026-12-18 01:00:00 WIB
    const utcEvening = new Date("2026-12-17T18:00:00.000Z");
    expect(getTodayWibDateStr(utcEvening)).toBe("2026-12-18");
  });

  it("menampilkan sisa hari cuti APPROVED yang sedang berjalan sesuai format DD/MM/YYYY", () => {
    const now = new Date("2026-12-18T03:00:00.000Z"); // 10:00 WIB 18 Des 2026
    const result = getLeaveCountdownForRecord(
      {
        status: "APPROVED",
        tanggalMulai: "2026-10-05T00:00:00.000Z",
        tanggalSelesai: "2027-01-05T00:00:00.000Z",
      },
      now
    );

    expect(result).toEqual({
      remainingDays: 18,
      startKey: "2026-10-05",
      endKey: "2027-01-05",
      endDateFormatted: "05/01/2027",
      label: "Sedang cuti · sisa 18 hari lagi s/d 05/01/2027",
    });
  });

  it("menampilkan sisa 0 hari pada hari terakhir dan mengembalikan null bila sudah lewat, belum mulai, atau masih PENDING", () => {
    const now = new Date("2026-12-18T03:00:00.000Z");

    const lastDay = getLeaveCountdownForRecord(
      {
        status: "Disetujui",
        tanggalMulai: "2026-12-15",
        tanggalSelesai: "2026-12-18",
      },
      now
    );
    expect(lastDay?.remainingDays).toBe(0);
    expect(lastDay?.label).toBe("Sedang cuti · sisa 0 hari lagi s/d 18/12/2026");

    expect(
      getLeaveCountdownForRecord(
        { status: "APPROVED", tanggalMulai: "2026-12-01", tanggalSelesai: "2026-12-17" },
        now
      )
    ).toBeNull();

    expect(
      getLeaveCountdownForRecord(
        { status: "APPROVED", tanggalMulai: "2026-12-19", tanggalSelesai: "2026-12-22" },
        now
      )
    ).toBeNull();

    expect(
      getLeaveCountdownForRecord(
        { status: "PENDING", tanggalMulai: "2026-12-15", tanggalSelesai: "2026-12-22" },
        now
      )
    ).toBeNull();
  });

  it("getActiveLeaveCountdown memilih cuti APPROVED aktif dari daftar riwayat", () => {
    const now = new Date("2026-12-18T03:00:00.000Z");
    const active = getActiveLeaveCountdown(
      [
        { status: "PENDING", tanggalMulai: "2026-12-18", tanggalSelesai: "2026-12-25" },
        { status: "APPROVED", tanggalMulai: "2026-12-01", tanggalSelesai: "2026-12-05" },
        { status: "APPROVED", tanggalMulai: "2026-12-16", tanggalSelesai: "2026-12-20" },
      ],
      now
    );
    expect(active?.remainingDays).toBe(2);
    expect(active?.label).toBe("Sedang cuti · sisa 2 hari lagi s/d 20/12/2026");
  });

  it("getLeaveScheduleProgress menghitung sisa hari cuti melahirkan berjalan dan berkurang tiap hari berikutnya", () => {
    const melahirkan = {
      status: "APPROVED",
      jenisCuti: "CUTI_MELAHIRKAN",
      tanggalMulai: "2026-10-05T00:00:00.000Z",
      tanggalSelesai: "2027-01-05T00:00:00.000Z",
    };

    const day1 = getLeaveScheduleProgress(
      melahirkan,
      new Date("2026-12-26T06:00:00.000Z") // 13:00 WIB 26 Des 2026
    );
    expect(day1?.phase).toBe("ACTIVE");
    expect(day1?.totalDays).toBe(93);
    expect(day1?.remainingDays).toBe(10);
    expect(day1?.endDateFormatted).toBe("05/01/2027");

    // Besoknya (27 Des 2026) sisa hari berkurang 1 secara otomatis
    const tomorrow = getLeaveScheduleProgress(
      melahirkan,
      new Date("2026-12-27T06:00:00.000Z")
    );
    expect(tomorrow?.phase).toBe("ACTIVE");
    expect(tomorrow?.remainingDays).toBe(9);
    expect(tomorrow!.remainingPercent).toBeLessThan(day1!.remainingPercent);

    expect(isAnnualLeaveType("CUTI_TAHUNAN")).toBe(true);
    expect(isAnnualLeaveType("Cuti Tahunan")).toBe(true);
    expect(isAnnualLeaveType("CUTI_MELAHIRKAN")).toBe(false);
    expect(isAnnualLeaveType("CUTI_LAINNYA")).toBe(false);
  });
});

describe("getCompanySwitcherOptions (Point 8)", () => {
  it("menyertakan placeholder bernilai kosong saat allowAll=false dan placeholderLabel diberikan", () => {
    const options = getCompanySwitcherOptions(false, "-- Pilih Perusahaan --");
    expect(options[0]).toEqual({
      value: "",
      label: "-- Pilih Perusahaan --",
      short: "",
    });
    expect(options.map((o) => o.value)).toEqual(["", "PJP", "SP", "PRIMA"]);
  });

  it("menjaga perilaku pemakai lain saat allowAll=true atau placeholderLabel tidak diberikan", () => {
    const withAll = getCompanySwitcherOptions(true);
    expect(withAll[0]).toEqual({
      value: "",
      label: "Semua Perusahaan",
      short: "Semua",
    });

    const withoutPlaceholder = getCompanySwitcherOptions(false);
    expect(withoutPlaceholder.map((o) => o.value)).toEqual(["PJP", "SP", "PRIMA"]);
  });
});
