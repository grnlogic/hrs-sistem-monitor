"use client";

import * as React from "react";
import { Input } from "@/components/ui/form/input";
import { Button } from "@/components/ui/form/button";
import { Tag } from "@/components/ui/hrd";
import { CreatableCombobox } from "@/components/ui/form/creatable-combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay/dialog";
import { formatCurrency } from "@/lib/utils";
import { calcGajiBersih } from "@/lib/salary-utils";
import { useMasterGajiItems } from "./master-gaji-items";
import { NonStaffMasterDataFixDialog } from "./nonstaff-master-datafix-dialog";
import {
  type PageType,
  type SalaryRow,
  type AttendanceSummary,
  type CalculatedRow,
  type SalaryInputState,
  buildDefaultInputState,
  toNumber,
} from "./salary-stepper-shared";

type StaffInputDialogProps = {
  pageType: PageType;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  selectedSalary: SalaryRow | undefined;
  periodLabel: string;
  inputsBySalaryId: Record<string, SalaryInputState>;
  loadingDetail?: boolean;
  masterItemsVersion?: number;
  attendanceFor: (karyawanId: string) => AttendanceSummary;
  calculatedRow: (row: SalaryRow) => CalculatedRow;
  phase2ReadOnly: boolean;
  canPhase2Action: boolean;
  submitting: boolean;
  saveInputSalary: (salaryId: string, finalState: SalaryInputState) => void;
};

function emptyStaffInputState(): SalaryInputState {
  return {
    bonusItems: [],
    potonganItems: [],
    bonusPKB: null,
    sisaPiutang: null,
  };
}

function cloneInputState(
  state: SalaryInputState | undefined,
  pageType: PageType
): SalaryInputState {
  const source =
    state ||
    (pageType === "staff" ? emptyStaffInputState() : buildDefaultInputState());
  return {
    bonusItems: source.bonusItems.map((item) => ({ ...item })),
    potonganItems: source.potonganItems.map((item) => ({ ...item })),
    bonusPKB: source.bonusPKB ?? null,
    sisaPiutang: source.sisaPiutang ?? null,
  };
}

