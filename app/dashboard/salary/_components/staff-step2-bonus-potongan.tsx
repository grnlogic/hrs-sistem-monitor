"use client";

import * as React from "react";
import {
  BentoGrid,
  BentoTile,
  StatusText,
  StickyActionBar,
  Tag,
} from "@/components/ui/hrd";
import { formatCurrency } from "@/lib/utils";
import { NonStaffMasterDataFixDialog } from "./nonstaff-master-datafix-dialog";
import {
  type SalaryRow,
  type CalculatedRow,
} from "./salary-stepper-shared";

type StaffStep2Props = {
  generatedRows: SalaryRow[];
  inputDoneBySalaryId: Record<string, boolean>;
  calculatedRow: (row: SalaryRow) => CalculatedRow;
  openInputDialog: (row: SalaryRow) => void;
  phase2ReadOnly: boolean;
  canPhase2Action: boolean;
  allInputDone: boolean;
  setActiveStep: (step: 1 | 2 | 3) => void;
  onMarkAllDone: () => void;
  onDataFixUpdated?: () => void;
};

export function StaffStep2BonusPotongan(props: StaffStep2Props) {
  const {
    generatedRows,
    inputDoneBySalaryId,
    calculatedRow,
    openInputDialog,
    phase2ReadOnly,
    canPhase2Action,
    allInputDone,
    setActiveStep,
    onMarkAllDone,
    onDataFixUpdated,
  } = props;

  const [dataFixOpen, setDataFixOpen] = React.useState(false);

  return (
    <>
      <BentoGrid>
        <BentoTile
          span={12}
          title="Fase 2: Input Bonus & Potongan"
          topRight={
            <button
              type="button"
              className="hrd-btn sm"
              onClick={() => setDataFixOpen(true)}
            >
              Setting Data Fix
            </button>
          }
        >
          <div className="hrd-tbl">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Divisi</th>
                  <th className="right tabular-nums">Gaji Pokok</th>
                  <th className="right tabular-nums">Total Bonus</th>
                  <th className="right tabular-nums">Total Potongan</th>
                  <th className="right tabular-nums">Gaji Bersih</th>
                  <th>Status Input</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {generatedRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-[var(--ink2)]">
                      Belum ada data generate untuk periode ini.
                    </td>
                  </tr>
                )}
                {generatedRows.map((row) => {
                  const calc = calculatedRow(row);
                  const isPaid =
                    (row.statusPembayaran || "").toLowerCase() === "dibayar";
                  const readOnly = phase2ReadOnly || isPaid;

                  return (
                    <tr key={row.id}>
                      <td className="font-medium text-[var(--ink)]">
                        {row.nama}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{row.divisi}</span>
                          {!String(row.divisi || "")
                            .toLowerCase()
                            .includes("staff") && (
                            <Tag className="border-[var(--warn)] text-[var(--warn)]">
                              Non-Staff (Bulanan)
                            </Tag>
                          )}
                        </div>
                      </td>
                      <td className="right tabular-nums">{formatCurrency(calc.gajiPokok)}</td>
                      <td className="right tabular-nums">{formatCurrency(calc.totalBonus)}</td>
                      <td className="right tabular-nums">
                        {formatCurrency(calc.totalPotongan)}
                      </td>
                      <td className="right tabular-nums font-medium text-[var(--ink)]">
                        {formatCurrency(calc.gajiBersih)}
                      </td>
                      <td>
                        {isPaid ? (
                          <StatusText tone="ok">Sudah Dibayar</StatusText>
                        ) : inputDoneBySalaryId[row.id] ? (
                          <StatusText tone="ok">Selesai</StatusText>
                        ) : (
                          <StatusText tone="warn">Belum</StatusText>
                        )}
                      </td>
                      <td>
                        {isPaid ? (
                          <button
                            type="button"
                            disabled
                            className="hrd-btn sm"
                            title="Gaji sudah dibayar, data bonus/potongan tidak dapat diubah"
                          >
                            Sudah Dibayar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openInputDialog(row)}
                            className="hrd-btn sm"
                          >
                            {readOnly ? "Lihat" : "Input"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </BentoTile>
      </BentoGrid>

      <StickyActionBar>
        <button
          type="button"
          className="hrd-btn"
          onClick={() => setActiveStep(1)}
        >
          Kembali ke Fase 1
        </button>

        {allInputDone ? (
          <button
            type="button"
            className="hrd-btn primary"
            onClick={() => setActiveStep(3)}
            disabled={!canPhase2Action}
          >
            Lanjut ke Export
          </button>
        ) : (
          generatedRows.length > 0 && (
            <button
              type="button"
              className="hrd-btn"
              onClick={onMarkAllDone}
              disabled={!canPhase2Action}
            >
              Tandai Semua Selesai (Tanpa Penyesuaian)
            </button>
          )
        )}
      </StickyActionBar>

      <NonStaffMasterDataFixDialog
        isOpen={dataFixOpen}
        onClose={() => setDataFixOpen(false)}
        onDataUpdated={onDataFixUpdated}
      />
    </>
  );
}
