"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/overlay/dialog";
import { Button } from "@/components/ui/form/button";

type NonStaffPreviewPdfDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirmBayar: () => void;
  onGenerateSlipBlob: () => Promise<Blob>;
  onGenerateRekapBlob: () => Promise<Blob>;
  submitting?: boolean;
};

export function NonStaffPreviewPdfDialog({
  isOpen,
  onClose,
  onConfirmBayar,
  onGenerateSlipBlob,
  onGenerateRekapBlob,
  submitting = false,
}: NonStaffPreviewPdfDialogProps) {
  const [activeTab, setActiveTab] = useState<"slip" | "rekap">("slip");
  const [loading, setLoading] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const currentUrlRef = useRef<string | null>(null);

  // Bersihkan object URL lama saat berganti atau ditutup
  const cleanupUrl = () => {
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
    setBlobUrl(null);
  };

  useEffect(() => {
    if (!isOpen) {
      cleanupUrl();
      setErrorMsg("");
      return;
    }

    let isMounted = true;
    setLoading(true);
    setErrorMsg("");

    const loadPdf = async () => {
      try {
        const blob =
          activeTab === "slip"
            ? await onGenerateSlipBlob()
            : await onGenerateRekapBlob();

        if (!isMounted) return;

        cleanupUrl();
        const url = URL.createObjectURL(blob);
        currentUrlRef.current = url;
        setBlobUrl(url);
      } catch (err) {
        console.error("Gagal memuat preview PDF:", err);
        if (isMounted) {
          setErrorMsg("Gagal menghasilkan dokumen preview PDF. Silakan coba lagi.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      isMounted = false;
      cleanupUrl();
    };
  }, [isOpen, activeTab]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-[95vw] h-[90vh] flex flex-col p-4 sm:p-6">
        <DialogHeader className="shrink-0 space-y-1">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <DialogTitle className="text-[18px] font-bold text-[var(--ink)]">
                Preview PDF Dokumen Pengupahan
              </DialogTitle>
              <DialogDescription className="text-[14px] text-[var(--ink2)]">
                Pratinjau dokumen resmi di peramban. Format dan angka identik dengan yang akan tercetak.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab("slip")}
                className={
                  activeTab === "slip" ? "hrd-btn sm primary" : "hrd-btn sm"
                }
              >
                Slip Gabungan
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("rekap")}
                className={
                  activeTab === "rekap" ? "hrd-btn sm primary" : "hrd-btn sm"
                }
              >
                Rekap Semua
              </button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 w-full min-h-0 mt-3 relative border border-[var(--line)] bg-[var(--sunken)] overflow-hidden flex items-center justify-center">
          {loading && (
            <span className="text-[14px] text-[var(--ink2)]">
              Menyiapkan preview dokumen{" "}
              {activeTab === "slip" ? "Slip Gaji" : "Rekap Gaji"}...
            </span>
          )}

          {!loading && errorMsg && (
            <div className="p-4 text-center text-[14px] text-[var(--danger)] max-w-md">
              {errorMsg}
            </div>
          )}

          {!loading && blobUrl && !errorMsg && (
            <iframe
              src={`${blobUrl}#toolbar=0&navpanes=0&scrollbar=1`}
              className="w-full h-full border-0"
              title="Preview Dokumen PDF"
            />
          )}
        </div>

        <DialogFooter className="shrink-0 pt-3 flex flex-row items-center justify-between sm:justify-between border-t border-[var(--line)] mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            Batal
          </Button>

          <Button
            type="button"
            onClick={onConfirmBayar}
            disabled={submitting || loading}
          >
            {submitting ? "Memproses..." : "Bayar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
