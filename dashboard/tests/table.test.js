import test from "node:test";
import assert from "node:assert/strict";
import { esc } from "../js/html.js";
import { renderTable } from "../js/table.js";

const kolom = [
  { key: "nama", label: "Nama" },
  { key: "total", label: "Total", format: (v) => "Rp " + v },
];

test("esc mengubah karakter HTML berbahaya", () => {
  assert.equal(esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
});

test("esc null dan undefined jadi string kosong", () => {
  assert.equal(esc(null), "");
  assert.equal(esc(undefined), "");
});

test("renderTable memuat tabel dan daftar kartu", () => {
  const h = renderTable(kolom, [{ nama: "Budi", total: 5 }]);
  assert.match(h, /<table/);
  assert.match(h, /class="kartu"/);
  assert.match(h, /Budi/);
});

test("renderTable menampilkan strip untuk nilai null", () => {
  const h = renderTable(kolom, [{ nama: null, total: 5 }]);
  assert.match(h, /<td[^>]*>-<\/td>/);
});

test("renderTable meng-escape isi sel", () => {
  const h = renderTable(kolom, [{ nama: "<script>x</script>", total: 1 }]);
  assert.equal(h.includes("<script>"), false);
  assert.match(h, /&lt;script&gt;/);
});

test("renderTable memakai format kolom dan meng-escape hasilnya", () => {
  const h = renderTable([{ key: "a", label: "A", format: () => "<i>" }], [{ a: 1 }]);
  assert.equal(h.includes("<i>"), false);
});

test("renderTable memberi kelas dari cls pada sel dan kartu", () => {
  const h = renderTable([{ key: "s", label: "S", cls: (v) => "st-" + v }], [{ s: "lunas" }]);
  assert.equal((h.match(/st-lunas/g) || []).length, 2);
});

test("renderTable tanpa baris menampilkan pesan kosong", () => {
  assert.match(renderTable(kolom, []), /Belum ada data/);
});

test("renderTable meng-escape label kolom", () => {
  const h = renderTable([{ key: "a", label: "<b>" }], [{ a: 1 }]);
  assert.equal(h.includes("<b>"), false);
});
