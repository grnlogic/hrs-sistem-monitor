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
import {
  type PageType,
  type SalaryRow,
  type CalculatedRow,
  type SalaryInputState,
  toNumber,
} from "./salary-stepper-shared";
import type { StaffSignatures } from "./staff-signature-dialog";

type StaffStep3Props = {
  pageType: PageType;
  generatedRows: SalaryRow[];
  calculatedRow: (row: SalaryRow) => CalculatedRow;
  inputsBySalaryId: Record<string, SalaryInputState>;
  divisionSummary: Array<{ divisi: string; total: number }>;
  signatures: StaffSignatures;
  onEditSignatures: () => void;
  canPhase3Action: boolean;
  submitting: boolean;
  handleSimpanRekapan: () => void;
  handleDownloadKeduaPdfOnly: () => void;
};

function LokasiChip({ lokasi }: { lokasi?: string }) {
  const clean = String(lokasi || "").toUpperCase().trim();
  if (!clean) return null;
  return <Tag>{clean}</Tag>;
}

export function StaffStep3Export(props: StaffStep3Props) {
  const {
    pageType,
    generatedRows,
    calculatedRow,
    inputsBySalaryId,
    divisionSummary,
    signatures,
    onEditSignatures,
    canPhase3Action,
    submitting,
    handleSimpanRekapan,
    handleDownloadKeduaPdfOnly,
  } = props;

  const alreadyPaid = useMemo(() => {
    if (generatedRows.length === 0) return false;
    return generatedRows.every(
      (r) => (r.statusPembayaran || "").toLowerCase() === "dibayar"
    );
  }, [generatedRows]);

  const activeBonusCols = useMemo(() => {
    const cols = new Set<string>();
    generatedRows.forEach((row) => {
      const input = inputsBySalaryId[row.id];
      input?.bonusItems?.forEach((item) => {
        if (item.judul.trim() && toNumber(item.nominal) > 0) {
          cols.add(item.judul.trim());
        }
      });
    });
    return Array.from(cols);
  }, [generatedRows, inputsBySalaryId]);

  const activePotonganCols = useMemo(() => {
    const cols = new Set<string>();
    generatedRows.forEach((row) => {
      const input = inputsBySalaryId[row.id];
      input?.potonganItems?.forEach((item) => {
        if (item.judul.trim() && toNumber(item.nominal) > 0) {
          cols.add(item.judul.trim());
        }
      });
    });
    return Array.from(cols);
  }, [generatedRows, inputsBySalaryId]);

  const totals = useMemo(() => {
    let totalGajiPokok = 0;
    const totalBonusCols = new Array(activeBonusCols.length).fill(0);
    const totalPotonganCols = new Array(activePotonganCols.length).fill(0);
    let totalAllPotongan = 0;
    let totalGajiBersih = 0;

    generatedRows.forEach((row) => {
      const calc = calculatedRow(row);
      const input = inputsBySalaryId[row.id] || { bonusItems: [], potonganItems: [] };

      totalGajiPokok += calc.gajiPokok;
      totalAllPotongan += calc.totalPotongan;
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
      totalGajiPokok,
      totalBonusCols,
      totalPotonganCols,
      totalAllPotongan,
      totalGajiBersih,
    };
  }, [generatedRows, calculatedRow, inputsBySalaryId, activeBonusCols, activePotonganCols]);

  const totalColCount = 8 + activeBonusCols.length + activePotonganCols.length + (pageType === "nonstaff" ? 2 : 0);

  return (
    <>
      <BentoGrid>
        <BentoTile span={12} title="Fase 3: Export & Finalisasi">
          <p className="mb-4 text-[14px] text-[var(--ink2)]">
            Periksa rincian gaji sebelum finalisasi pembayaran dan mengunduh slip atau rekap PDF.
          </p>

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Divisi</th>
                  {pageType === "nonstaff" && <th className="right tabular-nums">Hari Efektif</th>}
                  {pageType === "nonstaff" && <th className="right tabular-nums">Upah Harian</th>}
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
                  <th className="right tabular-nums text-[var(--danger)]">Total Potongan</th>
                  <th className="right tabular-nums">Gaji Bersih</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {generatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={totalColCount} className="text-[var(--ink2)]">
                      Belum ada data untuk export.
                    </td>
                  </tr>
                ) : (
                  <>
                    {generatedRows.map((row) => {
                      const calc = calculatedRow(row);
                      const input = inputsBySalaryId[row.id] || {
                        bonusItems: [],
                        potonganItems: [],
                      };
                      const gajiBruto = calc.gajiPokok + calc.totalBonus;
                      const isPaid =
                        (row.statusPembayaran || "").toLowerCase() === "dibayar";

                      return (
                        <tr key={`rekap-${row.id}`}>
                          <td className="font-medium text-[var(--ink)]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{row.nama}</span>
                              <LokasiChip lokasi={row.lokasiKerja} />
                            </div>
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{row.divisi}</span>
                              {!String(row.divisi || "")
                                .toLowerCase()
                                .includes("staff") && (
                                <Tag className="border-[var(--warn)] text-[var(--warn)]">
                                  Non-Staff (Bulanan)
                                </Tag>
                              )}
                            </div>
                          </td>
                          {pageType === "nonstaff" && (
                            <td className="right tabular-nums">{calc.hariEfektif ?? "-"}</td>
                          )}
                          {pageType === "nonstaff" && (
                            <td className="right tabular-nums">
                              {calc.upahHarian ? formatCurrency(calc.upahHarian) : "-"}
                            </td>
                          )}
                          <td className="right tabular-nums">{formatCurrency(calc.gajiPokok)}</td>

                          {activeBonusCols.map((col) => {
                            const item = input.bonusItems?.find(
                              (b) => b.judul.trim() === col
                            );
                            const nominal = item ? toNumber(item.nominal) : 0;
                            return (
                              <td
                                key={`cell-b-${row.id}-${col}`}
                                className="right tabular-nums text-[var(--ok)]"
                              >
                                {nominal > 0 ? formatCurrency(nominal) : "-"}
                              </td>
                            );
                          })}

                          <td className="right tabular-nums font-medium text-[var(--ok)]">
                            {formatCurrency(calc.totalBonus)}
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
                                key={`cell-p-${row.id}-${col}`}
                                className="right tabular-nums text-[var(--danger)]"
                              >
                                {nominal > 0 ? formatCurrency(nominal) : "-"}
                              </td>
                            );
                          })}

                          <td className="right tabular-nums font-medium text-[var(--danger)]">
                            {formatCurrency(calc.totalPotongan)}
                          </td>

                          <td className="right tabular-nums font-bold text-[var(--ink)]">
                            <div className="inline-flex items-center justify-end gap-2">
                              <span>{formatCurrency(calc.gajiBersih)}</span>
                              {calc.gajiBersih !== calc.gajiBersihSebelumBulat && (
                                <Tag>dibulatkan</Tag>
                              )}
                            </div>
                          </td>

                          <td>
                            <StatusText tone={isPaid ? "ok" : "plain"}>
                              {row.statusPembayaran || "Belum Dibayar"}
                            </StatusText>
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
                          {pageType === "nonstaff" && <td />}
                          {pageType === "nonstaff" && <td />}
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

                          <td className="right tabular-nums text-[var(--danger)]">
                            {formatCurrency(totals.totalAllPotongan)}
                          </td>
                          <td className="right tabular-nums text-[var(--ink)]">
                            {formatCurrency(totals.totalGajiBersih)}
                          </td>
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
            disabled={!canPhase3Action || submitting || generatedRows.length === 0}
          >
            Download Ulang File PDF
          </button>
        ) : (
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleSimpanRekapan}
            disabled={!canPhase3Action || submitting || generatedRows.length === 0}
          >
            Simpan / Bayarkan
          </button>
        )}
      </StickyActionBar>
    </>
  );
}
