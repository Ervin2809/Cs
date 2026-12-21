import test from "node:test";
import assert from "node:assert/strict";
import { sqlSelect, sqlInsert, sqlUpdate, sqlDelete, sqlSimpanHargaMember, sqlSimpanHadiah, parseSqlResult } from "../js/sql.js";
import { ApiError } from "../js/errors.js";

test("sqlSelect menyusun filter, urutan, dan limit", () => {
  assert.equal(
    sqlSelect("orders", { filter: { app: "ALSTORE" }, order: "created_at.desc", limit: 5 }),
    "select * from public.orders where app = 'ALSTORE' order by created_at desc limit 5",
  );
});

test("sqlSelect memilih kolom yang diminta", () => {
  assert.equal(sqlSelect("orders", { select: "id, total" }), "select id, total from public.orders");
});

test("sqlSelect melipat tanda petik tunggal pada nilai", () => {
  assert.match(sqlSelect("promos", { filter: { kode: "O'Brien" } }), /kode = 'O''Brien'/);
});

test("sqlSelect memakai in untuk array dan is null untuk null", () => {
  assert.match(sqlSelect("orders", { filter: { status: ["lunas", "diproses"] } }), /status in \('lunas', 'diproses'\)/);
  assert.match(sqlSelect("orders", { filter: { paid_at: null } }), /paid_at is null/);
});

test("sqlSelect menolak nama tabel di luar daftar izin", () => {
  assert.throws(() => sqlSelect("orders; drop table orders", {}));
  assert.throws(() => sqlSelect("kunci_internal", {}));
  assert.throws(() => sqlSelect("telegram_states", {}));
});

test("sqlSelect menolak nama kolom berbahaya", () => {
  assert.throws(() => sqlSelect("orders", { filter: { "app = 1 or 1": "x" } }));
  assert.throws(() => sqlSelect("orders", { select: "id; drop table orders" }));
  assert.throws(() => sqlSelect("orders", { order: "created_at.sideways" }));
});

test("sqlSelect menolak limit yang bukan bilangan bulat positif", () => {
  assert.throws(() => sqlSelect("orders", { limit: -1 }));
  assert.throws(() => sqlSelect("orders", { limit: "5; select 1" }));
});

test("sqlInsert menyusun kolom dan nilai dengan tipe yang benar", () => {
  assert.equal(
    sqlInsert("promos", { kode: "X", nilai: 10, sampai: null, aktif: true }),
    "insert into public.promos (kode, nilai, sampai, aktif) values ('X', 10, null, true)",
  );
});

test("sqlInsert menolak angka tak hingga atau NaN", () => {
  assert.throws(() => sqlInsert("promos", { nilai: NaN }));
  assert.throws(() => sqlInsert("promos", { nilai: Infinity }));
});

test("sqlInsert menulis objek sebagai jsonb", () => {
  assert.match(sqlInsert("promos", { payload: { a: 1 } }), /'\{"a":1\}'::jsonb/);
});

test("sqlUpdate menyusun set dan where", () => {
  assert.equal(
    sqlUpdate("product_packages", { id: "u" }, { harga: 5000 }),
    "update public.product_packages set harga = 5000 where id = 'u'",
  );
});

test("sqlUpdate dan sqlDelete menolak kondisi kosong", () => {
  assert.throws(() => sqlUpdate("promos", {}, { nilai: 1 }));
  assert.throws(() => sqlDelete("promos", {}));
});

test("sqlDelete menyusun where", () => {
  assert.equal(sqlDelete("promos", { kode: "X" }), "delete from public.promos where kode = 'X'");
});

test("sqlSimpanHargaMember kosong hanya menghapus semua", () => {
  assert.deepEqual(sqlSimpanHargaMember({}), ["delete from public.member_prices where true"]);
});

test("sqlSimpanHargaMember upsert dulu baru hapus yang tidak ada", () => {
  const s = sqlSimpanHargaMember({ "A|x": 1000 });
  assert.equal(s.length, 2);
  assert.match(s[0], /^insert into public\.member_prices \(kunci, harga\) values \('A\|x', 1000\) on conflict \(kunci\) do update set harga = excluded\.harga$/);
  assert.equal(s[1], "delete from public.member_prices where kunci not in ('A|x')");
});

test("sqlSimpanHargaMember menolak harga bukan bilangan bulat positif", () => {
  assert.throws(() => sqlSimpanHargaMember({ "A|x": 0 }));
  assert.throws(() => sqlSimpanHargaMember({ "A|x": 1.5 }));
});

test("sqlSimpanHadiah kosong hanya menghapus semua", () => {
  assert.deepEqual(sqlSimpanHadiah({}), ["delete from public.prizes where true"]);
});

test("sqlSimpanHadiah upsert per periode dan juara lalu hapus sisanya", () => {
  const s = sqlSimpanHadiah({ minggu: { 1: "Rp 50.000", 2: "Rp 20.000" } });
  assert.equal(s.length, 2);
  assert.match(s[0], /insert into public\.prizes \(periode, juara, hadiah\) values \('minggu', 1, 'Rp 50\.000'\), \('minggu', 2, 'Rp 20\.000'\) on conflict \(periode, juara\) do update set hadiah = excluded\.hadiah$/);
  assert.equal(s[1], "delete from public.prizes where (periode, juara) not in (('minggu', 1), ('minggu', 2))");
});

test("sqlSimpanHadiah menolak periode atau juara tidak valid", () => {
  assert.throws(() => sqlSimpanHadiah({ tahun: { 1: "x" } }));
  assert.throws(() => sqlSimpanHadiah({ minggu: { 4: "x" } }));
});

test("parseSqlResult membaca JSON di dalam blok untrusted-data", () => {
  const teks = 'Below is the result.\n\n<untrusted-data-abc-123>\n[{"a":1}]\n</untrusted-data-abc-123>\n\nUse this data.';
  assert.deepEqual(parseSqlResult(teks), [{ a: 1 }]);
});

test("parseSqlResult membaca objek dengan kunci result", () => {
  const teks = 'x <untrusted-data-1>\n[{"b":2}]\n</untrusted-data-1> y';
  assert.deepEqual(parseSqlResult({ result: teks }), [{ b: 2 }]);
});

test("parseSqlResult menerima array langsung", () => {
  assert.deepEqual(parseSqlResult([{ c: 3 }]), [{ c: 3 }]);
});

test("parseSqlResult melempar ApiError untuk pesan galat", () => {
  assert.throws(() => parseSqlResult("ERROR: 42P01: relation does not exist"), (e) => e instanceof ApiError && /42P01/.test(e.message));
});

test("tabel reseller diizinkan", () => {
  assert.match(sqlSelect("resellers", {}), /public\.resellers/);
  assert.match(sqlSelect("reseller_setting", {}), /public\.reseller_setting/);
});
