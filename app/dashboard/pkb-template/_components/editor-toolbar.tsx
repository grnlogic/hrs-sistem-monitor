import type { ButtonHTMLAttributes } from "react";
import { Editor } from "slate";
import { cn } from "@/lib/utils";

type ImageAlign = "left" | "center" | "right";
type TableAlign = "left" | "center" | "right";
type SignatureAlign = "left" | "center" | "right";

type ToolbarButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  active?: boolean;
};

export function ToolbarButton({
  label,
  active,
  className,
  ...props
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className={cn("hrd-btn sm", active && "primary", className)}
      {...props}
    >
      {label}
    </button>
  );
}

type EditorToolbarProps = {
  editor: Editor;
  imageUploading: boolean;
  activeImage: { width: number; align: ImageAlign } | null;
  activeTable: { width: number; tableAlign: TableAlign } | null;
  activeSignature: { width: number; containerAlign: SignatureAlign } | null;
  isMarkActive: (editor: Editor, format: string) => boolean;
  isBlockActive: (editor: Editor, format: string) => boolean;
  isAlignActive: (editor: Editor, align: string) => boolean;
  toggleMark: (editor: Editor, format: string) => void;
  toggleBlock: (editor: Editor, format: string) => void;
  setAlignment: (editor: Editor, align: string) => void;
  onInsertImageFromFile: (file: File) => void;
  onSetImageWidth: (width: number) => boolean;
  onSetImageAlign: (align: ImageAlign) => boolean;
  onInsertTable: () => void;
  onSetTableWidth: (width: number) => boolean;
  onSetTableAlign: (align: TableAlign) => boolean;
  onAddTableRow: () => boolean;
  onAddTableColumn: () => boolean;
  onInsertSignature: () => void;
  onSetSignatureWidth: (width: number) => boolean;
  onSetSignatureAlign: (align: SignatureAlign) => boolean;
  onSetDirty: (dirty: boolean) => void;
};

