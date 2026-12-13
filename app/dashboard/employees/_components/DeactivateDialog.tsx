import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/overlay/alert-dialog";
import type { Employee } from "@/lib/types";

interface DeactivateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeToDeactivate: Employee | null;
  isDeactivating: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeactivateDialog({
  open,
  onOpenChange,
  employeeToDeactivate,
  isDeactivating,
  onConfirm,
  onCancel,
}: DeactivateDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Nonaktifkan Karyawan</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-[14px] text-[var(--ink2)]">
              <p>
                Anda akan menonaktifkan karyawan{" "}
                <span className="font-bold text-[var(--ink)]">
                  {employeeToDeactivate?.name}
                </span>
                .
              </p>
              <p>
                Karyawan yang dinonaktifkan tidak akan muncul pada absensi harian dan
                dianggap tidak lagi bekerja di perusahaan. Histori datanya tetap akan dipertahankan.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2 gap-2">
          <AlertDialogCancel onClick={onCancel} disabled={isDeactivating}>
            Batal
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={isDeactivating}
            className="border border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)] hover:bg-[var(--sunken)]"
          >
            {isDeactivating ? "Memproses..." : "Nonaktifkan Karyawan"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
