import { BentoGrid, BentoTile } from "@/components/ui/hrd";
import { renderLeaveTypeLabel, renderLeaveStatusBadge } from "./utils";

interface LeaveTabProps {
  leaveHistory: any[];
  leaveInfo: any;
}

export function LeaveTab({ leaveHistory, leaveInfo }: LeaveTabProps) {
  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Riwayat cuti"
        subtitle="Histori pengajuan dan persetujuan cuti"
        topRight={
          leaveInfo ? (
            <span className="dim text-[14px]">
              Jatah cuti tahunan {leaveInfo.tahun}: {leaveInfo.terpakai}/
              {leaveInfo.batasMaksimal} hari terpakai (sisa {leaveInfo.sisaCuti} hari)
            </span>
          ) : undefined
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
                leaveHistory.map((leave, idx) => (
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
                    <td>{renderLeaveStatusBadge(leave.status)}</td>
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
