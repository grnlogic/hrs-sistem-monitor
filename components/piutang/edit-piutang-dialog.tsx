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
import { piutangAPI } from "@/lib/api";

export type PiutangItem = {
  id: string;
  saldoAwal: number | string;
  jumlahCicilan: number | string;
  sisaSaldo: number | string;
  aktif?: boolean;
  cicilan?: Array<any>;
};

interface EditPiutangDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  piutang: PiutangItem | null;
  onSuccess: () => void;
}

export function EditPiutangDialog({
  open,
  onOpenChange,
  piutang,
  onSuccess,
}: EditPiutangDialogProps) {
  const [saldoAwal, setSaldoAwal] = useState<string>("");
  const [jumlahCicilan, setJumlahCicilan] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    if (piutang) {
      setSaldoAwal(String(piutang.saldoAwal ?? ""));
      setJumlahCicilan(String(piutang.jumlahCicilan ?? ""));
      setErrorMsg("");
    }
  }, [piutang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!piutang) return;
    setErrorMsg("");

    const saldoAwalNum = Number(saldoAwal);
    const jumlahCicilanNum = Number(jumlahCicilan);

    if (isNaN(saldoAwalNum) || saldoAwalNum <= 0) {
      setErrorMsg("Saldo awal harus berupa angka lebih besar dari 0");
      return;
    }

    if (isNaN(jumlahCicilanNum) || jumlahCicilanNum <= 0) {
      setErrorMsg("Jumlah cicilan per minggu harus berupa angka lebih besar dari 0");
      return;
    }

    try {
      setSubmitting(true);
      await piutangAPI.update(piutang.id, {
        saldoAwal: saldoAwalNum,
        jumlahCicilan: jumlahCicilanNum,
      });
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengupdate data piutang");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Data Piutang</DialogTitle>
          <DialogDescription>
            Ubah nilai saldo awal dan/atau jumlah cicilan per minggu untuk piutang ini.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {errorMsg && (
            <div className="border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] p-3 text-[14px] text-[var(--danger)]">
              {errorMsg}
            </div>
          )}

          <div className="hrd-field">
            <label>Saldo Awal (Rp)</label>
            <Input
              type="number"
              min={1}
              required
              value={saldoAwal}
              onChange={(e) => setSaldoAwal(e.target.value)}
              placeholder="Masukkan nominal saldo awal..."
            />
            <span className="hrd-hint">
              Sisa saldo akan dihitung ulang secara otomatis berdasarkan histori cicilan yang sudah dibayarkan.
            </span>
          </div>

          <div className="hrd-field">
            <label>Cicilan per Minggu (Rp)</label>
            <Input
              type="number"
              min={1}
              required
              value={jumlahCicilan}
              onChange={(e) => setJumlahCicilan(e.target.value)}
              placeholder="Masukkan nominal cicilan..."
            />
          </div>

          <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
