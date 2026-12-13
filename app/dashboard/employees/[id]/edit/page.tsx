"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Input } from "@/components/ui/form/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/form/select";
import { employeeAPI } from "@/lib/api";
import { NAMA_PT } from "@/lib/constants/perusahaan";
import ReactCrop, {
  Crop as CropType,
  PixelCrop,
  centerCrop,
  makeAspectCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { divisiAPI, MasterDivisiItem } from "@/lib/api/divisi";
import {
  PageHeader,
  BentoGrid,
  BentoTile,
  StickyActionBar,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

const statusOptions = [
  { label: "Aktif", value: "AKTIF" },
  { label: "Non-Aktif", value: "NON_AKTIF" },
  { label: "Cuti", value: "CUTI" },
];

const maritalStatusOptions = [
  { label: "Belum Menikah", value: "BELUM_MENIKAH" },
  { label: "Menikah", value: "MENIKAH" },
  { label: "Cerai", value: "CERAI" },
  { label: "Cerai Mati", value: "CERAI_MATI" },
];

const genderOptions = [
  { label: "Laki-laki", value: "LAKI_LAKI" },
  { label: "Perempuan", value: "PEREMPUAN" },
];

const educationOptions = [
  { label: "SD", value: "SD" },
  { label: "SMP", value: "SMP" },
  { label: "SMA/SMK", value: "SMA_SMK" },
  { label: "D1/D2/D3", value: "D1_D2_D3" },
  { label: "S1", value: "S1" },
  { label: "S2", value: "S2" },
  { label: "S3", value: "S3" },
];

const emergencyRelationOptions = [
  { label: "Orang Tua", value: "ORANG_TUA" },
  { label: "Suami/Istri", value: "SUAMI_ISTRI" },
  { label: "Saudara", value: "SAUDARA" },
  { label: "Kerabat", value: "KERABAT" },
  { label: "Teman", value: "TEMAN" },
  { label: "Lainnya", value: "LAINNYA" },
];

const roleOptions = [
  { label: "Supervisor", value: "Supervisor" },
  { label: "Karyawan", value: "Karyawan" },
  { label: "Manager", value: "Manager" },
];

const defaultDepartmentOptions = [
  { label: "Blending", value: "BLENDING" },
  { label: "Packing", value: "PACKING" },
  { label: "Sales", value: "SALES" },
  { label: "Staff", value: "STAFF" },
];

const lokasiPtOptions = [
  { label: NAMA_PT.PJP, value: "PJP" },
  { label: NAMA_PT.SP, value: "SP" },
  { label: NAMA_PT.PRIMA, value: "PRIMA" },
];

function isStaffDepartment(departemen?: string): boolean {
  return (departemen || "").toLowerCase().includes("staff");
}

function normalizeOptionValue(value: unknown, options: { value: string }[]): string | undefined {
  const raw = String(value || "").trim();
  if (!raw) return undefined;

  const normalized = raw.toUpperCase().replace(/[\s\/-]+/g, "_");
  const matched = options.find((opt) => opt.value === normalized);
  if (matched) return matched.value;

  // Backward compatibility untuk nilai lama yang belum ternormalisasi.
  if (normalized === "LAKI" || normalized === "LAKI2") return "LAKI_LAKI";
  if (normalized === "PRIA") return "LAKI_LAKI";
  if (normalized === "WANITA") return "PEREMPUAN";
  if (normalized === "BELUM_MENIKAH") return "BELUM_MENIKAH";
  if (normalized === "D3" || normalized === "DIPLOMA") return "D1_D2_D3";
  if (normalized === "SMA") return "SMA_SMK";
  return undefined;
}

function normalizeEmploymentStatusForForm(value: unknown): "AKTIF" | "NON_AKTIF" | "CUTI" {
  const raw = String(value || "").trim().toUpperCase();
  if (raw === "NON_AKTIF" || raw === "NONAKTIF" || raw === "TIDAK_AKTIF") return "NON_AKTIF";
  if (raw === "CUTI") return "CUTI";
  return "AKTIF";
}

// Aspect ratio untuk foto profil (1:1 square)
const ASPECT_RATIO = 1;
const MIN_DIMENSION = 150;

function centerAspectCrop(
  mediaWidth: number,
  mediaHeight: number,
  aspect: number
) {
  return centerCrop(
    makeAspectCrop(
      {
        unit: "%",
        width: 90,
      },
      aspect,
      mediaWidth,
      mediaHeight
    ),
    mediaWidth,
    mediaHeight
  );
}

export default function EditEmployeePage() {
  const router = useRouter();
  const params = useParams();
  const employeeId = params.id as string;

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showCrop, setShowCrop] = useState(false);
  const [crop, setCrop] = useState<CropType>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [imgSrc, setImgSrc] = useState("");
  const imgRef = useRef<HTMLImageElement>(null);
  const [employeeData, setEmployeeData] = useState<any>(null);
  const [currentFotoUrl, setCurrentFotoUrl] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [tipeGaji, setTipeGaji] = useState<"BULANAN" | "HARIAN">("HARIAN");
  const [salaryInput, setSalaryInput] = useState("");
  const [departmentOptions, setDepartmentOptions] = useState<{ label: string; value: string }[]>(defaultDepartmentOptions);

  useEffect(() => {
    divisiAPI.getAll().then((list: MasterDivisiItem[]) => {
      if (list && list.length > 0) {
        setDepartmentOptions(
          list.map((d: MasterDivisiItem) => ({
            label: d.nama.charAt(0).toUpperCase() + d.nama.slice(1).toLowerCase(),
            value: d.nama.toUpperCase(),
          }))
        );
      }
    }).catch(() => {});
  }, []);

  // Load employee data on component mount
  useEffect(() => {
    if (employeeId) {
      fetchEmployeeData();
    }
  }, [employeeId]);

  const fetchEmployeeData = async () => {
    try {
      setIsLoadingData(true);
      const data = await employeeAPI.getById(employeeId);

      // Extract karyawan data from the response
      const karyawan = data.karyawan;
      if (!karyawan || String(karyawan.id) !== String(employeeId)) {
        throw new Error("Karyawan tidak ditemukan");
      }

      setEmployeeData(karyawan);
      setSelectedDepartment(karyawan.departemen || "");

      const isMonthly =
        Number(karyawan.gajiPerBulan || 0) > 0 ||
        isStaffDepartment(karyawan.departemen);
      setTipeGaji(isMonthly ? "BULANAN" : "HARIAN");

      const initialSalary = isMonthly
        ? Number(karyawan.gajiPerBulan || 0)
        : Number(karyawan.gajiPerHari || 0);
      setSalaryInput(initialSalary > 0 ? String(initialSalary) : "");

      // Set current foto URL if exists
      if (karyawan.fotoProfil) {
        const fotoUrl = employeeAPI.getFotoUrl(karyawan.id.toString());
        setCurrentFotoUrl(fotoUrl);
        // Set preview URL juga untuk menampilkan foto yang sudah ada
        setPreviewUrl(fotoUrl);
      }
    } catch (err) {
      setError("Gagal memuat data karyawan");
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        setError("File harus berupa gambar (JPG, PNG, GIF, dll)");
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        setError("Ukuran file maksimal 10MB");
        return;
      }

      setSelectedFile(file);
      setError("");

      const url = URL.createObjectURL(file);
      setImgSrc(url);
      setShowCrop(true);
    }
  };

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    const crop = centerAspectCrop(width, height, ASPECT_RATIO);
    setCrop(crop);
  };

  const getCroppedImg = (
    image: HTMLImageElement,
    crop: PixelCrop
  ): Promise<Blob> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("No 2d context");
    }

    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    canvas.width = crop.width;
    canvas.height = crop.height;

    ctx.imageSmoothingQuality = "high";

    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      crop.width,
      crop.height
    );

    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          }
        },
        "image/jpeg",
        0.9
      );
    });
  };

  const handleCropComplete = async () => {
    if (!imgRef.current || !completedCrop) return;

    try {
      const croppedBlob = await getCroppedImg(imgRef.current, completedCrop);
      const croppedFile = new File(
        [croppedBlob],
        selectedFile?.name || "cropped.jpg",
        {
          type: "image/jpeg",
        }
      );

      setSelectedFile(croppedFile);
      const croppedUrl = URL.createObjectURL(croppedBlob);
      setPreviewUrl(croppedUrl);
      setShowCrop(false);
      setImgSrc("");
    } catch (error) {
      setError("Gagal memproses foto. Silakan coba lagi.");
    }
  };

  const handleCancelCrop = () => {
    setShowCrop(false);
    setImgSrc("");
    setSelectedFile(null);
    setPreviewUrl(null);
    if (imgSrc) {
      URL.revokeObjectURL(imgSrc);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (imgSrc) {
      URL.revokeObjectURL(imgSrc);
      setImgSrc("");
    }
    setShowCrop(false);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess("");

    const formData = new FormData(e.currentTarget);
    const departemen = formData.get("departemen") as string;
    const sistemPenggajian = (formData.get("tipePenggajian") as string) || tipeGaji;
    const isBulanan = sistemPenggajian === "BULANAN" || isStaffDepartment(departemen);
    const gajiInput = Number(formData.get("gajiPerHari") || 0);

    const updateData = {
      nik: formData.get("nik") as string,
      namaLengkap: formData.get("namaLengkap") as string,
      email: formData.get("email") as string,
      noHp: formData.get("noHp") as string,
      jabatan: formData.get("roleKaryawan") as string,
      departemen,
      lokasiDefault: (formData.get("lokasiDefault") as string) || "PJP",
      tanggalMasuk: formData.get("tanggalMasuk") as string,
      gajiPerHari: isBulanan ? 0 : gajiInput,
      gajiPerBulan: isBulanan ? gajiInput : null,
      statusKaryawan: formData.get("statusKaryawan") as string,
      tempatLahir: formData.get("tempatLahir") || null,
      tanggalLahir: formData.get("tanggalLahir") || null,
      jenisKelamin: formData.get("jenisKelamin") || null,
      alamat: formData.get("alamat") || null,
      noKtp: formData.get("noKtp") || null,
      npwp: formData.get("npwp") || null,
      bpjsKesehatan: formData.get("bpjsKesehatan") || null,
      bpjsKetenagakerjaan: formData.get("bpjsKetenagakerjaan") || null,
      statusPernikahan: formData.get("statusPernikahan") || null,
      jumlahTanggungan: formData.get("jumlahTanggungan") || null,
      tanggalKontrak: formData.get("tanggalKontrak") || null,
      batasKontrak: formData.get("batasKontrak") || null,
      pendidikanTerakhir: formData.get("pendidikanTerakhir") || null,
      atasanLangsung: formData.get("atasanLangsung") || null,
      lokasiKerja: formData.get("lokasiKerja") || null,
      tanggalKeluar: formData.get("tanggalKeluar") || null,
      namaKontakDarurat: formData.get("namaKontakDarurat") || null,
      hubunganKontakDarurat: formData.get("hubunganKontakDarurat") || null,
      noTeleponKontakDarurat: formData.get("noTeleponKontakDarurat") || null,
    };

    try {
      await employeeAPI.update(employeeData.id.toString(), updateData);

      // Upload foto hanya jika ada file baru yang dipilih
      if (selectedFile) {
        try {
          await employeeAPI.uploadFoto(
            employeeData.id.toString(),
            selectedFile
          );
          setSuccess("Data karyawan berhasil diperbarui dengan foto!");
        } catch (uploadError) {
          setSuccess(
            "Data karyawan berhasil diperbarui, tetapi gagal upload foto."
          );
          console.error("Upload foto error:", uploadError);
        }
      } else {
        // Jika tidak ada file baru, foto lama tetap dipertahankan
        setSuccess("Data karyawan berhasil diperbarui!");
      }

      setTimeout(() => {
        router.push(`/dashboard/employees/${employeeData.id}`);
      }, 2000);
    } catch (err) {
      setError("Gagal memperbarui data karyawan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoadingData) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (!employeeData) {
    return (
      <ErrorBanner
        message="Karyawan tidak ditemukan"
        onRetry={() => router.back()}
        retryLabel="Kembali"
      />
    );
  }

  return (
    <div>
      <PageHeader
        backHref={`/dashboard/employees/${employeeData.id}`}
        backLabel="Kembali ke detail karyawan"
        title="Edit Data Karyawan"
        description="Perbarui identitas, divisi, sistem penggajian, dan foto profil"
      />

      <form onSubmit={handleSubmit}>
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
                  onChange={(_, percentCrop) => setCrop(percentCrop)}
                  onComplete={(c) => setCompletedCrop(c)}
                  aspect={ASPECT_RATIO}
                  minWidth={MIN_DIMENSION}
                  minHeight={MIN_DIMENSION}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={imgRef}
                    alt="Crop me"
                    src={imgSrc}
                    onLoad={onImageLoad}
                    className="max-w-full h-auto"
                  />
                </ReactCrop>
              </div>
              <p className="hrd-hint mt-2 mb-0">
                Seret untuk mengatur area crop. Foto akan dipotong menjadi bentuk persegi.
              </p>
              <div className="hrd-form-foot">
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={handleCancelCrop}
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
          <BentoTile
            span={12}
            title="Foto profil"
            subtitle="Upload foto profil karyawan (opsional) — foto akan di-crop persegi"
          >
            <div className="flex flex-wrap items-center gap-4">
              <span className="hrd-avatar lg">
                {previewUrl || currentFotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl || currentFotoUrl || ""}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  "Foto"
                )}
              </span>
              <div className="flex flex-col gap-2">
                {!selectedFile ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      className="hrd-btn"
                      onClick={() => document.getElementById("foto-upload")?.click()}
                    >
                      {currentFotoUrl ? "Ganti foto" : "Pilih & crop foto"}
                    </button>
                    <span className="hrd-hint">
                      JPG, PNG, GIF (maks 10MB) — di-crop persegi
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-[14px] font-medium">
                      {selectedFile.name} (
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                    <button
                      type="button"
                      className="hrd-btn sm danger"
                      onClick={removeFile}
                    >
                      Batal pilih
                    </button>
                  </div>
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
            subtitle="Edit data sesuai dengan identitas dan ketentuan penggajian karyawan"
          >
            <div className="hrd-form">
              <div className="hrd-field">
                <label htmlFor="nik">NIK *</label>
                <Input
                  id="nik"
                  name="nik"
                  required
                  defaultValue={employeeData.nik || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="namaLengkap">Nama lengkap *</label>
                <Input
                  id="namaLengkap"
                  name="namaLengkap"
                  required
                  defaultValue={employeeData.namaLengkap || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="departemen">Divisi *</label>
                <Select
                  name="departemen"
                  required
                  value={selectedDepartment}
                  onValueChange={(val) => {
                    setSelectedDepartment(val);
                    if (isStaffDepartment(val)) {
                      setTipeGaji("BULANAN");
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih divisi" />
                  </SelectTrigger>
                  <SelectContent>
                    {departmentOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field">
                <label htmlFor="tipePenggajian">Sistem penggajian *</label>
                <Select
                  name="tipePenggajian"
                  required
                  value={tipeGaji}
                  onValueChange={(val) => setTipeGaji(val as "BULANAN" | "HARIAN")}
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
                <span className="hrd-hint">
                  {tipeGaji === "BULANAN"
                    ? "Karyawan masuk alur Gaji Staff Bulanan (walau divisi non-staff)."
                    : "Karyawan masuk alur Non-Staff mingguan berdasar hari kerja."}
                </span>
              </div>
              <div className="hrd-field">
                <label htmlFor="lokasiDefault">Lokasi PT *</label>
                <Select
                  name="lokasiDefault"
                  required
                  defaultValue={employeeData.lokasiDefault || "PJP"}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih lokasi PT" />
                  </SelectTrigger>
                  <SelectContent>
                    {lokasiPtOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="hrd-hint">
                  Lokasi asal karyawan sesuai PKB. Bisa berbeda saat absensi jika dipindahtugaskan.
                </span>
              </div>
              <div className="hrd-field">
                <label htmlFor="roleKaryawan">Role karyawan *</label>
                <Select
                  name="roleKaryawan"
                  required
                  defaultValue={employeeData.jabatan || "Karyawan"}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roleOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field">
                <label htmlFor="tanggalMasuk">Tanggal masuk *</label>
                <Input
                  id="tanggalMasuk"
                  name="tanggalMasuk"
                  type="date"
                  required
                  defaultValue={
                    employeeData.tanggalMasuk
                      ? employeeData.tanggalMasuk.split("T")[0]
                      : ""
                  }
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="gajiPerHari">
                  {tipeGaji === "BULANAN"
                    ? "Gaji pokok per bulan *"
                    : "Gaji / upah per hari *"}
                </label>
                <Input
                  id="gajiPerHari"
                  name="gajiPerHari"
                  type="number"
                  required
                  value={salaryInput}
                  onChange={(e) => setSalaryInput(e.target.value)}
                  placeholder={
                    tipeGaji === "BULANAN" ? "Contoh: 3500000" : "Contoh: 120000"
                  }
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="statusKaryawan">Status karyawan *</label>
                <Select
                  name="statusKaryawan"
                  required
                  defaultValue={normalizeEmploymentStatusForForm(
                    employeeData.statusKaryawan
                  )}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field full">
                <label htmlFor="alamat">Alamat *</label>
                <Input
                  id="alamat"
                  name="alamat"
                  required
                  defaultValue={employeeData.alamat || ""}
                />
              </div>
            </div>
          </BentoTile>

          <BentoTile
            span={12}
            title="Data opsional"
            subtitle="Informasi kontak, dokumen, dan kontrak kerja"
          >
            <div className="hrd-form">
              <div className="hrd-field">
                <label htmlFor="noHp">Nomor HP</label>
                <Input
                  id="noHp"
                  name="noHp"
                  defaultValue={employeeData.noHp || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="email">Email</label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  defaultValue={employeeData.email || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="tempatLahir">Tempat lahir</label>
                <Input
                  id="tempatLahir"
                  name="tempatLahir"
                  defaultValue={employeeData.tempatLahir || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="tanggalLahir">Tanggal lahir</label>
                <Input
                  id="tanggalLahir"
                  name="tanggalLahir"
                  type="date"
                  defaultValue={
                    employeeData.tanggalLahir
                      ? employeeData.tanggalLahir.split("T")[0]
                      : ""
                  }
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="jenisKelamin">Jenis kelamin</label>
                <Select
                  name="jenisKelamin"
                  defaultValue={normalizeOptionValue(
                    employeeData.jenisKelamin,
                    genderOptions
                  )}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih jenis kelamin" />
                  </SelectTrigger>
                  <SelectContent>
                    {genderOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field">
                <label htmlFor="noKtp">No KTP</label>
                <Input
                  id="noKtp"
                  name="noKtp"
                  defaultValue={employeeData.noKtp || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="npwp">NPWP</label>
                <Input
                  id="npwp"
                  name="npwp"
                  defaultValue={employeeData.npwp || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="bpjsKesehatan">BPJS Kesehatan</label>
                <Input
                  id="bpjsKesehatan"
                  name="bpjsKesehatan"
                  defaultValue={employeeData.bpjsKesehatan || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="bpjsKetenagakerjaan">BPJS Ketenagakerjaan</label>
                <Input
                  id="bpjsKetenagakerjaan"
                  name="bpjsKetenagakerjaan"
                  defaultValue={employeeData.bpjsKetenagakerjaan || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="statusPernikahan">Status pernikahan</label>
                <Select
                  name="statusPernikahan"
                  defaultValue={normalizeOptionValue(
                    employeeData.statusPernikahan,
                    maritalStatusOptions
                  )}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih status pernikahan" />
                  </SelectTrigger>
                  <SelectContent>
                    {maritalStatusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field">
                <label htmlFor="jumlahTanggungan">Jumlah tanggungan</label>
                <Input
                  id="jumlahTanggungan"
                  name="jumlahTanggungan"
                  type="number"
                  defaultValue={employeeData.jumlahTanggungan || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="tanggalKontrak">Tanggal kontrak</label>
                <Input
                  id="tanggalKontrak"
                  name="tanggalKontrak"
                  type="date"
                  defaultValue={
                    employeeData.tanggalKontrak
                      ? employeeData.tanggalKontrak.split("T")[0]
                      : ""
                  }
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="batasKontrak">Batas kontrak</label>
                <Input
                  id="batasKontrak"
                  name="batasKontrak"
                  type="date"
                  defaultValue={
                    employeeData.batasKontrak
                      ? employeeData.batasKontrak.split("T")[0]
                      : ""
                  }
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="pendidikanTerakhir">Pendidikan terakhir</label>
                <Select
                  name="pendidikanTerakhir"
                  defaultValue={normalizeOptionValue(
                    employeeData.pendidikanTerakhir,
                    educationOptions
                  )}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih pendidikan terakhir" />
                  </SelectTrigger>
                  <SelectContent>
                    {educationOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field">
                <label htmlFor="atasanLangsung">Atasan langsung</label>
                <Input
                  id="atasanLangsung"
                  name="atasanLangsung"
                  defaultValue={employeeData.atasanLangsung || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="lokasiKerja">Lokasi kerja</label>
                <Input
                  id="lokasiKerja"
                  name="lokasiKerja"
                  defaultValue={employeeData.lokasiKerja || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="tanggalKeluar">Tanggal keluar</label>
                <Input
                  id="tanggalKeluar"
                  name="tanggalKeluar"
                  type="date"
                  defaultValue={
                    employeeData.tanggalKeluar
                      ? employeeData.tanggalKeluar.split("T")[0]
                      : ""
                  }
                />
              </div>
            </div>
          </BentoTile>

          <BentoTile
            span={12}
            title="Kontak darurat"
            subtitle="Pihak yang dapat dihubungi dalam keadaan darurat"
          >
            <div className="hrd-form">
              <div className="hrd-field">
                <label htmlFor="namaKontakDarurat">Nama kontak darurat</label>
                <Input
                  id="namaKontakDarurat"
                  name="namaKontakDarurat"
                  defaultValue={employeeData.namaKontakDarurat || ""}
                />
              </div>
              <div className="hrd-field">
                <label htmlFor="hubunganKontakDarurat">Hubungan</label>
                <Select
                  name="hubunganKontakDarurat"
                  defaultValue={normalizeOptionValue(
                    employeeData.hubunganKontakDarurat,
                    emergencyRelationOptions
                  )}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih hubungan" />
                  </SelectTrigger>
                  <SelectContent>
                    {emergencyRelationOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hrd-field">
                <label htmlFor="noTeleponKontakDarurat">Nomor telepon</label>
                <Input
                  id="noTeleponKontakDarurat"
                  name="noTeleponKontakDarurat"
                  defaultValue={employeeData.noTeleponKontakDarurat || ""}
                />
              </div>
            </div>
          </BentoTile>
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
            type="submit"
            className="hrd-btn primary"
            disabled={isLoading}
          >
            {isLoading ? "Menyimpan..." : "Simpan perubahan"}
          </button>
        </StickyActionBar>
      </form>
    </div>
  );
}
