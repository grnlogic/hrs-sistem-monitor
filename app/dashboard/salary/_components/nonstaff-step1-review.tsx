"use client";

import * as React from "react";
import {
  BentoGrid,
  BentoTile,
  StickyActionBar,
  Tag,
} from "@/components/ui/hrd";
import { Input } from "@/components/ui/form/input";
import { Checkbox } from "@/components/ui/form/checkbox";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import type { CompanyFilter } from "@/lib/api/core";
import { employeeAPI } from "@/lib/api/karyawan";
import { formatCurrency } from "@/lib/utils";
import {
  type AttendanceSummary,
  formatLokasiBreakdown,
  toNumber,
  CompanyBadge,
} from "./nonstaff-salary-shared";

type NonStaffStep1Props = {
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  selectedDivisions: string[];
  setSelectedDivisions: React.Dispatch<React.SetStateAction<string[]>>;
  loading: boolean;
  effectiveReviewRows: Array<
    AttendanceSummary & { gajiPokok: number }
  >;
  manualHariEfektif: Record<string, number>;
  setManualHariEfektif: React.Dispatch<
    React.SetStateAction<Record<string, number>>
  >;
  savingHariEfektifByKaryawanId: Record<string, boolean>;
  selectedKaryawanIds: string[];
  setSelectedKaryawanIds: React.Dispatch<React.SetStateAction<string[]>>;
  manualUpahHarian: Record<string, number>;
  setManualUpahHarian: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  canEditSalary: boolean;
  submitting: boolean;
  handleShowData: () => void;
  handleHariEfektifBlur: (row: AttendanceSummary) => void;
  handleConfirmAndContinue: () => void;
  company: CompanyFilter;
  onCompanyChange: (value: CompanyFilter) => void;
};

