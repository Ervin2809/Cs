import test from "node:test";
import assert from "node:assert/strict";
import { parseHash, HALAMAN } from "../js/router.js";

test("hash kosong membuka dashboard untuk semua app", () => {
  assert.deepEqual(parseHash(""), { page: "dashboard", app: "SEMUA" });
});

test("hash polos #order membuka halaman order", () => {
  assert.deepEqual(parseHash("#order"), { page: "order", app: "SEMUA" });
});

test("hash dengan app dibaca sebagai filter app", () => {
  assert.deepEqual(parseHash("#/order?app=ALSTORE"), { page: "order", app: "ALSTORE" });
});

test("nama app huruf kecil dinormalkan", () => {
  assert.equal(parseHash("#/order?app=alxitter").app, "ALXITTER");
});

test("app tidak dikenal jatuh ke SEMUA", () => {
  assert.equal(parseHash("#/order?app=lain").app, "SEMUA");
});

test("halaman tidak dikenal jatuh ke dashboard", () => {
  assert.equal(parseHash("#/tidak-ada").page, "dashboard");
});

test("semua halaman yang didaftarkan bisa dibuka lewat hash polos", () => {
  for (const h of HALAMAN) assert.equal(parseHash("#" + h).page, h);
});

test("HALAMAN tidak memakai nama hash yang dicadangkan claude.ai", () => {
  const dicadangkan = ["settings", "sidebar", "customize", "upgrade", "downloads"];
  for (const h of HALAMAN) {
    assert.equal(dicadangkan.includes(h), false);
    assert.equal(h.startsWith("comment-"), false);
  }
});
