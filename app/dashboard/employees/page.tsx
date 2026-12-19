"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import type { CompanyFilter } from "@/lib/api/core";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/overlay/dropdown-menu";
import { getNamaPtByKode } from "@/lib/constants/perusahaan";
import { employeeAPI } from "@/lib/api";
import type { Employee } from "@/lib/types";
import { DeactivateDialog } from "./_components/DeactivateDialog";
import { ExportDialog } from "./_components/ExportDialog";
import { UnlockDialog } from "./_components/UnlockDialog";
import {
  PageHeader,
  BentoGrid,
  BentoTile,
  StatTile,
  StatusText,
  Pager,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

const PAGE_SIZE = 12;

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [filteredEmployees, setFilteredEmployees] = useState<Employee[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("Aktif");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [avatarUrls, setAvatarUrls] = useState<{ [key: string]: string }>({});
  const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
  const [employeeToDeactivate, setEmployeeToDeactivate] = useState<Employee | null>(
    null
  );
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [selectedFields, setSelectedFields] = useState<string[]>([
    "name",
    "nip",
    "department",
    "position",
    "status",
    "joinDate",
    "email",
  ]);
  const [exportFormat, setExportFormat] = useState<"pdf" | "excel">("pdf");
  const [isExporting, setIsExporting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [isSensitiveUnlocked, setIsSensitiveUnlocked] = useState(false);
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [pendingUnlockAction, setPendingUnlockAction] = useState<
    "preview" | "export"
  >("preview");
  const [company, setCompany] = useState<CompanyFilter>("");

  useEffect(() => {
    fetchEmployees();

    const isUnlockedCookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("sensitive_data_unlocked="));
    if (isUnlockedCookie && isUnlockedCookie.split("=")[1] === "true") {
      setIsSensitiveUnlocked(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company]);

  const handleDeactivateEmployee = async (employee: Employee) => {
    setIsDeactivating(true);
    try {
      await employeeAPI.deactivate(employee.id.toString());

      await new Promise((resolve) => setTimeout(resolve, 3000));

      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === employee.id ? { ...emp, status: "Tidak Aktif" } : emp
        )
      );
      setFilteredEmployees((prev) =>
        prev.map((emp) =>
          emp.id === employee.id ? { ...emp, status: "Tidak Aktif" } : emp
        )
      );
      setEmployeeToDeactivate(null);
      setDeactivateDialogOpen(false);
      setError("");

      setSuccessMessage(`Karyawan ${employee.name} berhasil dinonaktifkan`);
      setTimeout(() => setSuccessMessage(""), 5000);
    } catch (err: any) {
      setError("Gagal menonaktifkan karyawan: " + (err.message || err));
      console.error("Error deactivating employee:", err);
      setDeactivateDialogOpen(false);
      setEmployeeToDeactivate(null);
    } finally {
      setIsDeactivating(false);
    }
  };

  const promptDeactivateEmployee = (employee: Employee) => {
    setEmployeeToDeactivate(employee);
    setDeactivateDialogOpen(true);
    setError("");
  };

  useEffect(() => {
    filterEmployees();
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, searchTerm, departmentFilter, statusFilter]);

  const loadAvatarWithAuth = async (employeeId: string, avatarUrl: string) => {
    const token = localStorage.getItem("token");
    if (!token || !avatarUrl) return;

    const avatarWithVersion = `${avatarUrl}${
      avatarUrl.includes("?") ? "&" : "?"
    }v=${Date.now()}`;

    try {
      const response = await fetch(avatarWithVersion, {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const blob = await response.blob();
        const imageUrl = URL.createObjectURL(blob);
        setAvatarUrls((prev) => ({
          ...prev,
          [employeeId]: imageUrl,
        }));
      }
    } catch (error) {
      console.error(`Gagal memuat foto untuk karyawan ${employeeId}:`, error);
    }
  };

  const fetchEmployees = async () => {
    try {
      setIsLoading(true);
      setError("");
      const data = await employeeAPI.getAll(company);
      const mapped = data.map((emp: any) => ({
        id: emp.id,
        name: emp.namaLengkap || emp.name || "-",
        nip: emp.nik || emp.nip || "-",
        department: emp.departemen || emp.department || "-",
        lokasiDefault:
          String(emp.lokasiDefault || "").toUpperCase() === "SP"
            ? "SP"
            : String(emp.lokasiDefault || "").toUpperCase() === "PRIMA"
              ? "PRIMA"
              : "PJP",
        position: emp.jabatan || emp.position || "-",
        status:
          emp.statusKaryawan === "AKTIF"
            ? "Aktif"
            : emp.statusKaryawan === "TIDAK_AKTIF" ||
                emp.statusKaryawan === "NONAKTIF" ||
                emp.statusKaryawan === "NON_AKTIF"
              ? "Tidak Aktif"
              : emp.statusKaryawan === "CUTI"
                ? "Cuti"
                : emp.statusKaryawan || emp.status || "-",
        joinDate: emp.tanggalMasuk || emp.joinDate || null,
        email: emp.email || "-",
        avatar: emp.fotoProfil ? employeeAPI.getFotoUrl(emp.id.toString()) : null,
        emergencyContact: {
          name: emp.namaKontakDarurat || "-",
          relation: emp.hubunganKontakDarurat || "-",
          phone: emp.noTeleponKontakDarurat || "-",
        },
      }));
      setEmployees(mapped);
    } catch {
      setError("Gagal memuat data karyawan");
    } finally {
      setIsLoading(false);
    }
  };

  const formatLokasiLabel = (lokasi?: "PJP" | "SP" | "PRIMA") => {
    return getNamaPtByKode(lokasi);
  };

  const filterEmployees = () => {
    let filtered = employees;

    if (searchTerm) {
      filtered = filtered.filter(
        (employee) =>
          employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          employee.nip.toLowerCase().includes(searchTerm.toLowerCase()) ||
          employee.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (departmentFilter !== "all") {
      filtered = filtered.filter(
        (employee) => employee.department === departmentFilter
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((employee) => employee.status === statusFilter);
    }

    setFilteredEmployees(filtered);
  };

  const maskName = (name?: string | null) => {
    if (!name || name === "-") return "-";
    const trimmed = name.trim();
    if (trimmed.length <= 2) return `${trimmed[0] || "*"}*`;
    return `${trimmed.slice(0, 2)}${"*".repeat(Math.max(trimmed.length - 2, 2))}`;
  };

  const maskNIK = (nik?: string | null) => {
    if (!nik || nik === "-") return "-";
    const clean = nik.trim();
    if (clean.length <= 4) return "*".repeat(clean.length);
    return `${"*".repeat(clean.length - 4)}${clean.slice(-4)}`;
  };

  const maskEmail = (email?: string | null) => {
    if (!email || email === "-") return "-";
    const atIndex = email.indexOf("@");
    if (atIndex <= 1) return "***";
    const local = email.slice(0, atIndex);
    const domain = email.slice(atIndex);
    return `${local[0]}${"*".repeat(Math.max(local.length - 1, 2))}${domain}`;
  };

  const verifySensitivePassword = async (password: string) => {
    const response = await fetch("/api/security/sensitive-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.message || "Password tidak valid");
    }

    return true;
  };

  const askUnlockForAction = (action: "preview" | "export") => {
    setPendingUnlockAction(action);
    setUnlockPassword("");
    setUnlockError("");
    setUnlockDialogOpen(true);
  };

  const handleUnlockSensitiveData = async () => {
    if (!unlockPassword.trim()) {
      setUnlockError("Password wajib diisi");
      return;
    }

    setIsUnlocking(true);
    setUnlockError("");
    try {
      await verifySensitivePassword(unlockPassword.trim());
      setIsSensitiveUnlocked(true);

      const date = new Date();
      date.setTime(date.getTime() + 4 * 60 * 60 * 1000);
      document.cookie = `sensitive_data_unlocked=true;expires=${date.toUTCString()};path=/`;

      setUnlockDialogOpen(false);
      setUnlockPassword("");
      setSuccessMessage("Data sensitif berhasil dibuka (aktif selama 4 jam)");
      setTimeout(() => setSuccessMessage(""), 5000);

      if (pendingUnlockAction === "export") {
        setExportDialogOpen(true);
      }
    } catch (err: any) {
      setUnlockError(err.message || "Password tidak valid");
    } finally {
      setIsUnlocking(false);
    }
  };

  const handlePreviewAllClick = () => {
    if (isSensitiveUnlocked) {
      setIsSensitiveUnlocked(false);
      document.cookie =
        "sensitive_data_unlocked=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/";
      setSuccessMessage("Data sensitif berhasil dikunci kembali");
      setTimeout(() => setSuccessMessage(""), 5000);
      return;
    }

    askUnlockForAction("preview");
  };

  const handleOpenExportDialog = () => {
    if (!isSensitiveUnlocked) {
      askUnlockForAction("export");
      return;
    }

    setExportDialogOpen(true);
  };

  const renderStatus = (status: string) => {
    switch (status) {
      case "Aktif":
        return <StatusText tone="ok">Aktif</StatusText>;
      case "Tidak Aktif":
        return <StatusText tone="plain">Tidak aktif</StatusText>;
      case "Cuti":
        return <StatusText tone="warn">Cuti</StatusText>;
      default:
        return <StatusText tone="plain">{status}</StatusText>;
    }
  };

  const exportToPDF = async () => {
    try {
      const jsPDF = (await import("jspdf")).default;
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text("Data Karyawan", 14, 15);
      doc.setFontSize(10);
      doc.text(`Diekspor pada: ${new Date().toLocaleDateString("id-ID")}`, 14, 25);

      const fieldMapping: { [key: string]: string } = {
        name: "Nama",
        nip: "NIK",
        department: "Departemen",
        position: "Posisi",
        status: "Status",
        joinDate: "Tanggal Masuk",
        email: "Email",
        emergencyContactName: "Kontak Darurat",
        emergencyContactPhone: "No. Telepon Darurat",
      };

      const headers = selectedFields.map((field) => fieldMapping[field] || field);
      const data = filteredEmployees.map((employee) => {
        return selectedFields.map((field) => {
          switch (field) {
            case "name":
              return employee.name;
            case "nip":
              return employee.nip;
            case "department":
              return employee.department;
            case "position":
              return employee.position;
            case "status":
              return employee.status;
            case "joinDate":
              return employee.joinDate
                ? new Date(employee.joinDate).toLocaleDateString("id-ID")
                : "-";
            case "email":
              return employee.email;
            case "emergencyContactName":
              return employee.emergencyContact?.name || "-";
            case "emergencyContactPhone":
              return employee.emergencyContact?.phone || "-";
            default:
              return "-";
          }
        });
      });

      autoTable(doc, {
        head: [headers],
        body: data,
        startY: 35,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [41, 128, 185] },
        alternateRowStyles: { fillColor: [245, 245, 245] },
      });

      doc.save(`data-karyawan-${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (error) {
      console.error("Error exporting to PDF:", error);
      setError("Gagal mengekspor ke PDF");
    }
  };

  const exportToExcel = async () => {
    try {
      const XLSX = await import("xlsx");

      const fieldMapping: { [key: string]: string } = {
        name: "Nama",
        nip: "NIK",
        department: "Departemen",
        position: "Posisi",
        status: "Status",
        joinDate: "Tanggal Masuk",
        email: "Email",
        emergencyContactName: "Kontak Darurat",
        emergencyContactPhone: "No. Telepon Darurat",
      };

      const data = filteredEmployees.map((employee) => {
        const row: { [key: string]: any } = {};
        selectedFields.forEach((field) => {
          const header = fieldMapping[field] || field;
          switch (field) {
            case "name":
              row[header] = employee.name;
              break;
            case "nip":
              row[header] = employee.nip;
              break;
            case "department":
              row[header] = employee.department;
              break;
            case "position":
              row[header] = employee.position;
              break;
            case "status":
              row[header] = employee.status;
              break;
            case "joinDate":
              row[header] = employee.joinDate
                ? new Date(employee.joinDate).toLocaleDateString("id-ID")
                : "-";
              break;
            case "email":
              row[header] = employee.email;
              break;
            case "emergencyContactName":
              row[header] = employee.emergencyContact?.name || "-";
              break;
            case "emergencyContactPhone":
              row[header] = employee.emergencyContact?.phone || "-";
              break;
            default:
              row[header] = "-";
          }
        });
        return row;
      });

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(workbook, worksheet, "Data Karyawan");
      XLSX.writeFile(
        workbook,
        `data-karyawan-${new Date().toISOString().split("T")[0]}.xlsx`
      );
    } catch (error) {
      console.error("Error exporting to Excel:", error);
      setError("Gagal mengekspor ke Excel");
    }
  };

  const handleExport = async () => {
    if (selectedFields.length === 0) {
      setError("Pilih minimal satu field untuk diekspor");
      return;
    }

    setIsExporting(true);
    try {
      if (exportFormat === "pdf") {
        await exportToPDF();
      } else {
        await exportToExcel();
      }
      setExportDialogOpen(false);
    } catch (error) {
      console.error("Export error:", error);
      setError("Gagal mengekspor data");
    } finally {
      setIsExporting(false);
    }
  };

  const handleFieldToggle = (field: string) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const availableFields = [
    { key: "name", label: "Nama Lengkap" },
    { key: "nip", label: "NIK" },
    { key: "department", label: "Departemen" },
    { key: "position", label: "Posisi/Jabatan" },
    { key: "status", label: "Status Karyawan" },
    { key: "joinDate", label: "Tanggal Masuk" },
    { key: "email", label: "Email" },
    { key: "emergencyContactName", label: "Nama Kontak Darurat" },
    { key: "emergencyContactPhone", label: "No. Telepon Darurat" },
  ];

  const employeeStats = {
    total: employees.length,
    active: employees.filter((emp) => emp.status === "Aktif").length,
    inactive: employees.filter((emp) => emp.status === "Tidak Aktif").length,
    departments: [...new Set(employees.map((emp) => emp.department))].length,
  };

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedEmployees = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredEmployees.slice(start, start + PAGE_SIZE);
  }, [filteredEmployees, safePage]);

  useEffect(() => {
    paginatedEmployees.forEach((employee) => {
      const empId = employee.id.toString();
      if (employee.avatar && !avatarUrls[empId]) {
        loadAvatarWithAuth(empId, employee.avatar);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginatedEmployees]);

  const startIdx = filteredEmployees.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, filteredEmployees.length);

  if (isLoading) {
    return <LoadingSkeleton variant="table" />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Karyawan"
        description="Kelola data dan informasi karyawan"
        actions={
          <>
            <CompanySwitcher value={company} onChange={setCompany} />
            <button
              type="button"
              className="hrd-btn"
              onClick={handlePreviewAllClick}
            >
              {isSensitiveUnlocked ? "Kunci data sensitif" : "Preview all data"}
            </button>
            <ExportDialog
              open={exportDialogOpen}
              onOpenChange={setExportDialogOpen}
              exportFormat={exportFormat}
              onExportFormatChange={setExportFormat}
              selectedFields={selectedFields}
              onFieldToggle={handleFieldToggle}
              availableFields={availableFields}
              isExporting={isExporting}
              onExport={handleExport}
              onOpenDialog={handleOpenExportDialog}
              isSensitiveUnlocked={isSensitiveUnlocked}
              filteredCount={filteredEmployees.length}
              totalCount={employees.length}
            />
            <Link href="/dashboard/employees/new" className="hrd-btn primary">
              Tambah karyawan
            </Link>
          </>
        }
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} onRetry={fetchEmployees} />
        </div>
      )}

      {successMessage && (
        <div className="hrd-tile mb-3.5 border-[var(--ok)] text-[var(--ok)] text-[14px]">
          {successMessage}
        </div>
      )}

      <BentoGrid>
        <StatTile
          span={3}
          label="Total karyawan"
          value={employeeStats.total}
          note="Semua karyawan"
        />
        <StatTile
          span={3}
          label="Karyawan aktif"
          value={employeeStats.active}
          valueTone="ok"
          note="Sedang bekerja"
        />
        <StatTile
          span={3}
          label="Tidak aktif"
          value={employeeStats.inactive}
          note="Tidak bekerja"
        />
        <StatTile
          span={3}
          label="Departemen"
          value={employeeStats.departments}
          note="Total departemen"
        />

        <BentoTile
          span={12}
          title="Daftar karyawan"
          subtitle="Informasi lengkap semua karyawan perusahaan"
        >
          <div className="hrd-bar mb-3.5">
            <div className="hrd-tabs" role="tablist">
              {[
                { key: "Aktif", label: "Karyawan aktif" },
                { key: "Tidak Aktif", label: "Karyawan nonaktif" },
                { key: "Cuti", label: "Cuti" },
                { key: "all", label: "Semua karyawan" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-current={statusFilter === tab.key ? "true" : undefined}
                  onClick={() => setStatusFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hrd-bar mb-3.5">
            <div className="grow">
              <input
                type="text"
                className="hrd-input"
                placeholder="Cari berdasarkan nama, NIP, atau email"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div>
              <select
                aria-label="Filter departemen"
                className="hrd-select w-auto min-w-[180px]"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                <option value="all">Semua departemen</option>
                {[...new Set(employees.map((emp) => emp.department))].map(
                  (dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th>NIK</th>
                  <th>Posisi</th>
                  <th>Departemen</th>
                  <th>Lokasi</th>
                  <th>Tanggal masuk</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedEmployees.length === 0 ? (
                  <tr className="empty-row">
                    <td colSpan={8}>Tidak ada data karyawan yang ditemukan.</td>
                  </tr>
                ) : (
                  paginatedEmployees.map((employee) => {
                    const displayName = isSensitiveUnlocked
                      ? employee.name
                      : maskName(employee.name);
                    const initials = employee.name
                      ? employee.name
                          .split(" ")
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase()
                      : "?";

                    return (
                      <tr key={employee.id}>
                        <td>
                          <div className="hrd-who">
                            <span className="hrd-avatar">
                              {avatarUrls[employee.id] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={avatarUrls[employee.id]}
                                  alt={displayName}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </span>
                            <div>
                              <b className="strong block">{displayName}</b>
                              <span className="sub">
                                {isSensitiveUnlocked
                                  ? employee.email && employee.email !== "-"
                                    ? employee.email
                                    : employee.position
                                  : maskEmail(employee.email) !== "-"
                                    ? maskEmail(employee.email)
                                    : employee.position}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="mono">
                          {isSensitiveUnlocked
                            ? employee.nip
                            : maskNIK(employee.nip)}
                        </td>
                        <td>{employee.position}</td>
                        <td>{employee.department}</td>
                        <td>{formatLokasiLabel(employee.lokasiDefault)}</td>
                        <td>
                          {employee.joinDate
                            ? new Date(employee.joinDate).toLocaleDateString("id-ID")
                            : "-"}
                        </td>
                        <td>{renderStatus(employee.status)}</td>
                        <td>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" className="hrd-btn sm">
                                Aksi
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                              <DropdownMenuItem asChild>
                                <Link href={`/dashboard/employees/${employee.id}`}>
                                  Lihat Detail
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild>
                                <Link href={`/dashboard/employees/${employee.id}/edit`}>
                                  Edit Karyawan
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => promptDeactivateEmployee(employee)}
                                className="text-[var(--danger)]"
                                disabled={employee.status === "Tidak Aktif"}
                              >
                                Nonaktifkan
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {filteredEmployees.length > 0 && (
            <Pager
              page={safePage}
              totalPages={totalPages}
              summary={`Menampilkan ${startIdx}-${endIdx} dari ${filteredEmployees.length}`}
              onPageChange={setPage}
            />
          )}
        </BentoTile>
      </BentoGrid>

      <DeactivateDialog
        open={deactivateDialogOpen}
        onOpenChange={setDeactivateDialogOpen}
        employeeToDeactivate={employeeToDeactivate}
        isDeactivating={isDeactivating}
        onConfirm={() => {
          if (employeeToDeactivate) {
            handleDeactivateEmployee(employeeToDeactivate);
          }
        }}
        onCancel={() => {
          setEmployeeToDeactivate(null);
          setDeactivateDialogOpen(false);
        }}
      />

      <UnlockDialog
        open={unlockDialogOpen}
        onOpenChange={setUnlockDialogOpen}
        unlockPassword={unlockPassword}
        onPasswordChange={setUnlockPassword}
        unlockError={unlockError}
        isUnlocking={isUnlocking}
        onUnlock={handleUnlockSensitiveData}
        onCancel={() => {
          setUnlockDialogOpen(false);
          setUnlockPassword("");
          setUnlockError("");
        }}
        pendingUnlockAction={pendingUnlockAction}
      />
    </div>
  );
}
