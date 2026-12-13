"use client";

import { BentoTile, Tag } from "@/components/ui/hrd";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Alert, AlertDescription } from "@/components/ui/feedback/alert";
import type { ImportErrorRow, ImportSummary } from "./types";

const IMPORT_GUIDE_ROWS = [
  {
    kolom: "departemen",
    nilai: "Blending | Packing | Sales | Staff | Linting",
    catatan: "Gunakan salah satu nilai ini saja.",
  },
  {
    kolom: "jabatan",
    nilai: "Karyawan | Supervisor | Manager",
    catatan: "Penulisan mengikuti template.",
  },
  {
    kolom: "statusKaryawan",
    nilai: "TETAP | KONTRAK",
    catatan: "Isi salah satu agar validasi lolos.",
  },
  {
    kolom: "lokasiDefault",
    nilai: "PJP | SP | PRIMA",
    catatan: "Kode lokasi wajib persis seperti ini.",
  },
  {
    kolom: "gajiPerBulan / gajiPerHari",
    nilai: "Boleh dikosongkan (opsional).",
    catatan: "Boleh bulanan walau bukan Staff (contoh: motoris).",
  },
  {
    kolom: "tanggalMasuk",
    nilai: "YYYY-MM-DD",
    catatan: "Contoh: 2026-04-08.",
  },
  {
    kolom: "nik",
    nilai: "Angka tanpa spasi/simbol",
    catatan: "NIK harus unik (tidak boleh duplikat).",
  },
] as const;

type ImportExcelCardProps = {
  isImporting: boolean;
  importError: string;
  importMessage: string;
  importSummary: ImportSummary | null;
  importErrors: ImportErrorRow[];
  selectedImportFile: File | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadTemplate: () => void;
  onImport: () => void;
};

export function ImportExcelCard({
  isImporting,
  importError,
  importMessage,
  importSummary,
  importErrors,
  selectedImportFile,
  onFileChange,
  onDownloadTemplate,
  onImport,
}: ImportExcelCardProps) {
  return (
    <BentoTile title="Import Massal Karyawan">
      <p className="mb-4 text-[14px] text-[var(--ink2)]">
        Download template Excel, isi data karyawan, lalu upload kembali untuk import massal.
      </p>

      <div className="space-y-5">
        <div className="border border-[var(--line)] bg-[var(--sunken)] p-4 space-y-3">
          <p className="text-[14px] font-medium text-[var(--ink)]">
            Tutorial Pengisian (Agar Tidak Salah Ketik)
          </p>
          <p className="text-[14px] text-[var(--ink2)]">
            Pastikan nilai kolom mengikuti format berikut supaya proses import tidak gagal.
          </p>
          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Kolom</th>
                  <th>Nilai yang Benar</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {IMPORT_GUIDE_ROWS.map((item) => (
                  <tr key={item.kolom}>
                    <td className="font-medium text-[var(--ink)]">
                      {item.kolom}
                    </td>
                    <td>{item.nilai}</td>
                    <td className="text-[var(--ink2)]">{item.catatan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[14px] text-[var(--ink2)]">
            Tips: gunakan tombol{" "}
            <strong className="font-medium text-[var(--ink)]">
              Download Template Excel
            </strong>{" "}
            agar nama kolom dan contoh nilai sudah sesuai standar sistem.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-[14px] text-[var(--ink)]">
            1. Download template Excel, isi data karyawan, lalu upload kembali.
          </p>
          <Button type="button" variant="outline" onClick={onDownloadTemplate}>
            Download Template Excel
          </Button>
        </div>

        <div className="space-y-2">
          <p className="text-[14px] text-[var(--ink)]">
            2. Upload file Excel yang sudah diisi:
          </p>
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <Input type="file" accept=".xlsx" onChange={onFileChange} />
            <Button
              type="button"
              onClick={onImport}
              disabled={isImporting || !selectedImportFile}
            >
              {isImporting ? "Sedang Memproses..." : "Upload & Import"}
            </Button>
          </div>
          {isImporting && (
            <p className="text-[14px] text-[var(--ink)] font-medium mt-2">
              Sedang mengupload dan memproses data Excel, mohon tunggu...
            </p>
          )}
        </div>

        {importError && (
          <Alert variant="destructive">
            <AlertDescription>{importError}</AlertDescription>
          </Alert>
        )}

        {importMessage && (
          <Alert>
            <AlertDescription>{importMessage}</AlertDescription>
          </Alert>
        )}

        {importSummary && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
              <p className="text-[14px] text-[var(--ink2)]">Total</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--ink)]">
                {importSummary.total}
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
              <p className="text-[14px] text-[var(--ink2)]">Valid</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--ink)]">
                {importSummary.valid}
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
              <p className="text-[14px] text-[var(--ink2)]">Invalid</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--warn)]">
                {importSummary.invalid}
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
              <p className="text-[14px] text-[var(--ink2)]">Berhasil Import</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--ok)]">
                {importSummary.imported}
              </p>
            </div>
            <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
              <p className="text-[14px] text-[var(--ink2)]">Gagal API</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--danger)]">
                {importSummary.failed}
              </p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <p className="text-[14px] font-medium text-[var(--ink)]">
              Hasil import
            </p>
            {importErrors.length > 0 && <Tag>{importErrors.length} error</Tag>}
          </div>
          {importErrors.length > 0 ? (
            <div className="hrd-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Baris</th>
                    <th>Nama</th>
                    <th>Error</th>
                  </tr>
                </thead>
                <tbody>
                  {importErrors.map((item, index) => (
                    <tr key={`${item.row}-${index}`}>
                      <td className="right tabular-nums">{item.row}</td>
                      <td>{item.nama}</td>
                      <td className="text-[var(--danger)]">{item.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[14px] text-[var(--ink2)]">
              Belum ada error validasi.
            </p>
          )}
        </div>
      </div>
    </BentoTile>
  );
}
