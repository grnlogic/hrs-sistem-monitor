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
      totalBonus,
      totalPotongan,
      gajiBersih,
      gajiBersihSebelumBulat,
    };
  }, [selectedSalary, calculatedRow, draftState]);

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 text-[17px]">
              <span>{selectedSalary?.nama}</span>
              <span className="text-[var(--ink2)]">-</span>
              <span>{selectedSalary?.divisi}</span>
              {pageType === "staff" &&
                !String(selectedSalary?.divisi || "")
                  .toLowerCase()
                  .includes("staff") && (
                  <Tag className="border-[var(--warn)] text-[var(--warn)]">
                    Non-Staff (Bulanan)
                  </Tag>
                )}
              <span className="text-[var(--ink2)]">-</span>
              <span className="text-[14px] font-normal text-[var(--ink2)]">
                {periodLabel}
              </span>
            </DialogTitle>
            <DialogDescription>
              Pilih komponen dari Data Fix atau ketik nama komponen baru. Perubahan hanya tersimpan saat menekan Simpan.
            </DialogDescription>
          </DialogHeader>

          {selectedSalary && (
            <div className="space-y-4">
              {pageType === "nonstaff" && (
                <div className="rounded-md border p-3 text-sm">
                  <p className="font-medium">Ringkasan Kehadiran</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
                    <p>
                      Hari Hadir:{" "}
                      <span className="font-semibold">
                        {attendanceFor(selectedSalary.karyawanId).hadir}
                      </span>
                    </p>
                    <p>
                      Setengah Hari:{" "}
                      <span className="font-semibold">
                        {attendanceFor(selectedSalary.karyawanId).setengahHari}
                      </span>
                    </p>
                    <p>
                      Lembur:{" "}
                      <span className="font-semibold">
                        {attendanceFor(selectedSalary.karyawanId).lembur}
                      </span>
                    </p>
                    <p>
                      Hari Efektif:{" "}
                      <span className="font-semibold">
                        {calculatedRow(selectedSalary).hariEfektif ?? 0}
                      </span>
                    </p>
                    <p>
                      Upah Harian:{" "}
                      <span className="font-semibold">
                        {formatCurrency(
                          calculatedRow(selectedSalary).upahHarian || 0
                        )}
                      </span>
                    </p>
                    <p>
                      Gaji Pokok:{" "}
                      <span className="font-semibold">
                        {formatCurrency(previewCalc.gajiPokok)}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              <div className="border border-[var(--line)] bg-[var(--sunken)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-medium text-[var(--ink)]">Bonus</p>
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
                <div className="hrd-tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Komponen</th>
                        <th>Nominal</th>
                        <th>Hapus</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftState.bonusItems.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-[var(--ink2)]">
                            Belum ada komponen bonus. Klik &quot;Tambah Bonus&quot; untuk menambahkan.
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
                <div className="mt-3">
                  <button
                    type="button"
                    className="hrd-btn sm"
                    disabled={phase2ReadOnly || loadingDetail}
                    onClick={() => addDraftItem("bonusItems")}
                  >
                    Tambah Bonus
                  </button>
                </div>
              </div>

              <div className="border border-[var(--line)] bg-[var(--sunken)] p-4">
                <p className="mb-3 text-[14px] font-medium text-[var(--ink)]">Potongan</p>
                <div className="hrd-tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Komponen</th>
                        <th>Nominal</th>
                        <th>Hapus</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftState.potonganItems.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-[var(--ink2)]">
                            Belum ada komponen potongan. Klik &quot;Tambah Potongan&quot; untuk menambahkan.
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
                <div className="mt-3">
                  <button
                    type="button"
                    className="hrd-btn sm"
                    disabled={phase2ReadOnly || loadingDetail}
                    onClick={() => addDraftItem("potonganItems")}
                  >
                    Tambah Potongan
                  </button>
                </div>
              </div>

              <div className="border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="mb-2 text-[14px] font-medium text-[var(--ink)]">
                  Sisa Piutang (Informasional)
                </p>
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
              </div>

              <div className="border border-[var(--line)] bg-[var(--sunken)] p-4 text-[14px]">
                <p className="font-medium text-[var(--ink)]">Preview Slip</p>
                <div className="mt-2 space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink2)]">Gaji Pokok</span>
                    <span>{formatCurrency(previewCalc.gajiPokok)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink2)]">Total Bonus</span>
                    <span className="text-[var(--ok)]">
                      {formatCurrency(previewCalc.totalBonus)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink2)]">Total Potongan</span>
                    <span className="text-[var(--danger)]">
                      {formatCurrency(previewCalc.totalPotongan)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--line)] pt-2 font-bold text-[var(--ink)]">
                    <span>Gaji Bersih</span>
                    <span>{formatCurrency(previewCalc.gajiBersih)}</span>
                  </div>
                  {draftState.sisaPiutang !== undefined &&
                    draftState.sisaPiutang !== null &&
                    draftState.sisaPiutang > 0 && (
                      <div className="flex justify-between border-t border-[var(--line)] pt-2 text-[var(--ink2)]">
                        <span>Sisa Piutang</span>
                        <span>{formatCurrency(draftState.sisaPiutang)}</span>
                      </div>
                    )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-[var(--line)] pt-4 sm:justify-between">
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
