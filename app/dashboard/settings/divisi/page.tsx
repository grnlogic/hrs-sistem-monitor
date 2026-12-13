"use client";

import React, { useEffect, useState, useMemo } from "react";
import { formatCurrency } from "@/lib/utils";
import {
  BentoGrid,
  BentoTile,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  StatTile,
  Tag,
} from "@/components/ui/hrd";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Label } from "@/components/ui/form/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/overlay/alert-dialog";
import { divisiAPI, MasterDivisiItem } from "@/lib/api/divisi";

export default function MasterDivisiPage() {
  const [divisiList, setDivisiList] = useState<MasterDivisiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState<string>("all");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterDivisiItem | null>(null);
  const [formData, setFormData] = useState<{
    nama: string;
    kategori: "staff" | "nonstaff";
    gajiPerHari: string;
    keterangan: string;
  }>({
    nama: "",
    kategori: "nonstaff",
    gajiPerHari: "",
    keterangan: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Delete State
  const [deletingItem, setDeletingItem] = useState<MasterDivisiItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDivisi = async () => {
    try {
      setLoading(true);
      const data = await divisiAPI.getAll();
      setDivisiList(data);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengambil data divisi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDivisi();
  }, []);

  const filteredDivisi = useMemo(() => {
    return divisiList.filter((item) => {
      const matchSearch = item.nama.toLowerCase().includes(search.toLowerCase()) ||
        (item.keterangan || "").toLowerCase().includes(search.toLowerCase());
      const matchKategori = filterKategori === "all" || item.kategori === filterKategori;
      return matchSearch && matchKategori;
    });
  }, [divisiList, search, filterKategori]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({ nama: "", kategori: "nonstaff", gajiPerHari: "", keterangan: "" });
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: MasterDivisiItem) => {
    setEditingItem(item);
    setFormData({
      nama: item.nama,
      kategori: item.kategori,
      gajiPerHari: item.gajiPerHari != null ? String(item.gajiPerHari) : "",
      keterangan: item.keterangan || "",
    });
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama.trim()) {
      setErrorMsg("Nama divisi tidak boleh kosong");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");

      const payload = {
        nama: formData.nama,
        kategori: formData.kategori,
        gajiPerHari: formData.gajiPerHari ? Number(formData.gajiPerHari) : null,
        keterangan: formData.keterangan,
      };

      if (editingItem) {
        await divisiAPI.update(editingItem.id, payload);
        setSuccessMsg(`Divisi "${formData.nama.toUpperCase()}" berhasil diperbarui`);
      } else {
        await divisiAPI.create(payload);
        setSuccessMsg(`Divisi baru "${formData.nama.toUpperCase()}" berhasil ditambahkan`);
      }

      setIsModalOpen(false);
      fetchDivisi();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan saat menyimpan data divisi");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingItem) return;

    try {
      setDeleting(true);
      await divisiAPI.delete(deletingItem.id);
      setSuccessMsg(`Divisi "${deletingItem.nama}" berhasil dihapus`);
      setDeletingItem(null);
      fetchDivisi();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus divisi");
      setDeletingItem(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        backHref="/dashboard/settings"
        backLabel="← Pengaturan"
        title="Master Divisi"
        description="Kelola daftar divisi perusahaan, kategori staff/non-staff, serta alokasi karyawan."
        actions={
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleOpenAdd}
          >
            Tambah Divisi Baru
          </button>
        }
      />

      {successMsg && (
        <section
          role="status"
          className="hrd-tile border-l-2 border-l-[var(--ok)]"
        >
          <p className="text-[14px] text-[var(--ink)]">{successMsg}</p>
        </section>
      )}

      {errorMsg && !isModalOpen && <ErrorBanner message={errorMsg} />}

      <BentoGrid>
        <StatTile
          span={4}
          label="Total divisi"
          value={divisiList.length}
        />
        <StatTile
          span={4}
          label="Divisi staff"
          value={divisiList.filter((d) => d.kategori === "staff").length}
        />
        <StatTile
          span={4}
          label="Divisi non-staff"
          value={divisiList.filter((d) => d.kategori === "nonstaff").length}
          valueTone="ok"
        />

        <BentoTile
          span={12}
          title="Daftar master divisi"
          topRight={
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="text"
                placeholder="Cari divisi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full sm:w-64"
              />
              <div className="flex items-center gap-1.5">
                {[
                  { key: "all", label: "Semua" },
                  { key: "staff", label: "Staff" },
                  { key: "nonstaff", label: "Non-Staff" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFilterKategori(opt.key)}
                    className={
                      filterKategori === opt.key
                        ? "hrd-btn sm primary"
                        : "hrd-btn sm"
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          <p className="mb-3 text-[14px] text-[var(--ink2)]">
            Divisi terdaftar yang aktif dan dapat dipilih dalam sistem HRD.
          </p>

          {loading ? (
            <LoadingSkeleton variant="table" />
          ) : filteredDivisi.length === 0 ? (
            <EmptyState
              title="Divisi Tidak Ditemukan"
              description="Coba sesuaikan kata kunci pencarian atau tambah divisi baru."
            />
          ) : (
            <div className="hrd-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Nama Divisi</th>
                    <th>Kategori</th>
                    <th className="right tabular-nums">Karyawan Aktif</th>
                    <th className="right tabular-nums">Tarif Upah / Hari</th>
                    <th>Keterangan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDivisi.map((item) => (
                    <tr key={item.id}>
                      <td className="font-medium text-[var(--ink)]">
                        {item.nama}
                      </td>
                      <td>
                        <Tag
                          className={
                            item.kategori === "staff"
                              ? "border-[var(--accent)] text-[var(--accent)]"
                              : "border-[var(--ok)] text-[var(--ok)]"
                          }
                        >
                          {item.kategori === "staff"
                            ? "Staff / Bulanan"
                            : "Non-Staff / Harian-Borongan"}
                        </Tag>
                      </td>
                      <td className="right tabular-nums">{item.jumlahKaryawan} karyawan</td>
                      <td className="right tabular-nums">
                        {item.gajiPerHari ? formatCurrency(item.gajiPerHari) : "-"}
                      </td>
                      <td className="text-[var(--ink2)] max-w-xs truncate">
                        {item.keterangan || "-"}
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={() => handleOpenEdit(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="hrd-btn sm danger"
                            onClick={() => setDeletingItem(item)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </BentoTile>
      </BentoGrid>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editingItem ? "Edit Divisi" : "Tambah Divisi Baru"}
              </DialogTitle>
              <DialogDescription>
                {editingItem
                  ? "Perbarui nama, kategori, atau keterangan divisi yang sudah ada."
                  : "Masukkan rincian divisi baru yang ingin ditambahkan ke sistem."}
              </DialogDescription>
            </DialogHeader>

            {errorMsg && (
              <div className="my-3 border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] p-3 text-[14px] text-[var(--danger)]">
                {errorMsg}
              </div>
            )}

            <div className="space-y-4 py-4">
              <div className="hrd-field">
                <Label htmlFor="nama">
                  Nama Divisi <span className="text-[var(--danger)]">*</span>
                </Label>
                <Input
                  id="nama"
                  placeholder="Contoh: MAINTENANCE, LINTING, QA"
                  value={formData.nama}
                  onChange={(e) =>
                    setFormData({ ...formData, nama: e.target.value })
                  }
                  autoFocus
                />
              </div>

              <div className="hrd-field">
                <Label>Kategori Divisi</Label>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label
                    className={`flex items-center gap-2 p-3 border cursor-pointer text-[14px] ${
                      formData.kategori === "nonstaff"
                        ? "border-[var(--accent)] bg-[var(--sunken)] font-medium text-[var(--ink)]"
                        : "border-[var(--line)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="kategori"
                      value="nonstaff"
                      checked={formData.kategori === "nonstaff"}
                      onChange={() =>
                        setFormData({ ...formData, kategori: "nonstaff" })
                      }
                      className="sr-only"
                    />
                    <div>
                      <p className="font-medium">Non-Staff</p>
                      <p className="text-[14px] text-[var(--ink2)] font-normal">
                        Pabrik, Produksi
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-3 border cursor-pointer text-[14px] ${
                      formData.kategori === "staff"
                        ? "border-[var(--accent)] bg-[var(--sunken)] font-medium text-[var(--ink)]"
                        : "border-[var(--line)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="kategori"
                      value="staff"
                      checked={formData.kategori === "staff"}
                      onChange={() =>
                        setFormData({ ...formData, kategori: "staff" })
                      }
                      className="sr-only"
                    />
                    <div>
                      <p className="font-medium">Staff / Kantor</p>
                      <p className="text-[14px] text-[var(--ink2)] font-normal">
                        Manajemen, Bulanan
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="hrd-field">
                <Label htmlFor="gajiPerHari">
                  Tarif Upah Harian (Rp){" "}
                  <span className="text-[var(--ink2)] font-normal">
                    (Opsional)
                  </span>
                </Label>
                <Input
                  id="gajiPerHari"
                  type="number"
                  placeholder="Contoh: 65000"
                  value={formData.gajiPerHari}
                  onChange={(e) =>
                    setFormData({ ...formData, gajiPerHari: e.target.value })
                  }
                />
                <span className="hrd-hint">
                  Tarif standar per hari untuk karyawan yang bekerja pada divisi ini.
                </span>
              </div>

              <div className="hrd-field">
                <Label htmlFor="keterangan">Keterangan (Opsional)</Label>
                <textarea
                  id="keterangan"
                  rows={3}
                  placeholder="Catatan tambahan mengenai divisi ini..."
                  value={formData.keterangan}
                  onChange={(e) =>
                    setFormData({ ...formData, keterangan: e.target.value })
                  }
                  className="w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[14px] text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Menyimpan..."
                  : editingItem
                  ? "Simpan Perubahan"
                  : "Tambah Divisi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingItem}
        onOpenChange={(open) => !open && setDeletingItem(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[var(--danger)]">
              Hapus Divisi &quot;{deletingItem?.nama}&quot;?
            </AlertDialogTitle>
            <AlertDialogDescription className="pt-1">
              {deletingItem && (deletingItem.jumlahKaryawan || 0) > 0 ? (
                <span className="block border-l-2 border-l-[var(--danger)] bg-[var(--sunken)] p-3 text-[var(--danger)] font-medium mt-2">
                  Peringatan: Terdapat {deletingItem.jumlahKaryawan} karyawan
                  aktif di divisi ini. Divisi tidak dapat dihapus sebelum
                  seluruh karyawan dipindahkan ke divisi lain.
                </span>
              ) : (
                "Apakah Anda yakin ingin menghapus divisi ini secara permanen? Tindakan ini tidak dapat dibatalkan."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting || (deletingItem?.jumlahKaryawan || 0) > 0}
              className="bg-[var(--danger)] text-[var(--on-accent)]"
            >
              {deleting ? "Menghapus..." : "Ya, Hapus Divisi"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
