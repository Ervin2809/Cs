import test from "node:test";
import assert from "node:assert/strict";
import { tambahModal, ringkasan, seri, hitungAkun } from "../js/stats.js";

const now = new Date(2026, 11, 20, 19, 47);
const iso = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).toISOString();
const order = (o) => ({ status: "lunas", jumlah: 1, total: 0, sku: "A", app: "ALSTORE", created_at: iso(2026, 12, 20, 19, 10), ...o });

test("tambahModal menghitung modal dan untung order lunas", () => {
  const [o] = tambahModal([order({ total: 10000, jumlah: 2 })], { A: 3000 });
  assert.equal(o.modal, 6000);
  assert.equal(o.untung, 4000);
});

test("tambahModal memberi null bila sku tidak punya modal", () => {
  const [o] = tambahModal([order({ total: 10000, sku: "TAK-ADA" })], { A: 3000 });
  assert.equal(o.modal, null);
  assert.equal(o.untung, null);
});

test("tambahModal memberi null untuk order yang belum lunas", () => {
  const [o] = tambahModal([order({ status: "batal", total: 5000 })], { A: 3000 });
  assert.equal(o.modal, null);
  assert.equal(o.untung, null);
});

test("tambahModal tidak mengubah array asli", () => {
  const asli = [order({ total: 10000 })];
  tambahModal(asli, { A: 1 });
  assert.equal("modal" in asli[0], false);
});

test("ringkasan data kosong semuanya nol tanpa NaN", () => {
  const r = ringkasan([], [], [], now);
  assert.deepEqual(r, { omzet: 0, modal: 0, untung: 0, rugi: 0, orderLunas: 0, orderMenunggu: 0, orderTanpaModal: 0, topupLunas: 0, userBaru24j: 0 });
});

test("ringkasan menjumlah omzet hanya dari order lunas", () => {
  const rows = tambahModal([order({ total: 10000 }), order({ status: "menunggu", total: 5000 })], { A: 4000 });
  const r = ringkasan(rows, [], [], now);
  assert.equal(r.omzet, 10000);
  assert.equal(r.orderLunas, 1);
  assert.equal(r.orderMenunggu, 1);
  assert.equal(r.untung, 6000);
});

test("ringkasan menghitung rugi sebagai angka positif dan mengurangi untung", () => {
  const rows = tambahModal([order({ total: 2000 }), order({ total: 10000 })], { A: 3000 });
  const r = ringkasan(rows, [], [], now);
  assert.equal(r.rugi, 1000);
  assert.equal(r.untung, 6000);
});

test("ringkasan memisahkan order tanpa modal dari untung", () => {
  const rows = tambahModal([order({ total: 9000, sku: "TAK-ADA" })], { A: 1 });
  const r = ringkasan(rows, [], [], now);
  assert.equal(r.orderTanpaModal, 1);
  assert.equal(r.untung, 0);
  assert.equal(r.omzet, 9000);
});

test("ringkasan menjumlah nominal topup lunas dan user baru 24 jam", () => {
  const topups = [{ status: "lunas", nominal: 20000 }, { status: "menunggu", nominal: 99000 }];
  const users = [{ created_at: iso(2026, 12, 20, 10) }, { created_at: iso(2026, 12, 18, 10) }];
  const r = ringkasan([], topups, users, now);
  assert.equal(r.topupLunas, 20000);
  assert.equal(r.userBaru24j, 1);
});

test("seri jam punya panjang sesuai dan bucket terakhir adalah jam sekarang", () => {
  const rows = tambahModal([order({ total: 7000 })], { A: 1000 });
  const s = seri(rows, "untung", { jam: 12 }, now);
  assert.equal(s.length, 12);
  assert.equal(s[11].nilai, 6000);
  assert.equal(s[10].nilai, 0);
  assert.equal(s[11].label, "19:00");
});

test("seri hari 30 punya panjang 30 dan memasukkan order hari ini ke bucket terakhir", () => {
  const rows = tambahModal([order({ total: 7000 })], { A: 1000 });
  const s = seri(rows, "total", { hari: 30 }, now);
  assert.equal(s.length, 30);
  assert.equal(s[29].nilai, 7000);
});

