"use client";

import { useState } from "react";
import {
  BentoGrid,
  BentoTile,
  StatusText,
  StickyActionBar,
  Tag,
} from "@/components/ui/hrd";
import { formatCurrency } from "@/lib/utils";
import { NonStaffMasterDataFixDialog } from "./nonstaff-master-datafix-dialog";
import {
  type SnapshotRow,
  type InputState,
  type CalculatedSnapshot,
  buildDefaultInputState,
  toNumber,
  CompanyBadge,
} from "./nonstaff-salary-shared";

type NonStaffStep2Props = {
  snapshotRows: SnapshotRow[];
  inputsBySalaryId: Record<string, InputState>;
  doneBySalaryId: Record<string, boolean>;
  calculatedForSnapshot: (row: SnapshotRow) => CalculatedSnapshot;
  openInputDialog: (row: SnapshotRow) => void;
  allDone: boolean;
  setStep: (step: 2 | 3) => void;
  onMarkAllDone: () => void;
  /** Daftar nama karyawan yang di-skip ke Fase 2 karena statusnya sudah "Dibayar" di lokasi ini */
  paidSkippedEmployees: string[];
  paidOtherLocationWarnings?: Array<{
    karyawanId: string;
    nama: string;
    tanggal: string;
    lokasi: string;
    rekapId: string | null;
  }>;
  duplicateBonusPotonganWarnings?: Array<{
    gajiId: string;
    karyawanId: string;
    nama: string;
    rows: Array<{ id: string; tanggal: string; bonus: number; potongan: number }>;
  }>;
  overlappingDraftWarnings?: Array<{
    karyawanId: string;
    nama: string;
    periods: Array<{ gajiId: string; periodeAwal: string; periodeAkhir: string; rekapId: string | null }>;
  }>;
};

