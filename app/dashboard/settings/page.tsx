"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BentoGrid,
  BentoTile,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
} from "@/components/ui/hrd";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Label } from "@/components/ui/form/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/overlay/dialog";
import { databaseAPI, RestorePreviewData } from "@/lib/api";

export default function SettingsPage() {
  const { data: session } = useSession();
  const router = useRouter();

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [exportError, setExportError] = useState("");

  // Restore state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewData, setPreviewData] = useState<RestorePreviewData | null>(null);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  // Restore execution state
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreSuccessMessage, setRestoreSuccessMessage] = useState("");
  const [restoreErrorMessage, setRestoreErrorMessage] = useState("");

  const isHRD = session?.user?.role === "HRD";

  useEffect(() => {
    if (session?.user?.role === "AKUNTANSI") {
      router.push("/dashboard/salary/staff");
    }
  }, [session, router]);

  const handleExport = async () => {
    setIsExporting(true);
    setExportError("");
    setExportMessage("");

    try {
      await databaseAPI.exportDatabase();
      setExportMessage("Export database berhasil! File .sql telah di-download.");
    } catch (err: any) {
      setExportError(err.message || "Gagal melakukan export database.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setRestoreErrorMessage("");
    setRestoreSuccessMessage("");
  };

  const handleOpenPreview = async () => {
    if (!selectedFile) {
      setRestoreErrorMessage("Pilih file backup .sql terlebih dahulu.");
      return;
    }

    setIsPreviewing(true);
    setRestoreErrorMessage("");
    setRestoreSuccessMessage("");

    try {
      const preview = await databaseAPI.previewRestore(selectedFile);
      setPreviewData(preview);
      setConfirmText("");
      setIsPreviewDialogOpen(true);
    } catch (err: any) {
      setRestoreErrorMessage(err.message || "Gagal membaca pratinjau file backup.");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!previewData) return;
    if (confirmText.trim().toUpperCase() !== "RESTORE") return;

    setIsPreviewDialogOpen(false);
    setIsRestoring(true);
    setRestoreErrorMessage("");
    setRestoreSuccessMessage("");

    try {
      const result = await databaseAPI.executeRestore(previewData.previewId);
      setRestoreSuccessMessage(
        result.message || "Restore database berhasil! Seluruh data telah diperbarui."
      );
      setSelectedFile(null);
      setPreviewData(null);
      setConfirmText("");
    } catch (err: any) {
      setRestoreErrorMessage(err.message || "Gagal merestore database.");
    } finally {
      setIsRestoring(false);
    }
  };

  if (!isHRD) {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pengaturan Sistem"
        description="Kelola master data, manajemen user, serta backup & restore database HRD."
      />

      <BentoGrid>
        <BentoTile
          span={6}
          title="Master Divisi & Departemen"
          topRight={
            <Link href="/dashboard/settings/divisi" className="hrd-btn sm">
              Buka
            </Link>
          }
        >
          <p className="text-[14px] text-[var(--ink2)]">
            Kelola daftar nama divisi, kategori staf/non-staf, dan tarif standar divisi.
          </p>
        </BentoTile>

        <BentoTile
          span={6}
          title="Manajemen User & Danger Zone"
          topRight={
            <Link href="/dashboard/settings/users" className="hrd-btn sm">
              Buka
            </Link>
          }
        >
          <p className="text-[14px] text-[var(--ink2)]">
            Kelola akun akses HRD &amp; Akuntansi, import data karyawan Excel, serta pembersihan data.
          </p>
        </BentoTile>

        <BentoTile span={12} title="Backup & Restore Database">
          <p className="mb-4 text-[14px] text-[var(--ink2)]">
            Fitur ekspor backup database dan pemulihan (restore) PostgreSQL via file plain SQL.
          </p>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-[15px] font-bold text-[var(--ink)]">
                  Export Database (Download Backup .sql)
                </h3>
                <p className="text-[14px] text-[var(--ink2)] leading-relaxed">
                  Menghasilkan snapshot database PostgreSQL saat ini ke dalam file{" "}
                  <code>.sql</code> (plain SQL dump) termasuk skema dan seluruh data.
                </p>
              </div>

              {exportError && <ErrorBanner message={exportError} />}

              {exportMessage && (
                <div className="border-l-2 border-l-[var(--ok)] bg-[var(--sunken)] p-3 text-[14px] text-[var(--ink)]">
                  <p className="font-bold text-[var(--ok)]">Export Berhasil</p>
                  <p>{exportMessage}</p>
                </div>
              )}

              <Button
                type="button"
                onClick={handleExport}
                disabled={isExporting}
              >
                {isExporting ? "Membuat Dump SQL..." : "Export Database Sekarang"}
              </Button>
            </div>

            <div className="border border-[var(--line)] bg-[var(--sunken)] p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-[15px] font-bold text-[var(--warn)]">
                  Import &amp; Restore Database (Upload .sql)
                </h3>
                <p className="text-[14px] text-[var(--ink2)] leading-relaxed">
                  Restore data dari file backup <code>.sql</code>. Sistem akan
                  memberikan pratinjau file dan meminta konfirmasi 2-langkah.
                </p>
              </div>

              {restoreErrorMessage && (
                <ErrorBanner message={restoreErrorMessage} />
              )}

              {restoreSuccessMessage && (
                <div className="border-l-2 border-l-[var(--ok)] bg-[var(--surface)] p-3 text-[14px] text-[var(--ink)]">
                  <p className="font-bold text-[var(--ok)]">Restore Berhasil</p>
                  <p>{restoreSuccessMessage}</p>
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 hrd-field">
                  <Label htmlFor="backupFile">
                    Pilih File Backup SQL (.sql, maks 100MB)
                  </Label>
                  <Input
                    id="backupFile"
                    type="file"
                    accept=".sql"
                    onChange={handleFileChange}
                    className="cursor-pointer"
                  />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleOpenPreview}
                  disabled={!selectedFile || isPreviewing}
                >
                  {isPreviewing ? "Membaca File..." : "Pratinjau & Restore"}
                </Button>
              </div>
            </div>
          </div>
        </BentoTile>
      </BentoGrid>

      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="w-[min(640px,calc(100vw-2rem))] max-h-[90dvh] overflow-y-auto overflow-x-hidden">
          <DialogHeader className="min-w-0 pr-8">
            <DialogTitle className="text-[var(--danger)]">
              Konfirmasi Restore Database
            </DialogTitle>
            <DialogDescription>
              Tinjau informasi file backup sebelum melanjutkan operasi restore.
            </DialogDescription>
          </DialogHeader>

          {previewData && (
            <div className="min-w-0 space-y-4 text-[14px]">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <span className="text-[var(--ink2)]">Nama File</span>
                    <p className="font-medium truncate text-[var(--ink)]" title={previewData.fileName}>
                      {previewData.fileName}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[var(--ink2)]">Ukuran File</span>
                    <p className="font-medium text-[var(--ink)]">
                      {previewData.fileSizeFormatted}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[var(--ink2)]">
                      Estimasi Statement SQL
                    </span>
                    <p className="font-medium text-[var(--ink)] tabular-nums">
                      {previewData.statementCount.toLocaleString()} statements
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[var(--ink2)]">Status Validasi</span>
                    <p className="font-medium text-[var(--ok)]">
                      Valid Dump PostgreSQL
                    </p>
                  </div>
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <span className="block font-medium text-[var(--ink2)]">
                  Pratinjau Header File Dump:
                </span>
                <pre className="w-full max-w-full rounded-lg p-3 bg-[var(--sunken)] text-[var(--ink)] border border-[var(--line)] font-mono text-[13px] leading-relaxed max-h-36 overflow-y-auto overflow-x-auto whitespace-pre-wrap break-all overscroll-contain">
                  {previewData.previewLines.join("\n")}
                </pre>
              </div>

              <div className="rounded-r-lg border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] p-4 space-y-1">
                <p className="font-bold text-[var(--danger)]">
                  PERINGATAN OPERASI DESTRUKTIF
                </p>
                <p className="text-[var(--ink)] leading-relaxed break-words">
                  Restore database akan <strong>MENGHAPUS dan MENIMPA</strong>{" "}
                  seluruh data saat ini dengan data dari file backup. Proses ini
                  tidak dapat dibatalkan.
                </p>
              </div>

              <div className="min-w-0 rounded-lg border border-[var(--danger)] bg-[var(--surface)] p-4 hrd-field">
                <Label htmlFor="confirmCode">
                  Ketik kata &quot;RESTORE&quot; di bawah ini untuk konfirmasi:
                </Label>
                <Input
                  id="confirmCode"
                  type="text"
                  placeholder="Ketik RESTORE"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="w-full min-w-0 font-mono tracking-wider uppercase border-[var(--danger)]"
                />
              </div>
            </div>
          )}

          <DialogFooter className="min-w-0 mt-4 border-t border-[var(--line)] pt-4 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPreviewDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={confirmText.trim().toUpperCase() !== "RESTORE"}
              onClick={handleExecuteRestore}
            >
              Eksekusi Restore Database
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isRestoring} onOpenChange={() => {}}>
        <DialogContent className="max-w-md p-6 text-center [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Proses Restore Database</DialogTitle>
            <DialogDescription>
              Database sedang diproses untuk restore data.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <h3 className="text-[17px] font-bold text-[var(--ink)]">
              Sedang Merestore Database...
            </h3>
            <p className="text-[14px] text-[var(--ink2)] max-w-xs mx-auto">
              Proses <code>psql</code> sedang merestore data. Mohon tunggu dan{" "}
              <strong className="text-[var(--ink)]">jangan menutup</strong>{" "}
              halaman ini.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
