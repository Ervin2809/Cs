import test from "node:test";
import assert from "node:assert/strict";
import { rupiah, tanggal } from "../js/format.js";

test("rupiah memberi titik ribuan dan spasi setelah Rp", () => {
  assert.equal(rupiah(1234567), "Rp 1.234.567");
});

test("rupiah nol tampil Rp 0", () => {
  assert.equal(rupiah(0), "Rp 0");
});

test("rupiah null atau bukan angka tampil strip", () => {
  assert.equal(rupiah(null), "-");
  assert.equal(rupiah(undefined), "-");
  assert.equal(rupiah(NaN), "-");
});

test("rupiah miliaran tetap utuh", () => {
  assert.equal(rupiah(2500000000), "Rp 2.500.000.000");
});

test("rupiah negatif diberi tanda minus di depan", () => {
  assert.equal(rupiah(-1500), "-Rp 1.500");
});

test("rupiah angka string dari database dibaca sebagai angka", () => {
  assert.equal(rupiah("4000"), "Rp 4.000");
});

test("tanggal null tampil strip", () => {
  assert.equal(tanggal(null), "-");
});

test("tanggal memakai nama bulan Indonesia", () => {
  assert.match(tanggal("2026-12-20T11:47:00Z"), /^20 Des 2026 \d\d:\d\d$/);
});

test("tanggal tidak valid tampil strip", () => {
  assert.equal(tanggal("bukan tanggal"), "-");
});
