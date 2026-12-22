import { describe, expect, it, vi, afterEach } from "vitest";
import {
  isCompressibleImageFile,
  calculateTargetDimensions,
  formatFileSizeLabel,
  compressImageFile,
} from "../lib/image-compress";
import { uploadFormDataWithProgress, UPLOAD_TIMEOUT_MS } from "../lib/api/core";

describe("image-compress utilities", () => {
  it("mengenali hanya gambar JPG/PNG/WEBP sebagai file yang dikompres, bukan PDF atau GIF", () => {
    expect(isCompressibleImageFile({ type: "image/jpeg", name: "ktp.jpg" })).toBe(true);
    expect(isCompressibleImageFile({ type: "image/png", name: "kk.png" })).toBe(true);
    expect(isCompressibleImageFile({ type: "image/webp", name: "foto.webp" })).toBe(true);
    expect(isCompressibleImageFile({ type: "application/pdf", name: "dokumen.pdf" })).toBe(false);
    expect(isCompressibleImageFile({ type: "image/gif", name: "anim.gif" })).toBe(false);
    expect(isCompressibleImageFile({ type: "", name: "scan.JPG" })).toBe(true);
  });

  it("menjaga aspek rasio dan tidak memperbesar gambar kecil", () => {
    expect(calculateTargetDimensions(800, 600, 1600)).toEqual({
      width: 800,
      height: 600,
    });
    expect(calculateTargetDimensions(4000, 3000, 1600)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(calculateTargetDimensions(1500, 3000, 1500)).toEqual({
      width: 750,
      height: 1500,
    });
  });

  it("memformat label ukuran file dengan benar", () => {
    expect(formatFileSizeLabel(0)).toBe("0 KB");
    expect(formatFileSizeLabel(153600)).toBe("150 KB");
    expect(formatFileSizeLabel(2 * 1024 * 1024)).toBe("2.00 MB");
  });

  it("tidak mengubah PDF atau gambar kecil di bawah threshold", async () => {
    const pdfBlob = new Blob([new Uint8Array(600 * 1024)], { type: "application/pdf" });
    const pdfFile = new File([pdfBlob], "kontrak.pdf", { type: "application/pdf" });
    const pdfRes = await compressImageFile(pdfFile);
    expect(pdfRes.compressed).toBe(false);
    expect(pdfRes.file).toBe(pdfFile);

    const smallImg = new File([new Uint8Array(100 * 1024)], "kecil.jpg", {
      type: "image/jpeg",
    });
    const smallRes = await compressImageFile(smallImg, {
      minCompressThresholdBytes: 350 * 1024,
    });
    expect(smallRes.compressed).toBe(false);
    expect(smallRes.file).toBe(smallImg);
  });
});

describe("uploadFormDataWithProgress", () => {
  const originalXHR = globalThis.XMLHttpRequest;

  afterEach(() => {
    globalThis.XMLHttpRequest = originalXHR;
  });

  it("mengatur timeout default >= 180 detik dan melaporkan progres hingga 100%", async () => {
    expect(UPLOAD_TIMEOUT_MS).toBeGreaterThanOrEqual(180000);

    const progressValues: number[] = [];

    class MockXHR {
      timeout = 0;
      status = 201;
      responseText = JSON.stringify({ success: true, dokumen: { id: "1" } });
      headers: Record<string, string> = {};
      upload = {
        onprogress: null as ((ev: { lengthComputable: boolean; loaded: number; total: number }) => void) | null,
      };
      onload: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;

      open() {}
      setRequestHeader(k: string, v: string) {
        this.headers[k] = v;
      }
      send() {
        expect(this.headers.Authorization).toBe("Bearer tok-123");
        expect(this.timeout).toBe(UPLOAD_TIMEOUT_MS);
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
        this.onload?.();
      }
    }

    globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

    const fd = new FormData();
    const res = await uploadFormDataWithProgress<{ success: boolean }>({
      url: "http://localhost:3999/api/karyawan/1/dokumen",
      formData: fd,
      token: "tok-123",
      onProgress: (p) => progressValues.push(p),
    });

    expect(res.success).toBe(true);
    expect(progressValues).toEqual([0, 50, 100]);
  });

  it("melempar error timeout yang jelas saat XHR timeout", async () => {
    class TimeoutXHR {
      timeout = 0;
      status = 0;
      responseText = "";
      upload = { onprogress: null };
      onload: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open() {}
      setRequestHeader() {}
      send() {
        this.ontimeout?.();
      }
    }

    globalThis.XMLHttpRequest = TimeoutXHR as unknown as typeof XMLHttpRequest;

    await expect(
      uploadFormDataWithProgress({
        url: "http://localhost:3999/api/karyawan/1/dokumen",
        formData: new FormData(),
        timeoutMs: 180000,
      })
    ).rejects.toThrow("Request timeout setelah 180 detik");
  });
});