test("seri rugi hanya menghitung untung negatif sebagai angka positif", () => {
  const rows = tambahModal([order({ total: 1000 }), order({ total: 9000 })], { A: 3000 });
  const s = seri(rows, "rugi", { jam: 3 }, now);
  assert.equal(s[2].nilai, 2000);
});

test("seri total mengabaikan order yang tidak lunas", () => {
  const s = seri([order({ status: "batal", total: 8000 })], "total", { hari: 7 }, now);
  assert.equal(s.reduce((a, b) => a + b.nilai, 0), 0);
});

test("seri null menghitung jumlah baris", () => {
  const s = seri([order({}), order({})], null, { hari: 7 }, now);
  assert.equal(s[6].nilai, 2);
});

test("seri mengabaikan baris di luar rentang", () => {
  const lama = order({ total: 5000, created_at: iso(2026, 11, 1) });
  const s = seri([lama], "total", { hari: 7 }, now);
  assert.equal(s.reduce((a, b) => a + b.nilai, 0), 0);
});

test("seri data kosong tidak menghasilkan NaN", () => {
  const s = seri([], "untung", { hari: 7 }, now);
  assert.ok(s.every((x) => x.nilai === 0));
});

test("hitungAkun data kosong semuanya nol", () => {
  const a = hitungAkun([], [], []);
  const nol = { terdaftar: 0, aktif: 0, bersaldo: 0, totalSaldo: 0 };
  assert.deepEqual(a, { ALSTORE: nol, ALXITTER: nol, gabungan: { orangUnik: 0, diDuaWeb: 0, hanyaAlstore: 0, hanyaAlxitter: 0 } });
});

test("hitungAkun membedakan akun aktif per web dan gabungan orang", () => {
  const profiles = [
    { id: "u1", alstore_user_id: "A1", alxitter_user_id: "X1", saldo_alstore: 5000, saldo_alxitter: 0 },
    { id: "u2", alstore_user_id: "A2", alxitter_user_id: "X2", saldo_alstore: 0, saldo_alxitter: 3000 },
  ];
  const orders = [
    { user_id: "u1", app: "ALSTORE", status: "lunas" },
    { user_id: "u2", app: "ALSTORE", status: "lunas" },
    { user_id: "u2", app: "ALXITTER", status: "lunas" },
  ];
  const a = hitungAkun(profiles, orders, []);
  assert.equal(a.ALSTORE.aktif, 2);
  assert.equal(a.ALXITTER.aktif, 1);
  assert.equal(a.ALSTORE.terdaftar, 2);
  assert.equal(a.ALSTORE.bersaldo, 1);
  assert.equal(a.ALSTORE.totalSaldo, 5000);
  assert.equal(a.ALXITTER.totalSaldo, 3000);
  assert.deepEqual(a.gabungan, { orangUnik: 2, diDuaWeb: 1, hanyaAlstore: 1, hanyaAlxitter: 0 });
});

test("hitungAkun tidak menganggap order batal sebagai akun aktif", () => {
  const profiles = [{ id: "u1", alstore_user_id: "A1", alxitter_user_id: "X1", saldo_alstore: 0, saldo_alxitter: 0 }];
  const a = hitungAkun(profiles, [{ user_id: "u1", app: "ALSTORE", status: "batal" }], []);
  assert.equal(a.ALSTORE.aktif, 0);
});

test("hitungAkun menghitung topup sebagai aktivitas", () => {
  const profiles = [{ id: "u1", alstore_user_id: "A1", alxitter_user_id: "X1", saldo_alstore: 0, saldo_alxitter: 0 }];
  const a = hitungAkun(profiles, [], [{ user_id: "u1", app: "ALXITTER", status: "lunas" }]);
  assert.equal(a.ALXITTER.aktif, 1);
  assert.equal(a.gabungan.hanyaAlxitter, 1);
});

test("hitungAkun profil tanpa ID web tidak dihitung terdaftar di web itu", () => {
  const profiles = [{ id: "u1", alstore_user_id: "A1", alxitter_user_id: null, saldo_alstore: 0, saldo_alxitter: 0 }];
  const a = hitungAkun(profiles, [], []);
  assert.equal(a.ALSTORE.terdaftar, 1);
  assert.equal(a.ALXITTER.terdaftar, 0);
  assert.equal(a.gabungan.orangUnik, 1);
});
