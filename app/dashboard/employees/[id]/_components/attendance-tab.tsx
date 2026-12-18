import { useState, useMemo, useEffect, useCallback } from "react";
import {
  BentoGrid,
  BentoTile,
  ErrorBanner,
  StatTile,
  StatusText,
  Tag,
} from "@/components/ui/hrd";
import { employeeAPI } from "@/lib/api";
import {
  getDefaultCurrentMonthRange,
  getDefaultCurrentWeekRange,
} from "@/lib/staff-salary-utils";
import { getStatusBadge, formatIzinSakitTanggal, getLokasiBadge } from "./utils";

interface AttendanceCountsBucket {
  totalHari: number;
  hadir: number;
  setengahHari: number;
  lembur: number;
  izin: number;
  sakit: number;
  alpa: number;
  libur: number;
  cuti: number;
  totalHariEfektif: number;
}

interface AttendanceSummaryResponse {
  karyawanId: string;
  filter: {
    startDate: string | null;
    endDate: string | null;
    lokasi: string;
  };
  total: AttendanceCountsBucket;
  byLocation: Record<string, AttendanceCountsBucket>;
}

interface AttendanceTabProps {
  employeeId: string;
  attendanceHistory: any[];
  lokasiDefault?: string;
}

const EMPTY_BUCKET: AttendanceCountsBucket = {
  totalHari: 0,
  hadir: 0,
  setengahHari: 0,
  lembur: 0,
  izin: 0,
  sakit: 0,
  alpa: 0,
  libur: 0,
  cuti: 0,
  totalHariEfektif: 0,
};