export function NonStaffStep1Review(props: NonStaffStep1Props) {
  const {
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    selectedDivisions,
    setSelectedDivisions,
    loading,
    effectiveReviewRows,
    manualHariEfektif,
    setManualHariEfektif,
    savingHariEfektifByKaryawanId,
    selectedKaryawanIds,
    setSelectedKaryawanIds,
    manualUpahHarian,
    setManualUpahHarian,
    canEditSalary,
    submitting,
    handleShowData,
    handleHariEfektifBlur,
    handleConfirmAndContinue,
    company,
    onCompanyChange,
  } = props;

  const [availableDivisions, setAvailableDivisions] = React.useState<string[]>([]);
  const [loadingDivisions, setLoadingDivisions] = React.useState(false);

  React.useEffect(() => {
    async function fetchDivisions() {
      try {
        setLoadingDivisions(true);
        const data = await employeeAPI.getDivisiList("nonstaff", company);
        setAvailableDivisions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Gagal mengambil daftar divisi:", err);
      } finally {
        setLoadingDivisions(false);
      }
    }
    fetchDivisions();
  }, [company]);

  const paidCount = React.useMemo(
    () =>
      effectiveReviewRows.filter(
        (r) => (r.statusPembayaran || "").toLowerCase() === "dibayar"
      ).length,
    [effectiveReviewRows]
  );

  return (
    <>
      <BentoGrid>
        <BentoTile span={4} title="Fase 1: Review & Konfirmasi">
          <div className="hrd-form cols1">
            <div className="hrd-field">
              <label>Perusahaan</label>
              <CompanySwitcher
                value={company}
                onChange={onCompanyChange}
                className="w-full"
                allowAll={false}
                placeholderLabel="-- Pilih Perusahaan --"
              />
              {!company && (
                <span className="hrd-hint">Pilih perusahaan terlebih dahulu</span>
              )}
            </div>

            <div className="hrd-field">
              <label>Dari tanggal</label>
              <Input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>

            <div className="hrd-field">
              <label>Sampai tanggal</label>
              <Input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>

            <div className="pt-1">
              <button
                type="button"
                className="hrd-btn primary w-full justify-center"
                onClick={handleShowData}
                disabled={loading || !company}
              >
                {loading ? "Memuat..." : "Tampilkan Data"}
              </button>
            </div>

            <div className="hrd-field">
              <label>Filter divisi</label>
              <div className="hrd-filter-box space-y-2">
                {loadingDivisions ? (
                  <p className="text-[14px] text-[var(--ink2)]">
                    Memuat daftar divisi...
                  </p>
                ) : availableDivisions.length === 0 ? (
                  <p className="text-[14px] text-[var(--ink2)]">
                    Tidak ada daftar divisi non-staff.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {availableDivisions.map((div) => (
                      <label key={div} className="hrd-check">
                        <Checkbox
                          checked={selectedDivisions.includes(div)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedDivisions((prev) => [...prev, div]);
                            } else {
                              setSelectedDivisions((prev) =>
                                prev.filter((item) => item !== div)
                              );
                            }
                          }}
                        />
                        <span>{div}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <span className="hrd-hint">Kosongkan untuk semua divisi</span>
            </div>
          </div>
        </BentoTile>

        <BentoTile
          span={8}
          title="Daftar karyawan & absensi"
          topRight={
            effectiveReviewRows.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {selectedKaryawanIds.length > 0 && (
                  <Tag>
                    {selectedKaryawanIds.length} / {effectiveReviewRows.length}{" "}
                    terpilih
                  </Tag>
                )}
                <button
                  type="button"
                  className="hrd-btn sm"
                  onClick={() => {
                    setSelectedKaryawanIds(
                      effectiveReviewRows.map((r) => r.karyawanId)
                    );
                  }}
                >
                  Pilih Semua ({effectiveReviewRows.length})
                </button>
                {selectedKaryawanIds.length > 0 && (
                  <button
                    type="button"
                    className="hrd-btn sm danger"
                    onClick={() => {
                      setSelectedKaryawanIds([]);
                    }}
                  >
                    Reset Pilihan
                  </button>
                )}
              </div>
            ) : undefined
          }
        >
          {paidCount > 0 && (
            <div className="mb-4 border-l-2 border-l-[var(--ok)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
              <strong className="font-medium">Info Gaji Dibayar:</strong> Terdapat{" "}
              <strong className="font-medium">{paidCount}</strong> karyawan yang
              gajinya sudah berstatus{" "}
              <strong className="font-medium">&quot;Sudah Dibayar&quot;</strong>{" "}
              untuk periode ini. Karyawan tersebut diberi label di tabel dan
              tidak akan ditarik ke Fase 2 (Input Bonus &amp; Potongan).
            </div>
          )}

          <p className="mb-3 text-[14px] text-[var(--ink2)]">
            Centang checkbox jika hanya ingin memproses karyawan tertentu.
            Kosongkan untuk memproses semua karyawan.
          </p>

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th className="w-[88px]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={
                          effectiveReviewRows.length > 0 &&
                          selectedKaryawanIds.length ===
                            effectiveReviewRows.length
                            ? true
                            : selectedKaryawanIds.length > 0
                            ? "indeterminate"
                            : false
                        }
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedKaryawanIds(
                              effectiveReviewRows.map((r) => r.karyawanId)
                            );
                          } else {
                            setSelectedKaryawanIds([]);
                          }
                        }}
                        title="Pilih semua / hapus pilihan"
                      />
                      <span>Pilih</span>
                    </label>
                  </th>
                  <th>Nama</th>
                  <th>Divisi</th>
                  <th>Lokasi Kerja</th>
                  <th className="right tabular-nums">Hadir</th>
                  <th className="right tabular-nums">1/2 Hari</th>
                  <th className="right tabular-nums">Lembur</th>
                  <th className="right tabular-nums">Hari Efektif</th>
                  <th className="right tabular-nums">Upah Harian</th>
                  <th className="right tabular-nums">Estimasi Pokok</th>
                </tr>
              </thead>
              <tbody>
                {effectiveReviewRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-[var(--ink2)]">
                      Belum ada data review. Pilih perusahaan dan klik Tampilkan Data.
                    </td>
                  </tr>
                ) : (
                  effectiveReviewRows.map((row) => {
                    const value =
                      manualHariEfektif[row.karyawanId] ?? row.hariEfektif;
                    const gajiPokok = Math.round(value * row.upahHarian);
                    return (
                      <tr key={row.karyawanId}>
                        <td>
                          <Checkbox
                            checked={selectedKaryawanIds.includes(
                              row.karyawanId
                            )}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedKaryawanIds((prev) => [
                                  ...prev,
                                  row.karyawanId,
                                ]);
                              } else {
                                setSelectedKaryawanIds((prev) =>
                                  prev.filter((id) => id !== row.karyawanId)
                                );
                              }
                            }}
                          />
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[var(--ink)]">
                              {row.nama}
                            </span>
                            <CompanyBadge lokasi={row.lokasiDefault} />
                            {(row.statusPembayaran || "").toLowerCase() ===
                              "dibayar" && (
                              <Tag className="border-[var(--ok)] text-[var(--ok)]">
                                Sudah Dibayar
                              </Tag>
                            )}
                          </div>
                        </td>
                        <td>{row.divisi}</td>
                        <td className="text-[var(--ink2)]">
                          {formatLokasiBreakdown(row.lokasiBreakdown)}
                        </td>
                        <td className="right tabular-nums">{row.hariHadir}</td>
                        <td className="right tabular-nums">{row.setengahHari}</td>
                        <td className="right tabular-nums">{row.lembur}</td>
                        <td className="right tabular-nums">
                          {canEditSalary ? (
                            <div className="inline-flex flex-col items-end">
                              <Input
                                type="number"
                                min={0}
                                step="0.5"
                                value={value}
                                onWheel={(e) => e.currentTarget.blur()}
                                disabled={Boolean(
                                  savingHariEfektifByKaryawanId[row.karyawanId]
                                )}
                                onChange={(event) =>
                                  setManualHariEfektif((prev) => ({
                                    ...prev,
                                    [row.karyawanId]: toNumber(
                                      event.target.value
                                    ),
                                  }))
                                }
                                onBlur={() => {
                                  void handleHariEfektifBlur(row);
                                }}
                                className="h-[42px] w-24 text-right tabular-nums"
                              />
                              {savingHariEfektifByKaryawanId[row.karyawanId] ? (
                                <span className="mt-1 text-[14px] text-[var(--ink2)]">
                                  Menyimpan...
                                </span>
                              ) : null}
                            </div>
                          ) : (
                            <span>{value}</span>
                          )}
                        </td>
                        <td className="right tabular-nums">
                          {canEditSalary ? (
                            <Input
                              type="number"
                              min={0}
                              value={row.upahHarian}
                              onWheel={(e) => e.currentTarget.blur()}
                              onChange={(event) =>
                                setManualUpahHarian((prev) => ({
                                  ...prev,
                                  [row.karyawanId]: toNumber(
                                    event.target.value
                                  ),
                                }))
                              }
                              className="h-[42px] w-28 text-right tabular-nums"
                            />
                          ) : (
                            formatCurrency(row.upahHarian)
                          )}
                        </td>
                        <td className="right tabular-nums font-medium text-[var(--ink)]">
                          {formatCurrency(gajiPokok)}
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
        {canEditSalary ? (
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleConfirmAndContinue}
            disabled={submitting || effectiveReviewRows.length === 0}
          >
            {submitting
              ? "Memproses Draft & Menyimpan..."
              : "Konfirmasi & Lanjut"}
          </button>
        ) : (
          <span className="text-[14px] text-[var(--ink2)]">
            Preview selesai. Untuk lanjut input bonus/potongan gunakan akun{" "}
            <strong className="font-medium text-[var(--ink)]">AKUNTANSI</strong>.
          </span>
        )}
      </StickyActionBar>
    </>
  );
}
