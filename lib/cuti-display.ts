export function getTodayWibDateStr(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function toLeaveDateKey(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  if (match) return match[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function formatDateDdMmYyyy(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function isApprovedLeaveStatus(status: unknown): boolean {
  const norm = String(status || "").trim().toUpperCase();
  return norm === "APPROVED" || norm === "DISETUJUI";
}

function toUtcDayMs(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00.000Z`).getTime();
}

export type ActiveLeaveCountdown = {
  remainingDays: number;
  startKey: string;
  endKey: string;
  endDateFormatted: string;
  label: string;
};

export function getLeaveCountdownForRecord(
  leave: {
    status?: unknown;
    tanggalMulai?: unknown;
    tanggalSelesai?: unknown;
  },
  now: Date = new Date()
): ActiveLeaveCountdown | null {
  if (!leave || !isApprovedLeaveStatus(leave.status)) return null;

  const startKey = toLeaveDateKey(leave.tanggalMulai);
  const endKey = toLeaveDateKey(leave.tanggalSelesai);
  if (!startKey || !endKey) return null;

  const todayKey = getTodayWibDateStr(now);
  if (todayKey < startKey || todayKey > endKey) return null;

  const remainingDays = Math.max(
    0,
    Math.round((toUtcDayMs(endKey) - toUtcDayMs(todayKey)) / 86400000)
  );
  const endDateFormatted = formatDateDdMmYyyy(endKey);

  return {
    remainingDays,
    startKey,
    endKey,
    endDateFormatted,
    label: `Sedang cuti · sisa ${remainingDays} hari lagi s/d ${endDateFormatted}`,
  };
}

export function getActiveLeaveCountdown(
  leaveHistory: Array<{
    status?: unknown;
    tanggalMulai?: unknown;
    tanggalSelesai?: unknown;
  }>,
  now: Date = new Date()
): (ActiveLeaveCountdown & { leave: any }) | null {
  if (!Array.isArray(leaveHistory) || leaveHistory.length === 0) return null;

  const activeItems = leaveHistory
    .map((leave) => {
      const countdown = getLeaveCountdownForRecord(leave, now);
      return countdown ? { ...countdown, leave } : null;
    })
    .filter((item): item is ActiveLeaveCountdown & { leave: any } => item !== null)
    .sort((a, b) => a.endKey.localeCompare(b.endKey));

  return activeItems[0] || null;
}

export function isAnnualLeaveType(jenisCuti: unknown): boolean {
  const norm = String(jenisCuti || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
  return (
    norm === "CUTI_TAHUNAN" ||
    norm === "TAHUNAN" ||
    norm === "CUTI_TAHUNANAN"
  );
}

export function getLeaveTotalCalendarDays(leave: {
  tanggalMulai?: unknown;
  tanggalSelesai?: unknown;
}): number {
  const startKey = toLeaveDateKey(leave?.tanggalMulai);
  const endKey = toLeaveDateKey(leave?.tanggalSelesai);
  if (!startKey || !endKey) return 0;
  return Math.max(
    1,
    Math.round((toUtcDayMs(endKey) - toUtcDayMs(startKey)) / 86400000) + 1
  );
}

export type LeaveScheduleProgress = {
  phase: "ACTIVE" | "UPCOMING" | "ENDED" | "INACTIVE";
  startKey: string;
  endKey: string;
  endDateFormatted: string;
  totalDays: number;
  remainingDays: number;
  daysUntilStart: number;
  remainingPercent: number;
};

/**
 * Menghitung sisa hari cuti berjalan (untuk Cuti Melahirkan, Cuti Tahunan, maupun Cuti Lainnya)
 * secara dinamis berdasarkan tanggal hari ini (WIB). Besok otomatis berkurang 1 hari.
 */
export function getLeaveScheduleProgress(
  leave: {
    status?: unknown;
    tanggalMulai?: unknown;
    tanggalSelesai?: unknown;
  },
  now: Date = new Date()
): LeaveScheduleProgress | null {
  const startKey = toLeaveDateKey(leave?.tanggalMulai);
  const endKey = toLeaveDateKey(leave?.tanggalSelesai);
  if (!startKey || !endKey) return null;

  const totalDays = Math.max(
    1,
    Math.round((toUtcDayMs(endKey) - toUtcDayMs(startKey)) / 86400000) + 1
  );
  const endDateFormatted = formatDateDdMmYyyy(endKey);

  if (!isApprovedLeaveStatus(leave?.status)) {
    return {
      phase: "INACTIVE",
      startKey,
      endKey,
      endDateFormatted,
      totalDays,
      remainingDays: 0,
      daysUntilStart: 0,
      remainingPercent: 0,
    };
  }

  const todayKey = getTodayWibDateStr(now);

  if (todayKey < startKey) {
    const daysUntilStart = Math.max(
      1,
      Math.round((toUtcDayMs(startKey) - toUtcDayMs(todayKey)) / 86400000)
    );
    return {
      phase: "UPCOMING",
      startKey,
      endKey,
      endDateFormatted,
      totalDays,
      remainingDays: totalDays,
      daysUntilStart,
      remainingPercent: 100,
    };
  }

  if (todayKey > endKey) {
    return {
      phase: "ENDED",
      startKey,
      endKey,
      endDateFormatted,
      totalDays,
      remainingDays: 0,
      daysUntilStart: 0,
      remainingPercent: 0,
    };
  }

  const remainingDays = Math.max(
    0,
    Math.round((toUtcDayMs(endKey) - toUtcDayMs(todayKey)) / 86400000)
  );
  const spanDays = Math.max(1, totalDays - 1);
  const remainingPercent =
    totalDays <= 1
      ? 100
      : Math.max(0, Math.min(100, Math.round((remainingDays / spanDays) * 100)));

  return {
    phase: "ACTIVE",
    startKey,
    endKey,
    endDateFormatted,
    totalDays,
    remainingDays,
    daysUntilStart: 0,
    remainingPercent,
  };
}
