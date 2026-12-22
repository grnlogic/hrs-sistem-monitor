export const COMPRESSIBLE_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export interface CompressImageOptions {
  /** Maksimum lebar/tinggi (px) untuk gambar yang dikompres */
  maxDimension?: number;
  /** Target ukuran maksimal setelah kompresi (byte) */
  maxSizeBytes?: number;
  /** File di bawah ambang ini dilewati (kecuali memang perlu) */
  minCompressThresholdBytes?: number;
  /** Kualitas JPEG awal (0..1) */
  initialQuality?: number;
  /** Kualitas JPEG minimum saat mencoba mengecilkan ukuran */
  minQuality?: number;
}

export interface CompressImageResult {
  file: File;
  compressed: boolean;
  originalSize: number;
  finalSize: number;
}

const DEFAULT_OPTIONS: Required<CompressImageOptions> = {
  maxDimension: 1600,
  maxSizeBytes: 900 * 1024,
  minCompressThresholdBytes: 350 * 1024,
  initialQuality: 0.82,
  minQuality: 0.55,
};

const processedFilesCache = new WeakSet<File>();

/**
 * Mengecek apakah tipe file gambar didukung untuk kompresi client-side
 * (GIF & PDF tidak dikompres via Canvas).
 */
export function isCompressibleImageFile(file: Pick<File, "type" | "name"> | null | undefined): boolean {
  if (!file) return false;
  const mime = String(file.type || "").trim().toLowerCase();
  if (COMPRESSIBLE_IMAGE_MIME.has(mime)) return true;
  if (!mime && /\.(jpe?g|png|webp)$/i.test(file.name || "")) return true;
  return false;
}

/**
 * Menghitung dimensi baru secara proporsional tanpa memperbesar gambar kecil.
 */
export function calculateTargetDimensions(
  width: number,
  height: number,
  maxDimension: number
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || maxDimension <= 0) {
    return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Format ukuran byte agar mudah dibaca pengguna.
 */
export function formatFileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildJpgFileName(originalName: string): string {
  const clean = String(originalName || "image").trim() || "image";
  const withoutExt = clean.replace(/\.[^/.]+$/, "");
  return `${withoutExt || "image"}.jpg`;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal membaca gambar"));
    img.src = url;
  });
}

function renderToJpegBlob(
  img: HTMLImageElement,
  width: number,
  height: number,
  quality: number
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);

  // Isi latar putih agar gambar PNG transparan tidak menjadi hitam saat dikonversi ke JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

/**
 * Mengompres gambar (JPG/PNG/WEBP) di browser sebelum upload.
 * - File non-gambar (PDF, video, Word, Excel) atau file sudah kecil dikembalikan apa adanya.
 * - File hasil kompres tidak akan melebihi ukuran aslinya; bila lebih besar, kembalikan file asli.
 * - Aman untuk browser lawas (Chrome 87+ / Win7 Chrome 109).
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressImageResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const originalSize = file.size;

  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    processedFilesCache.has(file) ||
    !isCompressibleImageFile(file) ||
    originalSize <= opts.minCompressThresholdBytes
  ) {
    return {
      file,
      compressed: false,
      originalSize,
      finalSize: originalSize,
    };
  }

  let objectUrl = "";
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await loadImageFromUrl(objectUrl);
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;

    if (!naturalW || !naturalH) {
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
      };
    }

    let target = calculateTargetDimensions(naturalW, naturalH, opts.maxDimension);
    let quality = opts.initialQuality;
    let bestBlob: Blob | null = null;

    // Turunkan kualitas bertahap bila hasil masih melebihi target maxSizeBytes
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const candidate = await renderToJpegBlob(img, target.width, target.height, quality);
      if (!candidate) break;

      if (!bestBlob || candidate.size < bestBlob.size) {
        bestBlob = candidate;
      }
      if (candidate.size <= opts.maxSizeBytes) {
        break;
      }

      const nextQuality = Math.max(opts.minQuality, Number((quality - 0.1).toFixed(2)));
      if (nextQuality === quality) {
        // Jika kualitas sudah mentok minimum, kecilkan dimensi sedikit lagi
        target = calculateTargetDimensions(
          target.width,
          target.height,
          Math.max(900, Math.round(Math.max(target.width, target.height) * 0.78))
        );
      } else {
        quality = nextQuality;
      }
    }

    if (!bestBlob || bestBlob.size >= originalSize) {
      processedFilesCache.add(file);
      return {
        file,
        compressed: false,
        originalSize,
        finalSize: originalSize,
      };
    }

    const compressedFile = new File([bestBlob], buildJpgFileName(file.name), {
      type: "image/jpeg",
      lastModified: file.lastModified || Date.now(),
    });
    processedFilesCache.add(compressedFile);

    return {
      file: compressedFile,
      compressed: true,
      originalSize,
      finalSize: compressedFile.size,
    };
  } catch {
    return {
      file,
      compressed: false,
      originalSize,
      finalSize: originalSize,
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
