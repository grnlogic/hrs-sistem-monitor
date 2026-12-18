import { BentoGrid, BentoTile, Tag } from "@/components/ui/hrd";
import {
  getActiveLeaveCountdown,
  getLeaveCountdownForRecord,
} from "@/lib/cuti-display";
import { renderLeaveTypeLabel, renderLeaveStatusBadge } from "./utils";

interface LeaveTabProps {
  leaveHistory: any[];
  leaveInfo: any;
}

export function LeaveTab({ leaveHistory, leaveInfo }: LeaveTabProps) {
  const activeLeave = getActiveLeaveCountdown(leaveHistory);

  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Riwayat cuti"
        subtitle="Histori pengajuan dan persetujuan cuti"
        topRight={
          <div className="flex flex-wrap items-center gap-2">
            {activeLeave && (
              <Tag className="border-[var(--warn)] text-[var(--warn)]">
                {activeLeave.label}
              </Tag>
            )}
            {leaveInfo && (
              <span className="dim text-[14px]">
                Jatah cuti tahunan {leaveInfo.tahun}: {leaveInfo.terpakai}/
                {leaveInfo.batasMaksimal} hari terpakai (sisa {leaveInfo.sisaCuti} hari)
              </span>
            )}
          </div>
        }
      >
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Jenis cuti</th>
                <th>Tanggal mulai</th>
                <th>Tanggal selesai</th>
                <th>Jumlah hari</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {leaveHistory.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={6}>Tidak ada data cuti.</td>
                </tr>
              ) : (
                leaveHistory.map((leave, idx) => {
                  const rowCountdown = getLeaveCountdownForRecord(leave);
                  return (
                    <tr key={idx}>
                      <td>{idx + 1}</td>
                      <td className="strong">{renderLeaveTypeLabel(leave)}</td>
                      <td>
                        {leave.tanggalMulai
                          ? new Date(leave.tanggalMulai).toLocaleDateString("id-ID")
                          : "-"}
                      </td>
                      <td>
                        {leave.tanggalSelesai
                          ? new Date(leave.tanggalSelesai).toLocaleDateString("id-ID")
                          : "-"}
                      </td>
                      <td>{leave.jumlahHari ? `${leave.jumlahHari} hari` : "-"}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          {renderLeaveStatusBadge(leave.status)}
                          {rowCountdown && (
                            <Tag className="border-[var(--warn)] text-[var(--warn)]">
                              {rowCountdown.label}
                            </Tag>
                          )}
                        </div>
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
  );
}
