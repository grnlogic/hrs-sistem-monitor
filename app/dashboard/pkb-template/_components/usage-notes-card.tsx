import { BentoTile } from "@/components/ui/hrd";

export function UsageNotesCard() {
  return (
    <BentoTile span={12} title="Catatan penggunaan">
      <ul className="m-0 mt-2 grid gap-1.5 pl-5 list-disc text-[14px] text-[var(--ink2)]">
        <li>
          Template disimpan dalam database SQLite lokal agar dapat dipanggil ulang.
        </li>
        <li>
          Step 2 (Print PKB) akan selalu mengambil versi terbaru yang telah disimpan.
        </li>
        <li>
          Gambar dapat diunggah lewat toolbar atau drag file gambar langsung ke area dokumen.
        </li>
        <li>
          Klik gambar atau tabel untuk mengaktifkan kontrol ukuran dan posisi di panel atas editor.
        </li>
        <li>
          Jika menambahkan placeholder baru, pastikan nama variabel sesuai daftar di samping.
        </li>
        <li>
          Gunakan tombol Reset default jika ingin kembali ke format standar perusahaan.
        </li>
      </ul>
    </BentoTile>
  );
}