export function StaffInputDialog(props: StaffInputDialogProps) {
  const {
    pageType,
    dialogOpen,
    setDialogOpen,
    selectedSalary,
    periodLabel,
    inputsBySalaryId,
    loadingDetail = false,
    masterItemsVersion = 0,
    attendanceFor,
    calculatedRow,
    phase2ReadOnly,
    canPhase2Action,
    submitting,
    saveInputSalary,
  } = props;

  const { bonusOptions, potonganOptions, load, refresh, ensureItemSaved } = useMasterGajiItems();
  const [dataFixOpen, setDataFixOpen] = React.useState(false);

  const [draftState, setDraftState] = React.useState<SalaryInputState>(() =>
    pageType === "staff" ? emptyStaffInputState() : buildDefaultInputState()
  );

  const sourceState = selectedSalary ? inputsBySalaryId[selectedSalary.id] : undefined;

  // Inisialisasi draft lokal hanya saat dialog dibuka / berpindah karyawan / detail API selesai dimuat.
  // Selama dialog terbuka, semua edit hanya mengubah draftState agar "Batal" tidak mencemari state parent.
  const syncedKeyRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!dialogOpen || !selectedSalary) {
      syncedKeyRef.current = "";
      return;
    }
    const nextKey = `${selectedSalary.id}:${loadingDetail ? "loading" : "ready"}:${sourceState ? "has" : "none"}`;
    if (!loadingDetail && syncedKeyRef.current !== nextKey) {
      setDraftState(cloneInputState(sourceState, pageType));
      syncedKeyRef.current = nextKey;
    }
  }, [dialogOpen, selectedSalary, loadingDetail, sourceState, pageType]);

  React.useEffect(() => {
    if (dialogOpen) {
      void load();
    }
  }, [dialogOpen, load, masterItemsVersion]);

  const updateDraftItem = (
    kind: "bonusItems" | "potonganItems",
    index: number,
    key: "judul" | "nominal",
    value: string
  ) => {
    setDraftState((prev) => {
      const list = [...prev[kind]];
      const current = list[index];
      if (!current) return prev;
      list[index] =
        key === "judul"
          ? { ...current, judul: value }
          : { ...current, nominal: Math.max(0, toNumber(value)) };
      return { ...prev, [kind]: list };
    });
  };

  const selectDraftOption = (
    kind: "bonusItems" | "potonganItems",
    index: number,
    option: { label: string; nominalDefault?: number | null }
  ) => {
    setDraftState((prev) => {
      const list = [...prev[kind]];
      const current = list[index];
      if (!current) return prev;
      list[index] = {
        ...current,
        judul: option.label,
        nominal:
          option.nominalDefault != null
            ? Math.max(0, Number(option.nominalDefault))
            : current.nominal,
      };
      return { ...prev, [kind]: list };
    });
  };

  const addDraftItem = (kind: "bonusItems" | "potonganItems") => {
    setDraftState((prev) => ({
      ...prev,
      [kind]: [...prev[kind], { judul: "", nominal: 0 }],
    }));
  };

  const deleteDraftItem = (
    kind: "bonusItems" | "potonganItems",
    index: number
  ) => {
    setDraftState((prev) => ({
      ...prev,
      [kind]: prev[kind].filter((_, i) => i !== index),
    }));
  };

  const handleResetBonus = () => {
    setDraftState((prev) => ({
      ...prev,
      bonusItems: [],
    }));
  };

  const handleSave = () => {
    if (!selectedSalary) return;
    const persist = [
      ...draftState.bonusItems.map((item) => ensureItemSaved("BONUS", item.judul)),
      ...draftState.potonganItems.map((item) => ensureItemSaved("POTONGAN", item.judul)),
    ];
    void Promise.all(persist).finally(() =>
      saveInputSalary(selectedSalary.id, cloneInputState(draftState, pageType))
    );
  };

  const previewCalc = React.useMemo(() => {
    if (!selectedSalary) {
      return {
        gajiPokok: 0,
        totalBonus: 0,
        totalPotongan: 0,
        gajiBersih: 0,
        gajiBersihSebelumBulat: 0,
      };
    }
    const base = calculatedRow(selectedSalary);
    const totalBonus = draftState.bonusItems.reduce(
      (sum, item) => sum + toNumber(item.nominal),
      0
    );
    const totalPotongan = draftState.potonganItems.reduce(
      (sum, item) => sum + toNumber(item.nominal),
      0
    );
    const totalTunjangan = base.tunjanganItems.reduce(
      (sum, item) => sum + toNumber(item.nominal),
      0
    );
    const { gajiBersih, gajiBersihSebelumBulat } = calcGajiBersih(
      base.gajiPokok + totalTunjangan + totalBonus,
      totalPotongan
    );
    return {
      gajiPokok: base.gajiPokok,
      totalTunjangan,
      totalBonus,
      totalPotongan,
      gajiBersih,
      gajiBersihSebelumBulat,
    };
  }, [selectedSalary, calculatedRow, draftState]);

  const baseSnapshot = React.useMemo(
    () => (selectedSalary ? calculatedRow(selectedSalary) : null),
    [selectedSalary, calculatedRow]
  );

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="flex flex-col gap-0 p-0 w-[min(1160px,calc(100vw-2rem))] max-w-none max-h-[92vh] overflow-hidden">
          <DialogHeader className="shrink-0 border-b border-[var(--line)] bg-[var(--surface)] px-6 py-4 pr-12">
            <DialogTitle className="flex flex-wrap items-center gap-2 text-[17px]">
              <span>{selectedSalary?.nama}</span>
              <span className="text-[var(--ink2)]">·</span>
              <span>{selectedSalary?.divisi}</span>
              {pageType === "staff" &&
                !String(selectedSalary?.divisi || "")
                  .toLowerCase()
                  .includes("staff") && (
                  <Tag className="border-[var(--warn)] text-[var(--warn)]">
                    Non-Staff (Bulanan)
                  </Tag>
                )}
              <span className="text-[14px] font-normal text-[var(--ink2)]">
                · {periodLabel}
              </span>
            </DialogTitle>
            <DialogDescription>
              Pilih komponen dari Data Fix atau ketik nama komponen baru. Perubahan tersimpan saat menekan Simpan.
            </DialogDescription>
          </DialogHeader>

          {selectedSalary && (
            <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg)] p-5 space-y-4">
              {pageType === "nonstaff" && baseSnapshot ? (
                <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                  <div className="border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2">
                    <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--ink2)]">
                      Ringkasan Kehadiran &amp; Gaji Pokok
                    </p>
                  </div>
                  <div className="grid grid-cols-2 divide-y divide-[var(--line)] sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0 lg:divide-x tabular-nums">
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Hari Hadir</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {attendanceFor(selectedSalary.karyawanId).hadir}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Setengah Hari</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {attendanceFor(selectedSalary.karyawanId).setengahHari}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Lembur</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {attendanceFor(selectedSalary.karyawanId).lembur}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Hari Efektif</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {baseSnapshot.hariEfektif ?? 0}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Upah Harian</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {formatCurrency(baseSnapshot.upahHarian || 0)}
                      </p>
                    </div>
                    <div className="px-4 py-2.5 bg-[var(--sunken)]/50">
                      <p className="text-[12px] text-[var(--ink2)]">Gaji Pokok</p>
                      <p className="mt-0.5 text-[15px] font-bold text-[var(--ink)]">
                        {formatCurrency(previewCalc.gajiPokok)}
                      </p>
                    </div>
                  </div>
                </section>
              ) : (
                <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                  <div className="border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2">
                    <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--ink2)]">
                      Ringkasan Gaji Staff
                    </p>
                  </div>
                  <div className="grid grid-cols-2 divide-y divide-[var(--line)] lg:grid-cols-4 lg:divide-y-0 lg:divide-x tabular-nums">
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Gaji Pokok</p>
                      <p className="mt-0.5 text-[15px] font-bold text-[var(--ink)]">
                        {formatCurrency(previewCalc.gajiPokok)}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Tunjangan Tetap</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {formatCurrency(previewCalc.totalTunjangan || 0)}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Lokasi</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {selectedSalary.lokasiKerja || "-"}
                      </p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[12px] text-[var(--ink2)]">Status Pembayaran</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                        {selectedSalary.statusPembayaran || "Belum Dibayar"}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* Area Kerja Utama: 2 Kolom Horizontal */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
                {/* Kolom Kiri: Input Bonus & Potongan */}
                <div className="space-y-4 lg:col-span-7">
                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--accent)] text-[11px] font-bold text-[var(--on-accent)]">
                          1
                        </span>
                        <p className="text-[14px] font-semibold text-[var(--ink)]">
                          Bonus
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={phase2ReadOnly}
                          onClick={() => setDataFixOpen(true)}
                        >
                          Setting Data Fix
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={phase2ReadOnly || draftState.bonusItems.length === 0}
                          onClick={handleResetBonus}
                        >
                          Reset Bonus
                        </Button>
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="hrd-tbl">
                        <table>
                          <thead>
                            <tr>
                              <th>Komponen</th>
                              <th className="w-[170px]">Nominal</th>
                              <th className="w-[90px]">Hapus</th>
                            </tr>
                          </thead>
                          <tbody>
                            {draftState.bonusItems.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="text-[var(--ink2)]">
                                  Belum ada komponen bonus. Klik &quot;+ Tambah Bonus&quot; untuk menambahkan.
                                </td>
                              </tr>
                            ) : (
                              draftState.bonusItems.map((item, index) => (
                                <tr key={`bonus-${selectedSalary.id}-${index}`}>
                                  <td>
                                    <CreatableCombobox
                                      options={bonusOptions}
                                      value={item.judul}
                                      disabled={phase2ReadOnly || loadingDetail}
                                      placeholder="Pilih atau ketik nama bonus..."
                                      onSelectOption={(opt) =>
                                        selectDraftOption("bonusItems", index, opt)
                                      }
                                      onChange={(judul) =>
                                        updateDraftItem("bonusItems", index, "judul", judul)
                                      }
                                    />
                                  </td>
                                  <td>
                                    <Input
                                      disabled={phase2ReadOnly || loadingDetail}
                                      type="text"
                                      inputMode="numeric"
                                      placeholder="0"
                                      value={item.nominal === 0 ? "" : String(item.nominal)}
                                      onChange={(e) =>
                                        updateDraftItem(
                                          "bonusItems",
                                          index,
                                          "nominal",
                                          e.target.value.replace(/[^0-9]/g, "")
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="hrd-btn sm danger"
                                      disabled={phase2ReadOnly || loadingDetail}
                                      onClick={() => deleteDraftItem("bonusItems", index)}
                                    >
                                      Hapus
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      <div className="border-t border-[var(--line)] pt-3">
                        <button
                          type="button"
                          className="hrd-btn sm"
                          disabled={phase2ReadOnly || loadingDetail}
                          onClick={() => addDraftItem("bonusItems")}
                        >
                          + Tambah Bonus
                        </button>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--accent)] text-[11px] font-bold text-[var(--on-accent)]">
                          2
                        </span>
                        <p className="text-[14px] font-semibold text-[var(--ink)]">
                          Potongan
                        </p>
                      </div>
                      <span className="text-[12px] text-[var(--ink2)] tabular-nums">
                        Total: {formatCurrency(previewCalc.totalPotongan)}
                      </span>
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="hrd-tbl">
                        <table>
                          <thead>
                            <tr>
                              <th>Komponen</th>
                              <th className="w-[170px]">Nominal</th>
                              <th className="w-[90px]">Hapus</th>
                            </tr>
                          </thead>
                          <tbody>
                            {draftState.potonganItems.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="text-[var(--ink2)]">
                                  Belum ada komponen potongan. Klik &quot;+ Tambah Potongan&quot; untuk menambahkan.
                                </td>
                              </tr>
                            ) : (
                              draftState.potonganItems.map((item, index) => (
                                <tr key={`potongan-${selectedSalary.id}-${index}`}>
                                  <td>
                                    <CreatableCombobox
                                      options={potonganOptions}
                                      value={item.judul}
                                      disabled={phase2ReadOnly || loadingDetail}
                                      placeholder="Pilih atau ketik nama potongan..."
                                      onSelectOption={(opt) =>
                                        selectDraftOption("potonganItems", index, opt)
                                      }
                                      onChange={(judul) =>
                                        updateDraftItem("potonganItems", index, "judul", judul)
                                      }
                                    />
                                  </td>
                                  <td>
                                    <Input
                                      disabled={phase2ReadOnly || loadingDetail}
                                      type="text"
                                      inputMode="numeric"
                                      placeholder="0"
                                      value={item.nominal === 0 ? "" : String(item.nominal)}
                                      onChange={(e) =>
                                        updateDraftItem(
                                          "potonganItems",
                                          index,
                                          "nominal",
                                          e.target.value.replace(/[^0-9]/g, "")
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="hrd-btn sm danger"
                                      disabled={phase2ReadOnly || loadingDetail}
                                      onClick={() => deleteDraftItem("potonganItems", index)}
                                    >
                                      Hapus
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      <div className="border-t border-[var(--line)] pt-3">
                        <button
                          type="button"
                          className="hrd-btn sm"
                          disabled={phase2ReadOnly || loadingDetail}
                          onClick={() => addDraftItem("potonganItems")}
                        >
                          + Tambah Potongan
                        </button>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Kolom Kanan: Sisa Piutang & Preview Slip */}
                <div className="space-y-4 lg:col-span-5">
                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                    <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2.5">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--accent)] text-[11px] font-bold text-[var(--on-accent)]">
                        3
                      </span>
                      <p className="text-[14px] font-semibold text-[var(--ink)]">
                        Sisa Piutang (Informasional)
                      </p>
                    </div>
                    <div className="p-4 space-y-2">
                      <Input
                        disabled={phase2ReadOnly || loadingDetail}
                        type="number"
                        min={0}
                        placeholder="Masukkan sisa piutang (kosongkan jika tidak ada)"
                        onWheel={(e) => e.currentTarget.blur()}
                        value={
                          draftState.sisaPiutang === undefined ||
                          draftState.sisaPiutang === null
                            ? ""
                            : draftState.sisaPiutang
                        }
                        onChange={(e) => {
                          const val = e.target.value === "" ? null : Number(e.target.value);
                          setDraftState((prev) => ({ ...prev, sisaPiutang: val }));
                        }}
                      />
                      <p className="text-[12px] text-[var(--ink2)]">
                        Catatan sisa pinjaman pada slip gaji (tidak mengurangi gaji bersih kecuali diinput ke Potongan).
                      </p>
                    </div>
                  </section>

                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden text-[14px]">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2.5">
                      <p className="font-semibold text-[var(--ink)]">
                        Preview Slip Live
                      </p>
                      <span className="text-[12px] text-[var(--ink2)]">Otomatis</span>
                    </div>
                    <div className="p-4 space-y-2 tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-[var(--ink2)]">Gaji Pokok</span>
                        <span className="font-medium text-[var(--ink)]">
                          {formatCurrency(previewCalc.gajiPokok)}
                        </span>
                      </div>
                      {(previewCalc.totalTunjangan || 0) > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[var(--ink2)]">Tunjangan Tetap</span>
                          <span className="font-medium text-[var(--ink)]">
                            + {formatCurrency(previewCalc.totalTunjangan || 0)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-[var(--ink2)]">Total Bonus</span>
                        <span className="font-medium text-[var(--ok)]">
                          + {formatCurrency(previewCalc.totalBonus)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--ink2)]">Total Potongan</span>
                        <span className="font-medium text-[var(--danger)]">
                          - {formatCurrency(previewCalc.totalPotongan)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-[var(--line)] pt-2.5 text-[15px] font-bold text-[var(--ink)]">
                        <span>Gaji Bersih</span>
                        <span>{formatCurrency(previewCalc.gajiBersih)}</span>
                      </div>
                      {draftState.sisaPiutang !== undefined &&
                        draftState.sisaPiutang !== null &&
                        draftState.sisaPiutang > 0 && (
                          <div className="flex justify-between border-t border-[var(--line)] pt-2 text-[var(--ink2)]">
                            <span>Sisa Piutang</span>
                            <span className="font-medium text-[var(--ink)]">
                              {formatCurrency(draftState.sisaPiutang)}
                            </span>
                          </div>
                        )}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-6 py-3.5 sm:items-center sm:justify-between gap-2">
            <div className="hidden sm:flex items-center gap-2 text-[14px] tabular-nums">
              <span className="text-[var(--ink2)]">Gaji Bersih Live:</span>
              <strong className="text-[15px] font-bold text-[var(--ink)]">
                {formatCurrency(previewCalc.gajiBersih)}
              </strong>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={!canPhase2Action || submitting || loadingDetail}
              >
                {submitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NonStaffMasterDataFixDialog
        isOpen={dataFixOpen}
        onClose={() => setDataFixOpen(false)}
        onDataUpdated={() => {
          void refresh();
        }}
      />
    </>
  );
}
