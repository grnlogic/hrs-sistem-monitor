import { apiRequest } from "./core"

export const leaveAPI = {
  getAll: async () => {
    return apiRequest("/cuti")
  },

  getActive: async (params?: { tanggal?: string; startDate?: string; endDate?: string }) => {
    const query = new URLSearchParams()
    if (params?.tanggal) query.append("tanggal", params.tanggal)
    if (params?.startDate) query.append("startDate", params.startDate)
    if (params?.endDate) query.append("endDate", params.endDate)
    const qs = query.toString()
    return apiRequest(`/cuti/aktif${qs ? `?${qs}` : ""}`) as Promise<{
      startDate: string
      endDate: string
      items: Array<{
        id: string
        karyawanId: string
        jenisCuti: string
        labelCustom: string | null
        jenisCutiLabel: string
        tanggalMulai: string
        tanggalSelesai: string
        jumlahHari: number
      }>
    }>
  },

  create: async (data: any) => {
    return apiRequest("/cuti", {
      method: "POST",
      body: JSON.stringify(data),
    })
  },

  approve: async (id: string) => {
    return apiRequest(`/cuti/${id}/approve`, {
      method: "PUT",
    })
  },

  reject: async (id: string, reason: string) => {
    return apiRequest(`/cuti/${id}/reject`, {
      method: "PUT",
      body: JSON.stringify({ reason }),
    })
  },

  endEarly: async (
    id: string,
    data: { tanggalMasukKembali: string; catatan?: string }
  ) => {
    return apiRequest(`/cuti/${id}/akhiri-lebih-awal`, {
      method: "PUT",
      body: JSON.stringify(data),
    }) as Promise<{
      message: string;
      cuti: {
        id: string;
        karyawanId: string;
        tanggalMulai: string;
        tanggalSelesai: string;
        jumlahHari: number;
        status: string;
        keterangan?: string | null;
        alasan?: string | null;
      };
      cancelledFull: boolean;
      tanggalMasukKembali: string;
      updatedQuota: {
        tahun: number;
        jatahAwal: number;
        terpakai: number;
        sisa: number;
        returnedDays: number;
      } | null;
      existingAbsensiCount: number;
      existingAbsensiDates: Array<{ id: string; tanggal: string; status: string }>;
    }>
  },

  getEmployeeLeaveInfo: async (karyawanId: string) => {
    return apiRequest(`/cuti/karyawan/${karyawanId}/jumlah-tahun-ini`)
  },

  getByEmployeeAndYear: async (karyawanId: string, tahun: number) => {
    return apiRequest(`/cuti/karyawan/${karyawanId}/tahun/${tahun}`)
  },

  getEmployeeLeaveQuota: async (karyawanId: string, tahun?: number) => {
    const yearQuery = Number.isInteger(tahun) ? `?tahun=${tahun}` : ""
    return apiRequest(`/cuti/karyawan/${karyawanId}/kuota${yearQuery}`)
  },

  getEmployeeLeaveQuotaHistory: async (karyawanId: string, tahun?: number) => {
    const yearQuery = Number.isInteger(tahun) ? `?tahun=${tahun}` : ""
    return apiRequest(`/cuti/karyawan/${karyawanId}/kuota${yearQuery}`)
  },

  updateEmployeeLeaveQuota: async (
    karyawanId: string,
    data: { tahun?: number; batasMaksimal: number }
  ) => {
    return apiRequest(`/cuti/karyawan/${karyawanId}/kuota`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
  },

  resetAnnualQuota: async () => {
    return apiRequest("/cuti/reset-tahunan", {
      method: "POST",
    })
  },
}
