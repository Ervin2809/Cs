import { ApiError } from "./errors.js";
export { ApiError };

const KUNCI_TOKEN = "dash_token";
const JALUR_DRIP = ["catalog", "balance", "save"];

function storageMemori() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
}

function pilihStorage() {
  try {
    const s = globalThis.sessionStorage;
    s.setItem("_t", "1");
    s.removeItem("_t");
    return s;
  } catch {
    return storageMemori();
  }
}

function pesan(body, status) {
  const e = body && typeof body === "object" ? body : {};
  return e.error_description || e.msg || e.message || e.error?.message || (typeof e.error === "string" ? e.error : "") ||
    (typeof body === "string" && body) || `Permintaan gagal (${status})`;
}

async function baca(r) {
  const teks = await r.text();
  try { return JSON.parse(teks); } catch { return teks || null; }
}

function ident(nama) {
  if (typeof nama !== "string" || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(nama)) throw new Error("Nama tidak valid: " + nama);
  return nama;
}

function query(filter) {
  return Object.entries(filter || {}).map(([k, v]) => {
    const kolom = ident(k);
    if (v === null) return `${kolom}=is.null`;
    if (Array.isArray(v)) return `${kolom}=in.(${v.map((x) => encodeURIComponent(x)).join(",")})`;
    return `${kolom}=eq.${encodeURIComponent(v)}`;
  });
}

export function createApi({ url, key, workerUrl, fetchFn = (...a) => fetch(...a), storage }) {
  const simpan = storage || pilihStorage();
  let token = simpan.getItem(KUNCI_TOKEN) || null;
  const pendengar = [];

  function kedaluwarsa() {
    token = null;
    simpan.removeItem(KUNCI_TOKEN);
    for (const cb of pendengar) { try { cb(); } catch { /* pendengar tidak boleh merusak alur */ } }
  }

  function wajibMasuk() {
    if (!token) {
      kedaluwarsa();
      throw new ApiError(401, "Sesi habis. Masuk lagi.");
    }
  }

  async function rest(method, path, { body, headers } = {}) {
    wajibMasuk();
    const init = { method, headers: { apikey: key, Authorization: "Bearer " + token, "Content-Type": "application/json", ...headers } };
    if (body !== undefined) init.body = JSON.stringify(body);
    let r;
    try { r = await fetchFn(url + path, init); } catch { throw new ApiError(0, "Tidak bisa menghubungi Supabase. Cek koneksi internet."); }
    const data = await baca(r);
    if (r.status === 401) {
      kedaluwarsa();
      throw new ApiError(401, pesan(data, 401));
    }
    if (!r.ok) throw new ApiError(r.status, pesan(data, r.status));
    return data;
  }

  return {
    mode: "rest",
    isLoggedIn: () => !!token,
    onExpired: (cb) => { pendengar.push(cb); },

    async login(email, password) {
      let r;
      try {
        r = await fetchFn(`${url}/auth/v1/token?grant_type=password`, {
          method: "POST",
          headers: { apikey: key, "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch { throw new ApiError(0, "Tidak bisa menghubungi Supabase. Cek koneksi internet."); }
      const data = await baca(r);
      if (!r.ok) throw new ApiError(r.status, pesan(data, r.status));
      const profil = await fetchFn(`${url}/rest/v1/profiles?select=is_admin&id=eq.${encodeURIComponent(data.user.id)}`, {
        headers: { apikey: key, Authorization: "Bearer " + data.access_token },
      });
      const baris = await baca(profil);
      if (!profil.ok || !Array.isArray(baris) || baris[0]?.is_admin !== true) throw new ApiError(403, "Akun ini bukan admin.");
      token = data.access_token;
      simpan.setItem(KUNCI_TOKEN, token);
    },

    logout() {
      token = null;
      simpan.removeItem(KUNCI_TOKEN);
    },

    async select(tabel, { select = "*", filter, order, limit } = {}) {
      const bagian = [`select=${encodeURIComponent(select)}`, ...query(filter)];
      if (order) bagian.push(`order=${order}`);
      const path = `/rest/v1/${ident(tabel)}?${bagian.join("&")}`;
      const maks = limit ?? Infinity;
      const hasil = [];
      let dari = 0;
      for (;;) {
        const ukuran = Math.min(1000, maks - hasil.length);
        const rows = await rest("GET", path, { headers: { "Range-Unit": "items", Range: `${dari}-${dari + ukuran - 1}` } });
        const daftar = Array.isArray(rows) ? rows : [];
        hasil.push(...daftar);
        if (daftar.length < ukuran || hasil.length >= maks) break;
        dari += daftar.length;
      }
      return hasil;
    },

    async insert(tabel, row) {
      await rest("POST", `/rest/v1/${ident(tabel)}`, { body: row, headers: { Prefer: "return=minimal" } });
    },

    async update(tabel, match, patch) {
      const q = query(match);
      if (!q.length) throw new Error("Kondisi tidak boleh kosong");
      await rest("PATCH", `/rest/v1/${ident(tabel)}?${q.join("&")}`, { body: patch, headers: { Prefer: "return=minimal" } });
    },

    async remove(tabel, match) {
      const q = query(match);
      if (!q.length) throw new Error("Kondisi tidak boleh kosong");
      await rest("DELETE", `/rest/v1/${ident(tabel)}?${q.join("&")}`, { headers: { Prefer: "return=minimal" } });
    },

    async rpc(nama, args) {
      return rest("POST", `/rest/v1/rpc/${ident(nama)}`, { body: args ?? {} });
    },

    async drip(jalur, body) {
      if (!JALUR_DRIP.includes(jalur)) throw new Error("Jalur Drip tidak dikenal: " + jalur);
      wajibMasuk();
      let r;
      try {
        r = await fetchFn(`${workerUrl}/admin/${jalur}`, {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify(body ?? {}),
        });
      } catch {
        throw new ApiError(0, "Tidak bisa menghubungi server Drip. Bisa jadi worker membatasi domain dashboard ini.");
      }
      const data = await baca(r);
      if (r.status === 401) {
        kedaluwarsa();
        throw new ApiError(401, pesan(data, 401));
      }
      if (!r.ok) throw new ApiError(r.status, pesan(data, r.status));
      return data;
    },
  };
}
