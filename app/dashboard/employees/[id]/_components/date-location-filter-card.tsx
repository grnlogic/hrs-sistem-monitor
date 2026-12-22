import { BentoTile } from "@/components/ui/hrd";
import {
  getDefaultCurrentMonthRange,
  getDefaultCurrentWeekRange,
} from "@/lib/staff-salary-utils";

interface DateLocationFilterCardProps {
  title: string;
  idPrefix: string;
  startDate: string;
  setStartDate: (value: string) => void;
  endDate: string;
  setEndDate: (value: string) => void;
  locationFilter: string;
  setLocationFilter: (value: string) => void;
  activeRangeLabel: string;
  rangeInvalid: boolean;
}

/**
 * Shared date-range & location filter card for employee attendance and izin/sakit tabs.
 */
export function DateLocationFilterCard({
  title,
  idPrefix,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  locationFilter,
  setLocationFilter,
  activeRangeLabel,
  rangeInvalid,
}: DateLocationFilterCardProps) {
  return (
    <BentoTile
      span={12}
      title={title}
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
          <label htmlFor={`${idPrefix}-start-date`}>Dari</label>
          <input
            id={`${idPrefix}-start-date`}
            type="date"
            className="hrd-input"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="hrd-field">
          <label htmlFor={`${idPrefix}-end-date`}>Sampai</label>
          <input
            id={`${idPrefix}-end-date`}
            type="date"
            className="hrd-input"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="hrd-field">
          <label htmlFor={`${idPrefix}-loc-filter`}>Lokasi</label>
          <select
            id={`${idPrefix}-loc-filter`}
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
  );
}
