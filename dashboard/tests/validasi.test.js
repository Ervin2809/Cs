import test from "node:test";
import assert from "node:assert/strict";
import {
  cekHarga, cekStok, cekPromo, cekTukar, susunHadiah, susunHargaMember, buatKodeAcak, cariBaris, kelasStatus,
} from "../js/validasi.js";
import { cekDiskon, cekEmail } from "../js/validasi.js";

test("cekHarga menerima angka dengan titik ribuan", () => {
  assert.deepEqual(cekHarga("1.500"), { ok: true, nilai: 1500 });
});

test("cekHarga menolak kosong, nol, dan di atas batas", () => {
  assert.equal(cekHarga("").ok, false);
  assert.equal(cekHarga("0").ok, false);
  assert.equal(cekHarga("100000001").ok, false);
  assert.match(cekHarga("0").pesan, /Rp1/);
});

test("cekStok menerima nol dan menolak kosong atau terlalu besar", () => {
  assert.deepEqual(cekStok("0"), { ok: true, nilai: 0 });
  assert.equal(cekStok("").ok, false);
  assert.equal(cekStok("1000001").ok, false);
});

test("cekPromo menormalkan kode jadi huruf besar tanpa karakter aneh", () => {
  const r = cekPromo({ kode: " hemat 10! ", jenis: "persen", nilai: "10", kuota: "0", sampai: "" });
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { kode: "HEMAT10", jenis: "persen", nilai: 10, kuota: 0, maks_per_akun: 0, maks_perangkat: 0, sampai: null });
});

test("cekPromo menolak kode pendek, persen di luar 1-100, dan nominal kosong", () => {
  assert.match(cekPromo({ kode: "ab", jenis: "persen", nilai: "10", kuota: "0" }).pesan, /minimal 3/);
  assert.match(cekPromo({ kode: "ABC", jenis: "persen", nilai: "150", kuota: "0" }).pesan, /1 sampai 100/);
  assert.match(cekPromo({ kode: "ABC", jenis: "nominal", nilai: "", kuota: "0" }).pesan, /potongan/i);
});

test("cekPromo menerima tanggal valid dan menolak tanggal rusak", () => {
  assert.equal(cekPromo({ kode: "ABC", jenis: "nominal", nilai: "1000", kuota: "5", sampai: "2026-12-31" }).data.sampai, "2026-12-31");
  assert.equal(cekPromo({ kode: "ABC", jenis: "nominal", nilai: "1000", kuota: "5", sampai: "31/12/2026" }).ok, false);
});

test("cekTukar saldo valid menghasilkan data tanpa field key", () => {
  const r = cekTukar({ kode: "tkr-ab12-cd34", jenis: "saldo", nilai: "50000", sampai: "", app: "ALSTORE" });
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { kode: "TKR-AB12-CD34", jenis: "saldo", nilai: 50000, sampai: null, app: "ALSTORE" });
});

test("cekTukar menolak kode kurang dari 8 karakter dan nominal di luar batas", () => {
  assert.match(cekTukar({ kode: "ABC", jenis: "saldo", nilai: "5000", app: "ALSTORE" }).pesan, /8 karakter/);
  assert.match(cekTukar({ kode: "ABCDEFGH", jenis: "saldo", nilai: "999", app: "ALSTORE" }).pesan, /Rp1\.000/);
  assert.match(cekTukar({ kode: "ABCDEFGH", jenis: "saldo", nilai: "10000001", app: "ALSTORE" }).pesan, /Rp10\.000\.000/);
});

test("cekTukar key membutuhkan produk dan isi key", () => {
  assert.match(cekTukar({ kode: "ABCDEFGH", jenis: "key", produk: "P", paket: "", key: "  ", app: "ALSTORE" }).pesan, /key/i);
  const r = cekTukar({ kode: "ABCDEFGH", jenis: "key", produk: "P", paket: "1 Hari", key: " KEY-1 ", app: "ALXITTER" });
  assert.deepEqual(r.data, { kode: "ABCDEFGH", jenis: "key", produk: "P", paket: "1 Hari", key: "KEY-1", sampai: null, app: "ALXITTER" });
});

test("cekTukar menolak app yang tidak dikenal", () => {
  assert.match(cekTukar({ kode: "ABCDEFGH", jenis: "saldo", nilai: "5000", app: "SEMUA" }).pesan, /web/i);
});

test("susunHadiah membuang isian kosong dan menyusun periode lalu juara", () => {
  const r = susunHadiah([
    { periode: "minggu", juara: 1, teks: " Saldo Rp50.000 " },
    { periode: "minggu", juara: 2, teks: "" },
    { periode: "bulan", juara: 3, teks: "Key" },
  ]);
  assert.deepEqual(r, { minggu: { 1: "Saldo Rp50.000" }, bulan: { 3: "Key" } });
});

