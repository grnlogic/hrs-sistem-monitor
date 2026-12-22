"use client";

import React, { useState, useEffect } from "react";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import type { CompanyFilter } from "@/lib/api/core";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Checkbox } from "@/components/ui/form/checkbox";
import {
  BentoGrid,
  BentoTile,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageHeader,
  Pager,
  StatTile,
  StatusText,
  Tag,
} from "@/components/ui/hrd";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/form/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/overlay/dialog";
import { piutangAPI, employeeAPI } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { DeletePiutangDialog } from "@/components/piutang";

type Karyawan = {
  id: string;
  namaLengkap: string;
  departemen: string;
  statusKaryawan: string;
};

type Piutang = {
  id: string;
  karyawanId: string;
  saldoAwal: number;
  jumlahCicilan: number;
  sisaSaldo: number;
  totalPenambahan?: number;
  aktif: boolean;
  createdAt: string;
  updatedAt: string;
  karyawan?: Karyawan;
  cicilan?: PiutangCicilan[];
  penambahan?: PiutangPenambahan[];
};

type PiutangPenambahan = {
  id: string;
  piutangId: string;
  tanggal: string;
  jumlahDitambah: number;
  sisaSaldoSetelah: number;
  createdAt: string;
  keterangan?: string | null;
};

type PiutangCicilan = {
  id: string;
  piutangId: string;
  gajiId: string | null;
  tanggal: string;
  jumlahDipotong: number;
  sisaSaldoSetelah: number;
  pakaiUangPribadi: boolean;
  createdAt: string;
  keterangan?: string | null;
  gaji?: {
    periodeAwal: string;
    periodeAkhir: string;
  } | null;
};

type LedgerEntry = {
  key: string;
  kind: "DEBIT" | "KREDIT";
  dateKey: string;
  createdMs: number;
  tanggal: string;
  nominal: number;
  sisaSaldoSetelah: number;
  keterangan?: string | null;
  rawPenambahan?: PiutangPenambahan;
  rawCicilan?: PiutangCicilan;
};

