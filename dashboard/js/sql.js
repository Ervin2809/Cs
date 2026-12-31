import { ApiError } from "./errors.js";

// Hanya tabel yang dipakai dashboard. kunci_internal, user_keys, telegram_* sengaja tidak ada.
const TABEL_IZIN = new Set([
  "orders", "topups", "profiles", "products", "product_packages", "member_prices",
  "promos", "redeem_codes", "prizes", "wallet_transfers", "drip_saldo_log", "drip_overrides", "drip_product_cache", "resellers", "reseller_setting",
]);
const PERIODE = ["minggu", "bulan", "semua"];

function ident(nama) {
  if (typeof nama !== "string" || !/^[a-z_][a-z0-9_]*$/.test(nama)) throw new Error("Nama kolom tidak valid: " + nama);
  return nama;
}

function tabel(nama) {
  if (!TABEL_IZIN.has(nama)) throw new Error("Tabel tidak diizinkan: " + nama);
  return "public." + nama;
}

function lit(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("Angka tidak valid");
    return String(v);
  }
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''").replace(/\0/g, "")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''").replace(/\0/g, "")}'`;
}

function where(filter) {
  const kondisi = Object.entries(filter || {}).map(([k, v]) => {
    const kolom = ident(k);
    if (v === null) return `${kolom} is null`;
    if (Array.isArray(v)) return v.length ? `${kolom} in (${v.map(lit).join(", ")})` : "false";
    return `${kolom} = ${lit(v)}`;
  });
  return kondisi.join(" and ");
}

function wajibKondisi(match) {
  const w = where(match);
  if (!w) throw new Error("Kondisi tidak boleh kosong");
  return w;
}

export function sqlSelect(nama, { select, filter, order, limit } = {}) {
  const kolom = select ? select.split(",").map((s) => ident(s.trim())).join(", ") : "*";
  let q = `select ${kolom} from ${tabel(nama)}`;
  const w = where(filter);
  if (w) q += ` where ${w}`;
  if (order) {
    q += " order by " + order.split(",").map((o) => {
      const [kol, arah] = o.trim().split(".");
      if (arah !== undefined && arah !== "asc" && arah !== "desc") throw new Error("Arah urutan tidak valid");
      return arah ? `${ident(kol)} ${arah}` : ident(kol);
    }).join(", ");
  }
  if (limit !== undefined) {
    if (!Number.isInteger(limit) || limit <= 0) throw new Error("Limit tidak valid");
    q += ` limit ${limit}`;
  }
  return q;
}

export function sqlInsert(nama, row) {
  const kunci = Object.keys(row || {});
  if (!kunci.length) throw new Error("Data kosong");
  return `insert into ${tabel(nama)} (${kunci.map(ident).join(", ")}) values (${kunci.map((k) => lit(row[k])).join(", ")})`;
}

export function sqlUpdate(nama, match, patch) {
  const kunci = Object.keys(patch || {});
  if (!kunci.length) throw new Error("Data kosong");
  const set = kunci.map((k) => `${ident(k)} = ${lit(patch[k])}`).join(", ");
  return `update ${tabel(nama)} set ${set} where ${wajibKondisi(match)}`;
}

export function sqlDelete(nama, match) {
  return `delete from ${tabel(nama)} where ${wajibKondisi(match)}`;
}

// Setara RPC simpan_harga_member, tapi upsert dulu lalu hapus sisanya supaya gagal di tengah tidak menghilangkan data.
export function sqlSimpanHargaMember(harga) {
  const entri = Object.entries(harga || {});
  if (!entri.length) return ["delete from public.member_prices where true"];
  for (const [k, v] of entri) {
    if (!k || !Number.isInteger(v) || v <= 0) throw new Error("Harga member tidak valid: " + k);
  }
  return [
    `insert into public.member_prices (kunci, harga) values ${entri.map(([k, v]) => `(${lit(k)}, ${v})`).join(", ")} on conflict (kunci) do update set harga = excluded.harga`,
    `delete from public.member_prices where kunci not in (${entri.map(([k]) => lit(k)).join(", ")})`,
  ];
}

// Setara RPC simpan_hadiah (jsonb {periode: {juara: hadiah}}).
export function sqlSimpanHadiah(hadiah) {
  const baris = [];
  for (const [periode, juaraMap] of Object.entries(hadiah || {})) {
    if (!PERIODE.includes(periode)) throw new Error("Periode tidak valid: " + periode);
    for (const [juara, teks] of Object.entries(juaraMap || {})) {
      const n = Number(juara);
      if (!Number.isInteger(n) || n < 1 || n > 3) throw new Error("Juara harus 1 sampai 3");
      baris.push([periode, n, String(teks)]);
    }
  }
  if (!baris.length) return ["delete from public.prizes where true"];
  return [
    `insert into public.prizes (periode, juara, hadiah) values ${baris.map(([p, j, t]) => `(${lit(p)}, ${j}, ${lit(t)})`).join(", ")} on conflict (periode, juara) do update set hadiah = excluded.hadiah`,
    `delete from public.prizes where (periode, juara) not in (${baris.map(([p, j]) => `(${lit(p)}, ${j})`).join(", ")})`,
  ];
}

export function parseSqlResult(input) {
  if (Array.isArray(input)) return input;
  if (input && typeof input === "object") {
    if ("result" in input) return parseSqlResult(input.result);
    throw new ApiError(500, input.error?.message || input.message || "Jawaban SQL tidak dikenal.");
  }
  const teks = String(input ?? "");
  const m = teks.match(/<untrusted-data-[^>]*>\s*([\s\S]*?)\s*<\/untrusted-data-[^>]*>/);
  const isi = m ? m[1] : teks.trim();
  try {
    const j = JSON.parse(isi);
    return Array.isArray(j) ? j : j == null ? [] : [j];
  } catch {
    throw new ApiError(500, teks.slice(0, 300) || "Jawaban SQL kosong.");
  }
}


// Konfirmasi hanya order gagal karena saldo Drip admin kurang.
export function sqlKonfirmasiPesananManual(id, catatan = "") {
  if (typeof id !== "string" || !id.trim()) throw new Error("ID order tidak valid.");
  const note = String(catatan || "").trim().slice(0, 500);
  return `update public.orders
    set status = 'lunas',
        paid_at = coalesce(paid_at, now()),
        catatan = ${lit(note ? "Dikirim manual oleh admin: " + note : "Dikirim manual oleh admin")}
    where id = ${lit(id.trim())}
      and status = 'gagal'
      and lower(coalesce(catatan, '')) like '%saldo drip admin kurang%'
    returning id, status`;
}
