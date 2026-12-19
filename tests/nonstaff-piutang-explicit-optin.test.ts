import { describe, expect, it } from "vitest";
import {
  buildDefaultInputState,
  buildNonStaffPiutangPlan,
  hasActiveOrPresentPiutang,
  isPiutangCheckedInStep3,
} from "@/app/dashboard/salary/_components/nonstaff-salary-shared";

describe("Non-Staff explicit opt-in untuk potongan piutang", () => {
  it("buildDefaultInputState memakai bayarMingguIni: false dan potonganItems kosong", () => {
    const state = buildDefaultInputState();
    expect(state.bayarMingguIni).toBe(false);
    expect(state.nominalCicilan).toBeNull();
    expect(state.potonganItems).toEqual([]);
  });

  it("buildNonStaffPiutangPlan menghasilkan bayarMingguIni: false bila input undefined atau tidak dicentang eksplisit", () => {
    expect(buildNonStaffPiutangPlan("101", undefined)).toEqual({
      gajiId: "101",
      bayarMingguIni: false,
      nominalCicilan: null,
      pakaiUangPribadi: false,
    });

    expect(
      buildNonStaffPiutangPlan("102", {
        ...buildDefaultInputState(),
        nominalCicilan: 50000,
        pakaiUangPribadi: true,
      })
    ).toEqual({
      gajiId: "102",
      bayarMingguIni: false,
      nominalCicilan: null,
      pakaiUangPribadi: false,
    });
  });

  it("buildNonStaffPiutangPlan hanya memotong bila bayarMingguIni === true secara eksplisit", () => {
    expect(
      buildNonStaffPiutangPlan("103", {
        ...buildDefaultInputState(),
        bayarMingguIni: true,
        nominalCicilan: 75000,
        pakaiUangPribadi: false,
      })
    ).toEqual({
      gajiId: "103",
      bayarMingguIni: true,
      nominalCicilan: 75000,
      pakaiUangPribadi: false,
    });
  });

  it("hasActiveOrPresentPiutang dan isPiutangCheckedInStep3 tidak mencentang sisa piutang bila bayarMingguIni tidak true", () => {
    const untouchedWithLoan = {
      ...buildDefaultInputState(),
      piutangInfo: {
        id: "89",
        saldoAwal: 1500000,
        jumlahCicilan: 50000,
        sisaSaldo: 1400000,
        aktif: true,
      },
    };
    expect(hasActiveOrPresentPiutang(untouchedWithLoan)).toBe(false);
    expect(isPiutangCheckedInStep3("201", untouchedWithLoan, {})).toBe(false);

    const optedIn = { ...untouchedWithLoan, bayarMingguIni: true };
    expect(hasActiveOrPresentPiutang(optedIn)).toBe(true);
    expect(isPiutangCheckedInStep3("201", optedIn, {})).toBe(true);
  });
});