export default function LoansPage() {
  const [company, setCompany] = useState<CompanyFilter>("");

  const [loans, setLoans] = useState<Piutang[]>([]);
  const [employees, setEmployees] = useState<Karyawan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLoan, setSelectedLoan] = useState<Piutang | null>(null);
  const [installments, setInstallments] = useState<PiutangCicilan[]>([]);
  const [penambahans, setPenambahans] = useState<PiutangPenambahan[]>([]);
  const [loadingInstallments, setLoadingInstallments] = useState(false);

  // Search Loan List Filter State
  const [loanListSearchTerm, setLoanListSearchTerm] = useState("");

  // Pagination State untuk Daftar Piutang Berjalan
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // default 10

  // Edit Cicilan (Kredit) Dialog State
  const [editingCicilan, setEditingCicilan] = useState<PiutangCicilan | null>(null);
  const [cicilanEditData, setCicilanEditData] = useState({
    tanggal: "",
    nominal: "",
    keterangan: "",
  });
  const [submittingCicilanEdit, setSubmittingCicilanEdit] = useState(false);

  // Edit Piutang Masuk (Debit) Dialog State
  const [editingPenambahan, setEditingPenambahan] = useState<PiutangPenambahan | null>(null);
  const [penambahanEditData, setPenambahanEditData] = useState({
    tanggal: "",
    nominal: "",
    keterangan: "",
  });
  const [submittingPenambahanEdit, setSubmittingPenambahanEdit] = useState(false);

  // New Loan / Top-Up Form Dialog State
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);
  const [newLoanData, setNewLoanData] = useState({
    karyawanId: "",
    saldoAwal: "",
    jumlahCicilan: "",
    tanggal: new Date().toISOString().split("T")[0],
    keterangan: "",
  });
  const [submittingNew, setSubmittingNew] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Right Panel Action Mode: Debit (Piutang Masuk) vs Kredit (Pembayaran)
  const [detailActionTab, setDetailActionTab] = useState<"debit" | "kredit">("debit");

  // Piutang Masuk (Debit) Form State in Detail Panel
  const [topUpData, setTopUpData] = useState({
    nominal: "",
    tanggal: new Date().toISOString().split("T")[0],
    keterangan: "",
    jumlahCicilanBaru: "",
  });
  const [submittingTopUp, setSubmittingTopUp] = useState(false);

  // Manual Payment (Kredit) State in Detail Panel
  const [paymentData, setPaymentData] = useState({
    nominal: "",
    pakaiUangPribadi: false,
    tanggal: new Date().toISOString().split("T")[0],
    keterangan: "",
  });
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Delete Loan Dialog State
  const [deletingLoan, setDeletingLoan] = useState<Piutang | null>(null);

  // UI state for error / success message
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleOpenEditCicilan = (inst: PiutangCicilan) => {
    setEditingCicilan(inst);
    setCicilanEditData({
      tanggal: inst.tanggal ? inst.tanggal.slice(0, 10) : new Date().toISOString().slice(0, 10),
      nominal: String(inst.jumlahDipotong),
      keterangan: inst.keterangan || "",
    });
  };

  const handleSaveCicilanEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCicilan) return;
    setErrorMsg("");
    setSuccessMsg("");

    const numNominal = Number(cicilanEditData.nominal);
    if (isNaN(numNominal) || numNominal <= 0) {
      setErrorMsg("Nominal cicilan harus berupa angka lebih besar dari 0");
      return;
    }

    try {
      setSubmittingCicilanEdit(true);
      await piutangAPI.updateCicilan(editingCicilan.id, {
        tanggal: cicilanEditData.tanggal,
        nominal: numNominal,
        keterangan: cicilanEditData.keterangan.trim(),
      });
      setSuccessMsg("Catatan cicilan berhasil diperbarui!");
      setEditingCicilan(null);
      await fetchLoans();
      if (selectedLoan) {
        await loadInstallments(selectedLoan.id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengubah catatan cicilan");
    } finally {
      setSubmittingCicilanEdit(false);
    }
  };

  const handleDeleteCicilan = async () => {
    if (!editingCicilan) return;
    if (
      !window.confirm(
        "Apakah Anda yakin ingin menghapus catatan cicilan ini? Sisa saldo piutang akan disesuaikan kembali."
      )
    )
      return;

    try {
      setSubmittingCicilanEdit(true);
      await piutangAPI.deleteCicilan(editingCicilan.id);
      setSuccessMsg("Catatan cicilan berhasil dihapus!");
      setEditingCicilan(null);
      await fetchLoans();
      if (selectedLoan) {
        await loadInstallments(selectedLoan.id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus catatan cicilan");
    } finally {
      setSubmittingCicilanEdit(false);
    }
  };

  const handleOpenEditPenambahan = (item: PiutangPenambahan) => {
    setEditingPenambahan(item);
    setPenambahanEditData({
      tanggal: item.tanggal ? item.tanggal.slice(0, 10) : new Date().toISOString().slice(0, 10),
      nominal: String(item.jumlahDitambah),
      keterangan: item.keterangan || "",
    });
  };

  const handleSavePenambahanEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPenambahan) return;
    setErrorMsg("");
    setSuccessMsg("");

    const numNominal = Number(penambahanEditData.nominal);
    if (isNaN(numNominal) || numNominal <= 0) {
      setErrorMsg("Nominal piutang masuk harus berupa angka lebih besar dari 0");
      return;
    }

    try {
      setSubmittingPenambahanEdit(true);
      await piutangAPI.updatePenambahan(editingPenambahan.id, {
        tanggal: penambahanEditData.tanggal,
        nominal: numNominal,
        keterangan: penambahanEditData.keterangan.trim(),
      });
      setSuccessMsg("Catatan piutang masuk (Debit) berhasil diperbarui!");
      setEditingPenambahan(null);
      await fetchLoans();
      if (selectedLoan) {
        await loadLedger(selectedLoan.id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengubah catatan piutang masuk");
    } finally {
      setSubmittingPenambahanEdit(false);
    }
  };

  const handleDeletePenambahan = async () => {
    if (!editingPenambahan) return;
    if (
      !window.confirm(
        "Apakah Anda yakin ingin menghapus catatan piutang masuk ini? Sisa saldo piutang akan dihitung ulang."
      )
    )
      return;

    try {
      setSubmittingPenambahanEdit(true);
      await piutangAPI.deletePenambahan(editingPenambahan.id);
      setSuccessMsg("Catatan piutang masuk (Debit) berhasil dihapus!");
      setEditingPenambahan(null);
      await fetchLoans();
      if (selectedLoan) {
        await loadLedger(selectedLoan.id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus catatan piutang masuk");
    } finally {
      setSubmittingPenambahanEdit(false);
    }
  };

  const fetchLoans = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const res = await piutangAPI.getAll(undefined, company);
      setLoans(res || []);
      // If we had a selected loan, update its data as well
      if (selectedLoan) {
        const updatedSelected = (res || []).find((l: Piutang) => l.id === selectedLoan.id);
        if (updatedSelected) {
          setSelectedLoan(updatedSelected);
        } else {
          setSelectedLoan(null);
          setInstallments([]);
          setPenambahans([]);
        }
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Gagal mengambil data piutang");
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await employeeAPI.getAll(company);
      // Filter only non-staff active employees
      const filtered = (res || []).filter((emp: Karyawan) => {
        const dept = String(emp.departemen || "").toLowerCase();
        const status = String(emp.statusKaryawan || "").toLowerCase();
        return !dept.includes("staff") && !status.includes("staff");
      });
      setEmployees(filtered);
    } catch (err) {
      console.error("Gagal mengambil data karyawan", err);
    }
  };

  useEffect(() => {
    fetchLoans();
    fetchEmployees();
  }, [company]);

  const loadLedger = async (loanId: string) => {
    try {
      setLoadingInstallments(true);
      const [cicilanRes, penambahanRes] = await Promise.all([
        piutangAPI.getCicilanList(loanId),
        piutangAPI.getPenambahanList(loanId),
      ]);
      setInstallments(cicilanRes || []);
      setPenambahans(penambahanRes || []);
    } catch (err) {
      console.error("Gagal mengambil buku mutasi piutang", err);
    } finally {
      setLoadingInstallments(false);
    }
  };

  const loadInstallments = loadLedger;

  const handleSelectLoan = (loan: Piutang) => {
    setSelectedLoan(loan);
    void loadLedger(loan.id);
    setTopUpData({
      nominal: "",
      tanggal: new Date().toISOString().split("T")[0],
      keterangan: "",
      jumlahCicilanBaru: "",
    });
    // Reset payment form
    setPaymentData({
      nominal: "",
      pakaiUangPribadi: false,
      tanggal: new Date().toISOString().split("T")[0],
      keterangan: "",
    });
  };

  const selectedEmployeeActiveLoan = loans.find(
    (l) => l.karyawanId === newLoanData.karyawanId && l.aktif
  );

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!newLoanData.karyawanId) {
      setErrorMsg("Pilih karyawan Non-Staff terlebih dahulu!");
      return;
    }

    if (selectedEmployeeActiveLoan) {
      const nominal = Number(newLoanData.saldoAwal);
      if (isNaN(nominal) || nominal <= 0) {
        setErrorMsg("Nominal piutang masuk harus lebih besar dari 0!");
        return;
      }
      const cicilanBaru =
        newLoanData.jumlahCicilan.trim() !== "" ? Number(newLoanData.jumlahCicilan) : null;
      if (cicilanBaru !== null && (isNaN(cicilanBaru) || cicilanBaru <= 0)) {
        setErrorMsg("Cicilan per minggu harus lebih besar dari 0!");
        return;
      }

      try {
        setSubmittingNew(true);
        await piutangAPI.tambahPiutang(selectedEmployeeActiveLoan.id, {
          nominal,
          tanggal: newLoanData.tanggal,
          keterangan: newLoanData.keterangan.trim(),
          jumlahCicilan: cicilanBaru,
        });
        setSuccessMsg("Piutang masuk (Debit) berhasil ditambahkan dan total saldo terbaru siap masuk penggajian!");
        setIsNewDialogOpen(false);
        setNewLoanData({
          karyawanId: "",
          saldoAwal: "",
          jumlahCicilan: "",
          tanggal: new Date().toISOString().split("T")[0],
          keterangan: "",
        });
        await fetchLoans();
        if (selectedLoan?.id === selectedEmployeeActiveLoan.id) {
          await loadLedger(selectedEmployeeActiveLoan.id);
        }
      } catch (err: any) {
        setErrorMsg(err.message || "Gagal mencatat piutang masuk");
      } finally {
        setSubmittingNew(false);
      }
      return;
    }

    if (!newLoanData.saldoAwal || !newLoanData.jumlahCicilan) {
      setErrorMsg("Saldo awal dan cicilan per minggu wajib diisi!");
      return;
    }

    try {
      setSubmittingNew(true);
      await piutangAPI.create({
        karyawanId: newLoanData.karyawanId,
        saldoAwal: Number(newLoanData.saldoAwal),
        jumlahCicilan: Number(newLoanData.jumlahCicilan),
      });
      setSuccessMsg("Piutang baru (Debit) berhasil dicatat!");
      setIsNewDialogOpen(false);
      setNewLoanData({
        karyawanId: "",
        saldoAwal: "",
        jumlahCicilan: "",
        tanggal: new Date().toISOString().split("T")[0],
        keterangan: "",
      });
      await fetchLoans();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mencatat piutang baru");
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleTopUpPiutang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;
    setErrorMsg("");
    setSuccessMsg("");

    const nominal = Number(topUpData.nominal);
    if (isNaN(nominal) || nominal <= 0) {
      setErrorMsg("Masukkan nominal piutang masuk yang valid!");
      return;
    }
    const cicilanBaru =
      topUpData.jumlahCicilanBaru.trim() !== "" ? Number(topUpData.jumlahCicilanBaru) : null;
    if (cicilanBaru !== null && (isNaN(cicilanBaru) || cicilanBaru <= 0)) {
      setErrorMsg("Cicilan per minggu harus lebih besar dari 0!");
      return;
    }

    try {
      setSubmittingTopUp(true);
      await piutangAPI.tambahPiutang(selectedLoan.id, {
        nominal,
        tanggal: topUpData.tanggal,
        keterangan: topUpData.keterangan.trim(),
        jumlahCicilan: cicilanBaru,
      });

      setSuccessMsg("Piutang masuk (Debit) berhasil dicatat dan total saldo terbaru otomatis masuk penggajian!");
      await fetchLoans();
      await loadLedger(selectedLoan.id);
      setTopUpData({
        nominal: "",
        tanggal: new Date().toISOString().split("T")[0],
        keterangan: "",
        jumlahCicilanBaru: "",
      });
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mencatat piutang masuk");
    } finally {
      setSubmittingTopUp(false);
    }
  };

  const handleDeleteLoan = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Apakah Anda yakin ingin menghapus data piutang ini secara permanen?")) return;

    try {
      await piutangAPI.delete(id);
      setSuccessMsg("Data piutang berhasil dihapus");
      if (selectedLoan?.id === id) {
        setSelectedLoan(null);
        setInstallments([]);
      }
      fetchLoans();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menghapus piutang");
    }
  };

  const handleManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;
    setErrorMsg("");
    setSuccessMsg("");

    const nominal = Number(paymentData.nominal);
    if (isNaN(nominal) || nominal <= 0) {
      setErrorMsg("Masukkan nominal pembayaran yang valid!");
      return;
    }

    try {
      setSubmittingPayment(true);
      await piutangAPI.bayarManual(selectedLoan.id, {
        nominal,
        pakaiUangPribadi: paymentData.pakaiUangPribadi,
        tanggal: paymentData.tanggal,
        keterangan: paymentData.keterangan.trim(),
      });

      setSuccessMsg("Pembayaran cicilan berhasil dicatat!");
      // Reload loan list and installment logs
      await fetchLoans();
      await loadInstallments(selectedLoan.id);

      // Reset payment input
      setPaymentData({
        nominal: "",
        pakaiUangPribadi: false,
        tanggal: new Date().toISOString().split("T")[0],
        keterangan: "",
      });
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal memproses pembayaran manual");
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Semua karyawan Non-Staff dapat dipilih: tanpa piutang aktif = Catat Piutang Baru (Debit),
  // sudah ada piutang aktif = Tambah Piutang Masuk (Debit) ke saldo berjalan.
  const filteredEmployeesAvailable = employees.filter((emp) =>
    emp.namaLengkap.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const ledgerEntries: LedgerEntry[] = [
    ...penambahans.map((p) => ({
      key: `debit-${p.id}`,
      kind: "DEBIT" as const,
      dateKey: p.tanggal ? p.tanggal.slice(0, 10) : "",
      createdMs: p.createdAt ? new Date(p.createdAt).getTime() : 0,
      tanggal: p.tanggal,
      nominal: Number(p.jumlahDitambah || 0),
      sisaSaldoSetelah: Number(p.sisaSaldoSetelah || 0),
      keterangan: p.keterangan,
      rawPenambahan: p,
    })),
    ...installments.map((c) => ({
      key: `kredit-${c.id}`,
      kind: "KREDIT" as const,
      dateKey: c.tanggal ? c.tanggal.slice(0, 10) : "",
      createdMs: c.createdAt ? new Date(c.createdAt).getTime() : 0,
      tanggal: c.tanggal,
      nominal: Number(c.jumlahDipotong || 0),
      sisaSaldoSetelah: Number(c.sisaSaldoSetelah || 0),
      keterangan: c.keterangan,
      rawCicilan: c,
    })),
  ].sort((a, b) => {
    if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
    if (a.createdMs !== b.createdMs) return b.createdMs - a.createdMs;
    if (a.kind !== b.kind) return a.kind === "KREDIT" ? -1 : 1;
    return b.key.localeCompare(a.key);
  });

  // Statistics calculations
  const activeLoans = loans.filter((l) => l.aktif);
  const resolvedLoans = loans.filter((l) => !l.aktif);
  const totalOutstanding = activeLoans.reduce((sum, l) => sum + l.sisaSaldo, 0);

  const filteredLoans = loans.filter((loan) => {
    if (!loanListSearchTerm.trim()) return true;
    const term = loanListSearchTerm.toLowerCase();
    const empName = (loan.karyawan?.namaLengkap || "").toLowerCase();
    const dept = (loan.karyawan?.departemen || "").toLowerCase();
    return empName.includes(term) || dept.includes(term);
  });

  // Reset ke halaman 1 saat kata kunci pencarian atau jumlah per halaman berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [loanListSearchTerm, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredLoans.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredLoans.length);
  const paginatedLoans = filteredLoans.slice(startIndex, endIndex);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (validCurrentPage > 3) pages.push("...");
      const start = Math.max(2, validCurrentPage - 1);
      const end = Math.min(totalPages - 1, validCurrentPage + 1);
      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }
      if (validCurrentPage < totalPages - 2) pages.push("...");
      if (!pages.includes(totalPages)) pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Piutang & Pinjaman"
        description="Pinjaman karyawan non-staff, potongan cicilan mingguan otomatis, dan pembayaran manual."
        actions={
          <>
            <CompanySwitcher value={company} onChange={setCompany} />
            <button
              type="button"
              className="hrd-btn"
              onClick={fetchLoans}
              disabled={loading}
            >
              {loading ? "Memuat..." : "Refresh"}
            </button>
            <button
              type="button"
              className="hrd-btn primary"
              onClick={() => setIsNewDialogOpen(true)}
            >
              Catat Piutang Baru (Debit)
            </button>
          </>
        }
      />

      {errorMsg && <ErrorBanner message={errorMsg} />}
      {successMsg && (
        <section
          role="status"
          className="hrd-tile border-l-2 border-l-[var(--ok)]"
        >
          <p className="text-[14px] text-[var(--ink)]">{successMsg}</p>
        </section>
      )}

      <BentoGrid>
        <StatTile
          span={6}
          tone="accent"
          label="Total piutang berjalan"
          value={formatCurrency(totalOutstanding)}
          note={`${activeLoans.length} karyawan aktif`}
        />
        <StatTile
          span={3}
          label="Piutang aktif"
          value={activeLoans.length}
          note="Dipotong tiap Sabtu saat generate gaji"
        />
        <StatTile
          span={3}
          label="Lunas"
          value={resolvedLoans.length}
          valueTone="ok"
          note="Daftar riwayat lunas tersimpan"
        />

        <BentoTile
          span={7}
          title="Daftar piutang berjalan"
          topRight={
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="text"
                placeholder="Cari nama karyawan..."
                value={loanListSearchTerm}
                onChange={(e) => setLoanListSearchTerm(e.target.value)}
                className="w-full sm:w-[220px]"
              />
              <Tag>{filteredLoans.length} record</Tag>
            </div>
          }
        >
          {loading ? (
            <LoadingSkeleton variant="table" />
          ) : filteredLoans.length === 0 ? (
            <EmptyState
              title="Tidak ada data piutang"
              description="Belum ada pinjaman terdaftar atau sesuai pencarian."
            />
          ) : (
            <>
              <div className="hrd-tbl">
                <table>
                  <thead>
                    <tr>
                      <th>Nama Karyawan</th>
                      <th className="right tabular-nums">Saldo Awal</th>
                      <th className="right tabular-nums">Cicilan / Minggu</th>
                      <th className="right tabular-nums">Sisa Saldo</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedLoans.map((loan) => (
                      <tr
                        key={loan.id}
                        onClick={() => handleSelectLoan(loan)}
                        className={
                          selectedLoan?.id === loan.id
                            ? "sel cursor-pointer"
                            : "cursor-pointer"
                        }
                      >
                        <td>
                          <div>
                            <p className="font-medium text-[var(--ink)]">
                              {loan.karyawan?.namaLengkap || "Karyawan"}
                            </p>
                            <p className="text-[14px] text-[var(--ink2)]">
                              {loan.karyawan?.departemen || "-"}
                            </p>
                          </div>
                        </td>
                        <td className="right tabular-nums">
                          <div>
                            <p>{formatCurrency(loan.saldoAwal)}</p>
                            {Number(loan.totalPenambahan || 0) > 0 && (
                              <p className="text-[12px] text-[var(--warn)]">
                                +{formatCurrency(Number(loan.totalPenambahan))} masuk
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="right tabular-nums text-[var(--ink2)]">
                          {formatCurrency(loan.jumlahCicilan)}
                        </td>
                        <td className="right tabular-nums font-bold text-[var(--ink)]">
                          {formatCurrency(loan.sisaSaldo)}
                        </td>
                        <td>
                          <StatusText tone={loan.aktif ? "warn" : "ok"}>
                            {loan.aktif ? "Aktif" : "Lunas"}
                          </StatusText>
                        </td>
                        <td>
                          <div
                            className="flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="hrd-btn sm danger"
                              onClick={() => setDeletingLoan(loan)}
                              title="Hapus Piutang"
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

              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--ink2)]">
                  <span>
                    Baris per halaman{" "}
                    <span className="sr-only">{getPageNumbers().length}</span>
                  </span>
                  <div className="w-[92px]">
                    <Select
                      value={String(pageSize)}
                      onValueChange={(val) => {
                        setPageSize(Number(val));
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[5, 10, 15, 20, 25, 50].map((size) => (
                          <SelectItem key={size} value={String(size)}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Pager
                  page={validCurrentPage}
                  totalPages={totalPages}
                  summary={`Menampilkan ${startIndex + 1}-${endIndex} dari ${filteredLoans.length}`}
                  onPageChange={(nextPage) => setCurrentPage(nextPage)}
                />
              </div>
            </>
          )}
        </BentoTile>

        <BentoTile
          span={5}
          title={
            selectedLoan
              ? selectedLoan.karyawan?.namaLengkap || "Detail Pinjaman"
              : "Detail Pinjaman"
          }
          topRight={
            selectedLoan ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusText tone={selectedLoan.aktif ? "warn" : "ok"}>
                  {selectedLoan.aktif ? "Aktif" : "Lunas"}
                </StatusText>
                <button
                  type="button"
                  className="hrd-btn sm danger"
                  onClick={() =>
                    setDeletingLoan({ ...selectedLoan, cicilan: installments })
                  }
                >
                  Hapus
                </button>
              </div>
            ) : undefined
          }
          className="lg:sticky lg:top-4 self-start"
        >
          {selectedLoan ? (
            <div className="space-y-5">
              <p className="text-[14px] text-[var(--ink2)]">
                Karyawan Non-Staff · {selectedLoan.karyawan?.departemen || "-"}
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
                  <p className="text-[14px] text-[var(--ink2)]">Saldo awal</p>
                  <p className="mt-1 text-[16px] font-bold tabular-nums text-[var(--ink)]">
                    {formatCurrency(selectedLoan.saldoAwal)}
                  </p>
                  {Number(selectedLoan.totalPenambahan || 0) > 0 && (
                    <p className="mt-0.5 text-[12px] text-[var(--warn)] tabular-nums">
                      + Piutang masuk: {formatCurrency(Number(selectedLoan.totalPenambahan))}
                    </p>
                  )}
                </div>
                <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
                  <p className="text-[14px] text-[var(--ink2)]">Cicilan / minggu</p>
                  <p className="mt-1 text-[16px] font-bold tabular-nums text-[var(--ink)]">
                    {formatCurrency(selectedLoan.jumlahCicilan)}
                  </p>
                </div>
                <div className="border border-[var(--line)] bg-[var(--sunken)] p-3">
                  <p className="text-[14px] text-[var(--ink2)]">Sisa saldo</p>
                  <p className="mt-1 text-[16px] font-bold tabular-nums text-[var(--ink)]">
                    {formatCurrency(selectedLoan.sisaSaldo)}
                  </p>
                </div>
              </div>

              {selectedLoan.aktif && (
                <div className="hrd-filter-box space-y-3">
                  <div className="hrd-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-current={detailActionTab === "debit" ? "true" : undefined}
                      onClick={() => setDetailActionTab("debit")}
                    >
                      Catat Piutang Masuk (Debit)
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-current={detailActionTab === "kredit" ? "true" : undefined}
                      onClick={() => setDetailActionTab("kredit")}
                    >
                      Catat Pembayaran (Kredit)
                    </button>
                  </div>

                  {detailActionTab === "debit" ? (
                    <form onSubmit={handleTopUpPiutang} className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="hrd-field">
                          <label>Nominal Piutang Masuk (Rp)</label>
                          <Input
                            type="number"
                            placeholder="0"
                            min={1}
                            required
                            value={topUpData.nominal}
                            onChange={(e) =>
                              setTopUpData({
                                ...topUpData,
                                nominal: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="hrd-field">
                          <label>Tanggal</label>
                          <Input
                            type="date"
                            required
                            value={topUpData.tanggal}
                            onChange={(e) =>
                              setTopUpData({
                                ...topUpData,
                                tanggal: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="hrd-field">
                        <label>Keterangan (opsional)</label>
                        <Input
                          type="text"
                          placeholder="Contoh: Pinjaman baru / kasbon berobat"
                          maxLength={255}
                          value={topUpData.keterangan}
                          onChange={(e) =>
                            setTopUpData({
                              ...topUpData,
                              keterangan: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="hrd-field">
                        <label>Ubah Cicilan / Minggu (Rp, opsional)</label>
                        <Input
                          type="number"
                          min={1}
                          placeholder={`Tetap (${formatCurrency(selectedLoan.jumlahCicilan)})`}
                          value={topUpData.jumlahCicilanBaru}
                          onChange={(e) =>
                            setTopUpData({
                              ...topUpData,
                              jumlahCicilanBaru: e.target.value,
                            })
                          }
                        />
                        <span className="hrd-hint">
                          Total saldo baru setelah ditambah:{" "}
                          <strong className="text-[var(--ink)]">
                            {formatCurrency(
                              Number(selectedLoan.sisaSaldo) +
                                (Number(topUpData.nominal) > 0 ? Number(topUpData.nominal) : 0)
                            )}
                          </strong>{" "}
                          (otomatis masuk penggajian Non-Staff).
                        </span>
                      </div>

                      <button
                        type="submit"
                        disabled={submittingTopUp}
                        className="hrd-btn primary w-full justify-center"
                      >
                        {submittingTopUp ? "Mencatat..." : "Catat Piutang Masuk (Debit)"}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleManualPayment} className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="hrd-field">
                          <label>Nominal (Rp)</label>
                          <Input
                            type="number"
                            placeholder="0"
                            min={1}
                            required
                            value={paymentData.nominal}
                            onChange={(e) =>
                              setPaymentData({
                                ...paymentData,
                                nominal: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="hrd-field">
                          <label>Tanggal</label>
                          <Input
                            type="date"
                            required
                            value={paymentData.tanggal}
                            onChange={(e) =>
                              setPaymentData({
                                ...paymentData,
                                tanggal: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="hrd-field">
                        <label>Keterangan (opsional)</label>
                        <Input
                          type="text"
                          placeholder="Contoh: Penyesuaian saldo kas keuangan per Nov 2026"
                          maxLength={255}
                          value={paymentData.keterangan}
                          onChange={(e) =>
                            setPaymentData({
                              ...paymentData,
                              keterangan: e.target.value,
                            })
                          }
                        />
                      </div>

                      <label htmlFor="pakaiUangPribadi" className="hrd-check">
                        <Checkbox
                          id="pakaiUangPribadi"
                          checked={paymentData.pakaiUangPribadi}
                          onCheckedChange={(checked) =>
                            setPaymentData({
                              ...paymentData,
                              pakaiUangPribadi: Boolean(checked),
                            })
                          }
                        />
                        <span>Pembayaran menggunakan uang pribadi</span>
                      </label>

                      <button
                        type="submit"
                        disabled={submittingPayment}
                        className="hrd-btn primary w-full justify-center"
                      >
                        {submittingPayment ? "Mencatat..." : "Catat Pembayaran (Kredit)"}
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-[15px] font-bold text-[var(--ink)]">
                  Buku mutasi piutang (Debit &amp; Kredit)
                </h4>

                <div className="hrd-tbl max-h-[340px] overflow-y-auto">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th className="right tabular-nums">Nominal</th>
                        <th>Jenis / Metode</th>
                        <th>Keterangan</th>
                        <th className="right tabular-nums">Sisa</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingInstallments ? (
                        <tr>
                          <td colSpan={6} className="text-[var(--ink2)]">
                            Memuat riwayat mutasi...
                          </td>
                        </tr>
                      ) : ledgerEntries.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-[var(--ink2)]">
                            Belum ada mutasi piutang masuk atau cicilan dicatat.
                          </td>
                        </tr>
                      ) : (
                        ledgerEntries.map((entry) => (
                          <tr key={entry.key}>
                            <td className="whitespace-nowrap">
                              {new Date(entry.tanggal).toLocaleDateString(
                                "id-ID",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                }
                              )}
                            </td>
                            <td
                              className={`right tabular-nums whitespace-nowrap font-medium ${
                                entry.kind === "DEBIT"
                                  ? "text-[var(--warn)]"
                                  : "text-[var(--ink)]"
                              }`}
                            >
                              {entry.kind === "DEBIT" ? "+" : "-"}
                              {formatCurrency(entry.nominal)}
                            </td>
                            <td className="whitespace-nowrap">
                              {entry.kind === "DEBIT" ? (
                                <Tag className="border-[var(--warn)] text-[var(--warn)]">
                                  Piutang Masuk (Debit)
                                </Tag>
                              ) : entry.rawCicilan?.pakaiUangPribadi ? (
                                <Tag className="border-[var(--ok)] text-[var(--ok)]">
                                  Uang Pribadi (Kredit)
                                </Tag>
                              ) : (
                                <Tag className="border-[var(--accent)] text-[var(--accent)]">
                                  Slip Gaji (Kredit)
                                </Tag>
                              )}
                            </td>
                            <td className="min-w-[120px]">
                              {entry.keterangan ? (
                                <span>{entry.keterangan}</span>
                              ) : (
                                <span className="text-[var(--ink2)]">-</span>
                              )}
                            </td>
                            <td className="right tabular-nums whitespace-nowrap font-medium">
                              {formatCurrency(entry.sisaSaldoSetelah)}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="hrd-btn sm"
                                onClick={() => {
                                  if (entry.kind === "DEBIT" && entry.rawPenambahan) {
                                    handleOpenEditPenambahan(entry.rawPenambahan);
                                  } else if (entry.rawCicilan) {
                                    handleOpenEditCicilan(entry.rawCicilan);
                                  }
                                }}
                                title={
                                  entry.kind === "DEBIT"
                                    ? "Edit Catatan Piutang Masuk"
                                    : "Edit Catatan Cicilan"
                                }
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title="Detail Pinjaman & Pembayaran"
              description="Pilih salah satu karyawan di daftar piutang untuk memproses pembayaran manual atau memonitor riwayat cicilan."
            />
          )}
        </BentoTile>
      </BentoGrid>

      <Dialog open={isNewDialogOpen} onOpenChange={setIsNewDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedEmployeeActiveLoan
                ? "Catat Piutang Masuk (Debit)"
                : "Catat Piutang Baru (Debit)"}
            </DialogTitle>
            <DialogDescription>
              {selectedEmployeeActiveLoan
                ? "Karyawan sudah memiliki piutang aktif. Pinjaman baru ini akan ditambahkan ke saldo piutang berjalan dan otomatis masuk penggajian."
                : "Isi data karyawan non-staff untuk mencatat piutang awal (Debit) baru."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateLoan} className="space-y-4 pt-2">
            <div className="hrd-field">
              <label>Karyawan Non-Staff</label>
              <Select
                value={newLoanData.karyawanId}
                onValueChange={(v) =>
                  setNewLoanData({ ...newLoanData, karyawanId: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Karyawan Non-Staff" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px] overflow-y-auto">
                  <div className="p-2 border-b border-[var(--line)]">
                    <input
                      placeholder="Cari karyawan..."
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full text-[14px] outline-none bg-transparent text-[var(--ink)]"
                    />
                  </div>
                  {filteredEmployeesAvailable.length === 0 ? (
                    <div className="p-2 text-center text-[14px] text-[var(--ink2)]">
                      Tidak ada karyawan tersedia
                    </div>
                  ) : (
                    filteredEmployeesAvailable.map((emp) => {
                      const activeLoan = loans.find(
                        (l) => l.karyawanId === emp.id && l.aktif
                      );
                      return (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.namaLengkap} ({emp.departemen})
                          {activeLoan
                            ? ` — Aktif: ${formatCurrency(activeLoan.sisaSaldo)}`
                            : ""}
                        </SelectItem>
                      );
                    })
                  )}
                </SelectContent>
              </Select>
            </div>

            {selectedEmployeeActiveLoan && (
              <div className="border-l-2 border-l-[var(--warn)] bg-[var(--sunken)] px-3 py-2 text-[13px] text-[var(--ink)]">
                Saldo berjalan saat ini:{" "}
                <strong>{formatCurrency(selectedEmployeeActiveLoan.sisaSaldo)}</strong>{" "}
                · Proyeksi setelah penambahan:{" "}
                <strong>
                  {formatCurrency(
                    Number(selectedEmployeeActiveLoan.sisaSaldo) +
                      (Number(newLoanData.saldoAwal) > 0
                        ? Number(newLoanData.saldoAwal)
                        : 0)
                  )}
                </strong>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="hrd-field">
                <label>
                  {selectedEmployeeActiveLoan
                    ? "Nominal Piutang Masuk (Rp)"
                    : "Saldo Awal (Rp)"}
                </label>
                <Input
                  type="number"
                  placeholder="0"
                  min={1}
                  required
                  value={newLoanData.saldoAwal}
                  onChange={(e) =>
                    setNewLoanData({
                      ...newLoanData,
                      saldoAwal: e.target.value,
                    })
                  }
                />
              </div>
              <div className="hrd-field">
                <label>
                  {selectedEmployeeActiveLoan
                    ? "Ubah Cicilan / Minggu (opsional)"
                    : "Cicilan / Minggu (Rp)"}
                </label>
                <Input
                  type="number"
                  placeholder={
                    selectedEmployeeActiveLoan
                      ? `Tetap (${formatCurrency(selectedEmployeeActiveLoan.jumlahCicilan)})`
                      : "0"
                  }
                  min={1}
                  required={!selectedEmployeeActiveLoan}
                  value={newLoanData.jumlahCicilan}
                  onChange={(e) =>
                    setNewLoanData({
                      ...newLoanData,
                      jumlahCicilan: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            {selectedEmployeeActiveLoan && (
              <>
                <div className="hrd-field">
                  <label>Tanggal</label>
                  <Input
                    type="date"
                    required
                    value={newLoanData.tanggal}
                    onChange={(e) =>
                      setNewLoanData({
                        ...newLoanData,
                        tanggal: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="hrd-field">
                  <label>Keterangan (Opsional)</label>
                  <Input
                    type="text"
                    placeholder="Contoh: Pinjaman baru / kasbon tambahan"
                    maxLength={255}
                    value={newLoanData.keterangan}
                    onChange={(e) =>
                      setNewLoanData({
                        ...newLoanData,
                        keterangan: e.target.value,
                      })
                    }
                  />
                </div>
              </>
            )}

            <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submittingNew}>
                {submittingNew
                  ? "Menyimpan..."
                  : selectedEmployeeActiveLoan
                    ? "Catat Piutang Masuk (Debit)"
                    : "Catat Piutang Baru (Debit)"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingPenambahan)}
        onOpenChange={(open) => !open && setEditingPenambahan(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Catatan Piutang Masuk (Debit)</DialogTitle>
            <DialogDescription>
              Ubah tanggal, nominal penambahan, atau keterangan piutang masuk. Sisa saldo dihitung ulang otomatis.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePenambahanEdit} className="space-y-4 pt-2">
            <div className="hrd-field">
              <label>Tanggal Piutang Masuk</label>
              <Input
                type="date"
                required
                value={penambahanEditData.tanggal}
                onChange={(e) =>
                  setPenambahanEditData({
                    ...penambahanEditData,
                    tanggal: e.target.value,
                  })
                }
              />
            </div>

            <div className="hrd-field">
              <label>Nominal Piutang Masuk (Rp)</label>
              <Input
                type="number"
                min={1}
                required
                value={penambahanEditData.nominal}
                onChange={(e) =>
                  setPenambahanEditData({
                    ...penambahanEditData,
                    nominal: e.target.value,
                  })
                }
              />
            </div>

            <div className="hrd-field">
              <label>Keterangan (Opsional)</label>
              <Input
                type="text"
                placeholder="Contoh: Pinjaman baru / kasbon tambahan"
                maxLength={255}
                value={penambahanEditData.keterangan}
                onChange={(e) =>
                  setPenambahanEditData({
                    ...penambahanEditData,
                    keterangan: e.target.value,
                  })
                }
              />
            </div>

            <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-between items-center">
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeletePenambahan}
                disabled={submittingPenambahanEdit}
              >
                Hapus Mutasi
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingPenambahan(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submittingPenambahanEdit}>
                  {submittingPenambahanEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingCicilan)}
        onOpenChange={(open) => !open && setEditingCicilan(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Catatan Cicilan</DialogTitle>
            <DialogDescription>
              Ubah tanggal pembayaran atau nominal potongan cicilan ini. Sisa saldo piutang akan dihitung ulang secara otomatis.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCicilanEdit} className="space-y-4 pt-2">
            <div className="hrd-field">
              <label>Tanggal Pembayaran</label>
              <Input
                type="date"
                required
                value={cicilanEditData.tanggal}
                onChange={(e) =>
                  setCicilanEditData({
                    ...cicilanEditData,
                    tanggal: e.target.value,
                  })
                }
              />
            </div>

            <div className="hrd-field">
              <label>Nominal Potongan Cicilan (Rp)</label>
              <Input
                type="number"
                min={1}
                required
                value={cicilanEditData.nominal}
                onChange={(e) =>
                  setCicilanEditData({
                    ...cicilanEditData,
                    nominal: e.target.value,
                  })
                }
              />
              <span className="hrd-hint">
                Perubahan nominal akan menyesuaikan sisa saldo piutang secara otomatis.
              </span>
            </div>

            <div className="hrd-field">
              <label>Keterangan (Opsional)</label>
              <Input
                type="text"
                placeholder="Contoh: Penyesuaian saldo kas keuangan per Nov 2026"
                maxLength={255}
                value={cicilanEditData.keterangan}
                onChange={(e) =>
                  setCicilanEditData({
                    ...cicilanEditData,
                    keterangan: e.target.value,
                  })
                }
              />
            </div>

            <DialogFooter className="border-t border-[var(--line)] pt-4 flex justify-between items-center">
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteCicilan}
              >
                Hapus Cicilan
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingCicilan(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submittingCicilanEdit}>
                  {submittingCicilanEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DeletePiutangDialog
        open={Boolean(deletingLoan)}
        onOpenChange={(open) => !open && setDeletingLoan(null)}
        piutang={deletingLoan}
        onSuccess={() => {
          if (selectedLoan?.id === deletingLoan?.id) {
            setSelectedLoan(null);
            setInstallments([]);
          }
          setDeletingLoan(null);
          setSuccessMsg("Data piutang berhasil dihapus");
          fetchLoans();
        }}
      />
    </div>
  );
}