export function AttendanceTab({
  employeeId,
  attendanceHistory,
  lokasiDefault = "PJP",
}: AttendanceTabProps) {
  const defaultMonthRange = useMemo(() => getDefaultCurrentMonthRange(), []);
  const [startDate, setStartDate] = useState<string>(defaultMonthRange.startDate);
  const [endDate, setEndDate] = useState<string>(defaultMonthRange.endDate);
  const [locationFilter, setLocationFilter] = useState<string>("ALL");

  const [summaryData, setSummaryData] =
    useState<AttendanceSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false);
  const [summaryError, setSummaryError] = useState<string>("");

  const rangeInvalid =
    Boolean(startDate) && Boolean(endDate) && endDate < startDate;

  const fetchSummary = useCallback(async () => {
    if (!employeeId || rangeInvalid) return;
    try {
      setSummaryLoading(true);
      setSummaryError("");
      const res = await employeeAPI.getAttendanceSummary(employeeId, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        lokasi: locationFilter,
      });
      setSummaryData(res);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : "Gagal memuat akumulasi absensi"
      );
    } finally {
      setSummaryLoading(false);
    }
  }, [employeeId, startDate, endDate, locationFilter, rangeInvalid]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  const filteredAttendance = useMemo(() => {
    return attendanceHistory.filter((item) => {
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
  }, [attendanceHistory, locationFilter, startDate, endDate]);

  const locationSummary = useMemo(() => {
    const stats: Record<
      string,
      { hadir: number; paid: number; unpaid: number; mismatch: number }
    > = {
      PJP: { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 },
      SP: { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 },
      PRIMA: { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 },
    };

    for (const item of filteredAttendance) {
      const loc = String(item.lokasi || "PJP").toUpperCase();
      if (!stats[loc]) {
        stats[loc] = { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 };
      }
      const isHadir =
        item.hadir ||
        String(item.status).toUpperCase() === "HADIR" ||
        String(item.status).toUpperCase() === "SETENGAH_HARI";
      if (isHadir) {
        stats[loc].hadir += 1;
        if (item.statusPembayaran === "Dibayar") {
          stats[loc].paid += 1;
        } else {
          stats[loc].unpaid += 1;
        }
        if (
          item.mismatchType === "PAID_OTHER_LOCATION" ||
          item.mismatchType === "RECORDED_OTHER_LOCATION"
        ) {
          stats[loc].mismatch += 1;
        }
      }
    }
    return stats;
  }, [filteredAttendance]);

  const totalMismatches = useMemo(() => {
    return filteredAttendance.filter(
      (a) =>
        a.mismatchType === "PAID_OTHER_LOCATION" ||
        a.mismatchType === "RECORDED_OTHER_LOCATION"
    ).length;
  }, [filteredAttendance]);

  const totalCounts = summaryData?.total || EMPTY_BUCKET;
  const activeRangeLabel =
    startDate && endDate
      ? `${startDate} s/d ${endDate}`
      : startDate
      ? `Mulai ${startDate}`
      : endDate
      ? `Sampai ${endDate}`
      : "Semua periode";

  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Filter & akumulasi absensi"
        subtitle={`Rentang terpilih: ${activeRangeLabel} · Lokasi: ${
          locationFilter === "ALL" ? "Semua lokasi" : locationFilter
        }`}
        topRight={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="hrd-btn sm"
              onClick={() => {
                const week = getDefaultCurrentWeekRange();
                setStartDate(week.startDate);
                setEndDate(week.endDate);
              }}
            >
              Minggu ini
            </button>
            <button
              type="button"
              className="hrd-btn sm"
              onClick={() => {
                const month = getDefaultCurrentMonthRange();
                setStartDate(month.startDate);
                setEndDate(month.endDate);
              }}
            >
              Bulan ini
            </button>
            <button
              type="button"
              className="hrd-btn sm"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
            >
              Semua
            </button>
          </div>
        }
      >
        <div className="hrd-form cols4 items-end">
          <div className="hrd-field">
            <label htmlFor="att-start-date">Dari</label>
            <input
              id="att-start-date"
              type="date"
              className="hrd-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="hrd-field">
            <label htmlFor="att-end-date">Sampai</label>
            <input
              id="att-end-date"
              type="date"
              className="hrd-input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="hrd-field">
            <label htmlFor="att-loc-filter">Lokasi</label>
            <select
              id="att-loc-filter"
              className="hrd-select"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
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
                const month = getDefaultCurrentMonthRange();
                setStartDate(month.startDate);
                setEndDate(month.endDate);
                setLocationFilter("ALL");
              }}
            >
              Reset
            </button>
          </div>
        </div>
        {rangeInvalid && (
          <p className="mt-2 text-[14px] text-[var(--danger)]" role="alert">
            Tanggal Sampai tidak boleh lebih kecil dari tanggal Dari.
          </p>
        )}
      </BentoTile>

      {summaryError && (
        <div className="hrd-c12">
          <ErrorBanner message={summaryError} onRetry={fetchSummary} />
        </div>
      )}

      <StatTile
        span={4}
        label="Hadir"
        value={summaryLoading ? "..." : `${totalCounts.hadir} hari`}
        valueTone="ok"
        note={activeRangeLabel}
      />
      <StatTile
        span={4}
        label="Setengah hari"
        value={summaryLoading ? "..." : `${totalCounts.setengahHari} hari`}
        valueTone="warn"
        note={activeRangeLabel}
      />
      <StatTile
        span={4}
        label="Lembur"
        value={summaryLoading ? "..." : `${totalCounts.lembur} hari`}
        note="Hari kerja dengan lembur"
      />

      <StatTile
        span={4}
        label="Izin"
        value={summaryLoading ? "..." : `${totalCounts.izin} hari`}
        valueTone="warn"
        note="Di luar cuti"
      />
      <StatTile
        span={4}
        label="Sakit"
        value={summaryLoading ? "..." : `${totalCounts.sakit} hari`}
        valueTone="warn"
        note={activeRangeLabel}
      />
      <StatTile
        span={4}
        label="Cuti"
        value={summaryLoading ? "..." : `${totalCounts.cuti} hari`}
        note="Tercatat izin cuti / masa cuti disetujui"
      />

      <StatTile
        span={4}
        label="Alpa"
        value={summaryLoading ? "..." : `${totalCounts.alpa} hari`}
        valueTone={totalCounts.alpa > 0 ? "danger" : "default"}
        note={activeRangeLabel}
      />
      <StatTile
        span={4}
        label="Libur"
        value={summaryLoading ? "..." : `${totalCounts.libur} hari`}
        note={activeRangeLabel}
      />
      <StatTile
        span={4}
        label="Total hari efektif"
        value={summaryLoading ? "..." : `${totalCounts.totalHariEfektif} hari`}
        note={`Dari ${totalCounts.totalHari} hari absensi tercatat`}
      />

      {Object.entries(locationSummary).map(([loc, stat]) => (
        <StatTile
          key={loc}
          span={4}
          label={`Kehadiran di ${loc}`}
          value={`${stat.hadir} hari`}
          note={`${stat.paid} dibayar · ${stat.unpaid} belum dibayar${
            stat.mismatch > 0 ? ` · ${stat.mismatch} lokasi lain` : ""
          }`}
        />
      ))}

      {totalMismatches > 0 && (
        <section className="hrd-tile hrd-c12 border-[var(--warn)]">
          <b className="block text-[var(--warn)]">
            Peringatan ketidaksesuaian lokasi gaji &amp; absensi ({totalMismatches} hari)
          </b>
          <p className="dim m-0 mt-1 text-[14px]">
            Ditemukan absensi di mana karyawan hadir di satu lokasi, tetapi gajinya
            tercatat atau dibayarkan di rekap lokasi lain.
          </p>
        </section>
      )}

      <BentoTile
        span={12}
        title="Riwayat absensi"
        subtitle={`Lokasi default: ${lokasiDefault} · ${filteredAttendance.length} baris pada rentang terpilih`}
      >
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Lokasi kerja</th>
                <th>Jam masuk</th>
                <th>Jam pulang</th>
                <th>Status absensi</th>
                <th>Status gaji</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {filteredAttendance.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={7}>Tidak ada data absensi pada rentang terpilih.</td>
                </tr>
              ) : (
                filteredAttendance.map((absen, idx) => {
                  const isSeconded = Boolean(
                    absen.isDiperbantukan ||
                      (lokasiDefault && absen.lokasi && absen.lokasi !== lokasiDefault)
                  );
                  const isMismatch =
                    absen.mismatchType === "PAID_OTHER_LOCATION" ||
                    absen.mismatchType === "RECORDED_OTHER_LOCATION";

                  return (
                    <tr key={idx} className={isMismatch ? "row-flag" : undefined}>
                      <td className="strong">
                        {formatIzinSakitTanggal(absen.tanggal)}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {getLokasiBadge(absen.lokasi)}
                          {isSeconded && <Tag>Diperbantukan</Tag>}
                        </div>
                      </td>
                      <td className="dim">{absen.jamMasuk || "-"}</td>
                      <td className="dim">{absen.jamPulang || "-"}</td>
                      <td>{getStatusBadge(absen.status || "-")}</td>
                      <td>
                        <div className="grid gap-1">
                          {absen.statusPembayaran === "Dibayar" ? (
                            <StatusText tone="ok">
                              Sudah dibayar{" "}
                              {absen.gajiTerkait?.rekapId
                                ? `(Rekap #${absen.gajiTerkait.rekapId})`
                                : ""}
                            </StatusText>
                          ) : absen.mismatchType === "PAID_OTHER_LOCATION" ? (
                            <>
                              <StatusText tone="warn">
                                Belum dibayar di {absen.lokasi}
                              </StatusText>
                              <StatusText tone="danger">
                                Dibayar di {absen.gajiLokasiLain?.lokasi} (Rekap #
                                {absen.gajiLokasiLain?.rekapId})
                              </StatusText>
                            </>
                          ) : absen.mismatchType === "RECORDED_OTHER_LOCATION" ? (
                            <>
                              <StatusText tone="warn">
                                Belum dibayar di {absen.lokasi}
                              </StatusText>
                              <StatusText tone="plain">
                                Tercatat di {absen.gajiLokasiLain?.lokasi} (Draft)
                              </StatusText>
                            </>
                          ) : absen.mismatchType === "NO_GAJI_RECORD" ? (
                            <StatusText tone="plain">Belum digenerate</StatusText>
                          ) : (
                            <StatusText tone="warn">Belum dibayar</StatusText>
                          )}
                        </div>
                      </td>
                      <td className="dim">{absen.keterangan || "-"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </BentoTile>
    </BentoGrid>
  );
}
