"use client";

import React, { useMemo } from "react";
import {
  BentoGrid,
  BentoTile,
  StatTile,
  StatusText,
  StickyActionBar,
  Tag,
} from "@/components/ui/hrd";
import { formatCurrency } from "@/lib/utils";
import { Checkbox } from "@/components/ui/form/checkbox";
import {
  type SnapshotRow,
  type CalculatedSnapshot,
  type InputState,
  toNumber,
  CompanyBadge,
  isPiutangCheckedInStep3,
} from "./nonstaff-salary-shared";

type NonStaffStep3Props = {
  snapshotRows: SnapshotRow[];
  calculatedForSnapshot: (row: SnapshotRow) => CalculatedSnapshot;
  divisionSummary: Array<{ divisi: string; total: number }>;
  submitting: boolean;
  handleSimpanRekapan: () => void;
  handleDownloadKeduaPdfOnly: () => void;
  signatures: {
    diketahuiOleh: string;
    dibuatOleh: string;
    catatan: string;
    kikipingOleh?: string;
    kikipingNominal?: number;
  };
  onEditSignatures: () => void;
  inputsBySalaryId: Record<string, InputState>;
  showSisaPiutangMap: Record<string, boolean>;
  onToggleSisaPiutang: (gajiId: string) => void;
  onToggleAllSisaPiutang: () => void;
};

