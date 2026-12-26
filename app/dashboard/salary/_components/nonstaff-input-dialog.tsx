"use client";

import * as React from "react";
import { Input } from "@/components/ui/form/input";
import { Button } from "@/components/ui/form/button";
import { Checkbox } from "@/components/ui/form/checkbox";
import { CreatableCombobox } from "@/components/ui/form/creatable-combobox";
import { Tag } from "@/components/ui/hrd";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay/dialog";
import { formatCurrency } from "@/lib/utils";
import { roundUpToHundred, calcGajiBersih } from "@/lib/salary-utils";
import { useMasterGajiItems } from "./master-gaji-items";
import { NonStaffMasterDataFixDialog } from "./nonstaff-master-datafix-dialog";
import { salaryAPI } from "@/lib/api/gaji";
import {
  type SnapshotRow,
  type InputState,
  type CalculatedSnapshot,
  buildDefaultInputState,
  toNumber,
  CompanyBadge,
} from "./nonstaff-salary-shared";

type NonStaffInputDialogProps = {
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  selectedSnapshot: SnapshotRow | undefined;
  startDate: string;
  endDate: string;
  inputsBySalaryId: Record<string, InputState>;
  detailStatus?: "idle" | "loading" | "loaded" | "error";
  detailError?: string;
  onRetryLoadDetail?: () => void;
  canEditSalary: boolean;
  submitting: boolean;
  saveInputSalary: (salaryId: string, finalState: InputState) => void;
};

function formatPeriod(startDate: string, endDate: string): string {
  const format = (iso: string) => {
    const date = new Date(iso);
    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };
  return `${format(startDate)} s/d ${format(endDate)}`;
}

