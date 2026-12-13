"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Input } from "@/components/ui/form/input";
import { employeeAPI } from "@/lib/api";
import { printPKBPDF, downloadPKBPDF } from "@/lib/utils";
import type { PKBData, TipeUpahPKB } from "@/lib/pkb-template";
import { getDefaultPKBData } from "@/lib/pkb-template";
import type { PKBDocxPayload, PKBDivision } from "@/lib/pkb-docx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/form/select";
import {
  PageHeader,
  BentoGrid,
  BentoTile,
  StickyActionBar,
  ErrorBanner,
  LoadingSkeleton,
  StatusText,
} from "@/components/ui/hrd";

// Infer tipe upah dari divisi
function inferTipeUpah(divisi?: string): TipeUpahPKB {
  const div = (divisi || "").toLowerCase();
  if (div.includes("staff")) return "per_bulan";
  if (div.includes("sales")) return "per_hari";
  if (div.includes("blend")) return "per_kg";
  return "per_pack";
}

const TIPE_UPAH_OPTIONS: { value: TipeUpahPKB; label: string }[] = [
  { value: "per_pack", label: "Per Pack (Borongan Pengemasan)" },
  { value: "per_kg", label: "Per Kilogram (Borongan Pengolahan Tembakau)" },
  { value: "per_bulan", label: "Per Bulan (Staff)" },
  { value: "per_hari", label: "Per Hari (Staff/Marketing)" },
];

function inferDivision(tipeUpah: TipeUpahPKB, divisi?: string): PKBDivision {
  const div = (divisi || "").toLowerCase();
  if (div.includes("pack")) return "packing";
  if (div.includes("blend")) return "blending";
  if (div.includes("staff")) return "staff";
  if (div.includes("sales")) return "sales";
  if (tipeUpah === "per_pack") return "packing";
  if (tipeUpah === "per_kg") return "blending";
  if (tipeUpah === "per_bulan") return "staff";
  return "sales";
}

const ROLE_OPTIONS: Array<"Supervisor" | "Karyawan" | "Manager"> = ["Supervisor", "Karyawan", "Manager"];

