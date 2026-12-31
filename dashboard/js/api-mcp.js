import { ApiError } from "./errors.js";
import { sqlSelect, sqlInsert, sqlUpdate, sqlDelete, sqlSimpanHargaMember, sqlSimpanHadiah, sqlKonfirmasiPesananManual, parseSqlResult } from "./sql.js";

const BATAS_BAWAAN = 5000;

export function createRunSql(mcp, projectId) {
  return async (query) => {
    let hasil;
    try {
      hasil = await mcp.callTool("Supabase", "execute_sql", { project_id: projectId, query }, { cache: false });
    } catch (e) {
      if (e && e.code === "approval_required") {
        throw new ApiError(403, "Konektor Supabase belum diberi izin. Izinkan saat claude.ai menanyakannya, lalu coba lagi.");
      }
      throw new ApiError(500, (e && e.message) || "Konektor Supabase gagal.");
    }
    return parseSqlResult(hasil.payload !== undefined ? hasil.payload : hasil.content?.find((b) => b.type === "text")?.text);
  };
}

export function createMcpApi({ runSql }) {
  const RPC = {
    simpan_harga_member: (a) => sqlSimpanHargaMember(a?.p_harga ?? {}),
    simpan_hadiah: (a) => sqlSimpanHadiah(a?.p_hadiah ?? {}),
    konfirmasi_pesanan_manual: (a) => [sqlKonfirmasiPesananManual(a?.p_order_id, a?.p_catatan)],
  };
  return {
    mode: "mcp",
    isLoggedIn: () => true,
    onExpired() {},
    async login() {},
    logout() {},
    async select(tabel, opts = {}) {
      return runSql(sqlSelect(tabel, { ...opts, limit: opts.limit ?? BATAS_BAWAAN }));
    },
    async insert(tabel, row) { await runSql(sqlInsert(tabel, row)); },
    async update(tabel, match, patch) { await runSql(sqlUpdate(tabel, match, patch)); },
    async remove(tabel, match) { await runSql(sqlDelete(tabel, match)); },
    async rpc(nama, args) {
      const buat = RPC[nama];
      if (!buat) throw new Error("RPC tidak dikenal di mode konektor: " + nama);
      let hasil; for (const q of buat(args)) hasil = await runSql(q); if (nama === "konfirmasi_pesanan_manual" && (!Array.isArray(hasil) || !hasil.length)) throw new Error("Order tidak ditemukan atau bukan order gagal karena saldo Drip kurang."); return hasil;
    },
    async drip() {
      throw new ApiError(501, "Saldo dan modal Drip asli hanya bisa dibaca dari dashboard yang di-host (login), bukan dari artefak ini.");
    },
  };
}