export function NonStaffInputDialog(props: NonStaffInputDialogProps) {
  const {
    dialogOpen,
    setDialogOpen,
    selectedSnapshot,
    startDate,
    endDate,
    inputsBySalaryId,
    detailStatus = "idle",
    detailError = "",
    onRetryLoadDetail,
    canEditSalary,
    submitting,
    saveInputSalary,
  } = props;

  const { bonusOptions, potonganOptions, load, refresh, ensureItemSaved } = useMasterGajiItems();

  // Local draft state — isolates edits so changes only persist when user clicks "Simpan Perubahan"
  const [draftState, setDraftState] = React.useState<InputState>(buildDefaultInputState());
  const [isDataFixOpen, setIsDataFixOpen] = React.useState(false);
  const syncedKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!dialogOpen || !selectedSnapshot) {
      syncedKeyRef.current = null;
      return;
    }

    const parentState = inputsBySalaryId[selectedSnapshot.gajiId];
    const isLoaded = detailStatus === "loaded" || (detailStatus === "idle" && Boolean(parentState));
    const targetKey = `${selectedSnapshot.gajiId}:${isLoaded ? "loaded" : "pending"}`;

    if (syncedKeyRef.current !== targetKey) {
      syncedKeyRef.current = targetKey;
      const sourceState = isLoaded && parentState ? parentState : buildDefaultInputState();
      const draft: InputState = JSON.parse(JSON.stringify(sourceState));
      setDraftState(draft);
    }
  }, [dialogOpen, selectedSnapshot, detailStatus, inputsBySalaryId]);

  React.useEffect(() => {
    if (dialogOpen) {
      load();
    }
  }, [dialogOpen, load]);



  const piutangInfo = draftState.piutangInfo;
  const piutangKonflik = Boolean(draftState.piutangKonflik);
  const piutangAktifCount = Number(draftState.piutangAktifCount || 0);
  const pakaiUangPribadi = draftState.pakaiUangPribadi || false;
  const bayarMingguIni = draftState.bayarMingguIni === true;
  const sisaSaldoPiutang = Number(piutangInfo?.sisaSaldo || 0);
  const nominalCicilanDefault = Number(piutangInfo?.jumlahCicilan || 0);
  const nominalOverride = draftState.nominalCicilan ?? nominalCicilanDefault;
  const nominalCicilanEfektif = Math.min(
    Math.max(0, nominalOverride),
    Math.max(0, sisaSaldoPiutang)
  );
  const liveSisaPiutang = piutangInfo
    ? Math.max(0, sisaSaldoPiutang - (bayarMingguIni ? nominalCicilanEfektif : 0))
    : (draftState.sisaPiutang ?? null);

  // Sync Pinjaman item inside draftState
  React.useEffect(() => {
    if (!selectedSnapshot || !piutangInfo) return;
    setDraftState((prev) => {
      const idx = prev.potonganItems.findIndex(
        (i) => i.judul.toLowerCase() === "pinjaman"
      );
      const present = bayarMingguIni && !pakaiUangPribadi && nominalCicilanEfektif > 0;
      let list = [...prev.potonganItems];
      if (!present) {
        if (idx >= 0) list = list.filter((_, k) => k !== idx);
      } else if (idx >= 0) {
        if (list[idx].nominal === nominalCicilanEfektif) return prev;
        list[idx] = { ...list[idx], nominal: nominalCicilanEfektif };
      } else {
        list = [...list, { judul: "Pinjaman", nominal: nominalCicilanEfektif }];
      }
      return { ...prev, potonganItems: list };
    });
  }, [selectedSnapshot, piutangInfo, bayarMingguIni, pakaiUangPribadi, nominalCicilanEfektif]);

  // Handlers for draftState
  const updateDraftItem = (
    key: "bonusItems" | "potonganItems",
    index: number,
    field: "judul" | "nominal",
    value: string
  ) => {
    setDraftState((prev) => {
      const list = [...prev[key]];
      const updated = { ...list[index] };
      if (field === "judul") {
        updated.judul = value;
      } else {
        updated.nominal = toNumber(value);
      }
      list[index] = updated;
      return { ...prev, [key]: list };
    });
  };

  const handleSelectComboboxItem = (
    key: "bonusItems" | "potonganItems",
    index: number,
    opt: { label: string; nominalDefault?: number | null }
  ) => {
    setDraftState((prev) => {
      const list = [...prev[key]];
      if (!list[index]) return prev;
      const updated = { ...list[index], judul: opt.label };
      if (
        typeof opt.nominalDefault === "number" &&
        !isNaN(opt.nominalDefault) &&
        opt.nominalDefault !== null
      ) {
        updated.nominal = opt.nominalDefault;
      }
      list[index] = updated;
      return { ...prev, [key]: list };
    });
  };

  const addDraftItem = (key: "bonusItems" | "potonganItems") => {
    setDraftState((prev) => ({
      ...prev,
      [key]: [...prev[key], { judul: "", nominal: 0 }],
    }));
  };

  const deleteDraftItem = (key: "bonusItems" | "potonganItems", index: number) => {
    setDraftState((prev) => {
      const target = prev[key][index];
      if (target?.isDefault) return prev;
      return {
        ...prev,
        [key]: prev[key].filter((_, i) => i !== index),
      };
    });
  };

  const handleResetBonus = () => {
    setDraftState((prev) => ({
      ...prev,
      bonusItems: [{ judul: "Bonus", nominal: 0 }],
    }));
  };

  const calcLive = React.useMemo(() => {
    if (!selectedSnapshot) {
      return { totalBonus: 0, totalPotongan: 0, gajiBersih: 0, gajiBersihSebelumBulat: 0 };
    }
    const totalBonus = draftState.bonusItems.reduce((sum, item) => sum + toNumber(item.nominal), 0);
    const totalPotongan = draftState.potonganItems.reduce((sum, item) => sum + toNumber(item.nominal), 0);
    const { gajiBersih, gajiBersihSebelumBulat } = calcGajiBersih(
      selectedSnapshot.gajiPokok + totalBonus,
      totalPotongan,
      draftState.manualGajiBersih
    );
    return {
      totalBonus,
      totalPotongan,
      gajiBersih,
      gajiBersihSebelumBulat,
    };
  }, [selectedSnapshot, draftState]);

  const handleSave = () => {
    if (!selectedSnapshot) return;
    const bayar = draftState.bayarMingguIni === true;
    const finalDraft: InputState = {
      ...draftState,
      sisaPiutang: liveSisaPiutang,
      bayarMingguIni: bayar,
      nominalCicilan: bayar ? draftState.nominalCicilan : null,
      potonganItems:
        bayar && !draftState.pakaiUangPribadi
          ? draftState.potonganItems
          : draftState.potonganItems.filter((i) => i.judul.toLowerCase() !== "pinjaman"),
    };

    const persist = [
      ...finalDraft.bonusItems.map((item) => ensureItemSaved("BONUS", item.judul)),
      ...finalDraft.potonganItems.map((item) => ensureItemSaved("POTONGAN", item.judul)),
    ];
    void Promise.all(persist).finally(() => {
      saveInputSalary(selectedSnapshot.gajiId, finalDraft);
    });
  };

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent className="flex flex-col gap-0 p-0 w-[min(1160px,calc(100vw-2rem))] max-w-none max-h-[92vh] overflow-hidden">
        <DialogHeader className="shrink-0 border-b border-[var(--line)] bg-[var(--surface)] px-6 py-4 pr-12">
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>{selectedSnapshot?.nama}</span>
            <CompanyBadge lokasi={selectedSnapshot?.lokasiDefault} />
            <span className="text-[14px] font-normal text-[var(--ink2)]">
              · {selectedSnapshot?.divisi} · {formatPeriod(startDate, endDate)}
            </span>
          </DialogTitle>
          <DialogDescription>
            Input bonus, potongan, dan cicilan piutang. Perubahan tersimpan saat menekan Simpan Perubahan.
          </DialogDescription>
        </DialogHeader>

        {selectedSnapshot ? (
          <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg)] p-5 space-y-4">
            {/* Ringkasan Kehadiran Horizontal */}
            <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2">
                <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--ink2)]">
                  Ringkasan Kehadiran &amp; Gaji Pokok
                </p>
              </div>
              <div className="grid grid-cols-2 divide-y divide-[var(--line)] sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0 lg:divide-x tabular-nums">
                <div className="px-4 py-2.5">
                  <p className="text-[12px] text-[var(--ink2)]">Hari Hadir</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                    {selectedSnapshot.hariHadir}
                  </p>
                </div>
                <div className="px-4 py-2.5">
                  <p className="text-[12px] text-[var(--ink2)]">Setengah Hari</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                    {selectedSnapshot.setengahHari}
                  </p>
                </div>
                <div className="px-4 py-2.5">
                  <p className="text-[12px] text-[var(--ink2)]">Lembur</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                    {selectedSnapshot.lembur}
                  </p>
                </div>
                <div className="px-4 py-2.5">
                  <p className="text-[12px] text-[var(--ink2)]">Hari Efektif</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                    {selectedSnapshot.hariEfektif}
                  </p>
                </div>
                <div className="px-4 py-2.5">
                  <p className="text-[12px] text-[var(--ink2)]">Upah Harian</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                    {formatCurrency(selectedSnapshot.upahHarian)}
                  </p>
                </div>
                <div className="px-4 py-2.5 bg-[var(--sunken)]/50">
                  <p className="text-[12px] text-[var(--ink2)]">Gaji Pokok</p>
                  <p className="mt-0.5 text-[15px] font-bold text-[var(--ink)]">
                    {formatCurrency(selectedSnapshot.gajiPokok)}
                  </p>
                </div>
              </div>
            </section>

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
                      <button
                        type="button"
                        className="hrd-btn sm"
                        onClick={() => setIsDataFixOpen(true)}
                      >
                        Setting Data Fix
                      </button>
                      <button
                        type="button"
                        className="hrd-btn sm"
                        disabled={!canEditSalary}
                        onClick={handleResetBonus}
                      >
                        Reset Bonus
                      </button>
                    </div>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="hrd-tbl">
                      <table>
                        <thead>
                          <tr>
                            <th>Judul Bonus</th>
                            <th className="w-[170px]">Nominal</th>
                            <th className="w-[140px]">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draftState.bonusItems.map((item, index) => (
                            <tr key={`bonus-${selectedSnapshot.gajiId}-${index}`}>
                              <td>
                                <CreatableCombobox
                                  options={bonusOptions}
                                  value={item.judul}
                                  disabled={!canEditSalary}
                                  placeholder="Pilih atau ketik nama bonus..."
                                  onChange={(judul) =>
                                    updateDraftItem("bonusItems", index, "judul", judul)
                                  }
                                  onSelectOption={(opt) =>
                                    handleSelectComboboxItem("bonusItems", index, opt)
                                  }
                                />
                              </td>
                              <td>
                                <Input
                                  type="number"
                                  min={0}
                                  placeholder="0"
                                  onWheel={(e) => e.currentTarget.blur()}
                                  value={
                                    toNumber(item.nominal) === 0 ? "" : item.nominal
                                  }
                                  disabled={!canEditSalary}
                                  onChange={(event) =>
                                    updateDraftItem(
                                      "bonusItems",
                                      index,
                                      "nominal",
                                      event.target.value
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    title="Reset nominal bonus ini ke 0"
                                    className="hrd-btn sm"
                                    disabled={!canEditSalary}
                                    onClick={() =>
                                      updateDraftItem("bonusItems", index, "nominal", "0")
                                    }
                                  >
                                    Reset
                                  </button>
                                  <button
                                    type="button"
                                    className="hrd-btn sm danger"
                                    disabled={!canEditSalary}
                                    onClick={() => deleteDraftItem("bonusItems", index)}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                      <button
                        type="button"
                        className="hrd-btn sm"
                        disabled={!canEditSalary}
                        onClick={() => addDraftItem("bonusItems")}
                      >
                        + Tambah Bonus
                      </button>
                      <button
                        type="button"
                        className="hrd-btn sm danger"
                        disabled={!canEditSalary}
                        onClick={handleResetBonus}
                      >
                        Reset Semua Bonus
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
                      Total: {formatCurrency(calcLive.totalPotongan)}
                    </span>
                  </div>
                  <div className="p-4 space-y-3">
                    {detailStatus === "loading" ? (
                      <p className="text-[14px] text-[var(--ink2)]">
                        Memuat rincian potongan dan piutang karyawan...
                      </p>
                    ) : detailStatus === "error" ? (
                      <div className="border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-[var(--danger)]">
                            Gagal memuat data potongan &amp; piutang
                          </p>
                          <p className="mt-0.5 text-[var(--ink2)]">
                            {detailError || "Koneksi ke server gagal. Klik Muat Ulang untuk mencoba lagi."}
                          </p>
                        </div>
                        {onRetryLoadDetail ? (
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={onRetryLoadDetail}
                          >
                            Muat Ulang
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <>
                        <div className="hrd-tbl">
                          <table>
                            <thead>
                              <tr>
                                <th>Judul Potongan</th>
                                <th className="w-[170px]">Nominal</th>
                                <th className="w-[90px]">Hapus</th>
                              </tr>
                            </thead>
                            <tbody>
                              {draftState.potonganItems
                                .filter(
                                  (item) =>
                                    !(
                                      piutangInfo &&
                                      (!bayarMingguIni || pakaiUangPribadi) &&
                                      item.judul.toLowerCase() === "pinjaman"
                                    )
                                )
                                .map((item, index) => {
                                  const isPinjamanTerkelola = Boolean(
                                    piutangInfo && item.judul.toLowerCase() === "pinjaman"
                                  );
                                  return (
                                    <tr key={`potongan-${selectedSnapshot.gajiId}-${index}`}>
                                      <td>
                                        <CreatableCombobox
                                          options={potonganOptions}
                                          value={item.judul}
                                          disabled={
                                            !canEditSalary ||
                                            isPinjamanTerkelola ||
                                            piutangKonflik
                                          }
                                          placeholder="Pilih atau ketik nama potongan..."
                                          onChange={(judul) =>
                                            updateDraftItem(
                                              "potonganItems",
                                              index,
                                              "judul",
                                              judul
                                            )
                                          }
                                          onSelectOption={(opt) =>
                                            handleSelectComboboxItem(
                                              "potonganItems",
                                              index,
                                              opt
                                            )
                                          }
                                        />
                                      </td>
                                      <td>
                                        <Input
                                          type={isPinjamanTerkelola ? "text" : "number"}
                                          min={0}
                                          placeholder="0"
                                          onWheel={(e) => e.currentTarget.blur()}
                                          value={
                                            isPinjamanTerkelola
                                              ? nominalCicilanEfektif > 0
                                                ? nominalCicilanEfektif.toLocaleString("id-ID")
                                                : ""
                                              : toNumber(item.nominal) === 0
                                                ? ""
                                                : item.nominal
                                          }
                                          disabled={
                                            !canEditSalary ||
                                            isPinjamanTerkelola ||
                                            piutangKonflik
                                          }
                                          onChange={(event) =>
                                            updateDraftItem(
                                              "potonganItems",
                                              index,
                                              "nominal",
                                              event.target.value
                                            )
                                          }
                                        />
                                      </td>
                                      <td>
                                        <button
                                          type="button"
                                          className="hrd-btn sm danger"
                                          disabled={
                                            item.isDefault ||
                                            isPinjamanTerkelola ||
                                            piutangKonflik
                                          }
                                          onClick={() =>
                                            deleteDraftItem("potonganItems", index)
                                          }
                                        >
                                          Hapus
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>
                        <div className="border-t border-[var(--line)] pt-3">
                          <button
                            type="button"
                            className="hrd-btn sm"
                            disabled={!canEditSalary}
                            onClick={() => addDraftItem("potonganItems")}
                          >
                            + Tambah Potongan
                          </button>
                        </div>
                      </>
                    )}
                    {bayarMingguIni && pakaiUangPribadi && nominalCicilanEfektif > 0 && (
                      <div className="border-l-2 border-l-[var(--ok)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
                        <p className="font-medium">Cicilan Piutang Dibayar Tunai</p>
                        <p className="mt-1 text-[var(--ink2)]">
                          Cicilan sebesar{" "}
                          <strong className="font-medium text-[var(--ink)]">
                            {formatCurrency(nominalCicilanEfektif)}
                          </strong>{" "}
                          dibayar menggunakan uang pribadi (tunai). Tidak dipotong dari
                          slip gaji dan tidak mengurangi take-home pay.
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* Kolom Kanan: Piutang, Pembulatan & Preview Live */}
              <div className="space-y-4 lg:col-span-5">
                <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--accent)] text-[11px] font-bold text-[var(--on-accent)]">
                      3
                    </span>
                    <p className="text-[14px] font-semibold text-[var(--ink)]">
                      Informasi Piutang &amp; Pinjaman
                    </p>
                  </div>
                  <div className="p-4 space-y-3">
                    {piutangKonflik && (
                      <div className="border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)]">
                        <p className="font-medium">
                          Data piutang tidak sehat: karyawan ini memiliki {piutangAktifCount}{" "}
                          piutang aktif sekaligus (sistem hanya mengizinkan 1).
                        </p>
                        <p className="mt-1 text-[var(--ink2)]">
                          Kontrol cicilan dikunci dan rekapan tidak dapat disimpan sampai
                          data dirapikan (lunasi/cek di halaman Piutang). Hubungi admin.
                        </p>
                      </div>
                    )}
                    {detailStatus === "loading" ? (
                      <p className="text-[14px] text-[var(--ink2)]">
                        Memuat informasi piutang &amp; pinjaman...
                      </p>
                    ) : detailStatus === "error" ? (
                      <div className="border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ink)] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-[var(--danger)]">
                            Data piutang tidak dapat dimuat
                          </p>
                          <p className="mt-0.5 text-[var(--ink2)]">
                            {detailError || "Terjadi kesalahan saat mengambil data piutang dari server."}
                          </p>
                        </div>
                        {onRetryLoadDetail ? (
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={onRetryLoadDetail}
                          >
                            Muat Ulang
                          </button>
                        ) : null}
                      </div>
                    ) : piutangInfo ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 divide-x divide-[var(--line)] rounded border border-[var(--line)] bg-[var(--sunken)]">
                          <div className="p-3">
                            <p className="text-[12px] text-[var(--ink2)]">Sisa Saldo</p>
                            <p className="mt-0.5 text-[15px] font-bold tabular-nums text-[var(--ink)]">
                              {formatCurrency(piutangInfo.sisaSaldo)}
                            </p>
                          </div>
                          <div className="p-3">
                            <p className="text-[12px] text-[var(--ink2)]">
                              Cicilan / Minggu
                            </p>
                            <p className="mt-0.5 text-[15px] font-bold tabular-nums text-[var(--ink)]">
                              {formatCurrency(piutangInfo.jumlahCicilan)}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3 border-t border-[var(--line)] pt-3">
                          {draftState.sudahBayarDiLokasiLain && (
                            <div className="border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-3 py-2.5 text-[13px] text-[var(--ink)]">
                              <p className="font-medium">
                                Sudah Terpotong di Lokasi Lain
                              </p>
                              <p className="mt-0.5 text-[var(--ink2)]">
                                Cicilan periode ini sudah dipotong di{" "}
                                <strong className="font-medium text-[var(--ink)]">
                                  {draftState.infoCicilanLain?.lokasi ||
                                    "lokasi sebelumnya"}
                                </strong>
                                {draftState.infoCicilanLain?.jumlahDipotong
                                  ? ` (${formatCurrency(
                                      draftState.infoCicilanLain.jumlahDipotong
                                    )})`
                                  : ""}
                                . Potongan cicilan di lokasi ini otomatis dilewati (skip).
                              </p>
                            </div>
                          )}

                          <label htmlFor="bayarMingguIni" className="hrd-check">
                            <Checkbox
                              id="bayarMingguIni"
                              disabled={!canEditSalary || piutangKonflik}
                              checked={bayarMingguIni}
                              onCheckedChange={(checked) =>
                                setDraftState((prev) => ({
                                  ...prev,
                                  bayarMingguIni: Boolean(checked),
                                  nominalCicilan: Boolean(checked)
                                    ? prev.nominalCicilan
                                    : null,
                                }))
                              }
                            />
                            <span>
                              <strong className="font-medium text-[var(--ink)]">
                                Bayar Minggu Ini
                              </strong>{" "}
                              —{" "}
                              <span className="text-[var(--ink2)]">
                                {bayarMingguIni
                                  ? "Cicilan periode ini dipotong dari gaji."
                                  : "Skip cicilan minggu ini (tidak ada potongan Pinjaman)."}
                              </span>
                            </span>
                          </label>

                          <div className="hrd-field">
                            <label htmlFor="nominalCicilanOverride">
                              Nominal Cicilan Minggu Ini
                            </label>
                            <Input
                              id="nominalCicilanOverride"
                              disabled={
                                !canEditSalary || !bayarMingguIni || piutangKonflik
                              }
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              onWheel={(e) => e.currentTarget.blur()}
                              value={
                                nominalCicilanEfektif > 0
                                  ? nominalCicilanEfektif.toLocaleString("id-ID")
                                  : ""
                              }
                              onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, "");
                                if (digits === "") {
                                  setDraftState((prev) => ({
                                    ...prev,
                                    nominalCicilan: null,
                                  }));
                                  return;
                                }
                                setDraftState((prev) => ({
                                  ...prev,
                                  nominalCicilan: Math.min(
                                    Math.max(0, Number(digits)),
                                    sisaSaldoPiutang
                                  ),
                                }));
                              }}
                            />
                            <span className="hrd-hint">
                              Default {formatCurrency(nominalCicilanDefault)} · maks{" "}
                              {formatCurrency(sisaSaldoPiutang)}
                            </span>
                          </div>

                          <label htmlFor="pakaiUangPribadi" className="hrd-check">
                            <Checkbox
                              id="pakaiUangPribadi"
                              disabled={
                                !canEditSalary || !bayarMingguIni || piutangKonflik
                              }
                              checked={pakaiUangPribadi}
                              onCheckedChange={(checked) =>
                                setDraftState((prev) => ({
                                  ...prev,
                                  pakaiUangPribadi: Boolean(checked),
                                }))
                              }
                            />
                            <span>
                              <strong className="font-medium text-[var(--ink)]">
                                Pakai Uang Pribadi
                              </strong>{" "}
                              —{" "}
                              <span className="text-[var(--ink2)]">
                                {!bayarMingguIni
                                  ? "Tidak relevan — cicilan minggu ini di-skip."
                                  : pakaiUangPribadi
                                    ? "Dibayar tunai, tidak memotong take-home pay slip."
                                    : "Dipotong langsung dari take-home pay slip."}
                              </span>
                            </span>
                          </label>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[14px] text-[var(--ink2)]">
                        Karyawan tidak memiliki pinjaman aktif terdaftar di sistem.
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--accent)] text-[11px] font-bold text-[var(--on-accent)]">
                        4
                      </span>
                      <p className="text-[14px] font-semibold text-[var(--ink)]">
                        Pembulatan Gaji (Take-Home Pay)
                      </p>
                    </div>
                    {calcLive.gajiBersih !== calcLive.gajiBersihSebelumBulat && (
                      <Tag className="border-[var(--warn)] text-[var(--warn)]">
                        dari {formatCurrency(calcLive.gajiBersihSebelumBulat)}
                      </Tag>
                    )}
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="hrd-field">
                      <label>Nominal Pembulatan Gaji</label>
                      <Input
                        type="text"
                        inputMode="numeric"
                        disabled={!canEditSalary}
                        placeholder={calcLive.gajiBersihSebelumBulat.toString()}
                        className="placeholder:text-[var(--ink)]"
                        value={
                          draftState.manualGajiBersih != null
                            ? draftState.manualGajiBersih.toLocaleString("id-ID")
                            : ""
                        }
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          if (digits === "") {
                            setDraftState((prev) => ({
                              ...prev,
                              manualGajiBersih: null,
                            }));
                          } else {
                            setDraftState((prev) => ({
                              ...prev,
                              manualGajiBersih: Number(digits),
                            }));
                          }
                        }}
                      />
                      <span className="hrd-hint text-[var(--ink2)]">
                        Sebelum pembulatan:{" "}
                        {formatCurrency(calcLive.gajiBersihSebelumBulat)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!canEditSalary}
                        className="hrd-btn sm"
                        onClick={() => {
                          const autoRound = roundUpToHundred(
                            calcLive.gajiBersihSebelumBulat
                          );
                          setDraftState((prev) => ({
                            ...prev,
                            manualGajiBersih: autoRound,
                          }));
                        }}
                      >
                        Bulatkan ke 100 (
                        {formatCurrency(
                          roundUpToHundred(calcLive.gajiBersihSebelumBulat)
                        )}
                        )
                      </button>
                      {draftState.manualGajiBersih != null && (
                        <button
                          type="button"
                          disabled={!canEditSalary}
                          className="hrd-btn sm danger"
                          onClick={() => {
                            setDraftState((prev) => ({
                              ...prev,
                              manualGajiBersih: null,
                            }));
                          }}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden text-[14px] text-[var(--ink)]">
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
                        {formatCurrency(selectedSnapshot.gajiPokok)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--ink2)]">Total Bonus</span>
                      <span className="font-medium text-[var(--ok)]">
                        + {formatCurrency(calcLive.totalBonus)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--ink2)]">Total Potongan</span>
                      <span className="font-medium text-[var(--danger)]">
                        - {formatCurrency(calcLive.totalPotongan)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--line)] pt-2.5 text-[15px] font-bold text-[var(--ink)]">
                      <span>Gaji Bersih</span>
                      <span>{formatCurrency(calcLive.gajiBersih)}</span>
                    </div>
                    {liveSisaPiutang !== undefined &&
                      liveSisaPiutang !== null &&
                      liveSisaPiutang >= 0 && (
                        <div className="flex justify-between border-t border-[var(--line)] pt-2 text-[var(--ink2)]">
                          <span>Sisa Piutang Akhir</span>
                          <span className="font-medium text-[var(--ink)]">
                            {formatCurrency(liveSisaPiutang)}
                          </span>
                        </div>
                      )}
                  </div>
                </section>
              </div>
            </div>
          </div>
        ) : null}

        <DialogFooter className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-6 py-3.5 sm:items-center sm:justify-between gap-2">
          <div className="hidden sm:flex items-center gap-2 text-[14px] tabular-nums">
            <span className="text-[var(--ink2)]">Gaji Bersih Live:</span>
            <strong className="text-[15px] font-bold text-[var(--ink)]">
              {formatCurrency(calcLive.gajiBersih)}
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
              disabled={submitting || !canEditSalary || detailStatus === "loading" || detailStatus === "error"}
            >
              {submitting ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </DialogFooter>

        <NonStaffMasterDataFixDialog
          isOpen={isDataFixOpen}
          onClose={() => setIsDataFixOpen(false)}
          onDataUpdated={() => refresh()}
        />
      </DialogContent>
    </Dialog>
  );
}
