"use client";

import { Button } from "@/components/ui/form/button";
import { BentoTile } from "@/components/ui/hrd";

type LeaveQuotaCardProps = {
  isResettingLeaveQuota: boolean;
  onReset: () => void;
};

export function LeaveQuotaCard({ isResettingLeaveQuota, onReset }: LeaveQuotaCardProps) {
  return (
    <BentoTile title="Pengaturan Cuti Tahunan">
      <p className="mb-4 text-[14px] text-[var(--ink2)]">
        Trigger manual reset jatah cuti tahunan untuk tahun berjalan (sementara manual).
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={onReset}
        disabled={isResettingLeaveQuota}
      >
        {isResettingLeaveQuota ? "Mereset Jatah Tahunan..." : "Reset Jatah Tahunan"}
      </Button>
      <p className="mt-2 text-[14px] text-[var(--ink2)]">
        Tombol ini hanya ditampilkan pada bulan Januari.
      </p>
    </BentoTile>
  );
}
