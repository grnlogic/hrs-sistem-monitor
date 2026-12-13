"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/overlay/dialog";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { salaryAPI } from "@/lib/api/gaji";
import { formatCurrency } from "@/lib/utils";

type MasterItemData = {
  id: string;
  tipe: "BONUS" | "POTONGAN";
  nama: string;
  nominalDefault: number | null;
  aktif?: boolean;
};

type NonStaffMasterDataFixDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onDataUpdated?: () => void;
};

export function NonStaffMasterDataFixDialog({
  isOpen,
  onClose,
  onDataUpdated,
}: NonStaffMasterDataFixDialogProps) {
  const [activeTab, setActiveTab] = useState<"BONUS" | "POTONGAN">("BONUS");
  const [items, setItems] = useState<MasterItemData[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form tambah item baru
  const [newNama, setNewNama] = useState("");
  const [newNominal, setNewNominal] = useState("");

  // State edit inline per row
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNama, setEditNama] = useState("");
  const [editNominal, setEditNominal] = useState("");

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await salaryAPI.getSalaryItems();
      const list = Array.isArray(res) ? (res as MasterItemData[]) : [];
      setItems(list);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Gagal memuat daftar Data Fix.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchItems();
      setErrorMsg("");
      setSuccessMsg("");
      setNewNama("");
      setNewNominal("");
      setEditingId(null);
    }
  }, [isOpen, fetchItems]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNama = newNama.trim();
    if (!cleanNama) {
      setErrorMsg("Nama komponen wajib diisi.");
      return;
    }

    let parsedNominal: number | null = null;
    if (newNominal.trim()) {
      const n = Number(newNominal);
      if (isNaN(n) || n < 0) {
        setErrorMsg("Nominal default harus angka positif atau nol.");
        return;
      }
      parsedNominal = n;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await salaryAPI.createSalaryItem({
        type: activeTab,
        nama: cleanNama,
        nominalDefault: parsedNominal,
      });

      setSuccessMsg(`Komponen "${cleanNama}" berhasil ditambahkan.`);
      setNewNama("");
      setNewNominal("");
      await fetchItems();
      onDataUpdated?.();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal menambahkan komponen Data Fix.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (item: MasterItemData) => {
    setEditingId(item.id);
    setEditNama(item.nama);
    setEditNominal(
      item.nominalDefault != null ? String(item.nominalDefault) : ""
    );
    setErrorMsg("");
    setSuccessMsg("");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditNama("");
    setEditNominal("");
  };

  const handleSaveEdit = async (item: MasterItemData) => {
    const cleanNama = editNama.trim();
    if (!cleanNama) {
      setErrorMsg("Nama komponen tidak boleh kosong.");
      return;
    }

    let parsedNominal: number | null = null;
    if (editNominal.trim()) {
      const n = Number(editNominal);
      if (isNaN(n) || n < 0) {
        setErrorMsg("Nominal default harus angka positif atau nol.");
        return;
      }
      parsedNominal = n;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await salaryAPI.updateSalaryItem({
        id: item.id,
        nama: cleanNama,
        nominalDefault: parsedNominal,
      });

      setSuccessMsg(`Perubahan "${cleanNama}" berhasil disimpan.`);
      setEditingId(null);
      await fetchItems();
      onDataUpdated?.();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal menyimpan perubahan komponen.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async (item: MasterItemData) => {
    const confirmed = window.confirm(
      `Apakah Anda yakin ingin menghapus komponen "${item.nama}"? Tindakan ini tidak dapat dibatalkan.`
    );
    if (!confirmed) return;

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await salaryAPI.deleteSalaryItem(item.id);
      setSuccessMsg(`Komponen "${item.nama}" berhasil dihapus.`);
      if (editingId === item.id) {
        setEditingId(null);
      }
      await fetchItems();
      onDataUpdated?.();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal menghapus komponen.");
    } finally {
      setSubmitting(false);
    }
  };

  const currentTabItems = items.filter((i) => i.tipe === activeTab);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] sm:max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-bold text-[var(--ink)]">
            Pengaturan Data Fix (Komponen Rutin Gaji)
          </DialogTitle>
          <DialogDescription className="text-[14px] text-[var(--ink2)]">
            Kelola master komponen rutin dan nominal default untuk form Bonus &amp; Potongan.
          </DialogDescription>
        </DialogHeader>

        <div className="hrd-tabs">
          <button
            type="button"
            className={activeTab === "BONUS" ? "hrd-tab active" : "hrd-tab"}
            onClick={() => {
              setActiveTab("BONUS");
              setErrorMsg("");
              setSuccessMsg("");
              setEditingId(null);
            }}
          >
            Master Bonus ({items.filter((i) => i.tipe === "BONUS").length})
          </button>
          <button
            type="button"
            className={activeTab === "POTONGAN" ? "hrd-tab active" : "hrd-tab"}
            onClick={() => {
              setActiveTab("POTONGAN");
              setErrorMsg("");
              setSuccessMsg("");
              setEditingId(null);
            }}
          >
            Master Potongan ({items.filter((i) => i.tipe === "POTONGAN").length})
          </button>
        </div>

        {errorMsg && (
          <div className="border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--danger)]">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="border-l-2 border-l-[var(--ok)] bg-[var(--sunken)] px-4 py-3 text-[14px] text-[var(--ok)]">
            {successMsg}
          </div>
        )}

        <form
          onSubmit={handleAddItem}
          className="border border-[var(--line)] bg-[var(--sunken)] p-4 space-y-3"
        >
          <p className="text-[14px] font-medium text-[var(--ink)]">
            Tambah Komponen {activeTab === "BONUS" ? "Bonus" : "Potongan"} Baru
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-6">
              <Input
                type="text"
                placeholder={
                  activeTab === "BONUS"
                    ? "Nama Bonus (misal: Kikiping)"
                    : "Nama Potongan (misal: BPJS Ketenagakerjaan)"
                }
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                type="number"
                min={0}
                placeholder="Nominal default (Rp)"
                value={newNominal}
                onChange={(e) => setNewNominal(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting || !newNama.trim()}
                className="hrd-btn primary w-full justify-center"
              >
                Tambah
              </button>
            </div>
          </div>
        </form>

        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Nama Komponen</th>
                <th className="right tabular-nums min-w-[150px]">Nominal Default</th>
                <th className="w-[150px]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={3} className="text-[var(--ink2)]">
                    Memuat data komponen...
                  </td>
                </tr>
              ) : currentTabItems.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-[var(--ink2)]">
                    Belum ada data komponen untuk {activeTab.toLowerCase()}.
                  </td>
                </tr>
              ) : (
                currentTabItems.map((item) => {
                  const isEditing = editingId === item.id;

                  return (
                    <tr key={item.id}>
                      <td>
                        {isEditing ? (
                          <Input
                            type="text"
                            value={editNama}
                            onChange={(e) => setEditNama(e.target.value)}
                            disabled={submitting}
                            autoFocus
                          />
                        ) : (
                          <span className="font-medium text-[var(--ink)]">
                            {item.nama}
                          </span>
                        )}
                      </td>
                      <td className="right tabular-nums">
                        {isEditing ? (
                          <Input
                            type="number"
                            min={0}
                            placeholder="Tanpa default"
                            value={editNominal}
                            onChange={(e) => setEditNominal(e.target.value)}
                            disabled={submitting}
                            className="text-right tabular-nums"
                          />
                        ) : item.nominalDefault != null &&
                          item.nominalDefault > 0 ? (
                          formatCurrency(item.nominalDefault)
                        ) : (
                          <span className="text-[var(--ink2)]">
                            Tanpa default
                          </span>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleSaveEdit(item)}
                              className="hrd-btn sm primary"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={handleCancelEdit}
                              className="hrd-btn sm"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleStartEdit(item)}
                              title="Edit komponen ini"
                              className="hrd-btn sm"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleDeleteItem(item)}
                              title="Hapus komponen ini"
                              className="hrd-btn sm danger"
                            >
                              Hapus
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
