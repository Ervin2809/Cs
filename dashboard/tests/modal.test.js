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
