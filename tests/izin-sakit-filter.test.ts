import { describe, expect, it } from "vitest";
import {
  determineSubStatus,
  filterAttendanceRowsByRangeAndLocation,
  formatDateRangeLabel,
} from "@/app/dashboard/employees/[id]/_components/utils";

describe("Employee detail Izin & Sakit filter and summary helpers", () => {
  it("formatDateRangeLabel memformat variasi rentang tanggal", () => {
    expect(formatDateRangeLabel("2026-12-01", "2026-12-31")).toBe("2026-12-01 s/d 2026-12-31");
    expect(formatDateRangeLabel("2026-12-01", "")).toBe("Mulai 2026-12-01");
    expect(formatDateRangeLabel("", "2026-12-31")).toBe("Sampai 2026-12-31");
    expect(formatDateRangeLabel("", "")).toBe("Semua periode");
  });

  it("filterAttendanceRowsByRangeAndLocation menyaring berdasarkan rentang tanggal dan lokasi", () => {
    const rows = [
      { id: "1", tanggal: "2026-11-29T00:00:00.000Z", status: "TIDAK_HADIR", keterangan: "Libur", lokasi: "PJP" },
      { id: "2", tanggal: "2026-12-06T00:00:00.000Z", status: "TIDAK_HADIR", keterangan: "Libur", lokasi: "PJP" },
      { id: "3", tanggal: "2026-12-10T00:00:00.000Z", status: "IZIN", keterangan: "Sakit demam", lokasi: "SP" },
      { id: "4", tanggal: "2026-12-12T00:00:00.000Z", status: "TIDAK_HADIR", keterangan: "Alpa", lokasi: "PJP" },
    ];

    const decAll = filterAttendanceRowsByRangeAndLocation(rows, "2026-12-01", "2026-12-31", "ALL");
    expect(decAll.map((r) => r.id)).toEqual(["2", "3", "4"]);

    const decPjp = filterAttendanceRowsByRangeAndLocation(rows, "2026-12-01", "2026-12-31", "PJP");
    expect(decPjp.map((r) => r.id)).toEqual(["2", "4"]);
    expect(determineSubStatus(decPjp[0].status, decPjp[0].keterangan)).toBe("LIBUR");
    expect(determineSubStatus(decPjp[1].status, decPjp[1].keterangan)).toBe("ALPA");

    const decSp = filterAttendanceRowsByRangeAndLocation(rows, "2026-12-01", "2026-12-31", "SP");
    expect(decSp.map((r) => r.id)).toEqual(["3"]);
    expect(determineSubStatus(decSp[0].status, decSp[0].keterangan)).toBe("SAKIT");
  });
});
