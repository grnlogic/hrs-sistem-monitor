"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Input } from "@/components/ui/form/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/form/select";
import {
  galleryAPI,
  resolveMediaUrl,
  type GaleriItem,
  type GaleriTipeMedia,
} from "@/lib/api";
import { NAMA_PT } from "@/lib/constants/perusahaan";
import {
  PageHeader,
  BentoGrid,
  BentoTile,
  Tag,
  TagList,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from "@/components/ui/hrd";

type Lokasi = "PJP" | "SP" | "PRIMA";

const lokasiOptions: Lokasi[] = ["PJP", "SP", "PRIMA"];
const NEW_TITLE_OPTION = "__NEW_TITLE__";

type GalleryGroup = {
  key: string;
  title: string;
  items: GaleriItem[];
  latestCreatedAt: string;
};

// ─── Lightbox ───────────────────────────────────────────────────────────────

function GalleryLightbox({
  group,
  onClose,
  onDelete,
  canDelete,
}: {
  group: GalleryGroup | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  canDelete: boolean;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    if (group) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [group]);

  if (!group) return null;

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current) onClose();
  };

  const handleDelete = (id: string) => {
    if (!confirm("Hapus item galeri ini?")) return;
    onDelete(id);
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <section className="hrd-tile flex max-h-[90vh] w-[min(920px,100%)] flex-col">
        <div className="hrd-tile-top">
          <div>
            <h2>{group.title}</h2>
            <span className="dim text-[14px]">
              {group.items.length} item dalam kategori ini
            </span>
          </div>
          <button type="button" className="hrd-btn sm" onClick={onClose}>
            Tutup
          </button>
        </div>

        <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {group.items.map((item) => {
            const mediaSrc = resolveMediaUrl(item.url);
            const thumbSrc = item.thumbnail ? resolveMediaUrl(item.thumbnail) : "";

            return (
              <div key={item.id} className="hrd-card">
                <div className="hrd-thumb" style={{ height: 170 }}>
                  {item.tipe === "FOTO" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mediaSrc}
                      alt={item.judul}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <video
                      controls
                      className="h-full w-full bg-black object-cover"
                      poster={thumbSrc || undefined}
                    >
                      <source src={mediaSrc} />
                      Browser Anda tidak mendukung preview video.
                    </video>
                  )}
                </div>

                <TagList>
                  {item.lokasi && <Tag>{item.lokasi}</Tag>}
                  {item.label && <Tag>{item.label}</Tag>}
                </TagList>

                <div className="top">
                  <span className="hrd-hint">
                    {new Date(item.createdAt).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      className="hrd-btn sm danger"
                      onClick={() => handleDelete(item.id)}
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function GroupCard({
  group,
  onClick,
  isVideo,
}: {
  group: GalleryGroup;
  onClick: () => void;
  isVideo: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const first = group.items[0];
  const mediaSrc = first
    ? resolveMediaUrl(isVideo ? (first.thumbnail ?? first.url) : first.url)
    : "";

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="hrd-card cursor-pointer"
    >
      <div className="hrd-thumb">
        {mediaSrc && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaSrc}
            alt={group.title}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <span>{isVideo ? "Pratinjau video" : "Pratinjau foto"}</span>
        )}
      </div>

      <div className="top">
        <b className="truncate">{group.title}</b>
        <span className="dim shrink-0 text-[14px]">
          {group.items.length} {isVideo ? "video" : "foto"}
        </span>
      </div>

      <TagList>
        {first?.lokasi && <Tag>{first.lokasi}</Tag>}
        {first?.label && <Tag>{first.label}</Tag>}
      </TagList>

      <span className="hrd-hint">
        Diperbarui {new Date(group.latestCreatedAt).toLocaleDateString("id-ID")}
      </span>
    </article>
  );
}

function GroupedMediaGrid({
  groups,
  loading,
  onDelete,
  canDelete,
  isVideo,
}: {
  groups: GalleryGroup[];
  loading: boolean;
  onDelete: (id: string) => void;
  canDelete: boolean;
  isVideo: boolean;
}) {
  const [activeGroup, setActiveGroup] = useState<GalleryGroup | null>(null);
  const handleClose = useCallback(() => setActiveGroup(null), []);

  if (loading) {
    return <LoadingSkeleton variant="cards" />;
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        title="Belum ada media pada tab ini."
        description="Unggah foto atau video baru untuk mulai mengisi galeri."
      />
    );
  }

  return (
    <>
      <div className="hrd-cards">
        {groups.map((group) => (
          <GroupCard
            key={group.key}
            group={group}
            onClick={() => setActiveGroup(group)}
            isVideo={isVideo}
          />
        ))}
      </div>

      <GalleryLightbox
        group={activeGroup}
        onClose={handleClose}
        onDelete={(id) => {
          onDelete(id);
          setActiveGroup((prev) =>
            prev
              ? { ...prev, items: prev.items.filter((item) => item.id !== id) }
              : null
          );
        }}
        canDelete={canDelete}
      />
    </>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function GaleriPage() {
  const { data: session } = useSession();
  const isHRD = (session?.user?.role || "HRD") === "HRD";

  const [activeTab, setActiveTab] = useState<GaleriTipeMedia>("FOTO");
  const [items, setItems] = useState<GaleriItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const [judul, setJudul] = useState("");
  const [judulSource, setJudulSource] = useState<string>(NEW_TITLE_OPTION);
  const [label, setLabel] = useState("");
  const [lokasi, setLokasi] = useState<string>(session?.user?.lokasi || "PJP");
  const [files, setFiles] = useState<File[]>([]);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  useEffect(() => {
    if (!lokasi && session?.user?.lokasi) {
      setLokasi(session.user.lokasi);
    }
  }, [lokasi, session?.user?.lokasi]);

  const loadData = async (tipe: GaleriTipeMedia, search = query) => {
    try {
      setLoading(true);
      setError("");
      const response = await galleryAPI.getAll({ tipe, q: search || undefined });
      setItems(response.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data galeri");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleUpload = async (event: FormEvent) => {
    event.preventDefault();

    if (files.length === 0) {
      setError(activeTab === "FOTO" ? "Minimal pilih 1 foto" : "File wajib dipilih");
      return;
    }
    if (activeTab === "VIDEO" && files.length > 1) {
      setError("Upload video hanya bisa 1 file per proses");
      return;
    }
    if (!selectedUploadTitle) {
      setError("Judul kategori wajib diisi atau pilih judul yang sudah ada");
      return;
    }

    try {
      setUploading(true);
      setError("");

      const filesToUpload = activeTab === "VIDEO" ? files.slice(0, 1) : files;

      for (let i = 0; i < filesToUpload.length; i += 1) {
        const currentFile = filesToUpload[i];
        setUploadStatus(
          filesToUpload.length > 1
            ? `Mengupload ${i + 1}/${filesToUpload.length} (0%)...`
            : "Mengupload 0%..."
        );
        await galleryAPI.upload({
          judul: selectedUploadTitle,
          label: normalizedLabel || undefined,
          tipe: activeTab,
          lokasi: (lokasi || undefined) as Lokasi | undefined,
          file: currentFile,
          thumbnail: activeTab === "VIDEO" ? thumbnail || undefined : undefined,
          onProgress: (pct) => {
            setUploadStatus(
              filesToUpload.length > 1
                ? `Mengupload ${i + 1}/${filesToUpload.length} (${pct}%)...`
                : pct >= 100
                  ? "Menyimpan..."
                  : `Mengupload ${pct}%...`
            );
          },
        });
      }

      setJudul("");
      setJudulSource(NEW_TITLE_OPTION);
      setLabel("");
      setFiles([]);
      setThumbnail(null);
      const fileInput = document.getElementById("upload-media") as HTMLInputElement | null;
      const thumbInput = document.getElementById("upload-thumbnail") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      if (thumbInput) thumbInput.value = "";

      await loadData(activeTab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gagal");
    } finally {
      setUploading(false);
      setUploadStatus("");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await galleryAPI.remove(id);
      await loadData(activeTab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus item");
    }
  };

  const existingLabels = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((item) => {
      const raw = (item.label || "").trim();
      if (!raw) return;
      const key = raw.toLowerCase();
      if (!map.has(key)) map.set(key, raw);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const normalizedLabel = useMemo(() => {
    const raw = label.trim();
    if (!raw) return "";
    const found = existingLabels.find((item) => item.toLowerCase() === raw.toLowerCase());
    return found || raw;
  }, [existingLabels, label]);

  const groupedItems = useMemo<GalleryGroup[]>(() => {
    const map = new Map<string, GalleryGroup>();
    items.forEach((item) => {
      const rawTitle = item.judul.trim();
      const safeTitle = rawTitle || "Tanpa Judul";
      const key = safeTitle.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          title: safeTitle,
          items: [item],
          latestCreatedAt: item.createdAt,
        });
        return;
      }
      existing.items.push(item);
      if (new Date(item.createdAt).getTime() > new Date(existing.latestCreatedAt).getTime()) {
        existing.latestCreatedAt = item.createdAt;
      }
    });

    return Array.from(map.values())
      .map((group) => ({
        ...group,
        items: [...group.items].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
      }))
      .sort(
        (a, b) =>
          new Date(b.latestCreatedAt).getTime() - new Date(a.latestCreatedAt).getTime(),
      );
  }, [items]);

  const existingTitles = useMemo(
    () => groupedItems.map((group) => group.title),
    [groupedItems],
  );

  const selectedUploadTitle = useMemo(() => {
    if (judulSource !== NEW_TITLE_OPTION) return judulSource;
    return judul.trim();
  }, [judul, judulSource]);

  useEffect(() => {
    if (!existingTitles.length) {
      setJudulSource(NEW_TITLE_OPTION);
      return;
    }
    if (judulSource !== NEW_TITLE_OPTION && !existingTitles.includes(judulSource)) {
      setJudulSource(NEW_TITLE_OPTION);
    }
  }, [existingTitles, judulSource]);

  const title = activeTab === "FOTO" ? "Galeri Foto" : "Galeri Video";

  return (
    <div>
      <PageHeader
        title="Galeri"
        description={`Dokumentasi kegiatan EMS ${NAMA_PT.PJP} dalam bentuk foto dan video.`}
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} onRetry={() => void loadData(activeTab, query)} />
        </div>
      )}

      <BentoGrid>
        {isHRD && (
          <BentoTile
            span={4}
            title="Upload media baru"
            subtitle="Semua file dalam satu proses masuk ke 1 kategori judul yang sama."
          >
            <form onSubmit={handleUpload}>
              <div className="hrd-form cols1">
                <div className="hrd-field">
                  <label>Kategori judul</label>
                  <Select value={judulSource} onValueChange={setJudulSource}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih judul atau buat baru" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NEW_TITLE_OPTION}>
                        + Input judul baru
                      </SelectItem>
                      {existingTitles.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {judulSource === NEW_TITLE_OPTION ? (
                  <div className="hrd-field">
                    <label htmlFor="galeri-judul">Judul baru</label>
                    <Input
                      id="galeri-judul"
                      value={judul}
                      onChange={(e) => setJudul(e.target.value)}
                      placeholder="Contoh: Jalan Jalan"
                      required
                    />
                  </div>
                ) : (
                  <div className="hrd-field">
                    <label htmlFor="galeri-judul-ro">Judul terpilih</label>
                    <Input id="galeri-judul-ro" value={judulSource} readOnly />
                  </div>
                )}

                <div className="hrd-field">
                  <label htmlFor="galeri-label">Label (opsional)</label>
                  <Input
                    id="galeri-label"
                    list="existing-gallery-labels"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Contoh: Produksi, Event"
                  />
                  <datalist id="existing-gallery-labels">
                    {existingLabels.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                  {normalizedLabel && normalizedLabel !== label.trim() && (
                    <span className="hrd-hint">
                      Label akan disimpan sebagai: {normalizedLabel}
                    </span>
                  )}
                </div>

                <div className="hrd-field">
                  <label>Lokasi</label>
                  <Select value={lokasi} onValueChange={setLokasi}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih lokasi" />
                    </SelectTrigger>
                    <SelectContent>
                      {lokasiOptions.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="hrd-field">
                  <label htmlFor="upload-media">
                    File {activeTab === "FOTO" ? "foto" : "video"}
                  </label>
                  <Input
                    id="upload-media"
                    type="file"
                    accept={
                      activeTab === "FOTO"
                        ? "image/*"
                        : "video/mp4,video/webm,video/quicktime"
                    }
                    multiple={activeTab === "FOTO"}
                    onChange={(e) => setFiles(Array.from(e.target.files || []))}
                    required
                  />
                  {files.length > 0 && (
                    <span className="hrd-hint">{files.length} file dipilih</span>
                  )}
                </div>

                {activeTab === "VIDEO" && (
                  <div className="hrd-field">
                    <label htmlFor="upload-thumbnail">
                      Thumbnail video (opsional)
                    </label>
                    <Input
                      id="upload-thumbnail"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setThumbnail(e.target.files?.[0] || null)}
                    />
                  </div>
                )}
              </div>

              <div className="hrd-form-foot">
                <button
                  type="submit"
                  className="hrd-btn primary"
                  disabled={uploading}
                >
                  {uploading
                    ? uploadStatus || "Mengupload..."
                    : `Upload ${activeTab === "FOTO" ? "foto" : "video"}`}
                </button>
              </div>
            </form>
          </BentoTile>
        )}

        <BentoTile span={isHRD ? 8 : 12}>
          <div className="hrd-bar mb-3.5">
            <div className="grow">
              <input
                type="text"
                className="hrd-input"
                placeholder="Cari judul atau label"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void loadData(activeTab, query)}
              />
            </div>
            <button
              type="button"
              className="hrd-btn"
              onClick={() => void loadData(activeTab, query)}
            >
              Cari
            </button>
            <button
              type="button"
              className="hrd-btn"
              onClick={() => {
                setQuery("");
                void loadData(activeTab, "");
              }}
            >
              Refresh
            </button>
          </div>

          <div className="hrd-tabs mb-3.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-current={activeTab === "FOTO" ? "true" : undefined}
              onClick={() => setActiveTab("FOTO")}
            >
              Foto
            </button>
            <button
              type="button"
              role="tab"
              aria-current={activeTab === "VIDEO" ? "true" : undefined}
              onClick={() => setActiveTab("VIDEO")}
            >
              Video
            </button>
          </div>

          <GroupedMediaGrid
            groups={groupedItems}
            loading={loading}
            onDelete={handleDelete}
            canDelete={isHRD}
            isVideo={activeTab === "VIDEO"}
          />

          <p className="dim m-0 mt-4 text-[14px]">
            {title}: {items.length} item dalam {groupedItems.length} kategori
          </p>
        </BentoTile>
      </BentoGrid>
    </div>
  );
}