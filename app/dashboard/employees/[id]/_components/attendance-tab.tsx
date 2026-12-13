import { useState, useMemo } from "react";
import { BentoGrid, BentoTile, StatTile, StatusText, Tag } from "@/components/ui/hrd";
import { getStatusBadge, formatIzinSakitTanggal, getLokasiBadge } from "./utils";

interface AttendanceTabProps {
  attendanceHistory: any[];
  lokasiDefault?: string;
}

export function AttendanceTab({
  attendanceHistory,
  lokasiDefault = "PJP",
}: AttendanceTabProps) {
  const [locationFilter, setLocationFilter] = useState<string>("ALL");

  const locationSummary = useMemo(() => {
    const stats: Record<
      string,
      { hadir: number; paid: number; unpaid: number; mismatch: number }
    > = {
      PJP: { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 },
      SP: { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 },
      PRIMA: { hadir: 0, paid: 0, unpaid: 0, mismatch: 0 },
    };

    for (const item of attendanceHistory) {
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
  }, [attendanceHistory]);

  const filteredAttendance = useMemo(() => {
    if (locationFilter === "ALL") return attendanceHistory;
    return attendanceHistory.filter(
      (a) => String(a.lokasi || "").toUpperCase() === locationFilter
    );
  }, [attendanceHistory, locationFilter]);

  const totalMismatches = useMemo(() => {
    return attendanceHistory.filter(
      (a) =>
        a.mismatchType === "PAID_OTHER_LOCATION" ||
        a.mismatchType === "RECORDED_OTHER_LOCATION"
    ).length;
  }, [attendanceHistory]);

  return (
    <BentoGrid>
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
        subtitle={`Lokasi default: ${lokasiDefault}`}
        topRight={
          <div className="flex items-center gap-2">
            <label htmlFor="att-loc-filter" className="dim text-[14px]">
              Lokasi
            </label>
            <select
              id="att-loc-filter"
              className="hrd-select sm w-auto min-w-[160px]"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="ALL">Semua lokasi</option>
              <option value="PJP">PJP</option>
              <option value="SP">SP</option>
              <option value="PRIMA">PRIMA</option>
            </select>
          </div>
        }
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
                  <td colSpan={7}>Tidak ada data absensi.</td>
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
