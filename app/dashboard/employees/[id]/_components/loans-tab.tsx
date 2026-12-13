"use client";

import { useState } from "react";
import { BentoGrid, BentoTile, EmptyState, StatusText, Tag } from "@/components/ui/hrd";
import { EditPiutangDialog, DeletePiutangDialog } from "@/components/piutang";

type LoanItem = {
  id: string;
  saldoAwal: number | string;
  jumlahCicilan: number | string;
  sisaSaldo: number | string;
  aktif: boolean;
  createdAt: string;
  cicilan?: Array<{
    id: string;
    tanggal?: string;
    createdAt?: string;
    jumlahDipotong: number | string;
    pakaiUangPribadi: boolean;
    sisaSaldoSetelah: number | string;
  }>;
};

type LoansTabProps = {
  loans: LoanItem[];
  onRefresh: () => void;
};

export function LoansTab({ loans, onRefresh }: LoansTabProps) {
  const [editingLoan, setEditingLoan] = useState<LoanItem | null>(null);
  const [deletingLoan, setDeletingLoan] = useState<LoanItem | null>(null);

  return (
    <>
      <BentoGrid>
        {loans.length === 0 ? (
          <BentoTile
            span={12}
            title="Riwayat piutang & cicilan"
            subtitle="Daftar riwayat pinjaman serta log pemotongan gaji / pembayaran pribadi"
          >
            <EmptyState
              title="Belum ada riwayat piutang"
              description="Karyawan ini tidak memiliki riwayat piutang."
            />
          </BentoTile>
        ) : (
          loans.map((loan, idx) => {
            const isAktif = loan.aktif;
            return (
              <BentoTile
                key={`loan-${loan.id}`}
                span={12}
                title={`Pinjaman #${loans.length - idx}`}
                subtitle={`Dibuat pada: ${new Date(loan.createdAt).toLocaleDateString(
                  "id-ID",
                  {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }
                )}`}
                topRight={
                  <div className="hrd-actions">
                    {isAktif ? (
                      <StatusText tone="warn">Aktif</StatusText>
                    ) : (
                      <StatusText tone="ok">Lunas / non-aktif</StatusText>
                    )}
                    <button
                      type="button"
                      className="hrd-btn sm"
                      onClick={() => setEditingLoan(loan)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="hrd-btn sm danger"
                      onClick={() => setDeletingLoan(loan)}
                    >
                      Hapus
                    </button>
                  </div>
                }
              >
                <div className="grid gap-4">
                  <div
                    className="hrd-bento"
                    style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}
                  >
                    <div className="hrd-kv">
                      <div>
                        <span>Saldo awal</span>
                        <b className="strong">
                          Rp {Number(loan.saldoAwal).toLocaleString("id-ID")}
                        </b>
                      </div>
                    </div>
                    <div className="hrd-kv">
                      <div>
                        <span>Cicilan per minggu</span>
                        <b className="strong">
                          Rp {Number(loan.jumlahCicilan).toLocaleString("id-ID")}
                        </b>
                      </div>
                    </div>
                    <div className="hrd-kv">
                      <div>
                        <span>Sisa saldo</span>
                        <b className={Number(loan.sisaSaldo) > 0 ? "text-[var(--danger)]" : "strong"}>
                          Rp {Number(loan.sisaSaldo).toLocaleString("id-ID")}
                        </b>
                      </div>
                    </div>
                  </div>

                  <div className="hrd-tbl">
                    <table>
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          <th className="right">Jumlah potong/bayar</th>
                          <th>Metode pembayaran</th>
                          <th className="right">Sisa saldo setelahnya</th>
                        </tr>
                      </thead>
                      <tbody>
                        {!loan.cicilan || loan.cicilan.length === 0 ? (
                          <tr className="empty-row">
                            <td colSpan={4}>Belum ada pembayaran cicilan dicatat.</td>
                          </tr>
                        ) : (
                          loan.cicilan.map((c: any) => (
                            <tr key={`cicilan-${c.id}`}>
                              <td>
                                {new Date(
                                  c.tanggal || c.createdAt
                                ).toLocaleDateString("id-ID", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </td>
                              <td className="right strong">
                                Rp {Number(c.jumlahDipotong).toLocaleString("id-ID")}
                              </td>
                              <td>
                                <Tag>
                                  {c.pakaiUangPribadi ? "Uang pribadi" : "Slip gaji"}
                                </Tag>
                              </td>
                              <td className="right strong">
                                Rp {Number(c.sisaSaldoSetelah).toLocaleString("id-ID")}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </BentoTile>
            );
          })
        )}
      </BentoGrid>

      <EditPiutangDialog
        open={Boolean(editingLoan)}
        onOpenChange={(open) => !open && setEditingLoan(null)}
        piutang={editingLoan}
        onSuccess={() => {
          setEditingLoan(null);
          onRefresh();
        }}
      />

      <DeletePiutangDialog
        open={Boolean(deletingLoan)}
        onOpenChange={(open) => !open && setDeletingLoan(null)}
        piutang={deletingLoan}
        onSuccess={() => {
          setDeletingLoan(null);
          onRefresh();
        }}
      />
    </>
  );
}
