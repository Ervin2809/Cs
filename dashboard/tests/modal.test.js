import test from "node:test";
import assert from "node:assert/strict";
import { muatModal, muatSaldoDrip } from "../js/modal.js";
import { ApiError } from "../js/errors.js";

const katalog = { products: [{ title: "P", items: [{ sku: "A", cost: 3000, price: 5000 }, { sku: "B", cost: 4000, price: 6000 }] }] };

test("mode REST memakai modal asli dari katalog Drip", async () => {
  const api = { mode: "rest", drip: async () => katalog, select: async () => [] };
  const r = await muatModal(api, {});
  assert.deepEqual(r.map, { A: 3000, B: 4000 });
  assert.equal(r.sumber, "drip");
});

test("katalog Drip kosong memberi peta kosong dengan sumber drip", async () => {
  const api = { mode: "rest", drip: async () => ({ products: [] }), select: async () => [] };
  const r = await muatModal(api, {});
  assert.deepEqual(r.map, {});
  assert.equal(r.sumber, "drip");
});

test("worker Drip gagal jatuh ke perkiraan dari harga jual dengan peringatan", async () => {
  const api = {
    mode: "rest",
    drip: async () => { throw new ApiError(0, "Tidak bisa menghubungi server Drip."); },
    select: async () => [{ sku: "A", harga: 13000 }],
  };
  const r = await muatModal(api, { markup: 30 });
  assert.equal(r.sumber, "perkiraan");
  assert.equal(r.map.A, 10000);
  assert.match(r.peringatan, /Drip/);
});

test("mode konektor langsung memakai perkiraan tanpa memanggil drip", async () => {
  let dipanggil = false;
  const api = { mode: "mcp", drip: async () => { dipanggil = true; }, select: async () => [{ sku: "A", harga: 6500 }] };
  const r = await muatModal(api, { markup: 30 });
  assert.equal(dipanggil, false);
  assert.equal(r.sumber, "perkiraan");
  assert.equal(r.map.A, 5000);
});

test("perkiraan melewati paket tanpa sku atau tanpa harga", async () => {
  const api = { mode: "mcp", drip: async () => {}, select: async () => [{ sku: null, harga: 5000 }, { sku: "C", harga: 0 }, { sku: "D", harga: 2600 }] };
  const r = await muatModal(api, { markup: 30 });
  assert.deepEqual(r.map, { D: 2000 });
});

test("perkiraan memakai markup yang diberikan", async () => {
  const api = { mode: "mcp", drip: async () => {}, select: async () => [{ sku: "A", harga: 15000 }] };
  assert.equal((await muatModal(api, { markup: 50 })).map.A, 10000);
});

test("muatSaldoDrip mengembalikan saldo dari worker", async () => {
  const api = { mode: "rest", drip: async () => ({ usd: "12.50", idr: 212500, rate: 17000 }) };
  assert.deepEqual(await muatSaldoDrip(api), { usd: 12.5, idr: 212500 });
});

test("muatSaldoDrip mengembalikan null di mode konektor tanpa memanggil drip", async () => {
  let dipanggil = false;
  const api = { mode: "mcp", drip: async () => { dipanggil = true; } };
  assert.equal(await muatSaldoDrip(api), null);
  assert.equal(dipanggil, false);
});

test("muatSaldoDrip mengembalikan null bila worker gagal", async () => {
  const api = { mode: "rest", drip: async () => { throw new ApiError(0, "x"); } };
  assert.equal(await muatSaldoDrip(api), null);
});

import { simpanOverride } from "../js/modal.js";

function apiCatat(mode) {
  const c = [];
  return { c, api: { mode, drip: async (...a) => { c.push(["drip", ...a]); }, remove: async (...a) => { c.push(["remove", ...a]); }, insert: async (...a) => { c.push(["insert", ...a]); } } };
}

test("simpanOverride mode REST mengirim lewat worker /admin/save", async () => {
  const { c, api } = apiCatat("rest");
  await simpanOverride(api, { key: "SKU-1", price: 7000, hidden: false });
  assert.deepEqual(c, [["drip", "save", { items: [{ key: "SKU-1", price: 7000, hidden: false }] }]]);
});

test("simpanOverride mode konektor menghapus lalu menulis ke drip_overrides", async () => {
  const { c, api } = apiCatat("mcp");
  await simpanOverride(api, { key: "SKU-1", price: 7000, hidden: true });
  assert.deepEqual(c[0], ["remove", "drip_overrides", { key: "SKU-1" }]);
  assert.equal(c[1][0], "insert");
  assert.equal(c[1][1], "drip_overrides");
  assert.deepEqual({ ...c[1][2], updated_at: undefined }, { key: "SKU-1", price: 7000, hidden: true, updated_at: undefined });
});

test("simpanOverride mode konektor tanpa harga dan tidak disembunyikan cukup menghapus baris", async () => {
  const { c, api } = apiCatat("mcp");
  await simpanOverride(api, { key: "SKU-1", price: null, hidden: false });
  assert.deepEqual(c, [["remove", "drip_overrides", { key: "SKU-1" }]]);
});

test("simpanOverride menolak harga di luar 1 sampai 100000000 dan kunci aneh", async () => {
  const { c, api } = apiCatat("rest");
  await assert.rejects(simpanOverride(api, { key: "SKU-1", price: 0, hidden: false }));
  await assert.rejects(simpanOverride(api, { key: "SKU-1", price: 100000001, hidden: false }));
  await assert.rejects(simpanOverride(api, { key: "bad/key", price: 5000, hidden: false }));
  assert.equal(c.length, 0);
});
