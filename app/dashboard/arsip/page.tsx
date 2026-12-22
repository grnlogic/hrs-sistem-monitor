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
import { galleryAPI, resolveMediaUrl, type GaleriItem, type GaleriTipeMedia } from "@/lib/api";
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
type ArsipKind = "PDF" | "DOC" | "XLS" | "LAINNYA";
type ArsipFilter = "SEMUA" | "PDF" | "DOC" | "XLS";

type ArchiveGroup = {
  key: string;
  title: string;
  items: GaleriItem[];
  latestCreatedAt: string;
};

const lokasiOptions: Lokasi[] = ["PJP", "SP", "PRIMA"];
const NEW_TITLE_OPTION = "__NEW_TITLE__";

const DOC_EXT = new Set(["doc", "docx", "odt", "rtf"]);
const XLS_EXT = new Set(["xls", "xlsx", "csv", "ods"]);

function getFileExt(url: string) {
  const clean = url.split("?")[0] || "";
  const parts = clean.split(".");
  return (parts[parts.length - 1] || "").toLowerCase();
}

function getPreviewFetchUrl(fileUrl: string) {
  return `/api/arsip-preview?url=${encodeURIComponent(fileUrl)}`;
}

function inferArsipKind(item: GaleriItem): ArsipKind {
  const ext = getFileExt(item.url);
  if (ext === "pdf") return "PDF";
  if (DOC_EXT.has(ext)) return "DOC";
  if (XLS_EXT.has(ext)) return "XLS";
  return "LAINNYA";
}

function kindLabel(kind: ArsipKind) {
  if (kind === "PDF") return "PDF";
  if (kind === "DOC") return "Word";
  if (kind === "XLS") return "Excel";
  return "Lainnya";
}

