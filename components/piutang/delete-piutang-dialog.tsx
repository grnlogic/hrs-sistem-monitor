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
import { piutangAPI } from "@/lib/api";
import type { PiutangItem } from "./edit-piutang-dialog";

interface DeletePiutangDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  piutang: PiutangItem | null;
  onSuccess: () => void;
}

export function DeletePiutangDialog({
  open,
  onOpenChange,
  piutang,
  onSuccess,
}: DeletePiutangDialogProps) {
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    if (open) {
      setErrorMsg("");
    }
  }, [open]);

  const handleConfirmDelete = async () => {
    if (!piutang) return;
    setErrorMsg("");

    try {
      setSubmitting(true);
      await piutangAPI.delete(piutang.id);
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus data piutang");
    } finally {
      setSubmitting(false);
    }
  };

  const cicilanCount = piutang?.cicilan?.length || 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[var(--danger)]">
            Konfirmasi Hapus Piutang
          </DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus data piutang ini secara permanen?
          </DialogDescription>
        </DialogHeader>

        {errorMsg && (
          <div className="border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] p-3 text-[14px] text-[var(--danger)]">
            {errorMsg}
          </div>
        )}

        {piutang && cicilanCount > 0 && (
          <div className="border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] p-3.5 text-[14px] space-y-1">
            <p className="font-bold text-[var(--warn)]">
              Peringatan Riwayat Cicilan
            </p>
            <p className="text-[var(--ink)]">
              Piutang ini sudah memiliki{" "}
              <strong className="font-bold">{cicilanCount}</strong> riwayat
              cicilan. Riwayat tersebut akan ikut terhapus secara permanen dari
              database.
            </p>
          </div>
        )}

        <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={submitting}
          >
            {submitting ? "Menghapus..." : "Ya, Hapus Piutang"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
