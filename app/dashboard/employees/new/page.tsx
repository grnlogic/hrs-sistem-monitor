"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/form/input";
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
} from "@/components/ui/hrd";
import { employeeAPI } from "@/lib/api";
import { divisiAPI, MasterDivisiItem } from "@/lib/api/divisi";
import { printPKBPDF } from "@/lib/utils";
import type { PKBData, TipeUpahPKB } from "@/lib/pkb-template";
import { getDefaultPKBData } from "@/lib/pkb-template";
import type { PKBDocxPayload, PKBDivision } from "@/lib/pkb-docx";
import { NAMA_PT } from "@/lib/constants/perusahaan";
import ReactCrop, {
  Crop as CropType,
  PixelCrop,
  centerCrop,
  makeAspectCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

const statusOptions = [
  { label: "Aktif", value: "AKTIF" },
  { label: "Non-Aktif", value: "NON_AKTIF" },
  { label: "Cuti", value: "CUTI" },
];

const roleOptions = [
  { label: "Supervisor", value: "Supervisor" },
  { label: "Karyawan", value: "Karyawan" },
  { label: "Manager", value: "Manager" },
];

const DEFAULT_DEPARTMENTS = [
  { label: "Blending", value: "BLENDING" },
  { label: "Packing", value: "PACKING" },
  { label: "Sales", value: "SALES" },
  { label: "Staff", value: "STAFF" },
];

const LOKASI_PT_OPTIONS = [
  { label: NAMA_PT.PJP, value: "PJP" },
  { label: NAMA_PT.SP, value: "SP" },
  { label: NAMA_PT.PRIMA, value: "PRIMA" },
];

function isStaffDepartment(divisi?: string): boolean {
  return (divisi || "").toLowerCase().includes("staff");
}

function inferTipeUpah(divisi?: string, tipePenggajian?: string): TipeUpahPKB {
  if (tipePenggajian === "BULANAN") return "per_bulan";
  const div = (divisi || "").toLowerCase();
  if (div.includes("staff")) return "per_bulan";
  if (div.includes("sales")) return "per_hari";
  if (div.includes("blend")) return "per_kg";
  return "per_pack";
}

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

function getNominalUpahFromForm(gajiInput: string, tipeUpah: TipeUpahPKB): number {
  const inputNominal = Number(gajiInput);
  if (Number.isFinite(inputNominal) && inputNominal > 0) {
    return inputNominal;
  }
  if (tipeUpah === "per_hari") return 68450;
  if (tipeUpah === "per_kg") return 3400;
  if (tipeUpah === "per_bulan") return 1500000;
  return 3000;
}

const ASPECT_RATIO = 1;
const MIN_DIMENSION = 150;

function centerAspectCrop(mediaWidth: number, mediaHeight: number, aspect: number) {
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 90 }, aspect, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight
  );
}

// ==================== STEPPER UI ====================
const STEPS = [
  { id: 1, title: "1. Data Karyawan", desc: "Isi data pribadi" },
  { id: 2, title: "2. Print PKB", desc: "Cetak perjanjian kerja" },
  { id: 3, title: "3. Upload TTD", desc: "Upload dokumen TTD" },
  { id: 4, title: "4. Selesai", desc: "Konfirmasi" },
];

function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <section className="hrd-tile hrd-c12">
      <ol
        className="hrd-steps"
        style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}
      >
        {STEPS.map((s) => (
          <li
            key={s.id}
            aria-current={currentStep === s.id ? "step" : undefined}
          >
            <b>{s.title}</b>
            {s.desc}
          </li>
        ))}
      </ol>
    </section>
  );
}