export function NonStaffStep3Export(props: NonStaffStep3Props) {
  const {
    snapshotRows,
    calculatedForSnapshot,
    divisionSummary,
    submitting,
    handleSimpanRekapan,
    handleDownloadKeduaPdfOnly,
    signatures,
    onEditSignatures,
    inputsBySalaryId,
    showSisaPiutangMap,
    onToggleSisaPiutang,
    onToggleAllSisaPiutang,
  } = props;

  const alreadyPaid = useMemo(() => {
    if (snapshotRows.length === 0) return false;
    const nonAbsensiRows = snapshotRows.filter(
      (r) => (r.statusPembayaran || "").toLowerCase() !== "tidak ada absensi"
    );
    if (nonAbsensiRows.length === 0) return false;
    return nonAbsensiRows.every(
      (r) => (r.statusPembayaran || "").toLowerCase() === "dibayar"
    );
  }, [snapshotRows]);

  // 1. Collect unique blanko columns across all rows where nominal > 0
  const activeBonusCols = useMemo(() => {
    const cols = new Set<string>();
    snapshotRows.forEach((row) => {
      const input = inputsBySalaryId[row.gajiId];
      if (input?.bonusItems) {
        input.bonusItems.forEach((item) => {
          if (item.judul.trim() && toNumber(item.nominal) > 0) {
            cols.add(item.judul.trim());
          }
        });
      }
    });
    return Array.from(cols);
  }, [snapshotRows, inputsBySalaryId]);

  const activePotonganCols = useMemo(() => {
    const cols = new Set<string>();
    snapshotRows.forEach((row) => {
      const input = inputsBySalaryId[row.gajiId];
      if (input?.potonganItems) {
        input.potonganItems.forEach((item) => {
          if (item.judul.trim() && toNumber(item.nominal) > 0) {
            cols.add(item.judul.trim());
          }
        });
      }
    });
    return Array.from(cols);
  }, [snapshotRows, inputsBySalaryId]);

  // 2. Compute column totals
  const totals = useMemo(() => {
    let totalHariEfektif = 0;
    let totalUpahHarian = 0;
    let totalGajiPokok = 0;
    const totalBonusCols = new Array(activeBonusCols.length).fill(0);
    const totalPotonganCols = new Array(activePotonganCols.length).fill(0);
    let totalGajiBersih = 0;

    snapshotRows.forEach((row) => {
      const calc = calculatedForSnapshot(row);
      const input = inputsBySalaryId[row.gajiId] || { bonusItems: [], potonganItems: [] };

      totalHariEfektif += row.hariEfektif;
      totalUpahHarian += row.upahHarian;
      totalGajiPokok += row.gajiPokok;
      totalGajiBersih += calc.gajiBersih;

      activeBonusCols.forEach((col, idx) => {
        const item = input.bonusItems?.find((b) => b.judul.trim() === col);
        totalBonusCols[idx] += item ? toNumber(item.nominal) : 0;
      });

      activePotonganCols.forEach((col, idx) => {
        const item = input.potonganItems?.find((p) => p.judul.trim() === col);
        totalPotonganCols[idx] += item ? toNumber(item.nominal) : 0;
      });
    });

    return {
      totalHariEfektif,
      totalUpahHarian,
      totalGajiPokok,
      totalBonusCols,
      totalPotonganCols,
      totalGajiBersih,
    };
  }, [snapshotRows, calculatedForSnapshot, inputsBySalaryId, activeBonusCols, activePotonganCols]);

  return (
    <>
      <BentoGrid>
        <BentoTile
          span={12}
          title="Fase 3: Export & Finalisasi"
          topRight={
            <button
              type="button"
              className="hrd-btn sm"
              onClick={onToggleAllSisaPiutang}
              disabled={snapshotRows.length === 0}
            >
              Checklist Semua
            </button>
          }
        >
          <p className="mb-4 text-[14px] text-[var(--ink2)]">
            Pilih karyawan yang ingin ditampilkan sisa piutangnya pada slip gaji (default tidak dicentang).
          </p>

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Divisi</th>
                  <th className="right tabular-nums">Hari Efektif</th>
                  <th className="right tabular-nums">Upah Harian</th>
                  <th className="right tabular-nums">Gaji Pokok</th>
                  {activeBonusCols.map((col) => (
                    <th key={`head-b-${col}`} className="right tabular-nums">
                      {col} (Bonus)
                    </th>
                  ))}
                  <th className="right tabular-nums text-[var(--ok)]">Total Bonus</th>
                  <th className="right tabular-nums">Gaji Bruto</th>
                  {activePotonganCols.map((col) => (
                    <th key={`head-p-${col}`} className="right tabular-nums">
                      {col} (Potongan)
                    </th>
                  ))}
                  <th className="right tabular-nums">Gaji Bersih</th>
                  <th>Status</th>
                  <th className="min-w-[230px]">
                    <div className="flex items-center justify-between gap-2">
                      <span>Sisa Piutang di Slip</span>
                      <button
                        type="button"
                        onClick={onToggleAllSisaPiutang}
                        disabled={snapshotRows.length === 0}
                        className="hrd-btn sm"
                      >
                        Checklist Semua
                      </button>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {snapshotRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={
                        11 + activeBonusCols.length + activePotonganCols.length
                      }
                      className="text-[var(--ink2)]"
                    >
                      Belum ada data untuk export.
                    </td>
                  </tr>
                ) : (
                  <>
                    {snapshotRows.map((row) => {
                      const calc = calculatedForSnapshot(row);
                      const input = inputsBySalaryId[row.gajiId] || {
                        bonusItems: [],
                        potonganItems: [],
                      };
                      const totalRowBonus = (input.bonusItems || []).reduce(
                        (sum, b) => sum + toNumber(b.nominal),
                        0
                      );
                      const gajiBruto = row.gajiPokok + totalRowBonus;
                      const isChecked = isPiutangCheckedInStep3(
                        row.gajiId,
                        input,
                        showSisaPiutangMap
                      );

                      return (
                        <tr key={`rekap-${row.gajiId}`}>
                          <td className="font-medium text-[var(--ink)]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{row.nama}</span>
                              <CompanyBadge lokasi={row.lokasiDefault} />
                            </div>
                          </td>
                          <td>{row.divisi}</td>
                          <td className="right tabular-nums">{row.hariEfektif}</td>
                          <td className="right tabular-nums">{formatCurrency(row.upahHarian)}</td>
                          <td className="right tabular-nums">{formatCurrency(row.gajiPokok)}</td>

                          {activeBonusCols.map((col) => {
                            const item = input.bonusItems?.find(
                              (b) => b.judul.trim() === col
                            );
                            const nominal = item ? toNumber(item.nominal) : 0;
                            return (
                              <td
                                key={`cell-b-${row.gajiId}-${col}`}
                                className="right tabular-nums text-[var(--ok)]"
                              >
                                {nominal > 0 ? formatCurrency(nominal) : "-"}
                              </td>
                            );
                          })}

                          <td className="right tabular-nums font-medium text-[var(--ok)]">
                            {formatCurrency(totalRowBonus)}
                          </td>
                          <td className="right tabular-nums font-medium text-[var(--ink)]">
                            {formatCurrency(gajiBruto)}
                          </td>

                          {activePotonganCols.map((col) => {
                            const item = input.potonganItems?.find(
                              (p) => p.judul.trim() === col
                            );
                            const nominal = item ? toNumber(item.nominal) : 0;
                            return (
                              <td
                                key={`cell-p-${row.gajiId}-${col}`}
                                className="right tabular-nums text-[var(--danger)]"
                              >
                                {nominal > 0 ? formatCurrency(nominal) : "-"}
                              </td>
                            );
                          })}

                          <td className="right tabular-nums font-bold text-[var(--ink)]">
                            <div className="inline-flex items-center justify-end gap-2">
                              <span>{formatCurrency(calc.gajiBersih)}</span>
                              {calc.gajiBersih !== calc.gajiBersihSebelumBulat && (
                                <Tag>dibulatkan</Tag>
                              )}
                            </div>
                          </td>
                          <td>
                            {row.statusPembayaran === "Tidak Ada Absensi" ? (
                              <StatusText tone="warn">Tidak Ada Absensi</StatusText>
                            ) : (
                              <StatusText
                                tone={
                                  row.statusPembayaran === "Dibayar"
                                    ? "ok"
                                    : "plain"
                                }
                              >
                                {row.statusPembayaran || "Belum Dibayar"}
                              </StatusText>
                            )}
                          </td>
                          <td>
                            <label
                              htmlFor={`piutang-check-${row.gajiId}`}
                              className="hrd-check"
                            >
                              <Checkbox
                                id={`piutang-check-${row.gajiId}`}
                                checked={isChecked}
                                onCheckedChange={() =>
                                  onToggleSisaPiutang(row.gajiId)
                                }
                              />
                              <span>Tampilkan sisa piutang di slip</span>
                            </label>
                          </td>
                        </tr>
                      );
                    })}

                    {(() => {
                      const totalAllBonus = totals.totalBonusCols.reduce(
                        (sum, v) => sum + v,
                        0
                      );
                      const totalGajiBruto = totals.totalGajiPokok + totalAllBonus;

                      return (
                        <tr className="bg-[var(--sunken)] font-bold">
                          <td colSpan={2} className="text-[var(--ink)]">
                            TOTAL SUMMARY
                          </td>
                          <td className="right tabular-nums text-[var(--ink)]">
                            {totals.totalHariEfektif}
                          </td>
                          <td className="right tabular-nums text-[var(--ink)]">
                            {formatCurrency(totals.totalUpahHarian)}
                          </td>
                          <td className="right tabular-nums text-[var(--ink)]">
                            {formatCurrency(totals.totalGajiPokok)}
                          </td>

                          {activeBonusCols.map((col, idx) => (
                            <td
                              key={`total-b-${col}`}
                              className="right tabular-nums text-[var(--ok)]"
                            >
                              {formatCurrency(totals.totalBonusCols[idx])}
                            </td>
                          ))}

                          <td className="right tabular-nums text-[var(--ok)]">
                            {formatCurrency(totalAllBonus)}
                          </td>
                          <td className="right tabular-nums text-[var(--ink)]">
                            {formatCurrency(totalGajiBruto)}
                          </td>

                          {activePotonganCols.map((col, idx) => (
                            <td
                              key={`total-p-${col}`}
                              className="right tabular-nums text-[var(--danger)]"
                            >
                              {formatCurrency(totals.totalPotonganCols[idx])}
                            </td>
                          ))}

                          <td className="right tabular-nums text-[var(--ink)]">
                            {formatCurrency(totals.totalGajiBersih)}
                          </td>
                          <td />
                          <td />
                        </tr>
                      );
                    })()}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </BentoTile>

        {divisionSummary.length === 0 ? (
          <BentoTile span={12}>
            <p className="text-[14px] text-[var(--ink2)]">
              Belum ada summary divisi.
            </p>
          </BentoTile>
        ) : (
          divisionSummary.map((item) => (
            <StatTile
              key={item.divisi}
              span={4}
              size="sm"
              label={item.divisi}
              value={formatCurrency(item.total)}
            />
          ))
        )}

        <BentoTile
          span={12}
          title="Otorisasi & Catatan Rekapitulasi"
          topRight={
            <button
              type="button"
              className="hrd-btn sm"
              onClick={onEditSignatures}
            >
              Ubah Tanda Tangan
            </button>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <p className="text-[14px] text-[var(--ink2)]">Dibuat Oleh</p>
              <p className="mt-1 text-[15px] font-medium text-[var(--ink)]">
                {signatures.dibuatOleh}
              </p>
            </div>
            <div>
              <p className="text-[14px] text-[var(--ink2)]">Diketahui Oleh</p>
              <p className="mt-1 text-[15px] font-medium text-[var(--ink)]">
                {signatures.diketahuiOleh}
              </p>
            </div>
            {(signatures.kikipingOleh ||
              Number(signatures.kikipingNominal || 0) > 0) && (
              <div>
                <p className="text-[14px] text-[var(--ink2)]">Kikiping Oleh</p>
                <p className="mt-1 text-[15px] font-medium text-[var(--ink)]">
                  {signatures.kikipingOleh || "-"}
                  {Number(signatures.kikipingNominal || 0) > 0 && (
                    <span className="ml-1 font-normal text-[var(--ink2)]">
                      ({formatCurrency(Number(signatures.kikipingNominal))})
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
          {signatures.catatan && (
            <div className="mt-4 border-t border-[var(--line)] pt-3">
              <p className="mb-1 text-[14px] text-[var(--ink2)]">Catatan</p>
              <p className="whitespace-pre-line border border-[var(--line)] bg-[var(--sunken)] p-3 text-[14px] text-[var(--ink)]">
                &ldquo;{signatures.catatan}&rdquo;
              </p>
            </div>
          )}
        </BentoTile>
      </BentoGrid>

      <StickyActionBar>
        {alreadyPaid ? (
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleDownloadKeduaPdfOnly}
            disabled={submitting || snapshotRows.length === 0}
          >
            Download Ulang File PDF
          </button>
        ) : (
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleSimpanRekapan}
            disabled={submitting || snapshotRows.length === 0}
          >
            Simpan / Bayarkan
          </button>
        )}
      </StickyActionBar>
    </>
  );
}
