import test from "node:test";
import assert from "node:assert/strict";
import { createMcpApi, createRunSql } from "../js/api-mcp.js";
import { ApiError } from "../js/errors.js";

function api(rows = []) {
  const sql = [];
  const runSql = async (q) => {
    sql.push(q);
    return typeof rows === "function" ? rows(q) : rows;
  };
  return { a: createMcpApi({ runSql }), sql };
}

test("mode mcp dan selalu dianggap sudah masuk", () => {
  const { a } = api();
  assert.equal(a.mode, "mcp");
  assert.equal(a.isLoggedIn(), true);
});

test("select menjalankan SQL hasil sqlSelect dan mengembalikan baris", async () => {
  const { a, sql } = api([{ id: 1 }]);
  const rows = await a.select("orders", { filter: { app: "ALSTORE" }, limit: 10 });
  assert.deepEqual(rows, [{ id: 1 }]);
  assert.equal(sql[0], "select * from public.orders where app = 'ALSTORE' limit 10");
});

test("select tanpa limit tetap dibatasi 5000 baris", async () => {
  const { a, sql } = api([]);
  await a.select("orders", {});
  assert.match(sql[0], /limit 5000$/);
});

test("insert, update, remove menjalankan SQL yang sesuai", async () => {
  const { a, sql } = api([]);
  await a.insert("promos", { kode: "X" });
  await a.update("promos", { kode: "X" }, { nilai: 5 });
  await a.remove("promos", { kode: "X" });
  assert.deepEqual(sql, [
    "insert into public.promos (kode) values ('X')",
    "update public.promos set nilai = 5 where kode = 'X'",
    "delete from public.promos where kode = 'X'",
  ]);
});

test("rpc simpan_harga_member dijalankan sebagai upsert lalu hapus, berurutan", async () => {
  const { a, sql } = api([]);
  await a.rpc("simpan_harga_member", { p_harga: { "A|x": 1000 } });
  assert.equal(sql.length, 2);
  assert.match(sql[0], /^insert into public\.member_prices/);
  assert.match(sql[1], /^delete from public\.member_prices where kunci not in/);
});

test("rpc simpan_hadiah dijalankan lewat sqlSimpanHadiah", async () => {
  const { a, sql } = api([]);
  await a.rpc("simpan_hadiah", { p_hadiah: { bulan: { 1: "Rp 1" } } });
  assert.match(sql[0], /^insert into public\.prizes/);
});

test("rpc tak dikenal ditolak tanpa menjalankan SQL", async () => {
  const { a, sql } = api([]);
  await assert.rejects(a.rpc("hapus_semua", {}));
  assert.equal(sql.length, 0);
});

test("rpc berhenti di pernyataan pertama yang gagal", async () => {
  let n = 0;
  const { a, sql } = api(() => {
    n++;
    throw new ApiError(500, "gagal");
  });
  await assert.rejects(a.rpc("simpan_harga_member", { p_harga: { "A|x": 1000 } }), /gagal/);
  assert.equal(sql.length, 1);
  assert.equal(n, 1);
});

test("drip tidak tersedia di mode konektor dan tidak menjalankan SQL", async () => {
  const { a, sql } = api([]);
  await assert.rejects(a.drip("balance"), (e) => e instanceof ApiError && e.status === 501 && /Drip/.test(e.message));
  assert.equal(sql.length, 0);
});

test("galat dari runSql diteruskan apa adanya", async () => {
  const { a } = api(() => {
    throw new ApiError(500, "ERROR: boom");
  });
  await assert.rejects(a.select("orders", {}), /boom/);
});

test("login dan logout tidak melakukan apa-apa di mode konektor", async () => {
  const { a } = api();
  await a.login("a", "b");
  a.logout();
  assert.equal(a.isLoggedIn(), true);
});

const jawabanSql = (rows) => ({ payload: { result: `ket <untrusted-data-1>\n${JSON.stringify(rows)}\n</untrusted-data-1> ket` } });

test("createRunSql memanggil execute_sql di konektor Supabase tanpa cache dan membaca hasilnya", async () => {
  const panggilan = [];
  const mcp = { callTool: async (...a) => { panggilan.push(a); return jawabanSql([{ a: 1 }]); } };
  const rows = await createRunSql(mcp, "PROYEK")("select 1");
  assert.deepEqual(rows, [{ a: 1 }]);
  assert.deepEqual(panggilan[0], ["Supabase", "execute_sql", { project_id: "PROYEK", query: "select 1" }, { cache: false }]);
});

test("createRunSql membaca teks blok pertama bila payload tidak ada", async () => {
  const mcp = { callTool: async () => ({ content: [{ type: "text", text: `<untrusted-data-9>[{"b":2}]</untrusted-data-9>` }] }) };
  assert.deepEqual(await createRunSql(mcp, "P")("select 1"), [{ b: 2 }]);
});

test("createRunSql mengubah penolakan izin menjadi ApiError 403 yang menyebut izin", async () => {
  const mcp = { callTool: async () => { throw { code: "approval_required", message: "perlu izin" }; } };
  await assert.rejects(createRunSql(mcp, "P")("select 1"), (e) => e instanceof ApiError && e.status === 403 && /izin/i.test(e.message));
});

test("createRunSql meneruskan galat tool sebagai ApiError berisi pesannya", async () => {
  const mcp = { callTool: async () => { throw { code: "tool_error", message: "relation tidak ada" }; } };
  await assert.rejects(createRunSql(mcp, "P")("select 1"), (e) => e instanceof ApiError && /relation tidak ada/.test(e.message));
});
