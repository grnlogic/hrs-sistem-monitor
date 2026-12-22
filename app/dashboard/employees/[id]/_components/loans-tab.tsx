"use client";

import { useMemo, useState } from "react";
import { BentoGrid, BentoTile, EmptyState, StatusText, Tag } from "@/components/ui/hrd";
import { DeletePiutangDialog } from "@/components/piutang";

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
    keterangan?: string | null;
  }>;
  penambahan?: Array<{
    id: string;
    tanggal?: string;
    createdAt?: string;
    jumlahDitambah: number | string;
    sisaSaldoSetelah: number | string;
    keterangan?: string | null;
  }>;
};

type LoansTabProps = {
  loans: LoanItem[];
  onRefresh: () => void;
};

export function LoansTab({ loans, onRefresh }: LoansTabProps) {
  const [deletingLoan, setDeletingLoan] = useState<LoanItem | null>(null);

  const ledgerByLoanId = useMemo(() => {
    const map: Record<
      string,
      Array<{
        key: string;
        kind: "DEBIT" | "KREDIT";
        dateKey: string;
        createdMs: number;
        tanggalDisplay: string;
        nominal: number;
        metode: string;
        keterangan: string;
        sisaSaldoSetelah: number;
      }>
    > = {};

    for (const loan of loans) {
      const debits = (loan.penambahan || []).map((p) => {
        const tgl = p.tanggal || p.createdAt || "";
        return {
          key: `debit-${p.id}`,
          kind: "DEBIT" as const,
          dateKey: tgl ? new Date(tgl).toISOString().slice(0, 10) : "",
          createdMs: p.createdAt ? new Date(p.createdAt).getTime() : 0,
          tanggalDisplay: tgl,
          nominal: Number(p.jumlahDitambah || 0),
          metode: "Piutang masuk (Debit)",
          keterangan: p.keterangan || "-",
          sisaSaldoSetelah: Number(p.sisaSaldoSetelah || 0),
        };
      });

      const credits = (loan.cicilan || []).map((c) => {
        const tgl = c.tanggal || c.createdAt || "";
        return {
          key: `kredit-${c.id}`,
          kind: "KREDIT" as const,
          dateKey: tgl ? new Date(tgl).toISOString().slice(0, 10) : "",
          createdMs: c.createdAt ? new Date(c.createdAt).getTime() : 0,
          tanggalDisplay: tgl,
          nominal: Number(c.jumlahDipotong || 0),
          metode: c.pakaiUangPribadi ? "Uang pribadi (Kredit)" : "Slip gaji (Kredit)",
          keterangan: c.keterangan || "-",
          sisaSaldoSetelah: Number(c.sisaSaldoSetelah || 0),
        };
      });

      const merged = [...debits, ...credits].sort((a, b) => {
        if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
        if (a.createdMs !== b.createdMs) return b.createdMs - a.createdMs;
        if (a.kind !== b.kind) return a.kind === "KREDIT" ? -1 : 1;
        return b.key.localeCompare(a.key);
      });

      map[loan.id] = merged;
    }

    return map;
  }, [loans]);

  return (
    <>
      <BentoGrid>
        {loans.length === 0 ? (
          <BentoTile
            span={12}
            title="Riwayat piutang & mutasi"
            subtitle="Daftar riwayat pinjaman serta log piutang masuk (Debit) dan pembayaran (Kredit)"
          >
            <EmptyState
              title="Belum ada riwayat piutang"
              description="Karyawan ini tidak memiliki riwayat piutang."
            />
          </BentoTile>
        ) : (
          loans.map((loan, idx) => {
            const isAktif = loan.aktif;
            const totalMasuk = (loan.penambahan || []).reduce(
              (s, p) => s + Number(p.jumlahDitambah || 0),
              0
            );
            const entries = ledgerByLoanId[loan.id] || [];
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
                )}${totalMasuk > 0 ? ` · Total piutang masuk: +Rp ${totalMasuk.toLocaleString("id-ID")}` : ""}`}
                topRight={
                  <div className="hrd-actions">
                    {isAktif ? (
                      <StatusText tone="warn">Aktif</StatusText>
                    ) : (
                      <StatusText tone="ok">Lunas / non-aktif</StatusText>
                    )}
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
                          <th className="right">Nominal mutasi</th>
                          <th>Jenis / metode</th>
                          <th>Keterangan</th>
                          <th className="right">Saldo setelahnya</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entries.length === 0 ? (
                          <tr className="empty-row">
                            <td colSpan={5}>Belum ada mutasi piutang atau cicilan dicatat.</td>
                          </tr>
                        ) : (
                          entries.map((entry) => (
                            <tr key={entry.key}>
                              <td>
                                {new Date(entry.tanggalDisplay).toLocaleDateString("id-ID", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </td>
                              <td
                                className={`right strong tabular-nums ${
                                  entry.kind === "DEBIT"
                                    ? "text-[var(--warn)]"
                                    : "text-[var(--ok)]"
                                }`}
                              >
                                {entry.kind === "DEBIT" ? "+" : "-"}Rp{" "}
                                {entry.nominal.toLocaleString("id-ID")}
                              </td>
                              <td>
                                <Tag
                                  className={
                                    entry.kind === "DEBIT"
                                      ? "border-[var(--warn)] text-[var(--warn)]"
                                      : undefined
                                  }
                                >
                                  {entry.metode}
                                </Tag>
                              </td>
                              <td className="dim">{entry.keterangan}</td>
                              <td className="right strong tabular-nums">
                                Rp {entry.sisaSaldoSetelah.toLocaleString("id-ID")}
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
