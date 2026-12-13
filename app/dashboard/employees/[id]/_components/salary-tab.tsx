import { BentoGrid, BentoTile, EmptyState } from "@/components/ui/hrd";
import {
  formatCurrency,
  formatPeriodeGaji,
  getSalaryRowKey,
  getStatusBadge,
  getLokasiBadge,
  getSalaryEffectiveLocation,
} from "./utils";

interface SalaryTabProps {
  filteredSalaryHistory: any[];
  salaryRangeStart: string;
  salaryRangeEnd: string;
  setSalaryRangeStart: (value: string) => void;
  setSalaryRangeEnd: (value: string) => void;
  exportedSalaryGroups: any[];
  selectedExportedSalaryKey: string | null;
  setSelectedExportedSalaryKey: (value: string) => void;
  selectedSalary: any;
  selectedSalaryRincian: {
    bonusItems: Array<{ judul: string; nominal: number }>;
    potonganItems: Array<{ judul: string; nominal: number }>;
  };
  salaryLocationFilter?: string;
  setSalaryLocationFilter?: (val: string) => void;
}

export function SalaryTab({
  filteredSalaryHistory,
  salaryRangeStart,
  salaryRangeEnd,
  setSalaryRangeStart,
  setSalaryRangeEnd,
  exportedSalaryGroups,
  selectedExportedSalaryKey,
  setSelectedExportedSalaryKey,
  selectedSalary,
  selectedSalaryRincian,
  salaryLocationFilter = "ALL",
  setSalaryLocationFilter,
}: SalaryTabProps) {
  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Filter riwayat gaji"
        subtitle="Histori pembayaran gaji karyawan"
      >
        <div className="hrd-form cols4 items-end">
          <div className="hrd-field">
            <label htmlFor="salary-start">Dari tanggal</label>
            <input
              id="salary-start"
              type="date"
              className="hrd-input"
              value={salaryRangeStart}
              onChange={(event) => setSalaryRangeStart(event.target.value)}
            />
          </div>
          <div className="hrd-field">
            <label htmlFor="salary-end">Sampai tanggal</label>
            <input
              id="salary-end"
              type="date"
              className="hrd-input"
              value={salaryRangeEnd}
              onChange={(event) => setSalaryRangeEnd(event.target.value)}
            />
          </div>
          <div className="hrd-field">
            <label htmlFor="salary-loc">Filter lokasi</label>
            <select
              id="salary-loc"
              className="hrd-select"
              value={salaryLocationFilter}
              onChange={(event) =>
                setSalaryLocationFilter && setSalaryLocationFilter(event.target.value)
              }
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
                setSalaryRangeStart("");
                setSalaryRangeEnd("");
                if (setSalaryLocationFilter) setSalaryLocationFilter("ALL");
              }}
            >
              Reset filter
            </button>
          </div>
        </div>
      </BentoTile>

      <BentoTile
        span={7}
        title="Daftar periode gaji"
        subtitle="Periode pembayaran gaji karyawan"
      >
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Periode</th>
                <th>Lokasi gaji</th>
                <th>Gaji pokok</th>
                <th>Gaji bersih</th>
                <th>Status &amp; rekap</th>
              </tr>
            </thead>
            <tbody>
              {filteredSalaryHistory.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={5}>Tidak ada data gaji untuk periode terpilih.</td>
                </tr>
              ) : (
                filteredSalaryHistory.map((salary, idx) => {
                  const rowKey = getSalaryRowKey(salary, idx);
                  const lokasiGaji = getSalaryEffectiveLocation(salary);
                  const hasMismatch =
                    Array.isArray(salary.mismatches) && salary.mismatches.length > 0;

                  return (
                    <tr key={rowKey} className={hasMismatch ? "row-flag" : undefined}>
                      <td className="strong">
                        {formatPeriodeGaji(salary.periodeAwal, salary.periodeAkhir)}
                      </td>
                      <td>{getLokasiBadge(lokasiGaji)}</td>
                      <td>{formatCurrency(Number(salary.gajiPokok) || 0)}</td>
                      <td className="strong">
                        {formatCurrency(Number(salary.totalGajiBersih) || 0)}
                      </td>
                      <td>
                        <div className="grid gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {getStatusBadge(salary.statusPembayaran || "-")}
                            {salary.rekapId && (
                              <span className="dim">Rekap #{salary.rekapId}</span>
                            )}
                          </div>
                          {hasMismatch && (
                            <span className="text-[14px] text-[var(--warn)]">
                              Absensi di{" "}
                              {salary.mismatches
                                .map((m: any) => m.lokasiAbsensi)
                                .join(", ")}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </BentoTile>

      <BentoTile
        span={5}
        title="Rincian periode terpilih"
        subtitle="Rincian bonus dan potongan periode hasil export"
      >
        {exportedSalaryGroups.length > 0 ? (
          <div className="hrd-field mb-4">
            <label htmlFor="exported-period-select">
              Daftar periode hasil export (Dibayar)
            </label>
            <select
              id="exported-period-select"
              className="hrd-select"
              value={selectedExportedSalaryKey || ""}
              onChange={(event) => setSelectedExportedSalaryKey(event.target.value)}
            >
              {exportedSalaryGroups.map((item) => (
                <option key={item.key} value={item.key}>
                  {`${formatPeriodeGaji(item.periodeAwal, item.periodeAkhir)} · ${
                    item.lokasi || "Tidak diketahui"
                  } · ${item.rows.length} entri · ${formatCurrency(
                    item.rows.reduce(
                      (sum: number, row: any) =>
                        sum + (Number(row.salary?.totalGajiBersih) || 0),
                      0
                    )
                  )}`}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <EmptyState
            title="Belum ada periode hasil export"
            description="Periode berstatus Dibayar akan muncul di sini."
          />
        )}

        {selectedSalary && (
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
              <span className="strong">
                {formatPeriodeGaji(selectedSalary.periodeAwal, selectedSalary.periodeAkhir)}
              </span>
              <div className="flex items-center gap-2">
                {getLokasiBadge(
                  selectedSalary.lokasi || getSalaryEffectiveLocation(selectedSalary)
                )}
                {getStatusBadge(selectedSalary.statusPembayaran || "-")}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <b>Bonus</b>
                <b>{formatCurrency(Number(selectedSalary?.bonus) || 0)}</b>
              </div>
              {selectedSalaryRincian.bonusItems.length === 0 ? (
                <p className="dim m-0 text-[14px]">Tidak ada rincian bonus.</p>
              ) : (
                <ul className="hrd-list">
                  {selectedSalaryRincian.bonusItems.map((item, idx) => (
                    <li key={`bonus-${idx}`}>
                      <span>{item.judul}</span>
                      <b>{formatCurrency(item.nominal)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <b className="text-[var(--danger)]">Potongan</b>
                <b className="text-[var(--danger)]">
                  {formatCurrency(Number(selectedSalary?.potongan) || 0)}
                </b>
              </div>
              {selectedSalaryRincian.potonganItems.length === 0 ? (
                <p className="dim m-0 text-[14px]">Tidak ada rincian potongan.</p>
              ) : (
                <ul className="hrd-list">
                  {selectedSalaryRincian.potonganItems.map((item, idx) => (
                    <li key={`potongan-${idx}`}>
                      <span>{item.judul}</span>
                      <b className="text-[var(--danger)]">
                        {formatCurrency(item.nominal)}
                      </b>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="hrd-filter-box">
              <div className="flex justify-between text-[14px]">
                <span className="dim">Gaji pokok</span>
                <span>{formatCurrency(Number(selectedSalary?.gajiPokok) || 0)}</span>
              </div>
              <div className="flex justify-between text-[14px]">
                <span className="dim">Total bonus</span>
                <span>+ {formatCurrency(Number(selectedSalary?.bonus) || 0)}</span>
              </div>
              <div className="flex justify-between text-[14px]">
                <span className="dim">Total potongan</span>
                <span className="text-[var(--danger)]">
                  - {formatCurrency(Number(selectedSalary?.potongan) || 0)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--line)] pt-2 text-[15px] font-bold">
                <span>Gaji bersih</span>
                <span>{formatCurrency(Number(selectedSalary?.totalGajiBersih) || 0)}</span>
              </div>
            </div>
          </div>
        )}
      </BentoTile>
    </BentoGrid>
  );
}