test("susunHargaMember hanya menyimpan nilai lebih dari nol", () => {
  const r = susunHargaMember([{ kunci: "A|x", nilai: "1.000" }, { kunci: "B|y", nilai: "" }, { kunci: "C|z", nilai: "0" }]);
  assert.deepEqual(r, { "A|x": 1000 });
});

test("buatKodeAcak berbentuk TKR-XXXX-XXXX tanpa huruf yang membingungkan", () => {
  for (let i = 0; i < 20; i++) assert.match(buatKodeAcak(), /^TKR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
});

test("buatKodeAcak memakai sumber acak yang diberikan", () => {
  const nol = (arr) => arr.fill(0);
  assert.equal(buatKodeAcak(nol), "TKR-AAAA-AAAA");
});

test("cariBaris mencari tanpa membedakan huruf besar di kolom yang diberikan", () => {
  const rows = [{ a: "Budi", b: "x" }, { a: "Sari", b: "BUDI" }, { a: "Joko", b: "y" }];
  assert.equal(cariBaris(rows, "budi", ["a", "b"]).length, 2);
  assert.equal(cariBaris(rows, "budi", ["a"]).length, 1);
});

test("cariBaris dengan kata kunci kosong mengembalikan semua baris", () => {
  assert.equal(cariBaris([{ a: 1 }, { a: 2 }], "  ", ["a"]).length, 2);
});

test("cariBaris aman untuk nilai null", () => {
  assert.equal(cariBaris([{ a: null }], "x", ["a"]).length, 0);
});

test("kelasStatus memetakan status ke kelas warna", () => {
  assert.equal(kelasStatus("lunas"), "st-ok");
  assert.equal(kelasStatus("menunggu"), "st-tunggu");
  assert.equal(kelasStatus("batal"), "st-buruk");
  assert.equal(kelasStatus("tinjau"), "st-tinjau");
  assert.equal(kelasStatus("aneh"), "st-tunggu");
});

test("angka desimal, tanda minus, dan notasi ilmiah ditolak, bukan diam-diam dibaca salah", () => {
  for (const s of ["10000.50", "1e6", "-5000", "1,5", "12abc"]) assert.equal(cekHarga(s).ok, false, s);
  assert.equal(cekHarga("1.234").nilai, 1234);
  assert.equal(cekHarga("Rp 15.000").nilai, 15000);
  assert.equal(cekStok("1.5").ok, false);
  assert.equal(cekStok("-5").ok, false);
  assert.equal(cekPromo({ kode: "ABC", jenis: "persen", nilai: "1.5" }).ok, false);
  assert.equal(cekPromo({ kode: "ABC", jenis: "nominal", nilai: "99999999999" }).ok, false);
  assert.equal(cekPromo({ kode: "ABC", jenis: "nominal", nilai: "5000", kuota: "-1" }).ok, false);
});

test("susunHargaMember membuang isian tidak valid dan di atas batas", () => {
  const h = susunHargaMember([{ kunci: "a|1", nilai: "1.234" }, { kunci: "b|1", nilai: "500000000000" }, { kunci: "c|1", nilai: "1e20" }, { kunci: "d|1", nilai: "0" }]);
  assert.deepEqual(h, { "a|1": 1234 });
});

test("promo: maksimal pemakaian per akun, kosong berarti tanpa batas, tidak valid ditolak", () => {
  assert.equal(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerAkun: "2" }).data.maks_per_akun, 2);
  assert.equal(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerAkun: "" }).data.maks_per_akun, 0);
  assert.match(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerAkun: "-1" }).pesan, /per akun/i);
  assert.match(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerAkun: "1000000" }).pesan, /per akun/i);
});

test("cekDiskon menerima bilangan bulat 0 sampai 100 saja", () => {
  assert.equal(cekDiskon("15").nilai, 15);
  assert.equal(cekDiskon("0").nilai, 0);
  for (const s of ["101", "-1", "15.5", "", "abc"]) assert.equal(cekDiskon(s).ok, false, s);
});

test("cekEmail merapikan huruf besar dan menolak format salah", () => {
  assert.equal(cekEmail("  Budi@Gmail.COM ").nilai, "budi@gmail.com");
  for (const s of ["", "budi", "budi@", "@x.com", "a b@x.com", "a@b", "a@@b.com"]) assert.equal(cekEmail(s).ok, false, s);
});

test("promo: maksimal perangkat, kosong berarti tanpa batas, tidak valid ditolak", () => {
  assert.equal(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerangkat: "5" }).data.maks_perangkat, 5);
  assert.equal(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerangkat: "" }).data.maks_perangkat, 0);
  for (const s of ["-1", "1.5", "abc", "100001"]) assert.match(cekPromo({ kode: "ABC", jenis: "persen", nilai: "10", maksPerangkat: s }).pesan, /perangkat/i, s);
});