export function NonStaffStep2BonusPotongan(props: NonStaffStep2Props) {
  const {
    snapshotRows,
    inputsBySalaryId,
    doneBySalaryId,
    calculatedForSnapshot,
    openInputDialog,
    allDone,
    setStep,
    onMarkAllDone,
    paidSkippedEmployees,
    paidOtherLocationWarnings = [],
    duplicateBonusPotonganWarnings = [],
    overlappingDraftWarnings = [],
  } = props;

  const [isDataFixDialogOpen, setIsDataFixDialogOpen] = useState(false);

  return (
    <>
      <BentoGrid>
        <BentoTile
          span={12}
          title="Fase 2: Input Bonus & Potongan"
          topRight={
            <button
              type="button"
              className="hrd-btn sm"
              onClick={() => setIsDataFixDialogOpen(true)}
            >
              Setting Data Fix
            </button>
          }
        >
          {paidSkippedEmployees.length > 0 && (
            <div className="mb-4 border-l-2 border-l-[var(--ok)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
              <p className="mb-1.5 font-medium">
                {paidSkippedEmployees.length} karyawan tidak ditarik ke Fase ini — sudah berstatus{" "}
                <strong className="font-bold">Dibayar</strong> di periode &amp; lokasi ini:
              </p>
              <ul className="list-disc list-inside space-y-0.5 text-[var(--ink2)]">
                {paidSkippedEmployees.map((nama, idx) => (
                  <li key={idx}>{nama}</li>
                ))}
              </ul>
            </div>
          )}

          {paidOtherLocationWarnings.length > 0 && (
            <div className="mb-4 border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
              <p className="mb-1.5 font-medium">
                {paidOtherLocationWarnings.length} data hari kerja dilewati — sudah berstatus{" "}
                <strong className="font-bold">Dibayar di lokasi lain</strong>:
              </p>
              <ul className="list-disc list-inside space-y-0.5 text-[var(--ink2)]">
                {paidOtherLocationWarnings.map((item, idx) => (
                  <li key={`${item.karyawanId}-${item.tanggal}-${idx}`}>
                    {item.nama} ({item.tanggal}): sudah Dibayar di{" "}
                    <strong className="font-medium text-[var(--ink)]">
                      {item.lokasi}
                    </strong>
                    {item.rekapId ? ` (Rekap #${item.rekapId})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {duplicateBonusPotonganWarnings.length > 0 && (
            <div className="mb-4 border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <Tag className="border-[var(--warn)] text-[var(--warn)]">
                  Bonus/potongan ganda terdeteksi
                </Tag>
                <span className="font-medium">
                  {duplicateBonusPotonganWarnings.length} karyawan memiliki bonus/potongan mingguan di lebih dari 1 baris harian pada rentang ini. Klik <b>Input → Simpan</b> untuk menyatukannya ke baris penampung tunggal.
                </span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-[var(--ink2)]">
                {duplicateBonusPotonganWarnings.map((warn) => (
                  <li key={`dup-bonus-potongan-${warn.karyawanId}`}>
                    <span className="font-medium text-[var(--ink)]">{warn.nama}</span>:{" "}
                    {warn.rows.map((r) => `#${r.id} (${r.tanggal})`).join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {overlappingDraftWarnings.length > 0 && (
            <div className="mb-4 border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <Tag className="border-[var(--warn)] text-[var(--warn)]">
                  Irisan draft periode lain
                </Tag>
                <span className="font-medium">
                  Rentang tanggal beririsan dengan draft/rekap Belum Dibayar lain yang sudah memiliki bonus/potongan di lokasi yang sama ({overlappingDraftWarnings.length} karyawan).
                </span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-[var(--ink2)]">
                {overlappingDraftWarnings.map((warn) => (
                  <li key={`overlap-${warn.karyawanId}`}>
                    <span className="font-medium text-[var(--ink)]">{warn.nama}</span>:{" "}
                    {warn.periods
                      .map((p) => `${p.periodeAwal}..${p.periodeAkhir}${p.rekapId ? ` (Rekap #${p.rekapId})` : ""}`)
                      .join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Divisi</th>
                  <th className="right tabular-nums">Hari Efektif</th>
                  <th className="right tabular-nums">Upah Harian</th>
                  <th className="right tabular-nums">Total dari Hari</th>
                  <th className="right tabular-nums">Total Bonus</th>
                  <th className="right tabular-nums">Total Potongan</th>
                  <th className="right tabular-nums">Gaji Akhir</th>
                  <th>Detail Bonus</th>
                  <th>Detail Potongan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {snapshotRows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="text-[var(--ink2)]">
                      Belum ada snapshot data.
                    </td>
                  </tr>
                ) : (
                  snapshotRows.map((row) => {
                    const input =
                      inputsBySalaryId[row.gajiId] || buildDefaultInputState();
                    const calc = calculatedForSnapshot(row);
                    const totalDariHari = Math.round(
                      row.hariEfektif * row.upahHarian
                    );

                    const bonusDetails = input.bonusItems.filter(
                      (item) =>
                        item.judul.trim() && toNumber(item.nominal) !== 0
                    );
                    const potonganDetails = input.potonganItems.filter(
                      (item) =>
                        item.judul.trim() && toNumber(item.nominal) !== 0
                    );
                    const isPaid =
                      (row.statusPembayaran || "").toLowerCase() === "dibayar";

                    return (
                      <tr key={row.gajiId}>
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[var(--ink)]">
                              {row.nama}
                            </span>
                            <CompanyBadge lokasi={row.lokasiDefault} />
                          </div>
                        </td>
                        <td>{row.divisi}</td>
                        <td className="right tabular-nums">{row.hariEfektif}</td>
                        <td className="right tabular-nums">{formatCurrency(row.upahHarian)}</td>
                        <td className="right tabular-nums">{formatCurrency(totalDariHari)}</td>
                        <td className="right tabular-nums">{formatCurrency(calc.totalBonus)}</td>
                        <td className="right tabular-nums">
                          {formatCurrency(calc.totalPotongan)}
                        </td>
                        <td className="right tabular-nums font-bold text-[var(--ink)]">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <span>{formatCurrency(calc.gajiBersih)}</span>
                            {calc.gajiBersih !== calc.gajiBersihSebelumBulat && (
                              <Tag>
                                dibulatkan dari{" "}
                                {formatCurrency(calc.gajiBersihSebelumBulat)}
                              </Tag>
                            )}
                          </div>
                        </td>
                        <td>
                          {bonusDetails.length === 0 ? (
                            <span className="text-[var(--ink2)]">-</span>
                          ) : (
                            <div className="space-y-0.5 text-[14px]">
                              {bonusDetails.map((item, idx) => (
                                <p key={`bonus-detail-${row.gajiId}-${idx}`}>
                                  {item.judul}:{" "}
                                  <span className="font-medium tabular-nums">
                                    {formatCurrency(toNumber(item.nominal))}
                                  </span>
                                </p>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          {potonganDetails.length === 0 ? (
                            <span className="text-[var(--ink2)]">-</span>
                          ) : (
                            <div className="space-y-0.5 text-[14px]">
                              {potonganDetails.map((item, idx) => (
                                <p key={`potongan-detail-${row.gajiId}-${idx}`}>
                                  {item.judul}:{" "}
                                  <span className="font-medium tabular-nums">
                                    {formatCurrency(toNumber(item.nominal))}
                                  </span>
                                </p>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="flex flex-col gap-1">
                            {row.statusPembayaran === "Tidak Ada Absensi" && (
                              <StatusText tone="warn">
                                Tidak Ada Absensi
                              </StatusText>
                            )}
                            {isPaid && (
                              <StatusText tone="ok">Sudah Dibayar</StatusText>
                            )}
                            {doneBySalaryId[row.gajiId] ? (
                              <StatusText tone="ok">Selesai</StatusText>
                            ) : (
                              <StatusText tone="plain">Belum</StatusText>
                            )}
                          </div>
                        </td>
                        <td>
                          {isPaid ? (
                            <button
                              type="button"
                              disabled
                              className="hrd-btn sm"
                              title="Gaji sudah dibayar, data bonus/potongan tidak dapat diubah"
                            >
                              Sudah Dibayar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openInputDialog(row)}
                              className="hrd-btn sm"
                            >
                              Input
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </BentoTile>
      </BentoGrid>

      <StickyActionBar>
        {allDone ? (
          <button
            type="button"
            className="hrd-btn primary"
            onClick={() => setStep(3)}
          >
            Lanjut ke Export
          </button>
        ) : (
          snapshotRows.length > 0 && (
            <button
              type="button"
              className="hrd-btn"
              onClick={onMarkAllDone}
            >
              Tandai Semua Selesai (Tanpa Penyesuaian)
            </button>
          )
        )}
      </StickyActionBar>

      <NonStaffMasterDataFixDialog
        isOpen={isDataFixDialogOpen}
        onClose={() => setIsDataFixDialogOpen(false)}
      />
    </>
  );
}
