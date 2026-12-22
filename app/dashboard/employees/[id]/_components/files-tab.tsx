"use client";

import type React from "react";
import { useRef, useState } from "react";
import {
  BentoGrid,
  BentoTile,
  EmptyState,
  FormField,
  Tag,
  TagList,
} from "@/components/ui/hrd";
import { employeeAPI } from "@/lib/api";
import {
  compressImageFile,
  formatFileSizeLabel,
  isCompressibleImageFile,
} from "@/lib/image-compress";

const KATEGORI_DOKUMEN_OPTIONS = [
  { value: "KTP", label: "KTP" },
  { value: "KK", label: "Kartu Keluarga (KK)" },
  { value: "IJAZAH", label: "Ijazah" },
  { value: "SKCK", label: "SKCK" },
  { value: "PAS_FOTO", label: "Pas Foto" },
  { value: "KONTRAK_PKB", label: "Kontrak / PKB" },
  { value: "SURAT_LAMARAN", label: "Surat Lamaran" },
  { value: "PAKLARING", label: "Paklaring" },
  { value: "BPJS", label: "BPJS" },
  { value: "NPWP", label: "NPWP" },
  { value: "LAINNYA", label: "Lainnya" },
] as const;

const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);
const MAX_DOKUMEN_SIZE = 10 * 1024 * 1024;
const MAX_PRECOMPRESS_IMAGE_SIZE = 25 * 1024 * 1024;

interface FilesTabProps {
  employeeId: string;
  isHRD: boolean;
  filesLoading: boolean;
  uploadedFiles: any[];
  employee: any;
  setPreviewFile: (file: any) => void;
  setPreviewUrl: (url: string | null) => void;
  onRefreshFiles: () => Promise<void> | void;
}

