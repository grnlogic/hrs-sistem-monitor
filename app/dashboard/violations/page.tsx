"use client";

import { useState, useEffect } from "react";
import { Input } from "@/components/ui/form/input";
import { getAllViolations, addViolation, deleteViolation, employeeAPI } from "@/lib/api";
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
  StatTile,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

export default function ViolationsPage() {
  const [violations, setViolations] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [form, setForm] = useState({
    karyawanId: "",
    jenisPelanggaran: "",
    tanggalKejadian: "",
    jenisSanksi: "",
    dokumenBukti: "",
    catatan: "",
    tindakLanjut: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [violationsResponse, employeesResponse] = await Promise.all([
        getAllViolations(),
        employeeAPI.getAll(),
      ]);
      setViolations(violationsResponse);
      setEmployees(employeesResponse);
    } catch (err) {
      setError("Gagal memuat data pelanggaran");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdd = async (e: any) => {
    e.preventDefault();
    try {
      await addViolation({
        karyawanId: Number(form.karyawanId),
        jenisPelanggaran: form.jenisPelanggaran,
        tanggalKejadian: form.tanggalKejadian,
        jenisSanksi: form.jenisSanksi,
        dokumenBukti: form.dokumenBukti,
        catatan: form.catatan,
        tindakLanjut: form.tindakLanjut,
      });
      setForm({
        karyawanId: "",
        jenisPelanggaran: "",
        tanggalKejadian: "",
        jenisSanksi: "",
        dokumenBukti: "",
        catatan: "",
        tindakLanjut: "",
      });
      fetchData();
    } catch (err) {
      setError("Gagal menambah pelanggaran");
    }
  };

  const handleDelete = async (id: string | number) => {
    if (!confirm("Hapus data pelanggaran ini?")) return;
    try {
      await deleteViolation(id);
      fetchData();
    } catch (err) {
      setError("Gagal menghapus pelanggaran");
    }
  };

  const violationStats = {
    total: violations.length,
    ringan: violations.filter((item) => item.jenisSanksi === "Ringan").length,
    sedang: violations.filter((item) => item.jenisSanksi === "Sedang").length,
    berat: violations.filter((item) => item.jenisSanksi === "Berat").length,
    selesai: violations.filter((item) => item.tindakLanjut === "Selesai")
      .length,
    proses: violations.filter((item) => item.tindakLanjut === "Dalam Proses")
      .length,
  };

  if (isLoading) {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Pelanggaran"
        description="Kelola pelanggaran dan sanksi karyawan"
        actions={
          <button
            type="button"
            className="hrd-btn primary"
            onClick={() => {
              document.getElementById("violation-form-tile")?.scrollIntoView({ block: "nearest" });
              document.getElementById("v-jenis")?.focus();
            }}
          >
            Tambah pelanggaran
          </button>
        }
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} onRetry={fetchData} />
        </div>
      )}

      <BentoGrid>
        <StatTile
          span={2}
          label="Total pelanggaran"
          value={violationStats.total}
          note="Bulan ini"
        />
        <StatTile
          span={2}
          label="Ringan"
          value={violationStats.ringan}
          note="Kasus"
        />
        <StatTile
          span={2}
          label="Sedang"
          value={violationStats.sedang}
          note="Kasus"
        />
        <StatTile
          span={2}
          label="Berat"
          value={violationStats.berat}
          valueTone={violationStats.berat > 0 ? "danger" : "default"}
          note="Kasus"
        />
        <StatTile
          span={2}
          label="Selesai"
          value={violationStats.selesai}
          note="Kasus"
        />
        <StatTile
          span={2}
          label="Dalam proses"
          value={violationStats.proses}
          note="Kasus"
        />

        <div id="violation-form-tile" className="hrd-c5">
          <BentoTile
            span={12}
            title="Tambah pelanggaran"
            subtitle="Catat kejadian dan sanksi"
          >
            <form onSubmit={handleAdd}>
              <div className="hrd-form cols1">
                <div className="hrd-field">
                  <label>Karyawan</label>
                  <Select
                    value={form.karyawanId}
                    onValueChange={(v) => setForm({ ...form, karyawanId: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih karyawan" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id.toString()}>
                          {emp.namaLengkap || emp.name} ({emp.nip || "-"})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="hrd-field">
                  <label htmlFor="v-jenis">Jenis pelanggaran</label>
                  <Input
                    id="v-jenis"
                    value={form.jenisPelanggaran}
                    onChange={(e) =>
                      setForm({ ...form, jenisPelanggaran: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="hrd-field">
                  <label htmlFor="v-tanggal">Tanggal kejadian</label>
                  <Input
                    id="v-tanggal"
                    type="date"
                    value={form.tanggalKejadian}
                    onChange={(e) =>
                      setForm({ ...form, tanggalKejadian: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="hrd-field">
                  <label>Jenis sanksi</label>
                  <Select
                    value={form.jenisSanksi}
                    onValueChange={(v) => setForm({ ...form, jenisSanksi: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih sanksi" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Ringan">Ringan</SelectItem>
                      <SelectItem value="Sedang">Sedang</SelectItem>
                      <SelectItem value="Berat">Berat</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="hrd-field">
                  <label htmlFor="v-bukti">Dokumen bukti</label>
                  <Input
                    id="v-bukti"
                    value={form.dokumenBukti}
                    onChange={(e) =>
                      setForm({ ...form, dokumenBukti: e.target.value })
                    }
                  />
                </div>

                <div className="hrd-field">
                  <label htmlFor="v-catatan">Catatan</label>
                  <Input
                    id="v-catatan"
                    value={form.catatan}
                    onChange={(e) =>
                      setForm({ ...form, catatan: e.target.value })
                    }
                  />
                </div>

                <div className="hrd-field">
                  <label htmlFor="v-tindak">Tindak lanjut</label>
                  <Input
                    id="v-tindak"
                    value={form.tindakLanjut}
                    onChange={(e) =>
                      setForm({ ...form, tindakLanjut: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="hrd-form-foot">
                <button
                  type="button"
                  className="hrd-btn"
                  onClick={() => {
                    setForm({
                      karyawanId: "",
                      jenisPelanggaran: "",
                      tanggalKejadian: "",
                      jenisSanksi: "",
                      dokumenBukti: "",
                      catatan: "",
                      tindakLanjut: "",
                    });
                  }}
                >
                  Batal
                </button>
                <button type="submit" className="hrd-btn primary">
                  Simpan
                </button>
              </div>
            </form>
          </BentoTile>
        </div>

        <BentoTile
          span={7}
          title="Daftar pelanggaran karyawan"
          subtitle="Riwayat semua pelanggaran"
        >
          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th>Tanggal</th>
                  <th>Jenis pelanggaran</th>
                  <th>Catatan</th>
                  <th>Jenis sanksi</th>
                  <th>Dokumen bukti</th>
                  <th>Tindak lanjut</th>
                  <th className="right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {violations.length === 0 ? (
                  <tr className="empty-row">
                    <td colSpan={8}>
                      Tidak ada data pelanggaran yang ditemukan.
                    </td>
                  </tr>
                ) : (
                  violations.map((violation) => {
                    const employee =
                      violation.karyawan ||
                      employees.find(
                        (emp) =>
                          emp.id === violation.karyawan?.id ||
                          emp.id === violation.karyawan
                      );
                    const initials = (employee?.name || employee?.namaLengkap || "?")
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((n: string) => n[0])
                      .join("")
                      .toUpperCase();

                    return (
                      <tr key={violation.id}>
                        <td>
                          <div className="hrd-who">
                            <span className="hrd-avatar">
                              {employee?.avatar ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={employee.avatar}
                                  alt={employee?.name || employee?.namaLengkap}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </span>
                            <div>
                              <b className="strong block">
                                {employee?.name || employee?.namaLengkap || "-"}
                              </b>
                              <span className="sub mono">
                                {employee?.nip || employee?.nik || "-"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>{violation.tanggalKejadian}</td>
                        <td className="strong">{violation.jenisPelanggaran}</td>
                        <td className="max-w-[200px] truncate dim">
                          {violation.catatan || "-"}
                        </td>
                        <td>{violation.jenisSanksi || "-"}</td>
                        <td className="dim">{violation.dokumenBukti || "-"}</td>
                        <td>{violation.tindakLanjut || "-"}</td>
                        <td className="right">
                          <button
                            type="button"
                            className="hrd-btn sm danger"
                            onClick={() => handleDelete(violation.id)}
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </BentoTile>
      </BentoGrid>
    </div>
  );
}
