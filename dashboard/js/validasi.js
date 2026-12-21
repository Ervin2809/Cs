// Aturan input sama dengan panel admin lama di web Al (harga, promo, kode tukar, hadiah).
// Hanya angka bulat, boleh pakai titik pemisah ribuan ("1.234") dan awalan "Rp". Desimal, minus, dan huruf ditolak (NaN).
const ke = (s) => {
  const t = String(s ?? "").trim().replace(/^rp\s*/i, "");
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(t)) return NaN;
  return parseInt(t.replace(/\./g, ""), 10);
};
const gagal = (pesan) => ({ ok: false, pesan });
const bersih = (s, maks) => String(s ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, maks);
const APPS = ["ALSTORE", "ALXITTER"];

function tanggalAtauNull(s) {
  const t = String(s ?? "").trim();
  if (!t) return { ok: true, nilai: null };
  const d = new Date(t + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) return { ok: false };
  return { ok: true, nilai: t };
}

export function cekHarga(input) {
  const n = ke(input);
  if (!Number.isInteger(n) || n < 1 || n > 100000000) return gagal("Harga harus angka bulat Rp1 sampai Rp100.000.000.");
  return { ok: true, nilai: n };
}

export function cekStok(input) {
  const n = ke(input);
  if (!Number.isInteger(n)) return gagal("Isi stok dengan angka 0 atau lebih.");
  if (n > 1000000) return gagal("Stok maksimal 1.000.000.");
  return { ok: true, nilai: n };
}

export function cekPromo(f) {
  const kode = bersih(f.kode, 20);
  if (kode.length < 3) return gagal("Kode minimal 3 huruf atau angka.");
  if (f.jenis !== "persen" && f.jenis !== "nominal") return gagal("Pilih jenis promo.");
  const nilai = ke(f.nilai) || 0;
  const kuotaMentah = String(f.kuota ?? "").trim();
  if (kuotaMentah !== "" && Number.isNaN(ke(kuotaMentah))) return gagal("Kuota harus angka 0 atau lebih.");
  if (f.jenis === "persen" && (nilai < 1 || nilai > 100)) return gagal("Persen harus 1 sampai 100.");
  if (f.jenis === "nominal" && (nilai <= 0 || nilai > 100000000)) return gagal("Nilai potongan Rp1 sampai Rp100.000.000.");
  const sampai = tanggalAtauNull(f.sampai);
  if (!sampai.ok) return gagal("Tanggal berlaku tidak valid.");
  const mapMentah = String(f.maksPerAkun ?? "").trim();
  const maksPerAkun = mapMentah === "" ? 0 : ke(mapMentah);
  if (!Number.isInteger(maksPerAkun) || maksPerAkun > 1000) return gagal("Maksimal pemakaian per akun harus angka 0 sampai 1.000 (0 = tanpa batas).");
  const mpMentah = String(f.maksPerangkat ?? "").trim();
  const maksPerangkat = mpMentah === "" ? 0 : ke(mpMentah);
  if (!Number.isInteger(maksPerangkat) || maksPerangkat > 100000) return gagal("Maksimal perangkat harus angka 0 sampai 100.000 (0 = tanpa batas).");
  return { ok: true, data: { kode, jenis: f.jenis, nilai, kuota: ke(f.kuota) || 0, maks_per_akun: maksPerAkun, maks_perangkat: maksPerangkat, sampai: sampai.nilai } };
}

export function cekTukar(f) {
  const kode = bersih(f.kode, 24);
  if (kode.length < 8) return gagal("Kode minimal 8 karakter. Bisa klik Acak.");
  if (!APPS.includes(f.app)) return gagal("Pilih web ALSTORE atau ALXITTER.");
  const sampai = tanggalAtauNull(f.sampai);
  if (!sampai.ok) return gagal("Tanggal berlaku tidak valid.");
  if (f.jenis === "saldo") {
    const n = ke(f.nilai) || 0;
    if (n < 1000 || n > 10000000) return gagal("Nominal saldo antara Rp1.000 dan Rp10.000.000.");
    return { ok: true, data: { kode, jenis: "saldo", nilai: n, sampai: sampai.nilai, app: f.app } };
  }
  if (f.jenis === "key") {
    const key = String(f.key ?? "").trim();
    if (!key) return gagal("Isi key produk dulu.");
    if (!String(f.produk ?? "").trim()) return gagal("Pilih produk.");
    return { ok: true, data: { kode, jenis: "key", produk: f.produk, paket: String(f.paket ?? "").trim(), key, sampai: sampai.nilai, app: f.app } };
  }
  return gagal("Pilih jenis kode tukar.");
}

export function susunHadiah(entri) {
  const out = {};
  for (const { periode, juara, teks } of entri) {
    const t = String(teks ?? "").trim();
    if (!t) continue;
    (out[periode] = out[periode] || {})[juara] = t;
  }
  return out;
}

export function susunHargaMember(entri) {
  const out = {};
  for (const { kunci, nilai } of entri) {
    const n = ke(nilai);
    if (n > 0 && n <= 100000000) out[kunci] = n;
  }
  return out;
}

const HURUF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function buatKodeAcak(acak = (arr) => globalThis.crypto.getRandomValues(arr)) {
  const b = new Uint32Array(8);
  acak(b);
  const c = Array.from(b, (v) => HURUF[v % HURUF.length]).join("");
  return `TKR-${c.slice(0, 4)}-${c.slice(4)}`;
}

export function cariBaris(rows, q, kolom) {
  const kata = String(q ?? "").trim().toLowerCase();
  if (!kata) return rows;
  return rows.filter((r) => kolom.some((k) => String(r[k] ?? "").toLowerCase().includes(kata)));
}

const KELAS = { lunas: "st-ok", menunggu: "st-tunggu", dibayar: "st-tunggu", diproses: "st-tunggu", gagal: "st-buruk", batal: "st-buruk", tinjau: "st-tinjau" };
export function kelasStatus(status) {
  return KELAS[status] || "st-tunggu";
}

export function cekDiskon(input) {
  const n = ke(input);
  if (!Number.isInteger(n) || n < 0 || n > 100) return gagal("Diskon harus angka bulat 0 sampai 100.");
  return { ok: true, nilai: n };
}

export function cekEmail(input) {
  const e = String(input ?? "").trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return gagal("Isi alamat email yang benar.");
  return { ok: true, nilai: e };
}
