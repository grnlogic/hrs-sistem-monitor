import { apiRequest, type CompanyFilter } from "./core";

export const piutangAPI = {
  getAll: async (aktif?: boolean, company: CompanyFilter = "") => {
    const params = new URLSearchParams();
    if (aktif !== undefined) {
      params.append("aktif", String(aktif));
    }
    const query = params.toString();
    return apiRequest(`/piutang${query ? `?${query}` : ""}`, {}, company);
  },

  create: async (data: { karyawanId: string; saldoAwal: number; jumlahCicilan: number }) => {
    return apiRequest("/piutang", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: async (
    id: string,
    data: { saldoAwal?: number; jumlahCicilan?: number }
  ) => {
    return apiRequest(`/piutang/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/piutang/${id}`, {
      method: "DELETE",
    });
  },

  getCicilanList: async (id: string) => {
    return apiRequest(`/piutang/${id}/cicilan`);
  },

  getPenambahanList: async (id: string) => {
    return apiRequest(`/piutang/${id}/tambah`);
  },

  tambahPiutang: async (
    id: string,
    data: {
      nominal: number;
      tanggal?: string;
      keterangan?: string;
      jumlahCicilan?: number | null;
    }
  ) => {
    return apiRequest(`/piutang/${id}/tambah`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updatePenambahan: async (
    penambahanId: string,
    data: { tanggal?: string; nominal?: number; keterangan?: string }
  ) => {
    return apiRequest(`/piutang/penambahan/${penambahanId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  deletePenambahan: async (penambahanId: string) => {
    return apiRequest(`/piutang/penambahan/${penambahanId}`, {
      method: "DELETE",
    });
  },

  bayarManual: async (
    id: string,
    data: { nominal: number; pakaiUangPribadi: boolean; tanggal?: string; keterangan?: string }
  ) => {
    return apiRequest(`/piutang/${id}/bayar`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updateCicilan: async (
    cicilanId: string,
    data: { tanggal?: string; nominal?: number; keterangan?: string }
  ) => {
    return apiRequest(`/piutang/cicilan/${cicilanId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  deleteCicilan: async (cicilanId: string) => {
    return apiRequest(`/piutang/cicilan/${cicilanId}`, {
      method: "DELETE",
    });
  },
};
