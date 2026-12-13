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

type NonStaffSignatureDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  signatures: {
    diketahuiOleh: string;
    dibuatOleh: string;
    catatan: string;
    kikipingOleh?: string;
    kikipingNominal?: number;
  };
  onSave: (signatures: {
    diketahuiOleh: string;
    dibuatOleh: string;
    catatan: string;
    kikipingOleh?: string;
    kikipingNominal?: number;
  }) => void;
  onCancel: () => void;
};

export function NonStaffSignatureDialog(props: NonStaffSignatureDialogProps) {
  const { isOpen, onClose, signatures, onSave, onCancel } = props;

  const [diketahuiOleh, setDiketahuiOleh] = useState(signatures.diketahuiOleh || "SELVIE GUSTIARINI");
  const [dibuatOleh, setDibuatOleh] = useState(signatures.dibuatOleh || "SUCI");
  const [catatan, setCatatan] = useState(signatures.catatan || "");
  const [kikipingOleh, setKikipingOleh] = useState(signatures.kikipingOleh || "");
  const [kikipingNominal, setKikipingNominal] = useState<number>(signatures.kikipingNominal ?? 0);

  // Update local states if signatures prop changes
  useEffect(() => {
    setDiketahuiOleh(signatures.diketahuiOleh || "SELVIE GUSTIARINI");
    setDibuatOleh(signatures.dibuatOleh || "SUCI");
    setCatatan(signatures.catatan || "");
    setKikipingOleh(signatures.kikipingOleh || "");
    setKikipingNominal(signatures.kikipingNominal ?? 0);
  }, [signatures, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!diketahuiOleh.trim() || !dibuatOleh.trim()) return;
    onSave({ diketahuiOleh, dibuatOleh, catatan, kikipingOleh, kikipingNominal });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        onCancel();
      }
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Informasi Penandatangan Rekapitulasi</DialogTitle>
          <DialogDescription>
            Tentukan penandatangan slip rekapitulasi gaji non-staff untuk periode berjalan.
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="hrd-field">
              <label>Kikiping Oleh (Opsional)</label>
              <Input
                type="text"
                placeholder="Contoh: SELVIE / JONI"
                value={kikipingOleh}
                onChange={(e) => setKikipingOleh(e.target.value)}
              />
            </div>
            <div className="hrd-field">
              <label>Nominal Kikiping (Opsional)</label>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={kikipingNominal || 0}
                onChange={(e) => setKikipingNominal(Number(e.target.value || 0))}
              />
            </div>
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
            <Button type="button" variant="outline" onClick={onCancel}>
              Batal
            </Button>
            <Button type="submit">Lanjutkan ke Rekap</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
