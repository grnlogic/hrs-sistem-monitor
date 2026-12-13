"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/overlay/dialog";

type ImportLoadingDialogProps = {
  isImporting: boolean;
};

export function ImportLoadingDialog({ isImporting }: ImportLoadingDialogProps) {
  return (
    <Dialog open={isImporting} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md [&>button]:hidden">
        <DialogHeader>
          <DialogTitle>Memproses Data Excel</DialogTitle>
          <DialogDescription>
            Mohon tunggu, sistem sedang membaca dan mengimport data karyawan.
          </DialogDescription>
        </DialogHeader>
        <div className="py-6 text-center">
          <p className="text-[14px] font-medium text-[var(--ink)]">
            Menyimpan data ke database...
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
