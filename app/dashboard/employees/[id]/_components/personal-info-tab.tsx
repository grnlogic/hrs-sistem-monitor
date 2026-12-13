import { BentoGrid, BentoTile } from "@/components/ui/hrd";

interface PersonalInfoTabProps {
  employee: any;
  leaveInfo: any;
  totalPiutangAktif: number;
}

export function PersonalInfoTab({
  employee,
  leaveInfo,
  totalPiutangAktif,
}: PersonalInfoTabProps) {
  const remainingPct = leaveInfo
    ? Math.round((leaveInfo.sisaCuti / Math.max(1, leaveInfo.batasMaksimal)) * 100)
    : 0;

  return (
    <BentoGrid>
      <BentoTile span={5} title="Informasi pribadi">
        <div className="hrd-kv mt-3.5">
          <div>
            <span>Tanggal lahir</span>
            <b>
              {employee.birthDate
                ? new Date(employee.birthDate).toLocaleDateString("id-ID")
                : "-"}
            </b>
          </div>
          <div>
            <span>Alamat</span>
            <b>{employee.address || "-"}</b>
          </div>
          <div>
            <span>Sistem penggajian</span>
            <b>{employee.tipePenggajian || "-"}</b>
          </div>
          <div>
            <span>Gaji pokok / upah</span>
            <b>{employee.salary || "-"}</b>
          </div>
          <div>
            <span>Total piutang aktif</span>
            <b className={totalPiutangAktif > 0 ? "text-[var(--danger)]" : undefined}>
              {totalPiutangAktif > 0
                ? `Rp ${totalPiutangAktif.toLocaleString("id-ID")}`
                : "Tidak ada piutang aktif"}
            </b>
          </div>
        </div>
      </BentoTile>

      <BentoTile span={3} title="Kontak darurat">
        <div className="hrd-kv mt-3.5">
          <div>
            <span>Nama</span>
            <b>{employee.emergencyContact?.name || "-"}</b>
          </div>
          <div>
            <span>Hubungan</span>
            <b>{employee.emergencyContact?.relation || "-"}</b>
          </div>
          <div>
            <span>Nomor telepon</span>
            <b>{employee.emergencyContact?.phone || "-"}</b>
          </div>
        </div>
      </BentoTile>

      <BentoTile span={4} title="Informasi cuti">
        {leaveInfo ? (
          <div className="hrd-kv mt-3.5">
            <div>
              <span>Cuti tahun ini</span>
              <b>{leaveInfo.jumlahCutiTahunIni} hari kerja</b>
            </div>
            <div>
              <span>Sisa cuti</span>
              <b>{leaveInfo.sisaCuti} hari kerja</b>
            </div>
            <div>
              <span>Batas maksimal</span>
              <b>{leaveInfo.batasMaksimal} hari kerja per tahun</b>
              <div className="hrd-prog">
                <i style={{ width: `${Math.min(100, Math.max(0, remainingPct))}%` }} />
              </div>
              <span>{remainingPct}% tersisa</span>
            </div>
          </div>
        ) : (
          <div className="hrd-kv mt-3.5">
            <div>
              <span>Status kuota</span>
              <b>Data cuti belum tersedia</b>
            </div>
          </div>
        )}
      </BentoTile>

      <BentoTile
        span={12}
        title="Tabel data pribadi"
        subtitle="Menampilkan data asli"
      >
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Field</th>
                <th>Data asli</th>
                <th>Data terenkripsi</th>
              </tr>
            </thead>
            <tbody>
              {employee &&
                employee._rawKaryawan &&
                Object.entries(employee._rawKaryawan)
                  .filter(
                    ([key]) =>
                      !["absensi", "cuti", "gaji", "pelanggaran"].includes(key)
                  )
                  .map(([key, value]) => {
                    const isEncrypted =
                      key.includes("encrypted") || key.includes("Encrypted");
                    const originalKey = key
                      .replace("_encrypted", "")
                      .replace("Encrypted", "");

                    let originalValue: unknown = null;
                    if (isEncrypted) {
                      originalValue =
                        employee._rawKaryawan[originalKey] ||
                        "Tidak ada data asli";
                    }

                    const formatValue = (v: unknown): string => {
                      if (v === null || v === undefined) return "-";
                      if (Array.isArray(v)) return `${v.length} item`;
                      if (typeof v === "object" && v instanceof Date)
                        return v.toLocaleDateString("id-ID");
                      if (typeof v === "object") return "[Data objek]";
                      return String(v);
                    };

                    return (
                      <tr key={key}>
                        <td className="mono">
                          {key}{" "}
                          {isEncrypted && <span className="dim">(encrypted)</span>}
                        </td>
                        <td className="mono">
                          {isEncrypted ? formatValue(originalValue) : formatValue(value)}
                        </td>
                        <td className="mono enc">
                          {isEncrypted ? formatValue(value) : "-"}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        <div className="hrd-legend">
          <span>Field terenkripsi</span>
          <span>Data asli</span>
          <span className="enc">Data terenkripsi</span>
        </div>
      </BentoTile>
    </BentoGrid>
  );
}
