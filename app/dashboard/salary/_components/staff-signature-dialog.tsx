"use client";

import React, { useState, useEffect } from "react";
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

export type StaffSignatures = {
  diketahuiOleh: string;
  dibuatOleh: string;
  catatan: string;
};

type StaffSignatureDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  signatures: StaffSignatures;
  onSave: (signatures: StaffSignatures) => void;
};

export function StaffSignatureDialog(props: StaffSignatureDialogProps) {
  const { isOpen, onClose, signatures, onSave } = props;

  const [diketahuiOleh, setDiketahuiOleh] = useState(signatures.diketahuiOleh || "SELVIE GUSTIARINI");
  const [dibuatOleh, setDibuatOleh] = useState(signatures.dibuatOleh || "SUCI");
  const [catatan, setCatatan] = useState(signatures.catatan || "");

  useEffect(() => {
    if (isOpen) {
      setDiketahuiOleh(signatures.diketahuiOleh || "SELVIE GUSTIARINI");
      setDibuatOleh(signatures.dibuatOleh || "SUCI");
      setCatatan(signatures.catatan || "");
    }
  }, [signatures, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!diketahuiOleh.trim() || !dibuatOleh.trim()) return;
    onSave({
      diketahuiOleh: diketahuiOleh.trim(),
      dibuatOleh: dibuatOleh.trim(),
      catatan: catatan.trim(),
    });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Informasi Penandatangan Rekapitulasi</DialogTitle>
          <DialogDescription>
            Tentukan penandatangan dan catatan untuk rekapitulasi gaji Staff periode berjalan.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="hrd-field">
            <label>Diketahui Oleh (Nama / Jabatan)</label>
            <Input
              type="text"
              required
              placeholder="Contoh: SELVIE GUSTIARINI"
              value={diketahuiOleh}
              onChange={(e) => setDiketahuiOleh(e.target.value)}
            />
          </div>

          <div className="hrd-field">
            <label>Dibuat Oleh (Nama / Staff Payroll)</label>
            <Input
              type="text"
              required
              placeholder="Contoh: SUCI"
              value={dibuatOleh}
              onChange={(e) => setDibuatOleh(e.target.value)}
            />
          </div>

          <div className="hrd-field">
            <label>Catatan Rekapitulasi (Opsional)</label>
            <textarea
              placeholder="Masukkan catatan khusus jika diperlukan..."
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="min-h-[88px] w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[14px] text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            />
          </div>

          <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit">Simpan Tanda Tangan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
