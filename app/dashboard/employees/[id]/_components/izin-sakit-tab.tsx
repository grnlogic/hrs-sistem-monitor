import { useMemo } from "react";
import { BentoGrid, BentoTile, StatTile } from "@/components/ui/hrd";
import {
  formatIzinSakitTanggal,
  renderIzinSakitBadge,
  determineSubStatus,
} from "./utils";

interface IzinSakitTabProps {
  izinSakitHistory: any[];
  filteredIzinSakitHistory: any[];
  izinSakitFilter: "all" | "IZIN" | "SAKIT" | "ALPA" | "LIBUR";
  setIzinSakitFilter: (value: "all" | "IZIN" | "SAKIT" | "ALPA" | "LIBUR") => void;
}

export function IzinSakitTab({
  izinSakitHistory,
  filteredIzinSakitHistory,
  izinSakitFilter,
  setIzinSakitFilter,
}: IzinSakitTabProps) {
  const stats = useMemo(() => {
    let izinCount = 0;
    let sakitCount = 0;
    let alpaCount = 0;
    let liburCount = 0;

    izinSakitHistory.forEach((item) => {
      const sub = determineSubStatus(item?.status, item?.keterangan || item?.notes);
      if (sub === "IZIN") izinCount++;
      else if (sub === "SAKIT") sakitCount++;
      else if (sub === "ALPA") alpaCount++;
      else if (sub === "LIBUR") liburCount++;
    });

    return { izinCount, sakitCount, alpaCount, liburCount };
  }, [izinSakitHistory]);

  return (
    <BentoGrid>
      <StatTile span={3} label="Total izin" value={stats.izinCount} note="Hari" />
      <StatTile
        span={3}
        label="Total sakit"
        value={stats.sakitCount}
        valueTone="warn"
        note="Hari"
      />
      <StatTile
        span={3}
        label="Total alpa"
        value={stats.alpaCount}
        valueTone={stats.alpaCount > 0 ? "danger" : "default"}
        note="Hari"
      />
      <StatTile
        span={3}
        label="Total libur/off"
        value={stats.liburCount}
        note="Hari"
      />

      <BentoTile
        span={12}
        title="Riwayat izin, sakit, alpa & libur"
        subtitle="Data riwayat izin, sakit, alpa, atau libur kerja karyawan"
      >
        <div className="hrd-bar mb-3.5">
          <div className="hrd-tabs" role="tablist">
            {(
              [
                { key: "all", label: "Semua" },
                { key: "IZIN", label: "Izin" },
                { key: "SAKIT", label: "Sakit" },
                { key: "ALPA", label: "Alpa" },
                { key: "LIBUR", label: "Libur" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-current={izinSakitFilter === t.key ? "true" : undefined}
                onClick={() => setIzinSakitFilter(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th>Keterangan</th>
                <th>Lembur</th>
              </tr>
            </thead>
            <tbody>
              {filteredIzinSakitHistory.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={5}>
                    Tidak ada riwayat kehadiran dengan status terfilter.
                  </td>
                </tr>
              ) : (
                filteredIzinSakitHistory.map((item, index) => (
                  <tr key={String(item.id)}>
                    <td>{index + 1}</td>
                    <td className="strong">{formatIzinSakitTanggal(item.tanggal)}</td>
                    <td>
                      {renderIzinSakitBadge(
                        item.status,
                        item.keterangan || item.notes
                      )}
                    </td>
                    <td className="dim">{item.keterangan || item.notes || "-"}</td>
                    <td>{item.isLembur || item.lembur ? "Lembur" : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </BentoTile>
    </BentoGrid>
  );
}