export function FilesTab({
  employeeId,
  isHRD,
  filesLoading,
  uploadedFiles,
  employee,
  setPreviewFile,
  setPreviewUrl,
  onRefreshFiles,
}: FilesTabProps) {
  const [kategori, setKategori] = useState<string>("KTP");
  const [judul, setJudul] = useState("");
  const [catatan, setCatatan] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resolveFileServeUrl = (file: any) => {
    if (file.kategori === "Foto Profil") {
      return employeeAPI.getFotoUrl(String(employee?.id || employeeId));
    }
    return employeeAPI.getFileServeUrl(
      String(employee?.id || employeeId),
      file.path
    );
  };

  const handlePreview = async (file: any) => {
    setPreviewFile(file);
    try {
      const fileUrl = resolveFileServeUrl(file);
      const blob = await employeeAPI.fetchProtectedFileBlob(fileUrl);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    } catch {
      setPreviewUrl(null);
    }
  };

  const handleDownload = async (file: any) => {
    try {
      const fileUrl = resolveFileServeUrl(file);
      const blob = await employeeAPI.fetchProtectedFileBlob(fileUrl);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const downloadName = String(file.namaFileAsli || file.nama || "dokumen");
      a.download = downloadName.replace(/[^a-zA-Z0-9._-]/g, "_");
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert("Gagal mengunduh file");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFormError("");
    setFormSuccess("");
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const mime = String(file.type || "").toLowerCase();
    if (!ALLOWED_MIME.has(mime)) {
      setFormError("Format file harus PDF, JPG, atau PNG.");
      setSelectedFile(null);
      e.target.value = "";
      return;
    }

    const maxAllowedBeforeProcess = isCompressibleImageFile(file)
      ? MAX_PRECOMPRESS_IMAGE_SIZE
      : MAX_DOKUMEN_SIZE;

    if (file.size > maxAllowedBeforeProcess) {
      setFormError(
        isCompressibleImageFile(file)
          ? "Ukuran gambar awal maksimal 25MB."
          : "Ukuran file PDF maksimal 10MB."
      );
      setSelectedFile(null);
      e.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!selectedFile) {
      setFormError("Silakan pilih file PDF, JPG, atau PNG terlebih dahulu.");
      return;
    }

    if (kategori === "LAINNYA" && !judul.trim()) {
      setFormError("Judul dokumen wajib diisi untuk kategori Lainnya.");
      return;
    }

    try {
      setUploading(true);
      let fileToUpload = selectedFile;
      let compressNote = "";

      if (isCompressibleImageFile(selectedFile)) {
        setUploadStage("Mengompres gambar...");
        const result = await compressImageFile(selectedFile, {
          maxDimension: 1600,
          maxSizeBytes: 900 * 1024,
          minCompressThresholdBytes: 350 * 1024,
        });
        fileToUpload = result.file;
        if (result.compressed) {
          compressNote = ` (dikompres dari ${formatFileSizeLabel(result.originalSize)} ke ${formatFileSizeLabel(result.finalSize)})`;
        }
      }

      if (fileToUpload.size > MAX_DOKUMEN_SIZE) {
        setFormError("Ukuran file setelah diproses masih melebihi 10MB.");
        return;
      }

      setUploadStage("Mengunggah 0%...");
      await employeeAPI.uploadDokumen(employeeId, {
        file: fileToUpload,
        kategori,
        judul: judul.trim() || undefined,
        catatan: catatan.trim() || undefined,
        onProgress: (pct) => {
          setUploadStage(
            pct >= 100 ? "Menyimpan di server..." : `Mengunggah ${pct}%...`
          );
        },
      });

      setJudul("");
      setCatatan("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFormSuccess(`Dokumen kelengkapan berhasil diunggah${compressNote}.`);
      await onRefreshFiles();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal mengunggah dokumen."
      );
    } finally {
      setUploading(false);
      setUploadStage("");
    }
  };

  const handleDeleteDokumen = async (file: any) => {
    if (!file?.dokumenId) return;
    const confirmed = window.confirm(
      `Hapus dokumen "${file.nama}"? File fisik juga akan dihapus.`
    );
    if (!confirmed) return;

    setFormError("");
    setFormSuccess("");
    try {
      setDeletingId(String(file.dokumenId));
      await employeeAPI.deleteDokumen(employeeId, String(file.dokumenId));
      setFormSuccess("Dokumen berhasil dihapus.");
      await onRefreshFiles();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menghapus dokumen."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <BentoGrid>
      {isHRD && (
        <BentoTile
          span={12}
          title="Persiapkan dokumen"
          subtitle="Unggah dokumen kelengkapan karyawan (PDF maks 10MB · gambar JPG/PNG otomatis dikompres)"
        >
          <form onSubmit={handleUploadSubmit} className="grid gap-3.5">
            <div className="hrd-form cols4 items-end">
              <FormField label="Kategori dokumen" htmlFor="dok-kategori">
                <select
                  id="dok-kategori"
                  className="hrd-select"
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  disabled={uploading}
                >
                  {KATEGORI_DOKUMEN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                label={
                  kategori === "LAINNYA"
                    ? "Judul dokumen (wajib)"
                    : "Judul dokumen (opsional)"
                }
                htmlFor="dok-judul"
              >
                <input
                  id="dok-judul"
                  type="text"
                  className="hrd-input"
                  placeholder={
                    kategori === "LAINNYA"
                      ? "Misal: Surat Keterangan Sehat"
                      : "Kosongkan untuk pakai nama kategori"
                  }
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  maxLength={150}
                  disabled={uploading}
                />
              </FormField>

              <FormField label="Catatan (opsional)" htmlFor="dok-catatan">
                <input
                  id="dok-catatan"
                  type="text"
                  className="hrd-input"
                  placeholder="Keterangan tambahan"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={255}
                  disabled={uploading}
                />
              </FormField>

              <FormField label="File dokumen" htmlFor="dok-file">
                <input
                  ref={fileInputRef}
                  id="dok-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  className="hrd-input"
                  onChange={handleFileChange}
                  disabled={uploading}
                />
              </FormField>
            </div>

            {formError && (
              <p className="m-0 text-[14px] text-[var(--danger)]" role="alert">
                {formError}
              </p>
            )}
            {formSuccess && (
              <p className="m-0 text-[14px] text-[var(--ok)]">{formSuccess}</p>
            )}

            <div className="hrd-actions">
              <button
                type="submit"
                className="hrd-btn primary"
                disabled={uploading}
              >
                {uploading ? uploadStage || "Mengunggah..." : "Upload dokumen"}
              </button>
              {selectedFile && (
                <span className="dim text-[13px]">
                  Dipilih: {selectedFile.name} (
                  {formatFileSizeLabel(selectedFile.size)}
                  {isCompressibleImageFile(selectedFile) && selectedFile.size > 350 * 1024
                    ? " · akan dikompres otomatis"
                    : ""}
                  )
                </span>
              )}
            </div>
          </form>
        </BentoTile>
      )}

      <BentoTile
        span={12}
        title="Daftar dokumen"
        subtitle="Semua dokumen kelengkapan karyawan, foto profil, dokumen PKB, bukti pelanggaran, dan slip gaji"
      >
        {!isHRD && formError && (
          <p className="mb-3 text-[14px] text-[var(--danger)]" role="alert">
            {formError}
          </p>
        )}

        {filesLoading ? (
          <div className="h-[220px] rounded-lg border border-[var(--line)] bg-[var(--sunken)]" />
        ) : uploadedFiles.length === 0 ? (
          <EmptyState
            title="Belum ada file yang di-upload"
            description="Dokumen kelengkapan karyawan, foto profil, dokumen PKB, bukti pelanggaran, dan slip gaji akan muncul di sini."
          />
        ) : (
          <div className="grid gap-4">
            <TagList>
              {Array.from(new Set(uploadedFiles.map((f) => f.kategori))).map(
                (kat) => {
                  const count = uploadedFiles.filter(
                    (f) => f.kategori === kat
                  ).length;
                  return (
                    <Tag key={String(kat)}>
                      {String(kat)} ({count})
                    </Tag>
                  );
                }
              )}
            </TagList>

            <div className="hrd-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Nama file</th>
                    <th>Kategori</th>
                    <th>Tipe</th>
                    <th>Ukuran</th>
                    <th>Tanggal</th>
                    <th>Keterangan</th>
                    <th className="right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {uploadedFiles.map((file) => (
                    <tr key={file.id}>
                      <td className="strong">{file.nama}</td>
                      <td>
                        <Tag>{file.kategori}</Tag>
                      </td>
                      <td className="dim uppercase">{file.tipe}</td>
                      <td className="dim">
                        {file.ukuran
                          ? file.ukuran > 1024 * 1024
                            ? `${(file.ukuran / (1024 * 1024)).toFixed(1)} MB`
                            : `${(file.ukuran / 1024).toFixed(1)} KB`
                          : "-"}
                      </td>
                      <td className="dim">
                        {file.tanggal
                          ? new Date(file.tanggal).toLocaleDateString("id-ID")
                          : "-"}
                      </td>
                      <td className="dim">{file.keterangan || "-"}</td>
                      <td className="right">
                        <div className="inline-flex items-center gap-1.5">
                          {(file.tipe === "image" || file.tipe === "pdf") && (
                            <button
                              type="button"
                              className="hrd-btn sm"
                              onClick={() => handlePreview(file)}
                            >
                              Preview
                            </button>
                          )}
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={() => handleDownload(file)}
                          >
                            Unduh
                          </button>
                          {isHRD &&
                            file.source === "dokumen_karyawan" &&
                            file.dokumenId && (
                              <button
                                type="button"
                                className="hrd-btn sm danger"
                                disabled={deletingId === String(file.dokumenId)}
                                onClick={() => handleDeleteDokumen(file)}
                              >
                                {deletingId === String(file.dokumenId)
                                  ? "Menghapus..."
                                  : "Hapus"}
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </BentoTile>
    </BentoGrid>
  );
}
