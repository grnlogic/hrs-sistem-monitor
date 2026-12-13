import { BentoGrid, BentoTile, EmptyState, Tag, TagList } from "@/components/ui/hrd";

interface FilesTabProps {
  filesLoading: boolean;
  uploadedFiles: any[];
  employee: any;
  setPreviewFile: (file: any) => void;
  setPreviewUrl: (url: string | null) => void;
}

function getApiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_URL
    ? (process.env.NEXT_PUBLIC_API_URL.endsWith("/")
        ? process.env.NEXT_PUBLIC_API_URL.slice(0, -1)
        : process.env.NEXT_PUBLIC_API_URL) +
        (!process.env.NEXT_PUBLIC_API_URL.endsWith("/api") ? "/api" : "")
    : "http://localhost:8084/api";
}

export function FilesTab({
  filesLoading,
  uploadedFiles,
  employee,
  setPreviewFile,
  setPreviewUrl,
}: FilesTabProps) {
  return (
    <BentoGrid>
      <BentoTile
        span={12}
        title="Daftar dokumen"
        subtitle="File yang sudah di-upload untuk karyawan ini"
      >
        {filesLoading ? (
          <div className="h-[220px] rounded-lg border border-[var(--line)] bg-[var(--sunken)]" />
        ) : uploadedFiles.length === 0 ? (
          <EmptyState
            title="Belum ada file yang di-upload"
            description="File foto profil, dokumen PKB, bukti pelanggaran, dan slip gaji akan muncul di sini."
          />
        ) : (
          <div className="grid gap-4">
            <TagList>
              {Array.from(new Set(uploadedFiles.map((f) => f.kategori))).map(
                (kategori) => {
                  const count = uploadedFiles.filter(
                    (f) => f.kategori === kategori
                  ).length;
                  return (
                    <Tag key={String(kategori)}>
                      {String(kategori)} ({count})
                    </Tag>
                  );
                }
              )}
            </TagList>

            <div className="hrd-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Nama file</th>
                    <th>Kategori</th>
                    <th>Tipe</th>
                    <th>Ukuran</th>
                    <th>Tanggal</th>
                    <th>Keterangan</th>
                    <th className="right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {uploadedFiles.map((file) => (
                    <tr key={file.id}>
                      <td className="strong">{file.nama}</td>
                      <td>
                        <Tag>{file.kategori}</Tag>
                      </td>
                      <td className="dim uppercase">{file.tipe}</td>
                      <td className="dim">
                        {file.ukuran
                          ? file.ukuran > 1024 * 1024
                            ? `${(file.ukuran / (1024 * 1024)).toFixed(1)} MB`
                            : `${(file.ukuran / 1024).toFixed(1)} KB`
                          : "-"}
                      </td>
                      <td className="dim">
                        {file.tanggal
                          ? new Date(file.tanggal).toLocaleDateString("id-ID")
                          : "-"}
                      </td>
                      <td className="dim">{file.keterangan || "-"}</td>
                      <td className="right">
                        <div className="inline-flex items-center gap-1.5">
                          {(file.tipe === "image" || file.tipe === "pdf") && (
                            <button
                              type="button"
                              className="hrd-btn sm"
                              onClick={() => {
                                setPreviewFile(file);
                                const token = localStorage.getItem("token");
                                const baseUrl = getApiBaseUrl();
                                const fileUrl =
                                  file.kategori === "Foto Profil"
                                    ? `${baseUrl}/karyawan/${employee.id}/foto`
                                    : `${baseUrl}/karyawan/${employee.id}/files/serve?path=${encodeURIComponent(
                                        file.path
                                      )}`;
                                if (token) {
                                  fetch(fileUrl, {
                                    headers: { Authorization: `Bearer ${token}` },
                                  })
                                    .then((res) => {
                                      if (res.ok) return res.blob();
                                      throw new Error("Failed to load");
                                    })
                                    .then((blob) => {
                                      const url = URL.createObjectURL(blob);
                                      setPreviewUrl(url);
                                    })
                                    .catch(() => setPreviewUrl(null));
                                }
                              }}
                            >
                              Preview
                            </button>
                          )}
                          <button
                            type="button"
                            className="hrd-btn sm"
                            onClick={() => {
                              const token = localStorage.getItem("token");
                              const baseUrl = getApiBaseUrl();
                              const fileUrl =
                                file.kategori === "Foto Profil"
                                  ? `${baseUrl}/karyawan/${employee.id}/foto`
                                  : `${baseUrl}/karyawan/${employee.id}/files/serve?path=${encodeURIComponent(
                                      file.path
                                    )}`;
                              if (token) {
                                fetch(fileUrl, {
                                  headers: { Authorization: `Bearer ${token}` },
                                })
                                  .then((res) => {
                                    if (res.ok) return res.blob();
                                    throw new Error("Failed");
                                  })
                                  .then((blob) => {
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = url;
                                    a.download = file.nama.replace(/[^a-zA-Z0-9.-]/g, "_");
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);
                                  })
                                  .catch(() => alert("Gagal download file"));
                              }
                            }}
                          >
                            Unduh
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </BentoTile>
    </BentoGrid>
  );
}