// ==================== MAIN PAGE ====================
export default function NewEmployeePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pkbPrinted, setPkbPrinted] = useState(false);
  const [printingPkb, setPrintingPkb] = useState(false);
  const [pkbSnapshot, setPkbSnapshot] = useState<string | null>(null);
  const [savedEmployeeId, setSavedEmployeeId] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docUploaded, setDocUploaded] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [departmentOptions, setDepartmentOptions] = useState<{ label: string; value: string }[]>(DEFAULT_DEPARTMENTS);

  useEffect(() => {
    divisiAPI.getAll().then((list: MasterDivisiItem[]) => {
      if (list && list.length > 0) {
        const mapped = list.map((d: MasterDivisiItem) => ({
          label: d.nama.charAt(0).toUpperCase() + d.nama.slice(1).toLowerCase(),
          value: d.nama.toUpperCase(),
        }));
        setDepartmentOptions(mapped);
      }
    }).catch(() => {
      // fallback to DEFAULT_DEPARTMENTS if error
    });
  }, []);

  // Photo state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showCrop, setShowCrop] = useState(false);
  const [crop, setCrop] = useState<CropType>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [imgSrc, setImgSrc] = useState("");
  const imgRef = useRef<HTMLImageElement>(null);

  // Form data (persistent across steps)
  const [formData, setFormData] = useState({
    nik: "", namaLengkap: "", departemen: "", tipePenggajian: "HARIAN", tanggalMasuk: "", gajiPerHari: "",
    lokasiDefault: "",
    statusKaryawan: "AKTIF", roleKaryawan: "Karyawan", noHp: "", email: "", alamat: "",
    noKtp: "", npwp: "", bpjsNominal: "",
    noBpjs: "",
    tempatLahir: "", tanggalLahir: "", jenisKelamin: "", statusPernikahan: "",
    jumlahTanggungan: "", tanggalKontrak: "", batasKontrak: "", pendidikanTerakhir: "",
    atasanLangsung: "", lokasiKerja: "", tanggalKeluar: "", namaKontakDarurat: "",
    hubunganKontakDarurat: "", noTeleponKontakDarurat: "",
  });

  const updateField = (field: string, value: string) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === "departemen" && isStaffDepartment(value)) {
        updated.tipePenggajian = "BULANAN";
      }
      return updated;
    });
  };

  const isStaffSelected =
    formData.tipePenggajian === "BULANAN" || isStaffDepartment(formData.departemen);

  // ---- Photo handlers ----
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) { setError("File harus berupa gambar"); return; }
      if (file.size > 10 * 1024 * 1024) { setError("Ukuran file maksimal 10MB"); return; }
      setSelectedFile(file);
      setError("");
      setImgSrc(URL.createObjectURL(file));
      setShowCrop(true);
    }
  };

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    setCrop(centerAspectCrop(width, height, ASPECT_RATIO));
  };

  const getCroppedImg = (image: HTMLImageElement, pixelCrop: PixelCrop): Promise<Blob> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    canvas.width = pixelCrop.width;
    canvas.height = pixelCrop.height;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, pixelCrop.x * scaleX, pixelCrop.y * scaleY, pixelCrop.width * scaleX, pixelCrop.height * scaleY, 0, 0, pixelCrop.width, pixelCrop.height);
    return new Promise((resolve) => canvas.toBlob((blob) => blob && resolve(blob), "image/jpeg", 0.9));
  };

  const handleCropComplete = async () => {
    if (!imgRef.current || !completedCrop) return;
    try {
      const croppedBlob = await getCroppedImg(imgRef.current, completedCrop);
      const croppedFile = new File([croppedBlob], selectedFile?.name || "cropped.jpg", { type: "image/jpeg" });
      setSelectedFile(croppedFile);
      setPreviewUrl(URL.createObjectURL(croppedBlob));
      setShowCrop(false);
      setImgSrc("");
    } catch {
      setError("Gagal memproses foto.");
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (imgSrc) URL.revokeObjectURL(imgSrc);
    setImgSrc("");
    setShowCrop(false);
  };

  // ---- Step 1: Validation ----
  const validateStep1 = () => {
    if (!formData.nik.trim()) return "NIK harus diisi";
    if (!formData.namaLengkap.trim()) return "Nama Lengkap harus diisi";
    if (!formData.departemen) return "Divisi harus dipilih";
    if (!formData.lokasiDefault) return "Lokasi PT harus dipilih";
    if (!formData.tanggalMasuk) return "Tanggal Masuk harus diisi";
    if (!formData.gajiPerHari || Number(formData.gajiPerHari) <= 0) {
      return isStaffSelected ? "Gaji Per Bulan harus diisi" : "Gaji Per Hari harus diisi";
    }
    if (formData.bpjsNominal === "" || Number(formData.bpjsNominal) < 0) return "Potongan BPJS/Bulan harus diisi";
    if (!formData.alamat.trim()) return "Alamat harus diisi";
    if (!formData.roleKaryawan) return "Role karyawan harus dipilih";
    if (!formData.statusKaryawan) return "Status harus dipilih";
    return null;
  };

  // ---- Step 2: Print PKB ----
  const handlePrintPKB = async () => {
    setError("");
    setPrintingPkb(true);
    const defaults = getDefaultPKBData();
    const tipeUpah = inferTipeUpah(formData.departemen, formData.tipePenggajian);
    const nominalUpah = getNominalUpahFromForm(formData.gajiPerHari, tipeUpah);

    const pkbData: PKBData = {
      ...defaults,
      pihak2Nama: formData.namaLengkap,
      pihak2Nik: formData.nik,
      pihak2Jabatan: formData.departemen,
      peranKaryawan: formData.roleKaryawan as PKBData["peranKaryawan"],
      bpjs: formData.noBpjs || "-",
      bpjsKesehatanNominal: formData.bpjsNominal || "0",
      bpjsKetenagakerjaanNominal: "0",
      pihak2Alamat: formData.alamat || "",
      pihak2TandaTangan: formData.namaLengkap,
      tipeUpah,
      nominalUpah,
      bonusNominal: tipeUpah === "per_pack" ? 250 : undefined,
      catatanPembayaran:
        tipeUpah === "per_hari"
          ? "yang akan dibayarkan setiap hari Sabtu"
          : tipeUpah === "per_bulan"
            ? "yang akan dibayarkan setiap akhir bulan"
            : undefined,
      tanggalPerjanjian: formData.tanggalMasuk || new Date().toISOString().split("T")[0],
    } as PKBData;

    try {
      const payload: PKBDocxPayload = { ...pkbData, division: inferDivision(tipeUpah, formData.departemen) };
      const html = await printPKBPDF(payload);
      setPkbSnapshot(html);
      setPkbPrinted(true);
      setSuccess("PKB dibuka untuk print. Cetak dan minta karyawan tanda tangan.");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal print PKB");
    } finally {
      setPrintingPkb(false);
    }
  };

  // ---- Step 2 → 3: Save employee ----
  const handleSaveEmployee = async () => {
    setIsLoading(true);
    setError("");

    const gajiInput = Number(formData.gajiPerHari);
    const payloadGajiPerHari = isStaffSelected ? 0 : gajiInput;
    const payloadGajiPerBulan = isStaffSelected ? gajiInput : null;

    const employeeData = {
      nik: formData.nik,
      namaLengkap: formData.namaLengkap,
      email: formData.email || null,
      noHp: formData.noHp || null,
      jabatan: formData.roleKaryawan || null,
      departemen: formData.departemen,
      lokasiDefault: formData.lokasiDefault || "PJP",
      tanggalMasuk: formData.tanggalMasuk,
      gajiPerHari: payloadGajiPerHari,
      gajiPerBulan: payloadGajiPerBulan,
      statusKaryawan: formData.statusKaryawan,
      tempatLahir: formData.tempatLahir || null,
      tanggalLahir: formData.tanggalLahir || null,
      jenisKelamin: formData.jenisKelamin || null,
      alamat: formData.alamat || null,
      noKtp: formData.noKtp || null,
      npwp: formData.npwp || null,
      bpjsKesehatan: formData.bpjsNominal || null,
      bpjsKetenagakerjaan: null,
      statusPernikahan: formData.statusPernikahan || null,
      jumlahTanggungan: formData.jumlahTanggungan || null,
      tanggalKontrak: formData.tanggalKontrak || null,
      batasKontrak: formData.batasKontrak || null,
      pendidikanTerakhir: formData.pendidikanTerakhir || null,
      atasanLangsung: formData.atasanLangsung || null,
      lokasiKerja: formData.lokasiKerja || null,
      tanggalKeluar: formData.tanggalKeluar || null,
      namaKontakDarurat: formData.namaKontakDarurat || null,
      hubunganKontakDarurat: formData.hubunganKontakDarurat || null,
      noTeleponKontakDarurat: formData.noTeleponKontakDarurat || null,
    };

    try {
      const newEmployee = await employeeAPI.create(employeeData);

      if (selectedFile && newEmployee.id) {
        try { await employeeAPI.uploadFoto(newEmployee.id.toString(), selectedFile); }
        catch (e) { console.error("Upload foto error:", e); }
      }

      // Save PKB data
      try {
        const tipeUpah = inferTipeUpah(formData.departemen, formData.tipePenggajian);
        const nominalUpah = getNominalUpahFromForm(formData.gajiPerHari, tipeUpah);
        const defaults = getDefaultPKBData();
        await employeeAPI.savePKB(newEmployee.id.toString(), {
          pihak1Nama: defaults.pihak1Nama,
          pihak1Nik: defaults.pihak1Nik,
          pihak1Jabatan: defaults.pihak1Jabatan,
          pihak2Nama: formData.namaLengkap,
          pihak2Nik: formData.nik,
          pihak2Jabatan: formData.departemen,
          peranKaryawan: formData.roleKaryawan,
          bpjs: formData.noBpjs || "-",
          bpjsKesehatanNominal: formData.bpjsNominal || "0",
          bpjsKetenagakerjaanNominal: "0",
          pihak2Alamat: formData.alamat || "",
          tipeUpah,
          nominalUpah,
          bonusNominal: tipeUpah === "per_pack" ? 250 : undefined,
          catatanPembayaran:
            tipeUpah === "per_hari"
              ? "yang akan dibayarkan setiap hari Sabtu"
              : tipeUpah === "per_bulan"
                ? "yang akan dibayarkan setiap akhir bulan"
                : undefined,
          tanggalPerjanjian: formData.tanggalMasuk,
          dokumenHtml: pkbSnapshot ?? undefined,
        });
      } catch (e) { console.error("Save PKB error:", e); }

      setSavedEmployeeId(newEmployee.id.toString());
      setStep(3);
      setSuccess("Karyawan berhasil disimpan!");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan karyawan");
    } finally {
      setIsLoading(false);
    }
  };

  // ---- Step 3: Upload signed PKB ----
  const handleUploadPKBDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !savedEmployeeId) return;
    setUploadingDoc(true);
    setError("");
    try {
      await employeeAPI.uploadPkbDokumen(savedEmployeeId, file);
      setDocUploaded(true);
      setSuccess("Dokumen PKB berhasil diupload!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal upload dokumen");
    } finally {
      setUploadingDoc(false);
    }
  };

  // ---- Navigation ----
  const goNext = () => {
    setError("");
    if (step === 1) {
      const err = validateStep1();
      if (err) { setError(err); return; }
      setStep(2);
    } else if (step === 2) {
      if (!pkbPrinted) {
        setError("Silakan cetak PKB terlebih dahulu sebelum lanjut.");
        return;
      }
      handleSaveEmployee();
    } else if (step === 3) {
      setStep(4);
    }
  };

  const goBack = () => {
    setError("");
    if (step === 2) {
      setPkbPrinted(false);
      setPkbSnapshot(null);
      setStep(1);
    }
  };

  return (
    <div>
      <PageHeader
        backHref={step <= 2 ? "/dashboard/employees" : undefined}
        backLabel={step <= 2 ? "Kembali ke karyawan" : undefined}
        title="Tambah Karyawan Baru"
        description="Lengkapi data karyawan, cetak PKB, lalu unggah dokumen bertanda tangan"
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} />
        </div>
      )}
      {success && (
        <div className="hrd-tile mb-3.5 border-[var(--ok)] text-[var(--ok)] text-[14px]">
          {success}
        </div>
      )}

      {showCrop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section className="hrd-tile w-[min(640px,100%)]">
            <div className="hrd-tile-top">
              <h2>Crop foto profil</h2>
            </div>
            <div className="max-h-96 overflow-auto rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-2">
              <ReactCrop
                crop={crop}
                onChange={(_, pc) => setCrop(pc)}
                onComplete={(c) => setCompletedCrop(c)}
                aspect={ASPECT_RATIO}
                minWidth={MIN_DIMENSION}
                minHeight={MIN_DIMENSION}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  alt="Crop"
                  src={imgSrc}
                  onLoad={onImageLoad}
                  className="max-w-full h-auto"
                />
              </ReactCrop>
            </div>
            <div className="hrd-form-foot">
              <button
                type="button"
                className="hrd-btn"
                onClick={() => {
                  setShowCrop(false);
                  setImgSrc("");
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="hrd-btn primary"
                onClick={handleCropComplete}
                disabled={!completedCrop}
              >
                Selesai
              </button>
            </div>
          </section>
        </div>
      )}

      <BentoGrid>
        <StepIndicator currentStep={step} />

        {step === 1 && (
          <>
            <BentoTile
              span={12}
              title="Foto profil"
              subtitle="Opsional, akan di-crop berbentuk persegi"
            >
              <div className="flex flex-wrap items-center gap-4">
                <span className="hrd-avatar lg">
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    "Foto"
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {!selectedFile ? (
                    <button
                      type="button"
                      className="hrd-btn"
                      onClick={() => document.getElementById("foto-upload")?.click()}
                    >
                      Pilih foto
                    </button>
                  ) : (
                    <>
                      <span className="text-[14px] text-[var(--ok)]">
                        Dipilih: {selectedFile.name}
                      </span>
                      <button
                        type="button"
                        className="hrd-btn sm danger"
                        onClick={removeFile}
                      >
                        Hapus foto
                      </button>
                    </>
                  )}
                  <input
                    id="foto-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </div>
              </div>
            </BentoTile>

            <BentoTile
              span={12}
              title="Data wajib"
              subtitle="Seluruh kolom bertanda * wajib diisi"
            >
              <div className="hrd-form">
                <div className="hrd-field">
                  <label htmlFor="nik">NIK *</label>
                  <Input
                    id="nik"
                    value={formData.nik}
                    onChange={(e) => updateField("nik", e.target.value)}
                  />
                </div>
                <div className="hrd-field">
                  <label htmlFor="namaLengkap">Nama lengkap *</label>
                  <Input
                    id="namaLengkap"
                    value={formData.namaLengkap}
                    onChange={(e) => updateField("namaLengkap", e.target.value)}
                  />
                </div>
                <div className="hrd-field">
                  <label>Divisi *</label>
                  <Select
                    value={formData.departemen}
                    onValueChange={(v) => updateField("departemen", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih divisi" />
                    </SelectTrigger>
                    <SelectContent>
                      {departmentOptions.map((d) => (
                        <SelectItem key={d.value} value={d.value}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="hrd-field">
                  <label>Sistem penggajian *</label>
                  <Select
                    value={formData.tipePenggajian}
                    onValueChange={(v) => updateField("tipePenggajian", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih sistem penggajian" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BULANAN">
                        Bulanan (Alur Staff / Bulanan)
                      </SelectItem>
                      <SelectItem value="HARIAN">
                        Harian (Alur Non-Staff / Mingguan)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="hrd-field">
                  <label>Role karyawan *</label>
                  <Select
                    value={formData.roleKaryawan}
                    onValueChange={(v) => updateField("roleKaryawan", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="hrd-field">
                  <label htmlFor="tanggalMasuk">Tanggal masuk *</label>
                  <Input
                    id="tanggalMasuk"
                    type="date"
                    value={formData.tanggalMasuk}
                    onChange={(e) => updateField("tanggalMasuk", e.target.value)}
                  />
                </div>
                <div className="hrd-field">
                  <label htmlFor="gajiPerHari">
                    {isStaffSelected
                      ? "Gaji pokok per bulan *"
                      : "Gaji / upah per hari *"}
                  </label>
                  <Input
                    id="gajiPerHari"
                    type="number"
                    value={formData.gajiPerHari}
                    onChange={(e) => updateField("gajiPerHari", e.target.value)}
                    placeholder={
                      isStaffSelected ? "Contoh: 3500000" : "Contoh: 120000"
                    }
                  />
                </div>
                <div className="hrd-field">
                  <label>Status karyawan *</label>
                  <Select
                    value={formData.statusKaryawan}
                    onValueChange={(v) => updateField("statusKaryawan", v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="hrd-field">
                  <label htmlFor="bpjsNominal">Potongan BPJS/bulan *</label>
                  <Input
                    id="bpjsNominal"
                    type="number"
                    min={0}
                    value={formData.bpjsNominal}
                    onChange={(e) => updateField("bpjsNominal", e.target.value)}
                    placeholder="Nominal potongan per bulan"
                  />
                </div>
                <div className="hrd-field full">
                  <label>Lokasi PT *</label>
                  <Select
                    value={formData.lokasiDefault}
                    onValueChange={(v) => updateField("lokasiDefault", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih lokasi PT" />
                    </SelectTrigger>
                    <SelectContent>
                      {LOKASI_PT_OPTIONS.map((lokasi) => (
                        <SelectItem key={lokasi.value} value={lokasi.value}>
                          {lokasi.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="hrd-hint">
                    Lokasi asal karyawan sesuai PKB. Bisa berbeda saat absensi jika dipindahtugaskan.
                  </span>
                </div>
                <div className="hrd-field full">
                  <label htmlFor="alamat">Alamat *</label>
                  <Input
                    id="alamat"
                    value={formData.alamat}
                    onChange={(e) => updateField("alamat", e.target.value)}
                    placeholder="Contoh: Dusun Cikadu RT 03/RW 05, Desa Maju Jaya"
                  />
                </div>
              </div>
            </BentoTile>

            <BentoTile
              span={12}
              title="Data opsional"
              subtitle="Informasi tambahan identitas, kontrak, dan kontak darurat"
              topRight={
                <button
                  type="button"
                  className="hrd-btn sm"
                  onClick={() => setShowOptional(!showOptional)}
                >
                  {showOptional ? "Sembunyikan" : "Tampilkan"}
                </button>
              }
            >
              {showOptional && (
                <div className="hrd-form">
                  {[
                    { id: "noHp", label: "Nomor HP" },
                    { id: "email", label: "Email", type: "email" },
                    { id: "noKtp", label: "No KTP" },
                    { id: "tempatLahir", label: "Tempat lahir" },
                    { id: "tanggalLahir", label: "Tanggal lahir", type: "date" },
                    { id: "jenisKelamin", label: "Jenis kelamin" },
                    { id: "npwp", label: "NPWP" },
                    { id: "noBpjs", label: "No BPJS" },
                    { id: "statusPernikahan", label: "Status pernikahan" },
                    {
                      id: "jumlahTanggungan",
                      label: "Jumlah tanggungan",
                      type: "number",
                    },
                    { id: "tanggalKontrak", label: "Tanggal kontrak", type: "date" },
                    { id: "batasKontrak", label: "Batas kontrak", type: "date" },
                    { id: "pendidikanTerakhir", label: "Pendidikan terakhir" },
                    { id: "atasanLangsung", label: "Atasan langsung" },
                    { id: "lokasiKerja", label: "Lokasi kerja" },
                    { id: "namaKontakDarurat", label: "Kontak darurat — Nama" },
                    {
                      id: "hubunganKontakDarurat",
                      label: "Kontak darurat — Hubungan",
                    },
                    {
                      id: "noTeleponKontakDarurat",
                      label: "Kontak darurat — No. Telepon",
                    },
                  ].map((field) => (
                    <div key={field.id} className="hrd-field">
                      <label htmlFor={field.id}>{field.label}</label>
                      <Input
                        id={field.id}
                        type={field.type || "text"}
                        value={formData[field.id as keyof typeof formData]}
                        onChange={(e) => updateField(field.id, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </BentoTile>
          </>
        )}

        {step === 2 && (
          <>
            <BentoTile
              span={7}
              title="Ringkasan data"
              subtitle="Pastikan data sudah benar sebelum cetak PKB"
            >
              <div
                className="hrd-kv"
                style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
              >
                <div>
                  <span>Nama</span>
                  <b>{formData.namaLengkap}</b>
                </div>
                <div>
                  <span>NIK</span>
                  <b className="mono">{formData.nik}</b>
                </div>
                <div>
                  <span>Divisi</span>
                  <b>{formData.departemen}</b>
                </div>
                <div>
                  <span>Role</span>
                  <b>{formData.roleKaryawan || "-"}</b>
                </div>
                <div>
                  <span>Status</span>
                  <b>{formData.statusKaryawan || "-"}</b>
                </div>
                <div>
                  <span>Potongan BPJS/bulan</span>
                  <b>
                    Rp {(Number(formData.bpjsNominal || 0) || 0).toLocaleString("id-ID")}
                  </b>
                </div>
                <div>
                  <span>Alamat</span>
                  <b>{formData.alamat || "-"}</b>
                </div>
                <div>
                  <span>Tanggal masuk</span>
                  <b>{formData.tanggalMasuk}</b>
                </div>
                <div>
                  <span>{isStaffSelected ? "Gaji/bulan" : "Gaji/hari"}</span>
                  <b>
                    Rp {Number(formData.gajiPerHari).toLocaleString("id-ID")}
                  </b>
                </div>
                <div>
                  <span>Tipe upah</span>
                  <b className="cap">
                    {inferTipeUpah(formData.departemen).replace("_", " ")}
                  </b>
                </div>
                <div>
                  <span>Divisi PKB</span>
                  <b className="cap">
                    {inferDivision(
                      inferTipeUpah(formData.departemen),
                      formData.departemen
                    )}
                  </b>
                </div>
              </div>
            </BentoTile>

            <BentoTile
              span={5}
              title="Cetak PKB (Perjanjian Kerja Bersama)"
              subtitle={
                pkbPrinted
                  ? "PKB sudah dicetak. Minta karyawan tanda tangan, lalu klik Simpan & lanjut."
                  : "Klik untuk mencetak PKB. Setelah dicetak, minta karyawan tanda tangan."
              }
            >
              <div className="grid gap-3">
                <button
                  type="button"
                  onClick={handlePrintPKB}
                  className={pkbPrinted ? "hrd-btn w-full" : "hrd-btn primary w-full"}
                  disabled={printingPkb}
                >
                  {printingPkb
                    ? "Menyiapkan PKB..."
                    : pkbPrinted
                      ? "Cetak ulang PKB"
                      : "Cetak PKB"}
                </button>
                {pkbPrinted && (
                  <div className="hrd-filter-box text-[14px]">
                    <b>Selanjutnya:</b> Setelah PKB ditandatangani, klik &quot;Simpan
                    &amp; lanjut&quot; di bawah untuk menyimpan karyawan dan upload
                    dokumen TTD.
                  </div>
                )}
              </div>
            </BentoTile>
          </>
        )}

        {step === 3 && (
          <BentoTile
            span={12}
            title="Upload dokumen PKB yang ditandatangani"
            subtitle="Upload scan/foto PKB yang sudah ditandatangani (PDF, JPG, PNG)"
          >
            <div className="grid gap-4">
              {!docUploaded ? (
                <div className="hrd-empty">
                  <b>Pilih dokumen scan/foto PKB</b>
                  <p className="dim mt-1 mb-3">
                    Format yang didukung: PDF, JPG, PNG.
                  </p>
                  <button
                    type="button"
                    className="hrd-btn"
                    disabled={uploadingDoc}
                    onClick={() => document.getElementById("pkb-doc-upload")?.click()}
                  >
                    {uploadingDoc ? "Mengupload..." : "Pilih file"}
                  </button>
                  <input
                    id="pkb-doc-upload"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={handleUploadPKBDoc}
                    className="hidden"
                  />
                </div>
              ) : (
                <div className="hrd-empty border-[var(--ok)]">
                  <b className="text-[var(--ok)]">Dokumen berhasil diupload</b>
                  <p className="dim mt-1 mb-3">
                    Scan PKB bertanda tangan sudah tersimpan.
                  </p>
                  <button
                    type="button"
                    className="hrd-btn sm"
                    onClick={() => setDocUploaded(false)}
                  >
                    Upload ulang
                  </button>
                </div>
              )}
              <p className="hrd-hint m-0">
                Catatan: Anda bisa melewati upload dan melakukannya nanti dari halaman
                detail karyawan.
              </p>
            </div>
          </BentoTile>
        )}

        {step === 4 && (
          <BentoTile span={12}>
            <div className="py-8 text-center grid gap-3 justify-items-center">
              <h2 className="text-[22px] font-bold text-[var(--ok)] m-0">
                Karyawan berhasil ditambahkan
              </h2>
              <p className="m-0 font-medium">
                {formData.namaLengkap} — {formData.departemen}
              </p>
              <p className="dim m-0 text-[14px]">
                {docUploaded
                  ? "Data dan dokumen PKB sudah lengkap."
                  : "Dokumen PKB belum diupload — bisa upload nanti dari detail karyawan."}
              </p>
              <div className="hrd-actions mt-2">
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={() => router.push("/dashboard/employees")}
                >
                  Lihat daftar karyawan
                </button>
                <button
                  type="button"
                  className="hrd-btn primary"
                  onClick={() => {
                    setStep(1);
                    setFormData({
                      nik: "",
                      namaLengkap: "",
                      departemen: "",
                      tipePenggajian: "HARIAN",
                      tanggalMasuk: "",
                      gajiPerHari: "",
                      lokasiDefault: "",
                      statusKaryawan: "AKTIF",
                      roleKaryawan: "Karyawan",
                      noHp: "",
                      email: "",
                      alamat: "",
                      noKtp: "",
                      npwp: "",
                      bpjsNominal: "",
                      noBpjs: "",
                      tempatLahir: "",
                      tanggalLahir: "",
                      jenisKelamin: "",
                      statusPernikahan: "",
                      jumlahTanggungan: "",
                      tanggalKontrak: "",
                      batasKontrak: "",
                      pendidikanTerakhir: "",
                      atasanLangsung: "",
                      lokasiKerja: "",
                      tanggalKeluar: "",
                      namaKontakDarurat: "",
                      hubunganKontakDarurat: "",
                      noTeleponKontakDarurat: "",
                    });
                    setPkbPrinted(false);
                    setPkbSnapshot(null);
                    setPrintingPkb(false);
                    setSavedEmployeeId(null);
                    setDocUploaded(false);
                    removeFile();
                    setError("");
                    setSuccess("");
                  }}
                >
                  Tambah karyawan lain
                </button>
              </div>
            </div>
          </BentoTile>
        )}
      </BentoGrid>

      {step < 4 && (
        <StickyActionBar className="justify-between">
          <div>
            {step === 2 && (
              <button type="button" className="hrd-btn" onClick={goBack}>
                Kembali
              </button>
            )}
          </div>
          <div className="hrd-actions">
            {step === 1 && (
              <button
                type="button"
                className="hrd-btn primary"
                onClick={goNext}
              >
                Lanjut ke print PKB
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                className="hrd-btn primary"
                onClick={goNext}
                disabled={isLoading || !pkbPrinted}
              >
                {isLoading ? "Menyimpan..." : "Simpan & lanjut"}
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                className={docUploaded ? "hrd-btn primary" : "hrd-btn"}
                onClick={goNext}
              >
                {docUploaded ? "Selesai" : "Lewati upload"}
              </button>
            )}
          </div>
        </StickyActionBar>
      )}
    </div>
  );
}
