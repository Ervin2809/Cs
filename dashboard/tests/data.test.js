import test from "node:test";
import assert from "node:assert/strict";
import { filterApp, buatStore } from "../js/data.js";
import { ApiError } from "../js/errors.js";

test("filterApp SEMUA mengembalikan semua baris", () => {
  const rows = [{ app: "ALSTORE" }, { app: "ALXITTER" }];
  assert.equal(filterApp(rows, "SEMUA").length, 2);
});

test("filterApp memilih baris dari satu web saja", () => {
  const rows = [{ app: "ALSTORE" }, { app: "ALXITTER" }, { app: "ALSTORE" }];
  assert.equal(filterApp(rows, "ALSTORE").length, 2);
  assert.equal(filterApp(rows, "ALXITTER").length, 1);
});

function apiPalsu({ gagalPertama = false } = {}) {
  const panggilan = [];
  let sudahGagal = false;
  return {
    panggilan,
    api: {
      mode: "rest",
      select: async (tabel, opts) => {
        panggilan.push(tabel);
        if (gagalPertama && !sudahGagal) { sudahGagal = true; throw new ApiError(500, "boom"); }
        if (tabel === "orders") return [{ id: 1, sku: "A", total: 5000, jumlah: 1, status: "lunas", app: "ALSTORE", created_at: "2026-12-20T00:00:00Z" }];
        if (tabel === "product_packages") return [{ sku: "A", harga: 6500 }];
        return [];
      },
      drip: async () => ({ products: [{ items: [{ sku: "A", cost: 3000 }] }] }),
    },
  };
}

test("store mengambil data sekali lalu memakai cache", async () => {
  const { api, panggilan } = apiPalsu();
  const s = buatStore(api);
  await s.ambil();
  const n = panggilan.length;
  await s.ambil();
  assert.equal(panggilan.length, n);
});

test("store segarkan mengambil ulang dari server", async () => {
  const { api, panggilan } = apiPalsu();
  const s = buatStore(api);
  await s.ambil();
  const n = panggilan.length;
  await s.segarkan();
  assert.ok(panggilan.length > n);
});

test("store tidak menyimpan kegagalan sebagai cache", async () => {
  const { api } = apiPalsu({ gagalPertama: true });
  const s = buatStore(api);
  await assert.rejects(s.ambil(), /boom/);
  const d = await s.ambil();
  assert.equal(d.orders.length, 1);
});

test("store menambahkan modal dan untung ke order lunas", async () => {
  const { api } = apiPalsu();
  const d = await buatStore(api).ambil();
  assert.equal(d.orders[0].modal, 3000);
  assert.equal(d.orders[0].untung, 2000);
  assert.equal(d.modal.sumber, "drip");
});

test("store tidak meminta kolom keys, token, qris_image, atau hp", async () => {
  const kolom = [];
  const api = { mode: "rest", select: async (t, o) => { kolom.push(o?.select || "*"); return []; }, drip: async () => ({ products: [] }) };
  await buatStore(api).ambil();
  const semua = kolom.join(",");
  assert.equal(/\bkeys\b|\btoken\b|qris_image|\bhp\b|\*/.test(semua.replace("product_packages", "")), false);
});

test("store setMarkup menghitung ulang modal perkiraan di mode konektor", async () => {
  const api = { mode: "mcp", select: async (t) => (t === "product_packages" ? [{ sku: "A", harga: 13000 }] : t === "orders" ? [{ sku: "A", total: 13000, jumlah: 1, status: "lunas", app: "ALSTORE", created_at: "2026-12-20T00:00:00Z" }] : []), drip: async () => { throw new Error("tidak boleh"); } };
  const s = buatStore(api);
  assert.equal((await s.ambil()).orders[0].modal, 10000);
  await s.setMarkup(50);
  assert.equal((await s.ambil()).orders[0].modal, 8667);
});
