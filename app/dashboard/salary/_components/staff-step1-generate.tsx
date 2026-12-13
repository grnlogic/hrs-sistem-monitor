"use client";

import * as React from "react";
import { Input } from "@/components/ui/form/input";
import { Checkbox } from "@/components/ui/form/checkbox";
import {
  BentoGrid,
  BentoTile,
  StickyActionBar,
  Tag,
} from "@/components/ui/hrd";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import type { CompanyFilter } from "@/lib/api/core";
import { employeeAPI } from "@/lib/api/karyawan";
import { cn, formatCurrency } from "@/lib/utils";
import { getMaxOneMonthEndDate, parseDateOnlyUtc } from "@/lib/staff-salary-utils";
import {
  type PageType,
  type WorkflowStatus,
  type EmployeeRow,
  type AttendanceSummary,
  type EstimatedRow,
  toNumber,
} from "./salary-stepper-shared";

type StaffStep1Props = {
  pageType: PageType;
  staffStartDate: string;
  setStaffStartDate: (v: string) => void;
  staffEndDate: string;
  setStaffEndDate: (v: string) => void;
  nonStaffStartDate: string;
  setNonStaffStartDate: (v: string) => void;
  nonStaffEndDate: string;
  setNonStaffEndDate: (v: string) => void;
  loading: boolean;
  estimatedRows: EstimatedRow[];
  employees: EmployeeRow[];
  attendanceFor: (karyawanId: string) => AttendanceSummary;
  setAttendanceOverrides: React.Dispatch<
    React.SetStateAction<Record<string, AttendanceSummary>>
  >;
  workflowStatus: WorkflowStatus;
  canGenerate: boolean;
  submitting: boolean;
  handleGenerate: (selectedDivisions?: string[], targetKaryawanIds?: string[]) => void;
  company: CompanyFilter;
  onCompanyChange: (value: CompanyFilter) => void;
  hasGeneratedRows?: boolean;
  onGoToStep2?: () => void;
  selectedKaryawanIds: string[];
  setSelectedKaryawanIds: React.Dispatch<React.SetStateAction<string[]>>;
};

