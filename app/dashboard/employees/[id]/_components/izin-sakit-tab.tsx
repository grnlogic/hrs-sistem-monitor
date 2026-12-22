import { useMemo, useState } from "react";
import { BentoGrid, BentoTile, StatTile } from "@/components/ui/hrd";
import { getDefaultCurrentMonthRange } from "@/lib/staff-salary-utils";
import { DateLocationFilterCard } from "./date-location-filter-card";
import {
  formatIzinSakitTanggal,
  renderIzinSakitBadge,
  determineSubStatus,
  getLokasiBadge,
  formatDateRangeLabel,
  filterAttendanceRowsByRangeAndLocation,
} from "./utils";

interface IzinSakitTabProps {
  izinSakitHistory: any[];
  izinSakitFilter: "all" | "IZIN" | "SAKIT" | "ALPA" | "LIBUR";
  setIzinSakitFilter: (value: "all" | "IZIN" | "SAKIT" | "ALPA" | "LIBUR") => void;
  lokasiDefault?: string;
}

export function IzinSakitTab({
  izinSakitHistory,
  izinSakitFilter,
  setIzinSakitFilter,
  lokasiDefault = "PJP",
}: IzinSakitTabProps) {
  const defaultMonthRange = useMemo(() => getDefaultCurrentMonthRange(), []);
  const [startDate, setStartDate] = useState<string>(defaultMonthRange.startDate);
  const [endDate, setEndDate] = useState<string>(defaultMonthRange.endDate);
  const [locationFilter, setLocationFilter] = useState<string>("ALL");

  const rangeInvalid =
    Boolean(startDate) && Boolean(endDate) && endDate < startDate;

  const activeRangeLabel = formatDateRangeLabel(startDate, endDate);

  const dateLocationFiltered = useMemo(() => {
    if (rangeInvalid) return [];
    return filterAttendanceRowsByRangeAndLocation(
      izinSakitHistory,
      startDate,
      endDate,
      locationFilter
    );
  }, [izinSakitHistory, startDate, endDate, locationFilter, rangeInvalid]);

  const stats = useMemo(() => {
    let izinCount = 0;
    let sakitCount = 0;
    let alpaCount = 0;
    let liburCount = 0;

    dateLocationFiltered.forEach((item) => {
      const sub = determineSubStatus(item?.status, item?.keterangan || item?.notes);
      if (sub === "IZIN") izinCount++;
      else if (sub === "SAKIT") sakitCount++;
      else if (sub === "ALPA") alpaCount++;
      else if (sub === "LIBUR") liburCount++;
    });

    return { izinCount, sakitCount, alpaCount, liburCount };
  }, [dateLocationFiltered]);

  const filteredRows = useMemo(() => {
    if (izinSakitFilter === "all") return dateLocationFiltered;
    return dateLocationFiltered.filter((item) => {
      const sub = determineSubStatus(item?.status, item?.keterangan || item?.notes);
      return sub === izinSakitFilter;
    });
  }, [dateLocationFiltered, izinSakitFilter]);

  return (
    <BentoGrid>
      <DateLocationFilterCard
        title="Filter & akumulasi izin & sakit"
        idPrefix="izin"
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        locationFilter={locationFilter}
        setLocationFilter={setLocationFilter}
        activeRangeLabel={activeRangeLabel}
        rangeInvalid={rangeInvalid}
      />

      <StatTile
        span={3}
        label="Total izin"
        value={`${stats.izinCount} hari`}
        valueTone="warn"
        note={activeRangeLabel}
      />
      <StatTile
        span={3}
        label="Total sakit"
        value={`${stats.sakitCount} hari`}
        valueTone="warn"
        note={activeRangeLabel}
      />
      <StatTile
        span={3}
        label="Total alpa"
        value={`${stats.alpaCount} hari`}
        valueTone={stats.alpaCount > 0 ? "danger" : "default"}
        note={activeRangeLabel}
      />
      <StatTile
        span={3}
        label="Total libur/off"
        value={`${stats.liburCount} hari`}
        note={activeRangeLabel}
      />

      <BentoTile
        span={12}
        title="Riwayat izin, sakit, alpa & libur"
        subtitle={`Lokasi default: ${lokasiDefault} · ${filteredRows.length} baris pada rentang terpilih`}
      >
        <div className="hrd-bar mb-3.5">
          <div className="hrd-tabs" role="tablist">
            {(
              [
                { key: "all", label: "Semua" },
                { key: "IZIN", label: "Izin" },
                { key: "SAKIT", label: "Sakit" },
                { key: "ALPA", label: "Alpa" },
                { key: "LIBUR", label: "Libur" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-current={izinSakitFilter === t.key ? "true" : undefined}
                onClick={() => setIzinSakitFilter(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Lokasi kerja</th>
                <th>Status</th>
                <th>Keterangan</th>
                <th>Lembur</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={6}>
                    Tidak ada riwayat izin, sakit, alpa, atau libur pada rentang terpilih.
                  </td>
                </tr>
              ) : (
                filteredRows.map((item, index) => (
                  <tr key={String(item.id)}>
                    <td>{index + 1}</td>
                    <td className="strong">{formatIzinSakitTanggal(item.tanggal)}</td>
                    <td>{getLokasiBadge(item.lokasi)}</td>
                    <td>
                      {renderIzinSakitBadge(
                        item.status,
                        item.keterangan || item.notes
                      )}
                    </td>
                    <td className="dim">{item.keterangan || item.notes || "-"}</td>
                    <td>{item.isLembur || item.lembur ? "Lembur" : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </BentoTile>
    </BentoGrid>
  );
}