function ArchivePreviewModal({
  group,
  onClose,
  onDelete,
  canDelete,
}: {
  group: ArchiveGroup | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  canDelete: boolean;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string>("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [docPreviewHtml, setDocPreviewHtml] = useState("");
  const [sheetPreviewHtml, setSheetPreviewHtml] = useState("");

  useEffect(() => {
    if (group) {
      setActiveId(group.items[0]?.id || "");
    } else {
      setActiveId("");
    }
  }, [group]);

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

  const activeItem = group?.items.find((item) => item.id === activeId) || group?.items[0];
  const currentKind = activeItem ? inferArsipKind(activeItem) : "LAINNYA";

  useEffect(() => {
    let cancelled = false;

    const buildPreview = async () => {
      if (!activeItem) {
        setDocPreviewHtml("");
        setSheetPreviewHtml("");
        setPreviewError("");
        return;
      }

      const kind = inferArsipKind(activeItem);
      if (kind === "PDF" || kind === "LAINNYA") {
        setDocPreviewHtml("");
        setSheetPreviewHtml("");
        setPreviewError("");
        return;
      }

      setPreviewLoading(true);
      setPreviewError("");
      setDocPreviewHtml("");
      setSheetPreviewHtml("");

      try {
        const mediaUrl = resolveMediaUrl(activeItem.url);
        const response = await fetch(getPreviewFetchUrl(mediaUrl));
        if (!response.ok) {
          throw new Error("Gagal mengambil file untuk preview");
        }

        const arrayBuffer = await response.arrayBuffer();

        if (kind === "DOC") {
          const ext = getFileExt(activeItem.url);
          if (ext !== "docx") {
            throw new Error("Preview Word hanya mendukung .docx. Silakan buka file asli.");
          }

          const mammothModule = await import("mammoth");
          const mammoth = mammothModule.default ?? mammothModule;
          const result = await mammoth.convertToHtml({ arrayBuffer });

          if (!cancelled) {
            setDocPreviewHtml(result.value || "");
          }
        }

        if (kind === "XLS") {
          const xlsxModule = await import("xlsx");
          const workbook = xlsxModule.read(arrayBuffer, { type: "array" });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            throw new Error("Sheet Excel tidak ditemukan");
          }
          const worksheet = workbook.Sheets[firstSheetName];
          const html = xlsxModule.utils.sheet_to_html(worksheet);

          if (!cancelled) {
            setSheetPreviewHtml(html || "");
          }
        }
      } catch (error) {
        if (!cancelled) {
          setPreviewError(
            error instanceof Error
              ? error.message
              : "Preview dokumen gagal dimuat. Silakan buka file asli."
          );
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    };

    void buildPreview();

    return () => {
      cancelled = true;
    };
  }, [activeItem]);

  if (!group) return null;

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current) onClose();
  };

  const handleDelete = (id: string) => {
    if (!confirm("Hapus file arsip ini?")) return;
    onDelete(id);
    if (id === activeId) {
      const remaining = group.items.filter((item) => item.id !== id);
      setActiveId(remaining[0]?.id || "");
    }
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <section className="hrd-tile flex h-[88vh] w-[min(1120px,100%)] flex-col overflow-hidden p-0">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2>{group.title}</h2>
            <span className="dim text-[14px]">
              {group.items.length} file dalam kategori ini
            </span>
          </div>
          <button type="button" className="hrd-btn sm" onClick={onClose}>
            Tutup
          </button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-hidden sm:grid-cols-[280px,1fr]">
          <div className="flex min-h-0 flex-col border-b border-[var(--line)] sm:border-b-0 sm:border-r">
            <div className="flex-1 overflow-y-auto p-3 grid gap-2 content-start">
              {group.items.map((item) => {
                const kind = inferArsipKind(item);
                const isActive = item.id === activeItem?.id;

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveId(item.id)}
                    onKeyDown={(e) => e.key === "Enter" && setActiveId(item.id)}
                    className={`rounded-lg border p-2.5 cursor-pointer grid gap-2 ${
                      isActive
                        ? "border-[var(--accent)] bg-[var(--sunken)]"
                        : "border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--sunken)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium m-0 text-[14px]">
                          {item.judul}
                        </p>
                        <p className="dim m-0 text-[14px]">
                          {new Date(item.createdAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                      <Tag>{kindLabel(kind)}</Tag>
                    </div>

                    <TagList>
                      {item.lokasi && <Tag>{item.lokasi}</Tag>}
                      {item.label && <Tag>{item.label}</Tag>}
                    </TagList>

                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={resolveMediaUrl(item.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[14px] font-medium text-[var(--accent)] hover:underline"
                      >
                        Buka file
                      </a>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="hrd-btn sm danger"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex min-h-0 flex-col p-3">
            {activeItem ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-[var(--line)]">
                <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--sunken)] px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Tag>{kindLabel(currentKind)}</Tag>
                    <p className="truncate text-[14px] font-medium m-0">
                      {activeItem.judul}
                    </p>
                  </div>
                  <a
                    href={resolveMediaUrl(activeItem.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-3 shrink-0 text-[14px] font-medium text-[var(--accent)] hover:underline"
                  >
                    Buka file asli
                  </a>
                </div>

                <div className="min-h-0 flex-1 bg-[var(--paper)] text-[var(--paper-ink)]">
                  {currentKind === "PDF" ? (
                    <iframe
                      src={resolveMediaUrl(activeItem.url)}
                      className="h-full w-full border-0"
                      title={activeItem.judul}
                    />
                  ) : previewLoading ? (
                    <div className="flex h-full items-center justify-center p-6 text-[14px] text-[var(--ink2)]">
                      Menyiapkan preview dokumen...
                    </div>
                  ) : previewError ? (
                    <div className="flex h-full items-center justify-center p-6 text-center text-[14px] text-[var(--danger)]">
                      {previewError}
                    </div>
                  ) : currentKind === "DOC" && docPreviewHtml ? (
                    <div
                      className="h-full overflow-auto p-5"
                      style={{ touchAction: "pan-x pan-y" }}
                    >
                      <div
                        className="prose prose-sm max-w-none text-[#17202B]"
                        dangerouslySetInnerHTML={{ __html: docPreviewHtml }}
                      />
                    </div>
                  ) : currentKind === "XLS" && sheetPreviewHtml ? (
                    <div
                      className="h-full overflow-auto p-5"
                      style={{ touchAction: "pan-x pan-y" }}
                    >
                      <div
                        className="w-max text-[#17202B] [&_table]:border-collapse [&_table]:text-sm [&_td]:whitespace-nowrap [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:whitespace-nowrap [&_th]:border [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-1.5"
                        dangerouslySetInnerHTML={{ __html: sheetPreviewHtml }}
                      />
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center p-6 text-center text-[14px] text-[var(--ink2)]">
                      Preview belum didukung untuk tipe ini. Silakan buka file asli.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-[14px] text-[var(--ink2)]">
                Tidak ada file untuk dipreview.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function ArchiveGroupCard({
  group,
  onClick,
}: {
  group: ArchiveGroup;
  onClick: () => void;
}) {
  const latest = group.items[0];
  const latestKind = latest ? inferArsipKind(latest) : "LAINNYA";

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="hrd-card cursor-pointer"
    >
      <div className="hrd-thumb">{kindLabel(latestKind)}</div>

      <div className="top">
        <b className="truncate">{group.title}</b>
        <span className="dim shrink-0 text-[14px]">
          {group.items.length} file · {kindLabel(latestKind)}
        </span>
      </div>

      <TagList>
        {latest?.lokasi && <Tag>{latest.lokasi}</Tag>}
        {latest?.label && <Tag>{latest.label}</Tag>}
      </TagList>

      <span className="hrd-hint">
        Update terakhir{" "}
        {new Date(group.latestCreatedAt).toLocaleDateString("id-ID")}
      </span>
    </article>
  );
}

function GroupedArchiveGrid({
  groups,
  loading,
  onDelete,
  canDelete,
}: {
  groups: ArchiveGroup[];
  loading: boolean;
  onDelete: (id: string) => void;
  canDelete: boolean;
}) {
  const [activeGroup, setActiveGroup] = useState<ArchiveGroup | null>(null);
  const handleClose = useCallback(() => setActiveGroup(null), []);

  if (loading) {
    return <LoadingSkeleton variant="cards" />;
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        title="Belum ada arsip dokumen pada tab ini."
        description="Unggah dokumen PDF, Word, atau Excel melalui formulir di samping."
      />
    );
  }

  return (
    <>
      <div className="hrd-cards">
        {groups.map((group) => (
          <ArchiveGroupCard
            key={group.key}
            group={group}
            onClick={() => setActiveGroup(group)}
          />
        ))}
      </div>

      <ArchivePreviewModal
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

export default function ArsipPage() {
  const { data: session } = useSession();
  const isHRD = (session?.user?.role || "HRD") === "HRD";

  const [activeTab, setActiveTab] = useState<ArsipFilter>("SEMUA");
  const [items, setItems] = useState<GaleriItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const [judul, setJudul] = useState("");
  const [judulSource, setJudulSource] = useState<string>(NEW_TITLE_OPTION);
  const [label, setLabel] = useState("");
  const [lokasi, setLokasi] = useState<string>(session?.user?.lokasi || "PJP");
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  useEffect(() => {
    if (!lokasi && session?.user?.lokasi) {
      setLokasi(session.user.lokasi);
    }
  }, [lokasi, session?.user?.lokasi]);

  const loadData = async (search = query) => {
    try {
      setLoading(true);
      setError("");
      const response = await galleryAPI.getAll({
        tipe: "DOKUMEN" as GaleriTipeMedia,
        q: search || undefined,
      });
      setItems(response.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data arsip");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredItems = useMemo(() => {
    if (activeTab === "SEMUA") return items;
    return items.filter((item) => inferArsipKind(item) === activeTab);
  }, [activeTab, items]);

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

  const groupedItems = useMemo<ArchiveGroup[]>(() => {
    const map = new Map<string, ArchiveGroup>();

    filteredItems.forEach((item) => {
      const safeTitle = item.judul.trim() || "Tanpa Judul";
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
  }, [filteredItems]);

  const existingTitles = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((item) => {
      const safeTitle = item.judul.trim();
      if (!safeTitle) return;
      const key = safeTitle.toLowerCase();
      if (!map.has(key)) map.set(key, safeTitle);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [items]);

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

  const handleUpload = async (event: FormEvent) => {
    event.preventDefault();

    if (files.length === 0) {
      setError("Minimal pilih 1 file arsip");
      return;
    }

    if (!selectedUploadTitle) {
      setError("Judul kategori wajib diisi atau pilih judul yang sudah ada");
      return;
    }

    try {
      setUploading(true);
      setError("");

      for (let i = 0; i < files.length; i += 1) {
        const currentFile = files[i];
        setUploadStatus(
          files.length > 1
            ? `Mengupload ${i + 1}/${files.length} (0%)...`
            : "Mengupload 0%..."
        );
        await galleryAPI.upload({
          judul: selectedUploadTitle,
          label: normalizedLabel || undefined,
          tipe: "DOKUMEN" as GaleriTipeMedia,
          lokasi: (lokasi || undefined) as Lokasi | undefined,
          file: currentFile,
          onProgress: (pct) => {
            setUploadStatus(
              files.length > 1
                ? `Mengupload ${i + 1}/${files.length} (${pct}%)...`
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

      const fileInput = document.getElementById("upload-arsip") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";

      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload arsip gagal");
    } finally {
      setUploading(false);
      setUploadStatus("");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await galleryAPI.remove(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus item");
    }
  };

  return (
    <div>
      <PageHeader
        title="Arsip Dokumen"
        description="Penyimpanan dokumen perusahaan seperti PDF, Word, dan Excel dengan label serta preview."
      />

      {error && (
        <div className="mb-3.5">
          <ErrorBanner message={error} onRetry={() => void loadData(query)} />
        </div>
      )}

      <BentoGrid>
        {isHRD && (
          <BentoTile
            span={4}
            title="Upload arsip baru"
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
                    <label htmlFor="arsip-judul">Judul baru</label>
                    <Input
                      id="arsip-judul"
                      value={judul}
                      onChange={(e) => setJudul(e.target.value)}
                      placeholder="Contoh: Kontrak Vendor 2026"
                      required
                    />
                  </div>
                ) : (
                  <div className="hrd-field">
                    <label htmlFor="arsip-judul-ro">Judul terpilih</label>
                    <Input id="arsip-judul-ro" value={judulSource} readOnly />
                  </div>
                )}

                <div className="hrd-field">
                  <label htmlFor="arsip-label">Label (opsional)</label>
                  <Input
                    id="arsip-label"
                    list="existing-arsip-labels"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Contoh: Legal, Produksi"
                  />
                  <datalist id="existing-arsip-labels">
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
                  <label htmlFor="upload-arsip">File arsip</label>
                  <Input
                    id="upload-arsip"
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                    multiple
                    onChange={(e) => setFiles(Array.from(e.target.files || []))}
                    required
                  />
                  {files.length > 0 && (
                    <span className="hrd-hint">{files.length} file dipilih</span>
                  )}
                </div>
              </div>

              <div className="hrd-form-foot">
                <button
                  type="submit"
                  className="hrd-btn primary"
                  disabled={uploading}
                >
                  {uploading ? uploadStatus || "Mengupload..." : "Upload arsip"}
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
                onKeyDown={(e) => e.key === "Enter" && void loadData(query)}
              />
            </div>
            <button
              type="button"
              className="hrd-btn"
              onClick={() => void loadData(query)}
            >
              Cari
            </button>
            <button
              type="button"
              className="hrd-btn"
              onClick={() => {
                setQuery("");
                void loadData("");
              }}
            >
              Refresh
            </button>
          </div>

          <div className="hrd-tabs mb-3.5" role="tablist">
            {(
              [
                { key: "SEMUA", label: "Semua" },
                { key: "PDF", label: "PDF" },
                { key: "DOC", label: "Word" },
                { key: "XLS", label: "Excel" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-current={activeTab === tab.key ? "true" : undefined}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <GroupedArchiveGrid
            groups={groupedItems}
            loading={loading}
            onDelete={handleDelete}
            canDelete={isHRD}
          />

          <p className="dim m-0 mt-4 text-[14px]">
            Arsip dokumen: {filteredItems.length} item dalam {groupedItems.length}{" "}
            kategori
          </p>
        </BentoTile>
      </BentoGrid>
    </div>
  );
}