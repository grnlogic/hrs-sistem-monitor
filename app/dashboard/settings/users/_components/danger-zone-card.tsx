"use client";

import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Label } from "@/components/ui/form/label";
import { BentoTile } from "@/components/ui/hrd";

type DangerZoneCardProps = {
  dangerLoading: "absensi" | "karyawan" | "gaji" | null;
  resetDraftPeriodeAwal: string;
  resetDraftPeriodeAkhir: string;
  resetDraftKaryawanId: string;
  onSetResetDraftPeriodeAwal: (value: string) => void;
  onSetResetDraftPeriodeAkhir: (value: string) => void;
  onSetResetDraftKaryawanId: (value: string) => void;
  onClearAllAbsensi: () => void;
  onForceDeleteAllKaryawan: () => void;
  onResetDraftGajiNonStaff: () => void;
};

export function DangerZoneCard({
  dangerLoading,
  resetDraftPeriodeAwal,
  resetDraftPeriodeAkhir,
  resetDraftKaryawanId,
  onSetResetDraftPeriodeAwal,
  onSetResetDraftPeriodeAkhir,
  onSetResetDraftKaryawanId,
  onClearAllAbsensi,
  onForceDeleteAllKaryawan,
  onResetDraftGajiNonStaff,
}: DangerZoneCardProps) {
  return (
    <BentoTile title="Danger Zone" className="border-[var(--danger)]">
      <p className="mb-4 text-[14px] text-[var(--ink2)]">
        Aksi di bawah ini bersifat destruktif dan tidak dapat dibatalkan.
      </p>

      <div className="space-y-4">
        <div className="border border-[var(--line)] bg-[var(--sunken)] p-4">
          <p className="text-[14px] font-bold text-[var(--danger)]">
            1) Force Clear Seluruh Absensi
          </p>
          <p className="mt-1 text-[14px] text-[var(--ink2)]">
            Menghapus semua data absensi dari seluruh karyawan.
          </p>
          <Button
            type="button"
            variant="destructive"
            className="mt-3"
            disabled={dangerLoading !== null}
            onClick={onClearAllAbsensi}
          >
            {dangerLoading === "absensi" ? "Menghapus Absensi..." : "Force Clear Absensi"}
          </Button>
        </div>

        <div className="border border-[var(--line)] bg-[var(--sunken)] p-4">
          <p className="text-[14px] font-bold text-[var(--danger)]">
            2) Force Delete Seluruh Karyawan (by ID)
          </p>
          <p className="mt-1 text-[14px] text-[var(--ink2)]">
            Menghapus seluruh data karyawan berdasarkan id karyawan, termasuk relasi data terkait.
          </p>
          <Button
            type="button"
            variant="destructive"
            className="mt-3"
            disabled={dangerLoading !== null}
            onClick={onForceDeleteAllKaryawan}
          >
            {dangerLoading === "karyawan" ? "Menghapus Karyawan..." : "Force Delete Seluruh Karyawan"}
          </Button>
        </div>

        <div className="border border-[var(--line)] bg-[var(--sunken)] p-4 space-y-3">
          <p className="text-[14px] font-bold text-[var(--danger)]">
            3) Reset Draft Gaji Non-Staff ke Default
          </p>
          <p className="text-[14px] text-[var(--ink2)]">
            Menghapus draft gaji non-staff status Belum Dibayar pada periode tertentu. Data absensi tidak dihapus.
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="hrd-field">
              <Label htmlFor="resetDraftPeriodeAwal">Periode Awal</Label>
              <Input
                id="resetDraftPeriodeAwal"
                type="date"
                value={resetDraftPeriodeAwal}
                onChange={(event) => onSetResetDraftPeriodeAwal(event.target.value)}
              />
            </div>
            <div className="hrd-field">
              <Label htmlFor="resetDraftPeriodeAkhir">Periode Akhir</Label>
              <Input
                id="resetDraftPeriodeAkhir"
                type="date"
                value={resetDraftPeriodeAkhir}
                onChange={(event) => onSetResetDraftPeriodeAkhir(event.target.value)}
              />
            </div>
            <div className="hrd-field">
              <Label htmlFor="resetDraftKaryawanId">ID Karyawan (opsional)</Label>
              <Input
                id="resetDraftKaryawanId"
                value={resetDraftKaryawanId}
                onChange={(event) => onSetResetDraftKaryawanId(event.target.value)}
                placeholder="Kosongkan untuk semua"
              />
            </div>
          </div>

          <Button
            type="button"
            variant="destructive"
            disabled={dangerLoading !== null}
            onClick={onResetDraftGajiNonStaff}
          >
            {dangerLoading === "gaji" ? "Mereset Draft Gaji..." : "Reset Draft Gaji Non-Staff"}
          </Button>
        </div>
      </div>
    </BentoTile>
  );
}
