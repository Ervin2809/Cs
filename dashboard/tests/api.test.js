import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../js/api.js";
import { ApiError } from "../js/errors.js";

const URL_DB = "https://x.supabase.co";
const WORKER = "https://worker.example";

function resp(status, body) {
  const teks = typeof body === "string" ? body : JSON.stringify(body ?? null);
  return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(teks), text: async () => teks, headers: { get: () => null } };
}

function palsu(...jawaban) {
  const panggilan = [];
  const fetchFn = async (url, init = {}) => {
    panggilan.push({ url: String(url), init });
    const j = jawaban.shift();
    if (j instanceof Error) throw j;
    if (!j) throw new Error("tidak ada jawaban palsu tersisa untuk " + url);
    return j;
  };
  return { fetchFn, panggilan };
}

const buat = (f, extra = {}) => createApi({ url: URL_DB, key: "pub", workerUrl: WORKER, fetchFn: f.fetchFn, ...extra });
const masuk = async (api, f) => {
  f.panggilan.length = 0;
  await api.login("a@b.c", "rahasia");
};

test("login admin menyimpan sesi dan isLoggedIn true", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]));
  const api = buat(f);
  await api.login("a@b.c", "rahasia");
  assert.equal(api.isLoggedIn(), true);
  assert.match(f.panggilan[0].url, /\/auth\/v1\/token\?grant_type=password$/);
  assert.match(f.panggilan[1].url, /\/rest\/v1\/profiles\?select=is_admin&id=eq\.u1/);
  assert.equal(f.panggilan[1].init.headers.Authorization, "Bearer tok");
});

test("login akun non-admin ditolak dan sesi tidak disimpan", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: false }]));
  const api = buat(f);
  await assert.rejects(api.login("a@b.c", "x"), (e) => e instanceof ApiError && e.status === 403);
  assert.equal(api.isLoggedIn(), false);
});

test("login dengan password salah melempar ApiError berisi pesan server", async () => {
  const f = palsu(resp(400, { error_description: "Invalid login credentials" }));
  const api = buat(f);
  await assert.rejects(api.login("a@b.c", "salah"), (e) => e instanceof ApiError && /Invalid login credentials/.test(e.message));
  assert.equal(api.isLoggedIn(), false);
});

test("select memakai header apikey dan Bearer serta filter dan urutan", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(200, [{ id: 1 }]));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  const rows = await api.select("orders", { filter: { app: "ALSTORE" }, order: "created_at.desc" });
  assert.deepEqual(rows, [{ id: 1 }]);
  const { url, init } = f.panggilan[0];
  assert.match(url, /\/rest\/v1\/orders\?select=\*&app=eq\.ALSTORE&order=created_at\.desc$/);
  assert.equal(init.headers.apikey, "pub");
  assert.equal(init.headers.Authorization, "Bearer tok");
  assert.equal(init.headers["Range-Unit"], "items");
  assert.equal(init.headers.Range, "0-999");
});

test("select mengambil halaman berikutnya bila halaman penuh 1000 baris", async () => {
  const penuh = Array.from({ length: 1000 }, (_, i) => ({ i }));
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(200, penuh), resp(200, [{ i: 1000 }]));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  const rows = await api.select("orders", {});
  assert.equal(rows.length, 1001);
  assert.equal(f.panggilan[1].init.headers.Range, "1000-1999");
});

test("select dengan limit hanya satu permintaan", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(200, [{ a: 1 }]));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await api.select("orders", { limit: 50 });
  assert.equal(f.panggilan.length, 1);
  assert.equal(f.panggilan[0].init.headers.Range, "0-49");
});

test("nilai filter di-encode supaya tidak menyisipkan parameter", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(200, []));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await api.select("promos", { filter: { kode: "A&B" } });
  assert.match(f.panggilan[0].url, /kode=eq\.A%26B/);
});

