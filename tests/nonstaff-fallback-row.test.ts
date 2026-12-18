import { describe, expect, it } from "vitest";
import {
  pickFallbackContainerRow,
  type FallbackContainerCandidate,
} from "@/app/dashboard/salary/_components/nonstaff-salary-shared";

describe("pickFallbackContainerRow (Non-Staff container selection)", () => {
  it("memilih baris terakhir yang memiliki gajiPokok > 0 dibanding hari lebih baru yang gajiPokok = 0", () => {
    const candidates: FallbackContainerCandidate[] = [
      { id: "100", periodeAwal: "2026-12-10", periodeAkhir: "2026-12-10", gajiPokok: 72650 },
      { id: "101", periodeAwal: "2026-12-11", periodeAkhir: "2026-12-11", gajiPokok: 72650 },
      { id: "102", periodeAwal: "2026-12-12", periodeAkhir: "2026-12-12", gajiPokok: 0 },
    ];

    const picked = candidates.reduce<FallbackContainerCandidate | undefined>(
      (acc, cur) => pickFallbackContainerRow(acc, cur),
      undefined
    );

    expect(picked?.id).toBe("101");
  });

  it("bergeser ke hari yang lebih baru jika hari lebih baru tersebut memiliki gajiPokok > 0", () => {
    const candidates: FallbackContainerCandidate[] = [
      { id: "100", periodeAwal: "2026-12-10", periodeAkhir: "2026-12-10", gajiPokok: 72650 },
      { id: "101", periodeAwal: "2026-12-11", periodeAkhir: "2026-12-11", gajiPokok: 72650 },
    ];

    const picked = candidates.reduce<FallbackContainerCandidate | undefined>(
      (acc, cur) => pickFallbackContainerRow(acc, cur),
      undefined
    );

    expect(picked?.id).toBe("101");
  });

  it("fallback ke baris terakhir jika semua baris memiliki gajiPokok <= 0", () => {
    const candidates: FallbackContainerCandidate[] = [
      { id: "201", periodeAwal: "2026-12-11", periodeAkhir: "2026-12-11", gajiPokok: 0 },
      { id: "202", periodeAwal: "2026-12-12", periodeAkhir: "2026-12-12", gajiPokok: 0 },
    ];

    const picked = candidates.reduce<FallbackContainerCandidate | undefined>(
      (acc, cur) => pickFallbackContainerRow(acc, cur),
      undefined
    );

    expect(picked?.id).toBe("202");
  });
});
