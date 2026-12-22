import { apiRequest, API_BASE_URL, UPLOAD_TIMEOUT_MS, getAuthToken, uploadFormDataWithProgress } from "./core"
import { compressImageFile } from "@/lib/image-compress"
import type { GaleriTipeMedia, GaleriItem, LokasiCode } from "./types"

export const galleryAPI = {
  getAll: async (params?: {
    tipe?: GaleriTipeMedia
    lokasi?: LokasiCode
    label?: string
    q?: string
  }) => {
    const query = new URLSearchParams()
    if (params?.tipe) query.append("tipe", params.tipe)
    if (params?.lokasi) query.append("lokasi", params.lokasi)
    if (params?.label) query.append("label", params.label)
    if (params?.q) query.append("q", params.q)
    const qs = query.toString()
    return apiRequest(`/galeri${qs ? `?${qs}` : ""}`) as Promise<{
      total: number
      items: GaleriItem[]
    }>
  },

  upload: async (payload: {
    judul: string
    tipe: GaleriTipeMedia
    file: File
    label?: string
    lokasi?: LokasiCode
    thumbnail?: File
    onProgress?: (percent: number) => void
  }) => {
    const token = getAuthToken()
    let uploadFile = payload.file
    if (payload.tipe === "FOTO") {
      const compressed = await compressImageFile(payload.file, {
        maxDimension: 1920,
        maxSizeBytes: 1200 * 1024,
        minCompressThresholdBytes: 400 * 1024,
      })
      uploadFile = compressed.file
    }

    let uploadThumbnail = payload.thumbnail
    if (uploadThumbnail) {
      const compressedThumb = await compressImageFile(uploadThumbnail, {
        maxDimension: 1200,
        maxSizeBytes: 500 * 1024,
        minCompressThresholdBytes: 250 * 1024,
      })
      uploadThumbnail = compressedThumb.file
    }

    const formData = new FormData()
    formData.append("judul", payload.judul)
    formData.append("tipe", payload.tipe)
    formData.append("file", uploadFile)
    if (payload.label) formData.append("label", payload.label)
    if (payload.lokasi) formData.append("lokasi", payload.lokasi)
    if (uploadThumbnail) formData.append("thumbnail", uploadThumbnail)

    const timeoutMs =
      payload.tipe === "VIDEO" ? Math.max(UPLOAD_TIMEOUT_MS, 300000) : UPLOAD_TIMEOUT_MS

    return uploadFormDataWithProgress<{
      message: string
      item: GaleriItem
    }>({
      url: `${API_BASE_URL}/galeri`,
      formData,
      token,
      timeoutMs,
      responseType: "json",
      onProgress: payload.onProgress,
    })
  },

  remove: async (id: string) => {
    return apiRequest(`/galeri/${id}`, {
      method: "DELETE",
    })
  },
}