export function EditorToolbar({
  editor,
  imageUploading,
  activeImage,
  activeTable,
  activeSignature,
  isMarkActive: checkMarkActive,
  isBlockActive: checkBlockActive,
  isAlignActive: checkAlignActive,
  toggleMark: doToggleMark,
  toggleBlock: doToggleBlock,
  setAlignment: doSetAlignment,
  onInsertImageFromFile,
  onSetImageWidth,
  onSetImageAlign,
  onInsertTable,
  onSetTableWidth,
  onSetTableAlign,
  onAddTableRow,
  onAddTableColumn,
  onInsertSignature,
  onSetSignatureWidth,
  onSetSignatureAlign,
  onSetDirty,
}: EditorToolbarProps) {
  return (
    <>
      <div className="hrd-bar mb-3">
        <ToolbarButton
          label="B"
          active={checkMarkActive(editor, "bold")}
          onMouseDown={(e) => {
            e.preventDefault();
            doToggleMark(editor, "bold");
          }}
        />
        <ToolbarButton
          label="I"
          active={checkMarkActive(editor, "italic")}
          onMouseDown={(e) => {
            e.preventDefault();
            doToggleMark(editor, "italic");
          }}
        />
        <ToolbarButton
          label="U"
          active={checkMarkActive(editor, "underline")}
          onMouseDown={(e) => {
            e.preventDefault();
            doToggleMark(editor, "underline");
          }}
        />
        <ToolbarButton
          label="Daftar nomor"
          active={checkBlockActive(editor, "numbered-list")}
          onMouseDown={(e) => {
            e.preventDefault();
            doToggleBlock(editor, "numbered-list");
          }}
        />
        <ToolbarButton
          label="Daftar poin"
          active={checkBlockActive(editor, "bulleted-list")}
          onMouseDown={(e) => {
            e.preventDefault();
            doToggleBlock(editor, "bulleted-list");
          }}
        />
        <ToolbarButton
          label="Rata kiri"
          active={checkAlignActive(editor, "left")}
          onMouseDown={(e) => {
            e.preventDefault();
            doSetAlignment(editor, "left");
          }}
        />
        <ToolbarButton
          label="Tengah"
          active={checkAlignActive(editor, "center")}
          onMouseDown={(e) => {
            e.preventDefault();
            doSetAlignment(editor, "center");
          }}
        />
        <ToolbarButton
          label="Rata kanan"
          active={checkAlignActive(editor, "right")}
          onMouseDown={(e) => {
            e.preventDefault();
            doSetAlignment(editor, "right");
          }}
        />
        <label className="inline-flex">
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (event) => {
              const inputEl = event.currentTarget;
              const file = inputEl.files?.[0];
              if (!file) return;
              await onInsertImageFromFile(file);
              inputEl.value = "";
            }}
          />
          <span role="button" tabIndex={0} className="hrd-btn sm">
            {imageUploading ? "Mengupload..." : "Gambar"}
          </span>
        </label>
        <ToolbarButton
          label="Tabel"
          onMouseDown={(e) => {
            e.preventDefault();
            onInsertTable();
            onSetDirty(true);
          }}
        />
        <ToolbarButton
          label="Kotak TTD"
          onMouseDown={(e) => {
            e.preventDefault();
            onInsertSignature();
            onSetDirty(true);
          }}
        />
      </div>

      <div className="hrd-filter-box mb-3.5 text-[14px]">
        <div className="hrd-bar">
          <span className="strong min-w-[110px]">Gambar aktif</span>
          <input
            type="range"
            aria-label="Lebar gambar"
            min={40}
            max={320}
            step={10}
            value={activeImage?.width ?? 120}
            disabled={!activeImage}
            onChange={(event) => {
              const changed = onSetImageWidth(Number(event.target.value));
              if (changed) onSetDirty(true);
            }}
          />
          <span className="dim">{activeImage?.width ?? 120}px</span>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeImage}
            onClick={() => {
              const changed = onSetImageAlign("left");
              if (changed) onSetDirty(true);
            }}
          >
            Kiri
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeImage}
            onClick={() => {
              const changed = onSetImageAlign("center");
              if (changed) onSetDirty(true);
            }}
          >
            Tengah
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeImage}
            onClick={() => {
              const changed = onSetImageAlign("right");
              if (changed) onSetDirty(true);
            }}
          >
            Kanan
          </button>
        </div>

        <div className="hrd-bar">
          <span className="strong min-w-[110px]">Tabel aktif</span>
          <input
            type="range"
            aria-label="Lebar tabel"
            min={40}
            max={100}
            step={5}
            value={activeTable?.width ?? 100}
            disabled={!activeTable}
            onChange={(event) => {
              const changed = onSetTableWidth(Number(event.target.value));
              if (changed) onSetDirty(true);
            }}
          />
          <span className="dim">{activeTable?.width ?? 100}%</span>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeTable}
            onClick={() => {
              const changed = onSetTableAlign("left");
              if (changed) onSetDirty(true);
            }}
          >
            Kiri
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeTable}
            onClick={() => {
              const changed = onSetTableAlign("center");
              if (changed) onSetDirty(true);
            }}
          >
            Tengah
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeTable}
            onClick={() => {
              const changed = onSetTableAlign("right");
              if (changed) onSetDirty(true);
            }}
          >
            Kanan
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeTable}
            onClick={() => {
              const changed = onAddTableRow();
              if (changed) onSetDirty(true);
            }}
          >
            Tambah baris
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeTable}
            onClick={() => {
              const changed = onAddTableColumn();
              if (changed) onSetDirty(true);
            }}
          >
            Tambah kolom
          </button>
        </div>

        <div className="hrd-bar">
          <span className="strong min-w-[110px]">Box TTD aktif</span>
          <input
            type="range"
            aria-label="Lebar box tanda tangan"
            min={40}
            max={100}
            step={5}
            value={activeSignature?.width ?? 100}
            disabled={!activeSignature}
            onChange={(event) => {
              const changed = onSetSignatureWidth(Number(event.target.value));
              if (changed) onSetDirty(true);
            }}
          />
          <span className="dim">{activeSignature?.width ?? 100}%</span>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeSignature}
            onClick={() => {
              const changed = onSetSignatureAlign("left");
              if (changed) onSetDirty(true);
            }}
          >
            Kiri
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeSignature}
            onClick={() => {
              const changed = onSetSignatureAlign("center");
              if (changed) onSetDirty(true);
            }}
          >
            Tengah
          </button>
          <button
            type="button"
            className="hrd-btn sm"
            disabled={!activeSignature}
            onClick={() => {
              const changed = onSetSignatureAlign("right");
              if (changed) onSetDirty(true);
            }}
          >
            Kanan
          </button>
        </div>
      </div>
    </>
  );
}