test("respons 401 menghapus sesi, memanggil onExpired, dan melempar ApiError", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(401, { message: "JWT expired" }));
  const api = buat(f);
  let kedaluwarsa = 0;
  api.onExpired(() => kedaluwarsa++);
  await masuk(api, f);
  await assert.rejects(api.select("orders", {}), (e) => e instanceof ApiError && e.status === 401);
  assert.equal(api.isLoggedIn(), false);
  assert.equal(kedaluwarsa, 1);
});

test("respons 403 pada satu penulisan tidak mengeluarkan admin dari sesi", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(403, { message: "ditolak" }));
  const api = buat(f);
  await masuk(api, f);
  await assert.rejects(api.insert("promos", { kode: "X" }), (e) => e instanceof ApiError && e.status === 403);
  assert.equal(api.isLoggedIn(), true);
});

test("select tanpa login melempar 401 dan memanggil onExpired", async () => {
  const f = palsu();
  const api = buat(f);
  let n = 0;
  api.onExpired(() => n++);
  await assert.rejects(api.select("orders", {}), (e) => e.status === 401);
  assert.equal(n, 1);
  assert.equal(f.panggilan.length, 0);
});

test("update dan remove tanpa kondisi ditolak sebelum mengirim permintaan", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await assert.rejects(api.update("promos", {}, { nilai: 1 }));
  await assert.rejects(api.remove("promos", {}));
  assert.equal(f.panggilan.length, 0);
});

test("insert mengirim POST berisi JSON dan Prefer return=minimal", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(201, ""));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await api.insert("promos", { kode: "HEMAT" });
  const { url, init } = f.panggilan[0];
  assert.match(url, /\/rest\/v1\/promos$/);
  assert.equal(init.method, "POST");
  assert.equal(init.body, JSON.stringify({ kode: "HEMAT" }));
  assert.equal(init.headers.Prefer, "return=minimal");
});

test("remove mengirim DELETE dengan filter", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(204, ""));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await api.remove("promos", { kode: "ABC" });
  assert.equal(f.panggilan[0].init.method, "DELETE");
  assert.match(f.panggilan[0].url, /\/rest\/v1\/promos\?kode=eq\.ABC$/);
});

test("rpc mengirim POST ke /rest/v1/rpc/<nama> dengan argumen", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(204, ""));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await api.rpc("simpan_harga_member", { p_harga: { "A|x": 1000 } });
  assert.match(f.panggilan[0].url, /\/rest\/v1\/rpc\/simpan_harga_member$/);
  assert.equal(f.panggilan[0].init.body, JSON.stringify({ p_harga: { "A|x": 1000 } }));
});

test("drip balance memanggil worker dengan Bearer dan mengembalikan JSON", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), resp(200, { usd: "12.50", idr: 212500, rate: 17000 }));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  const r = await api.drip("balance");
  assert.equal(r.idr, 212500);
  assert.equal(f.panggilan[0].url, WORKER + "/admin/balance");
  assert.equal(f.panggilan[0].init.method, "POST");
  assert.equal(f.panggilan[0].init.headers.Authorization, "Bearer tok");
});

test("drip menolak path di luar catalog, balance, save", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]));
  const api = buat(f);
  await masuk(api, f);
  f.panggilan.length = 0;
  await assert.rejects(api.drip("../health"));
  assert.equal(f.panggilan.length, 0);
});

test("drip gagal jaringan melempar ApiError status 0 yang menyebut Drip", async () => {
  const f = palsu(resp(200, { access_token: "tok", user: { id: "u1" } }), resp(200, [{ is_admin: true }]), new TypeError("Failed to fetch"));
  const api = buat(f);
  await masuk(api, f);
  await assert.rejects(api.drip("catalog"), (e) => e instanceof ApiError && e.status === 0 && /Drip/.test(e.message));
  assert.equal(api.isLoggedIn(), true);
});

test("mode api REST bernama rest", () => {
  assert.equal(buat(palsu()).mode, "rest");
});
