interface FilePreviewModalProps {
  previewFile: any;
  previewUrl: string | null;
  setPreviewFile: (file: any) => void;
  setPreviewUrl: (url: string | null) => void;
}

export function FilePreviewModal({
  previewFile,
  previewUrl,
  setPreviewFile,
  setPreviewUrl,
}: FilePreviewModalProps) {
  if (!previewFile) return null;

  const handleClose = () => {
    setPreviewFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <section className="hrd-tile flex max-h-[90vh] w-[min(920px,100%)] flex-col">
        <div className="hrd-tile-top">
          <div>
            <h2>{previewFile.nama}</h2>
            <span className="dim text-[14px]">
              {previewFile.kategori} · {previewFile.tipe}
            </span>
          </div>
          <button type="button" className="hrd-btn sm" onClick={handleClose}>
            Tutup
          </button>
        </div>

        <div className="flex flex-1 min-h-[320px] items-center justify-center overflow-auto rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-4">
          {!previewUrl ? (
            <p className="dim m-0 text-[14px]">Memuat pratinjau...</p>
          ) : previewFile.tipe === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={previewFile.nama}
              className="max-h-[70vh] max-w-full object-contain"
            />
          ) : previewFile.tipe === "pdf" ? (
            <iframe
              src={previewUrl}
              className="h-[70vh] w-full border-0 bg-white"
              title={previewFile.nama}
            />
          ) : (
            <p className="dim m-0 text-[14px]">
              Pratinjau tidak tersedia untuk tipe file ini.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
