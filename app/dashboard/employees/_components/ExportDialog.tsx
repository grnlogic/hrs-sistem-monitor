import { Button } from "@/components/ui/form/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay/dialog";
import { Checkbox } from "@/components/ui/form/checkbox";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exportFormat: "pdf" | "excel";
  onExportFormatChange: (format: "pdf" | "excel") => void;
  selectedFields: string[];
  onFieldToggle: (field: string) => void;
  availableFields: Array<{ key: string; label: string }>;
  isExporting: boolean;
  onExport: () => void;
  onOpenDialog: () => void;
  isSensitiveUnlocked: boolean;
  filteredCount: number;
  totalCount: number;
}

export function ExportDialog({
  open,
  onOpenChange,
  exportFormat,
  onExportFormatChange,
  selectedFields,
  onFieldToggle,
  availableFields,
  isExporting,
  onExport,
  onOpenDialog,
  isSensitiveUnlocked,
  filteredCount,
  totalCount,
}: ExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Button variant="outline" onClick={onOpenDialog}>
        Export data
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Data Karyawan</DialogTitle>
          <DialogDescription>
            Pilih data yang ingin diekspor dan format file yang diinginkan.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="hrd-field">
            <label>Format export</label>
            <div className="flex gap-4">
              <label className="hrd-check" htmlFor="pdf">
                <input
                  type="radio"
                  id="pdf"
                  name="format"
                  value="pdf"
                  checked={exportFormat === "pdf"}
                  onChange={(e) =>
                    onExportFormatChange(e.target.value as "pdf" | "excel")
                  }
                />
                <span>PDF</span>
              </label>
              <label className="hrd-check" htmlFor="excel">
                <input
                  type="radio"
                  id="excel"
                  name="format"
                  value="excel"
                  checked={exportFormat === "excel"}
                  onChange={(e) =>
                    onExportFormatChange(e.target.value as "pdf" | "excel")
                  }
                />
                <span>Excel</span>
              </label>
            </div>
          </div>

          <div className="hrd-field">
            <label>Data yang diekspor</label>
            <div className="grid gap-2 max-h-60 overflow-y-auto rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3">
              {availableFields.map((field) => (
                <label
                  key={field.key}
                  htmlFor={field.key}
                  className="flex items-center gap-2.5 cursor-pointer text-[14px]"
                >
                  <Checkbox
                    id={field.key}
                    checked={selectedFields.includes(field.key)}
                    onCheckedChange={() => onFieldToggle(field.key)}
                  />
                  <span>{field.label}</span>
                </label>
              ))}
            </div>
            <span className="hrd-hint">
              {selectedFields.length} dari {availableFields.length} field dipilih
            </span>
          </div>

          <div className="rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-3 text-[14px] text-[var(--ink)]">
            <b>Info:</b> Data akan diekspor berdasarkan filter yang sedang aktif.
            Saat ini akan mengekspor {filteredCount} dari {totalCount} karyawan.
          </div>

          {!isSensitiveUnlocked && (
            <div className="rounded-lg border border-[var(--warn)] bg-[var(--surface)] p-3 text-[14px] text-[var(--warn)]">
              Data sensitif terkunci. Masukkan password untuk membuka akses export data penuh.
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isExporting}
          >
            Batal
          </Button>
          <Button
            onClick={onExport}
            disabled={isExporting || selectedFields.length === 0}
          >
            {isExporting
              ? "Mengekspor..."
              : `Export ${exportFormat.toUpperCase()}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