export default function PKBPage() {
  const router = useRouter();
  const params = useParams();
  const employeeId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPkb, setUploadingPkb] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState("");
  const [error, setError] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [employee, setEmployee] = useState<any>(null);
  const [formData, setFormData] = useState<Partial<PKBData>>({});
  const [pkbDokumenTtd, setPkbDokumenTtd] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    if (employeeId) {
      fetchEmployee();
    }
  }, [employeeId]);

  const fetchEmployee = async () => {
    try {
      setLoading(true);
      setError("");
      const [detailRes, pkbRes] = await Promise.all([
        employeeAPI.getById(employeeId),
        employeeAPI.getPKB(employeeId).catch(() => null),
      ]);
      const karyawan = detailRes.karyawan;

      if (!karyawan || String(karyawan.id) !== String(employeeId)) {
        throw new Error("Karyawan tidak ditemukan");
      }

      setEmployee(karyawan);

      const defaults = getDefaultPKBData();

      // Jika ada PKB tersimpan, gunakan datanya
      const pkb = pkbRes && typeof pkbRes === "object" && !("error" in pkbRes) ? pkbRes : null;
      const tanggalPkb = pkb?.tanggalPerjanjian
        ? new Date(pkb.tanggalPerjanjian).toISOString().split("T")[0]
        : karyawan.tanggalMasuk
          ? new Date(karyawan.tanggalMasuk).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0];

      setPkbDokumenTtd(pkb?.dokumenTtd ?? null);

      const tipeUpah = (pkb?.tipeUpah as TipeUpahPKB) ?? inferTipeUpah(karyawan.departemen);
      const gajiPerHari = Number(karyawan.gajiPerHari ?? 0) || undefined;
      const gajiPerBulan = Number(karyawan.gajiPerBulan ?? 0) || undefined;
      const gajiKaryawan =
        tipeUpah === "per_bulan"
          ? (gajiPerBulan ?? gajiPerHari)
          : (gajiPerHari ?? gajiPerBulan);
      const nominalDefaultTipe =
        tipeUpah === "per_hari" ? 68450 : tipeUpah === "per_kg" ? 3400 : tipeUpah === "per_bulan" ? 1500000 : 3000;
      const nominalUpah = pkb?.nominalUpah ?? pkb?.upahPerPack ?? (gajiKaryawan ?? nominalDefaultTipe);
      const bonusNominal = pkb?.bonusNominal ?? pkb?.bonusPerPack ?? defaults.bonusNominal ?? 250;
      const catatanPembayaran =
        pkb?.catatanPembayaran ?? (tipeUpah === "per_bulan" ? "yang akan dibayarkan setiap akhir bulan" : "yang akan dibayarkan setiap hari Sabtu");

      setFormData({
        ...defaults,
        pihak1Nama: pkb?.pihak1Nama ?? defaults.pihak1Nama ?? "Moch Syaeful Ikhsan",
        pihak1Nik: pkb?.pihak1Nik ?? defaults.pihak1Nik ?? "3279011207160002",
        pihak1Jabatan: pkb?.pihak1Jabatan ?? defaults.pihak1Jabatan ?? "Direktur",
        pihak1TandaTangan: pkb?.pihak1TandaTangan ?? defaults.pihak1TandaTangan ?? "Moch Syaeful Ikhsan",
        pihak2Nama: pkb?.pihak2Nama ?? karyawan.namaLengkap ?? karyawan.name ?? "",
        pihak2Nik: pkb?.pihak2Nik ?? karyawan.nik ?? karyawan.noKtp ?? "",
        pihak2Jabatan: pkb?.pihak2Jabatan ?? karyawan.departemen ?? "",
        peranKaryawan: (pkb?.peranKaryawan as PKBData["peranKaryawan"]) ?? ((ROLE_OPTIONS.includes(karyawan.jabatan) ? karyawan.jabatan : "Karyawan") as PKBData["peranKaryawan"]),
        pihak2Alamat: pkb?.pihak2Alamat ?? karyawan.alamat ?? "",
        pihak2TandaTangan: pkb?.pihak2TandaTangan ?? karyawan.namaLengkap ?? karyawan.name ?? "",
        tipeUpah,
        nominalUpah: typeof nominalUpah === "number" ? nominalUpah : Number(nominalUpah) || 3000,
        bonusNominal: typeof bonusNominal === "number" ? bonusNominal : Number(bonusNominal) || 250,
        catatanPembayaran,
        upahPerPack: nominalUpah,
        bonusPerPack: bonusNominal,
        tanggalPerjanjian: tanggalPkb,
      });
    } catch (err) {
      setError("Gagal memuat data karyawan");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: keyof PKBData, value: string | number) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "pihak2Nama") {
        next.pihak2TandaTangan = value as string;
      }
      return next;
    });
  };

  const getPKBData = (): PKBData => {
    const defaults = getDefaultPKBData();
    const tipeUpah = (formData.tipeUpah as TipeUpahPKB) ?? "per_pack";
    const nominal = Number(formData.nominalUpah ?? formData.upahPerPack) || 3000;
    const bonus = Number(formData.bonusNominal ?? formData.bonusPerPack) || 250;
    return {
      pihak1Nama: formData.pihak1Nama ?? defaults.pihak1Nama ?? "Moch Syaeful Ikhsan",
      pihak1Nik: formData.pihak1Nik ?? defaults.pihak1Nik ?? "3279011207160002",
      pihak1Jabatan: formData.pihak1Jabatan ?? defaults.pihak1Jabatan ?? "Direktur",
      pihak1TandaTangan: formData.pihak1TandaTangan ?? defaults.pihak1TandaTangan ?? "Moch Syaeful Ikhsan",
      pihak2Nama: formData.pihak2Nama ?? employee?.namaLengkap ?? "",
      pihak2Nik: formData.pihak2Nik ?? employee?.nik ?? "",
      pihak2Jabatan: formData.pihak2Jabatan ?? employee?.departemen ?? "",
      peranKaryawan: formData.peranKaryawan ?? "Karyawan",
      pihak2Alamat: formData.pihak2Alamat ?? employee?.alamat ?? "",
      pihak2TandaTangan: formData.pihak2TandaTangan ?? formData.pihak2Nama ?? employee?.namaLengkap ?? "",
      tipeUpah,
      nominalUpah: nominal,
      bonusNominal: tipeUpah === "per_pack" ? bonus : undefined,
      catatanPembayaran:
        tipeUpah === "per_hari"
          ? (formData.catatanPembayaran || "yang akan dibayarkan setiap hari Sabtu")
          : tipeUpah === "per_bulan"
            ? (formData.catatanPembayaran || "yang akan dibayarkan setiap akhir bulan")
            : undefined,
      upahPerPack: nominal,
      bonusPerPack: bonus,
      tanggalPerjanjian: formData.tanggalPerjanjian ?? new Date().toISOString().split("T")[0],
    };
  };

  const getPKBDocxPayload = (): PKBDocxPayload => {
    const base = getPKBData();
    const division = inferDivision(base.tipeUpah, formData.pihak2Jabatan ?? employee?.departemen);
    return { ...base, division };
  };

  const handlePrint = async () => {
    setPdfError("");
    try {
      const pkbData = getPKBDocxPayload();
      await printPKBPDF(pkbData);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Gagal print PKB");
    }
  };

  const handleDownload = async () => {
    setPdfError("");
    try {
      const pkbData = getPKBDocxPayload();
      await downloadPKBPDF(pkbData);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Gagal download PKB");
    }
  };

  const handlePreview = async () => {
    setPdfError("");
    setLoadingPreview(true);
    setPreviewHtml(null);
    try {
      const pkbData = getPKBDocxPayload();
      const res = await fetch("/api/pkb/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pkbData),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || `Gagal generate preview (HTTP ${res.status})`);
      }
      const html = await res.text();
      setPreviewHtml(html);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Gagal memuat preview PKB");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleUploadPkbDokumen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !employeeId) return;
    setUploadingPkb(true);
    setPdfError("");
    try {
      const res = await employeeAPI.uploadPkbDokumen(employeeId, file);
      setPkbDokumenTtd(res?.dokumenTtd ?? file.name);
      setSaveSuccess("Dokumen PKB tandatangan berhasil diupload.");
      setTimeout(() => setSaveSuccess(""), 4000);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Gagal upload dokumen PKB");
    } finally {
      setUploadingPkb(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess("");
    setPdfError("");
    try {
      const pkbData = getPKBData();
      await employeeAPI.savePKB(employeeId, {
        pihak1Nama: pkbData.pihak1Nama,
        pihak1Nik: pkbData.pihak1Nik,
        pihak1Jabatan: pkbData.pihak1Jabatan,
        pihak1TandaTangan: pkbData.pihak1TandaTangan,
        pihak2Nama: pkbData.pihak2Nama,
        pihak2Nik: pkbData.pihak2Nik,
        pihak2Jabatan: pkbData.pihak2Jabatan,
        peranKaryawan: pkbData.peranKaryawan,
        pihak2Alamat: pkbData.pihak2Alamat,
        pihak2TandaTangan: pkbData.pihak2TandaTangan,
        tipeUpah: pkbData.tipeUpah,
        nominalUpah: pkbData.nominalUpah,
        bonusNominal: pkbData.bonusNominal,
        catatanPembayaran: pkbData.catatanPembayaran,
        upahPerPack: pkbData.nominalUpah,
        bonusPerPack: pkbData.bonusNominal ?? pkbData.bonusPerPack,
        tanggalPerjanjian: pkbData.tanggalPerjanjian,
      });
      setSaveSuccess("PKB berhasil disimpan ke database.");
      setTimeout(() => setSaveSuccess(""), 3000);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Gagal menyimpan PKB");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (error || !employee) {
    return (
      <ErrorBanner
        message={error || "Karyawan tidak ditemukan"}
        onRetry={() => router.push("/dashboard/employees")}
        retryLabel="Kembali ke karyawan"
      />
    );
  }

  return (
    <div>
      <PageHeader
        backHref={`/dashboard/employees/${employeeId}`}
        backLabel="Kembali ke detail karyawan"
        title="Generate Perjanjian Kerja Bersama (PKB)"
        description="Sesuaikan data pihak I, pihak II, ketentuan upah, dan cetak PKB"
      />

      {pdfError && (
        <div className="mb-3.5">
          <ErrorBanner message={pdfError} />
        </div>
      )}
      {saveSuccess && (
        <div className="hrd-tile mb-3.5 border-[var(--ok)] text-[var(--ok)] text-[14px]">
          {saveSuccess}
        </div>
      )}

      <form>
        <BentoGrid>
          <BentoTile
            span={6}
            title="Pihak I (Perusahaan)"
            subtitle="Data perwakilan perusahaan — default Moch Syaeful Ikhsan"
          >
            <div className="hrd-form cols1">
              <div className="hrd-field">
                <label htmlFor="pihak1Nama">Nama</label>
                <Input
                  id="pihak1Nama"
                  value={formData.pihak1Nama ?? ""}
                  onChange={(e) => handleChange("pihak1Nama", e.target.value)}
                  placeholder="Moch Syaeful Ikhsan"
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="pihak1Nik">NIK</label>
                <Input
                  id="pihak1Nik"
                  value={formData.pihak1Nik ?? ""}
                  onChange={(e) => handleChange("pihak1Nik", e.target.value)}
                  placeholder="3279011207160002"
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="pihak1Jabatan">Jabatan</label>
                <Input
                  id="pihak1Jabatan"
                  value={formData.pihak1Jabatan ?? ""}
                  onChange={(e) => handleChange("pihak1Jabatan", e.target.value)}
                  placeholder="Direktur"
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="pihak1TandaTangan">
                  Tanda tangan (nama di bawah)
                </label>
                <Input
                  id="pihak1TandaTangan"
                  value={formData.pihak1TandaTangan ?? ""}
                  onChange={(e) =>
                    handleChange("pihak1TandaTangan", e.target.value)
                  }
                  placeholder="Moch Syaeful Ikhsan"
                />
              </div>
            </div>
          </BentoTile>

          <BentoTile
            span={6}
            title="Pihak II (Karyawan)"
            subtitle="Terisi otomatis dari profil karyawan; dapat disesuaikan"
          >
            <div className="hrd-form">
              <div className="hrd-field">
                <label htmlFor="pihak2Nama">Nama</label>
                <Input
                  id="pihak2Nama"
                  value={formData.pihak2Nama ?? ""}
                  onChange={(e) => handleChange("pihak2Nama", e.target.value)}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="pihak2Nik">NIK</label>
                <Input
                  id="pihak2Nik"
                  value={formData.pihak2Nik ?? ""}
                  onChange={(e) => handleChange("pihak2Nik", e.target.value)}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="pihak2Jabatan">Divisi</label>
                <Input
                  id="pihak2Jabatan"
                  value={formData.pihak2Jabatan ?? ""}
                  onChange={(e) =>
                    handleChange("pihak2Jabatan", e.target.value)
                  }
                  placeholder="Contoh: BLENDING, PACKING, SALES"
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="peranKaryawan">Role karyawan</label>
                <Select
                  value={(formData.peranKaryawan as string) ?? "Karyawan"}
                  onValueChange={(v) =>
                    handleChange("peranKaryawan" as keyof PKBData, v)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field full">
                <label htmlFor="pihak2Alamat">Alamat</label>
                <Input
                  id="pihak2Alamat"
                  value={formData.pihak2Alamat ?? ""}
                  onChange={(e) => handleChange("pihak2Alamat", e.target.value)}
                />
              </div>
              <div className="hrd-field full">
                <label htmlFor="pihak2TandaTangan">
                  Tanda tangan (nama di bawah)
                </label>
                <Input
                  id="pihak2TandaTangan"
                  value={formData.pihak2TandaTangan ?? ""}
                  onChange={(e) =>
                    handleChange("pihak2TandaTangan", e.target.value)
                  }
                  placeholder="Sesuai nama karyawan"
                />
              </div>
            </div>
          </BentoTile>

          <BentoTile
            span={8}
            title="Ketentuan upah"
            subtitle="Pilih tipe upah sesuai divisi atau jabatan karyawan"
          >
            <div className="hrd-form">
              <div className="hrd-field">
                <label htmlFor="tipeUpah">Tipe upah (divisi)</label>
                <Select
                  value={formData.tipeUpah ?? "per_pack"}
                  onValueChange={(v) => handleChange("tipeUpah", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih tipe upah" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPE_UPAH_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="hrd-field">
                <label htmlFor="tanggalPerjanjian">Tanggal perjanjian</label>
                <Input
                  id="tanggalPerjanjian"
                  type="date"
                  value={formData.tanggalPerjanjian ?? ""}
                  onChange={(e) =>
                    handleChange("tanggalPerjanjian", e.target.value)
                  }
                />
              </div>

              {(formData.tipeUpah ?? "per_pack") === "per_pack" && (
                <>
                  <div className="hrd-field">
                    <label htmlFor="nominalUpah">Upah per pack (Rp)</label>
                    <Input
                      id="nominalUpah"
                      type="number"
                      value={formData.nominalUpah ?? formData.upahPerPack ?? 3000}
                      onChange={(e) => {
                        handleChange("nominalUpah", Number(e.target.value) || 0);
                        handleChange("upahPerPack", Number(e.target.value) || 0);
                      }}
                    />
                  </div>
                  <div className="hrd-field">
                    <label htmlFor="bonusNominal">
                      Bonus per pack jika target terlampaui (Rp)
                    </label>
                    <Input
                      id="bonusNominal"
                      type="number"
                      value={
                        formData.bonusNominal ?? formData.bonusPerPack ?? 250
                      }
                      onChange={(e) => {
                        handleChange(
                          "bonusNominal",
                          Number(e.target.value) || 0
                        );
                        handleChange("bonusPerPack", Number(e.target.value) || 0);
                      }}
                    />
                  </div>
                </>
              )}

              {(formData.tipeUpah ?? "per_pack") === "per_kg" && (
                <div className="hrd-field full">
                  <label htmlFor="nominalUpahKg">Upah per kilogram (Rp)</label>
                  <Input
                    id="nominalUpahKg"
                    type="number"
                    value={formData.nominalUpah ?? formData.upahPerPack ?? 3400}
                    onChange={(e) => {
                      handleChange("nominalUpah", Number(e.target.value) || 0);
                      handleChange("upahPerPack", Number(e.target.value) || 0);
                    }}
                  />
                  <span className="hrd-hint">
                    Teks: &quot;sebesar Rp. X / kilogram&quot;
                  </span>
                </div>
              )}

              {(formData.tipeUpah ?? "per_pack") === "per_hari" && (
                <>
                  <div className="hrd-field">
                    <label htmlFor="nominalUpahHari">Upah per hari (Rp)</label>
                    <Input
                      id="nominalUpahHari"
                      type="number"
                      value={
                        formData.nominalUpah ?? formData.upahPerPack ?? 68450
                      }
                      onChange={(e) => {
                        handleChange(
                          "nominalUpah",
                          Number(e.target.value) || 0
                        );
                        handleChange("upahPerPack", Number(e.target.value) || 0);
                      }}
                    />
                  </div>
                  <div className="hrd-field">
                    <label htmlFor="catatanPembayaran">Catatan pembayaran</label>
                    <Input
                      id="catatanPembayaran"
                      value={
                        formData.catatanPembayaran ??
                        "yang akan dibayarkan setiap hari Sabtu"
                      }
                      onChange={(e) =>
                        handleChange("catatanPembayaran", e.target.value)
                      }
                      placeholder="yang akan dibayarkan setiap hari Sabtu"
                    />
                  </div>
                </>
              )}

              {(formData.tipeUpah ?? "per_pack") === "per_bulan" && (
                <>
                  <div className="hrd-field">
                    <label htmlFor="nominalUpahBulan">
                      Gaji per bulan (Rp)
                    </label>
                    <Input
                      id="nominalUpahBulan"
                      type="number"
                      value={
                        formData.nominalUpah ?? formData.upahPerPack ?? 1500000
                      }
                      onChange={(e) => {
                        handleChange(
                          "nominalUpah",
                          Number(e.target.value) || 0
                        );
                        handleChange("upahPerPack", Number(e.target.value) || 0);
                      }}
                    />
                  </div>
                  <div className="hrd-field">
                    <label htmlFor="catatanPembayaranBulanan">
                      Catatan pembayaran
                    </label>
                    <Input
                      id="catatanPembayaranBulanan"
                      value={
                        formData.catatanPembayaran ??
                        "yang akan dibayarkan setiap akhir bulan"
                      }
                      onChange={(e) =>
                        handleChange("catatanPembayaran", e.target.value)
                      }
                      placeholder="yang akan dibayarkan setiap akhir bulan"
                    />
                  </div>
                </>
              )}
            </div>
          </BentoTile>

          <BentoTile
            span={4}
            title="Upload PKB tandatangan"
            subtitle="Upload hasil scan/foto PKB yang sudah ditandatangani"
          >
            <div className="grid gap-3">
              <label
                htmlFor="upload-pkb-ttd"
                className="hrd-btn cursor-pointer"
              >
                {uploadingPkb
                  ? "Mengupload..."
                  : "Pilih file PKB tandatangan"}
              </label>
              <input
                id="upload-pkb-ttd"
                type="file"
                accept="image/*,application/pdf"
                onChange={handleUploadPkbDokumen}
                className="hidden"
                disabled={uploadingPkb}
              />
              {pkbDokumenTtd && (
                <StatusText tone="ok">Dokumen tersimpan</StatusText>
              )}
            </div>
          </BentoTile>

          {previewHtml && (
            <BentoTile
              span={12}
              title="Preview Perjanjian Kerja Bersama"
              subtitle="Tampilan dokumen sesuai data yang diisi (area kertas tetap putih)"
            >
              <div className="hrd-paper overflow-hidden p-0">
                <iframe
                  srcDoc={previewHtml}
                  title="Preview PKB"
                  className="w-full min-h-[600px] border-0 bg-white"
                  sandbox="allow-same-origin"
                />
              </div>
            </BentoTile>
          )}
        </BentoGrid>

        <StickyActionBar>
          <button
            type="button"
            className="hrd-btn"
            onClick={() => router.back()}
          >
            Batal
          </button>
          <button
            type="button"
            className="hrd-btn"
            onClick={handlePreview}
            disabled={loadingPreview}
          >
            {loadingPreview ? "Memuat..." : "Preview PKB"}
          </button>
          <button
            type="button"
            className="hrd-btn"
            onClick={handleDownload}
          >
            Download PKB
          </button>
          <button
            type="button"
            className="hrd-btn"
            onClick={handlePrint}
          >
            Print PKB
          </button>
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Menyimpan..." : "Simpan PKB"}
          </button>
        </StickyActionBar>
      </form>
    </div>
  );
}
