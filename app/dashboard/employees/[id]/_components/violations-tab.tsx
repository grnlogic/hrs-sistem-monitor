import { BentoGrid, BentoTile } from "@/components/ui/hrd";

interface ViolationsTabProps {
  violationHistory: any[];
}

export function ViolationsTab({ violationHistory }: ViolationsTabProps) {
  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Riwayat pelanggaran"
        subtitle="Catatan pelanggaran dan sanksi yang diberikan"
      >
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jenis pelanggaran</th>
                <th>Deskripsi</th>
                <th>Sanksi</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {violationHistory.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={5}>Tidak ada data pelanggaran.</td>
                </tr>
              ) : (
                violationHistory.map((vio, idx) => (
                  <tr key={idx}>
                    <td className="strong">
                      {vio.tanggalKejadian
                        ? new Date(vio.tanggalKejadian).toLocaleDateString("id-ID")
                        : "-"}
                    </td>
                    <td>{vio.jenisPelanggaran || "-"}</td>
                    <td className="dim">{vio.catatan || "-"}</td>
                    <td>{vio.jenisSanksi || "-"}</td>
                    <td>{vio.tindakLanjut || "-"}</td>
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