export function StaffStep1Generate(props: StaffStep1Props) {
  const {
    pageType,
    staffStartDate,
    setStaffStartDate,
    staffEndDate,
    setStaffEndDate,
    nonStaffStartDate,
    setNonStaffStartDate,
    nonStaffEndDate,
    setNonStaffEndDate,
    loading,
    estimatedRows,
    employees,
    attendanceFor,
    setAttendanceOverrides,
    workflowStatus,
    canGenerate,
    submitting,
    handleGenerate,
    company,
    onCompanyChange,
    hasGeneratedRows = false,
    onGoToStep2,
    selectedKaryawanIds,
    setSelectedKaryawanIds,
  } = props;

  const staffRangeError = React.useMemo(() => {
    if (pageType !== "staff") return "";
    if (!staffStartDate || !staffEndDate) {
      return "Tanggal mulai dan tanggal akhir wajib diisi.";
    }
    const start = parseDateOnlyUtc(staffStartDate);
    const end = parseDateOnlyUtc(staffEndDate);
    if (!start || !end) {
      return "Format tanggal periode tidak valid.";
    }
    if (end.getTime() < start.getTime()) {
      return "Tanggal akhir tidak boleh lebih kecil dari tanggal mulai.";
    }
    const maxEnd = getMaxOneMonthEndDate(start);
    if (end.getTime() > maxEnd.getTime()) {
      return "Rentang periode Staff maksimal 1 bulan.";
    }
    return "";
  }, [pageType, staffStartDate, staffEndDate]);

  const [availableDivisions, setAvailableDivisions] = React.useState<string[]>([]);
  const [selectedDivisions, setSelectedDivisions] = React.useState<string[]>([]);
  const [loadingDivisions, setLoadingDivisions] = React.useState(false);

  React.useEffect(() => {
    async function fetchDivisions() {
      try {
        setLoadingDivisions(true);
        const data = await employeeAPI.getDivisiList(pageType, company);
        setAvailableDivisions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Gagal mengambil daftar divisi:", err);
      } finally {
        setLoadingDivisions(false);
      }
    }
    fetchDivisions();
  }, [pageType, company]);

  const filteredRows = React.useMemo(() => {
    if (selectedDivisions.length === 0) return estimatedRows;
    return estimatedRows.filter((row) => selectedDivisions.includes(row.divisi || ""));
  }, [estimatedRows, selectedDivisions]);

  const paidCount = React.useMemo(
    () =>
      filteredRows.filter(
        (r) => (r.statusPembayaran || "").toLowerCase() === "dibayar"
      ).length,
    [filteredRows]
  );

  return (
    <>
      <BentoGrid>
        <BentoTile span={4} title="Fase 1: Generate">
          <div className="hrd-form cols1">
            <div className="hrd-field">
              <label>Perusahaan</label>
              <CompanySwitcher
                value={company}
                onChange={onCompanyChange}
                className="w-full"
              />
            </div>

            {pageType === "staff" ? (
              <>
                <div className="hrd-field">
                  <label>Dari tanggal</label>
                  <Input
                    type="date"
                    value={staffStartDate}
                    onChange={(e) => setStaffStartDate(e.target.value)}
                    className={cn(staffRangeError && "border-[var(--danger)]")}
                  />
                </div>
                <div className="hrd-field">
                  <label>Sampai tanggal</label>
                  <Input
                    type="date"
                    value={staffEndDate}
                    onChange={(e) => setStaffEndDate(e.target.value)}
                    className={cn(staffRangeError && "border-[var(--danger)]")}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="hrd-field">
                  <label>Dari tanggal</label>
                  <Input
                    type="date"
                    value={nonStaffStartDate}
                    onChange={(e) => setNonStaffStartDate(e.target.value)}
                  />
                </div>
                <div className="hrd-field">
                  <label>Sampai tanggal</label>
                  <Input
                    type="date"
                    value={nonStaffEndDate}
                    onChange={(e) => setNonStaffEndDate(e.target.value)}
                  />
                </div>
              </>
            )}

            {pageType === "staff" && staffRangeError && (
              <p className="text-[14px] text-[var(--danger)]" role="alert">
                {staffRangeError}
              </p>
            )}

            <div className="hrd-field">
              <label>Filter divisi</label>
              <div className="hrd-filter-box space-y-2">
                {loadingDivisions ? (
                  <p className="text-[14px] text-[var(--ink2)]">
                    Memuat daftar divisi...
                  </p>
                ) : availableDivisions.length === 0 ? (
                  <p className="text-[14px] text-[var(--ink2)]">
                    Tidak ada daftar divisi untuk kategori ini.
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
          title="Pilih karyawan"
          topRight={
            pageType === "staff" && filteredRows.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {selectedKaryawanIds.length > 0 && (
                  <Tag>
                    {selectedKaryawanIds.length} / {filteredRows.length} terpilih
                  </Tag>
                )}
                <button
                  type="button"
                  className="hrd-btn sm"
                  onClick={() => {
                    setSelectedKaryawanIds(
                      filteredRows.map((r) => r.karyawanId)
                    );
                  }}
                >
                  Pilih Semua ({filteredRows.length})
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
          {pageType === "staff" && paidCount > 0 && (
            <div className="mb-4 border-l-2 border-l-[var(--ok)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
              <strong className="font-medium">Info Gaji Dibayar:</strong> Terdapat{" "}
              <strong className="font-medium">{paidCount}</strong> karyawan yang
              gajinya sudah berstatus{" "}
              <strong className="font-medium">&quot;Sudah Dibayar&quot;</strong>{" "}
              untuk periode ini. Karyawan tersebut tidak akan diubah saat generate
              ulang.
            </div>
          )}

          {pageType === "staff" && (
            <p className="mb-3 text-[14px] text-[var(--ink2)]">
              Centang checkbox jika hanya ingin memproses karyawan tertentu.
              Kosongkan untuk memproses semua karyawan.
            </p>
          )}

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  {pageType === "staff" && (
                    <th className="w-[88px]">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={
                            filteredRows.length > 0 &&
                            selectedKaryawanIds.length === filteredRows.length
                              ? true
                              : selectedKaryawanIds.length > 0
                              ? "indeterminate"
                              : false
                          }
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedKaryawanIds(
                                filteredRows.map((r) => r.karyawanId)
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
                  )}
                  <th>Nama</th>
                  <th>Divisi</th>
                  {pageType === "staff" ? (
                    <>
                      <th>Status</th>
                      <th className="right tabular-nums">Gaji Pokok</th>
                    </>
                  ) : (
                    <>
                      <th className="right tabular-nums">Upah Harian</th>
                      <th className="right tabular-nums">Hari Hadir</th>
                      <th className="right tabular-nums">Setengah Hari</th>
                      <th className="right tabular-nums">Lembur</th>
                      <th className="right tabular-nums">Estimasi Gaji</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td
                      colSpan={pageType === "staff" ? 5 : 7}
                      className="text-[var(--ink2)]"
                    >
                      Memuat data...
                    </td>
                  </tr>
                )}
                {!loading && filteredRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={pageType === "staff" ? 5 : 7}
                      className="text-[var(--ink2)]"
                    >
                      Tidak ada data karyawan.
                    </td>
                  </tr>
                )}
                {!loading &&
                  filteredRows.map((row) => {
                    if (pageType === "staff") {
                      const isPaid =
                        (row.statusPembayaran || "").toLowerCase() === "dibayar";
                      const isAlreadyInPhase2 =
                        Boolean(row.isGenerated) && !isPaid;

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
                              {row.lokasiKerja && <Tag>{row.lokasiKerja}</Tag>}
                              {isPaid ? (
                                <Tag className="border-[var(--ok)] text-[var(--ok)]">
                                  Sudah Dibayar
                                </Tag>
                              ) : isAlreadyInPhase2 ? (
                                <Tag className="border-[var(--accent)] text-[var(--accent)]">
                                  Sudah di Fase 2
                                </Tag>
                              ) : null}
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
                          <td>
                            {"statusKaryawan" in row ? row.statusKaryawan : "-"}
                          </td>
                          <td className="right tabular-nums">
                            {formatCurrency(row.gajiPokok)}
                          </td>
                        </tr>
                      );
                    }

                    const employee = employees.find(
                      (item) => item.id === row.karyawanId
                    );
                    const summary = attendanceFor(row.karyawanId);
                    const canEdit = workflowStatus === "DRAFT";

                    return (
                      <tr key={row.karyawanId}>
                        <td className="font-medium text-[var(--ink)]">
                          {row.nama}
                        </td>
                        <td>{row.divisi}</td>
                        <td className="right tabular-nums">
                          {formatCurrency(toNumber(employee?.gajiPerHari))}
                        </td>
                        <td className="right tabular-nums">
                          <Input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            className="h-[42px] w-20 text-right tabular-nums"
                            value={summary.hadir}
                            onChange={(e) =>
                              setAttendanceOverrides((prev) => ({
                                ...prev,
                                [row.karyawanId]: {
                                  ...summary,
                                  hadir: toNumber(e.target.value),
                                },
                              }))
                            }
                          />
                        </td>
                        <td className="right tabular-nums">
                          <Input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            className="h-[42px] w-20 text-right tabular-nums"
                            value={summary.setengahHari}
                            onChange={(e) =>
                              setAttendanceOverrides((prev) => ({
                                ...prev,
                                [row.karyawanId]: {
                                  ...summary,
                                  setengahHari: toNumber(e.target.value),
                                },
                              }))
                            }
                          />
                        </td>
                        <td className="right tabular-nums">
                          <Input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            className="h-[42px] w-20 text-right tabular-nums"
                            value={summary.lembur}
                            onChange={(e) =>
                              setAttendanceOverrides((prev) => ({
                                ...prev,
                                [row.karyawanId]: {
                                  ...summary,
                                  lembur: toNumber(e.target.value),
                                },
                              }))
                            }
                          />
                        </td>
                        <td className="right tabular-nums">
                          {formatCurrency(toNumber(row.gajiPokok))}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </BentoTile>
      </BentoGrid>

      <StickyActionBar>
        {hasGeneratedRows && onGoToStep2 && (
          <button
            type="button"
            className="hrd-btn"
            onClick={onGoToStep2}
          >
            Buka Fase 2
          </button>
        )}
        <button
          type="button"
          className="hrd-btn primary"
          onClick={() =>
            handleGenerate(selectedDivisions, selectedKaryawanIds)
          }
          disabled={!canGenerate || submitting || Boolean(staffRangeError)}
        >
          {submitting
            ? "Memproses..."
            : selectedKaryawanIds.length > 0
            ? `Generate gaji (${selectedKaryawanIds.length} terpilih)`
            : "Generate gaji (semua)"}
        </button>
      </StickyActionBar>
    </>
  );
}
