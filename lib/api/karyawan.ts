import { apiRequest, API_BASE_URL, API_ORIGIN, API_TIMEOUT, UPLOAD_TIMEOUT_MS, getAuthToken, uploadFormDataWithProgress, type CompanyFilter } from "./core"
import { compressImageFile } from "@/lib/image-compress"

// Helper for requests that need to handle plain text responses
const fetchWithTextFallback = async (url: string, options: RequestInit) => {
  const token = getAuthToken()
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT)

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      const errorData = await response.text()
      throw new Error(errorData || `HTTP error! status: ${response.status}`)
    }

    const contentType = response.headers.get("content-type")
    if (contentType && contentType.includes("application/json")) {
      return await response.json()
    } else {
      return await response.text()
    }
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Request timeout after ${API_TIMEOUT}ms`)
    }
    throw error
  }
}

export const employeeAPI = {
  getAll: async (company: CompanyFilter = "") => {
    return apiRequest("/karyawan", {}, company)
  },

  getById: (id: string) => apiRequest(`/karyawan/${id}/detail`),

  getSalarySummary: (
    id: string,
    params?: { startDate?: string; endDate?: string; lokasi?: string }
  ) => {
    const query = new URLSearchParams();
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.lokasi && params.lokasi !== "ALL") query.append("lokasi", params.lokasi);
    const qs = query.toString();
    return apiRequest(`/karyawan/${id}/salary-summary${qs ? `?${qs}` : ""}`);
  },

  getAttendanceSummary: (
    id: string,
    params?: { startDate?: string; endDate?: string; lokasi?: string }
  ) => {
    const query = new URLSearchParams();
    if (params?.startDate) query.append("startDate", params.startDate);
    if (params?.endDate) query.append("endDate", params.endDate);
    if (params?.lokasi && params.lokasi !== "ALL") query.append("lokasi", params.lokasi);
    const qs = query.toString();
    return apiRequest(`/karyawan/${id}/attendance-summary${qs ? `?${qs}` : ""}`);
  },

  create: async (data: any) => {
    const karyawanData = {
      ...data,
      namaLengkap: data.namaLengkap || '',
      nik: data.nik || '',
      namaKontakDarurat: data.namaKontakDarurat || null,
      hubunganKontakDarurat: data.hubunganKontakDarurat || null,
      noTeleponKontakDarurat: data.noTeleponKontakDarurat || null,
    };
    return apiRequest("/karyawan", {
      method: "POST",
      body: JSON.stringify(karyawanData),
    })
  },

  update: async (id: string, data: any) => {
    const karyawanData = {
      ...data,
      namaLengkap: data.namaLengkap || '',
      nik: data.nik || '',
      namaKontakDarurat: data.namaKontakDarurat || null,
      hubunganKontakDarurat: data.hubunganKontakDarurat || null,
      noTeleponKontakDarurat: data.noTeleponKontakDarurat || null,
    };
    return apiRequest(`/karyawan/${id}`, {
      method: "PUT",
      body: JSON.stringify(karyawanData),
    })
  },

  delete: async (id: string) => {
    return fetchWithTextFallback(`${API_BASE_URL}/karyawan/${id}`, {
      method: "DELETE",
    })
  },

  deactivate: async (id: string) => {
    return apiRequest(`/karyawan/${id}/deactivate`, {
      method: "PATCH",
    });
  },

  forceDelete: async (id: string) => {
    return fetchWithTextFallback(`${API_BASE_URL}/karyawan/${id}/force`, {
      method: "DELETE",
    })
  },

  forceDeleteAll: async () => {
    return apiRequest("/karyawan/force-delete-all", {
      method: "DELETE",
    })
  },

  getDivisiList: async (kategori?: string, company: CompanyFilter = "") => {
    const params = new URLSearchParams();
    if (kategori) params.append("kategori", kategori);
    return apiRequest(`/karyawan/divisi-list?${params.toString()}`, {}, company);
  },

  checkRelatedData: async (id: string) => {
    return fetchWithTextFallback(`${API_BASE_URL}/karyawan/${id}/related-data`, {
      method: "GET",
    })
  },

  uploadFoto: async (
    id: string,
    file: File,
    options?: { onProgress?: (percent: number) => void }
  ) => {
    const token = getAuthToken()
    const { file: finalFile } = await compressImageFile(file, {
      maxDimension: 1200,
      maxSizeBytes: 600 * 1024,
      minCompressThresholdBytes: 250 * 1024,
    })
    const formData = new FormData()
    formData.append('foto', finalFile)

    return uploadFormDataWithProgress<string>({
      url: `${API_BASE_URL}/karyawan/${id}/upload-foto`,
      formData,
      token,
      timeoutMs: UPLOAD_TIMEOUT_MS,
      responseType: "text",
      onProgress: options?.onProgress,
    })
  },

  getFotoUrl: (id: string) => `${API_BASE_URL}/karyawan/${id}/foto`,

  getPKB: (id: string) => apiRequest(`/karyawan/${id}/pkb`),
  savePKB: (id: string, data: Record<string, unknown>) =>
    apiRequest(`/karyawan/${id}/pkb`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  uploadPkbDokumen: async (
    id: string,
    file: File,
    options?: { onProgress?: (percent: number) => void }
  ) => {
    const token = getAuthToken();
    const { file: finalFile } = await compressImageFile(file, {
      maxDimension: 1600,
      maxSizeBytes: 900 * 1024,
      minCompressThresholdBytes: 350 * 1024,
    });
    const formData = new FormData();
    formData.append("dokumen", finalFile);

    return uploadFormDataWithProgress({
      url: `${API_BASE_URL}/karyawan/${id}/pkb/upload-dokumen`,
      formData,
      token,
      timeoutMs: UPLOAD_TIMEOUT_MS,
      responseType: "json",
      onProgress: options?.onProgress,
    });
  },

  getFiles: (id: string) => apiRequest(`/karyawan/${id}/files`),
  getFileServeUrl: (id: string, filePath: string) =>
    `${API_BASE_URL}/karyawan/${id}/files/serve?path=${encodeURIComponent(filePath)}`,

  getDokumenList: (id: string) => apiRequest(`/karyawan/${id}/dokumen`),

  uploadDokumen: async (
    id: string,
    payload: {
      file: File;
      kategori: string;
      judul?: string;
      catatan?: string;
      onProgress?: (percent: number) => void;
    }
  ) => {
    const token = getAuthToken();
    const { file: finalFile } = await compressImageFile(payload.file, {
      maxDimension: 1600,
      maxSizeBytes: 900 * 1024,
      minCompressThresholdBytes: 350 * 1024,
    });
    const formData = new FormData();
    formData.append("file", finalFile);
    formData.append("kategori", payload.kategori);
    if (payload.judul) formData.append("judul", payload.judul);
    if (payload.catatan) formData.append("catatan", payload.catatan);

    return uploadFormDataWithProgress({
      url: `${API_BASE_URL}/karyawan/${id}/dokumen`,
      formData,
      token,
      timeoutMs: UPLOAD_TIMEOUT_MS,
      responseType: "json",
      onProgress: payload.onProgress,
    });
  },

  deleteDokumen: (id: string, dokumenId: string) =>
    apiRequest(`/karyawan/${id}/dokumen/${dokumenId}`, {
      method: "DELETE",
    }),

  fetchProtectedFileBlob: async (pathOrUrl: string): Promise<Blob> => {
    const token = getAuthToken();
    const targetUrl = pathOrUrl.startsWith("http")
      ? pathOrUrl
      : `${API_ORIGIN}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
    const response = await fetch(targetUrl, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.blob();
  },
}
