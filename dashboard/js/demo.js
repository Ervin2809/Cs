// Api palsu dengan data rekaan untuk uji tampilan dan pratinjau (?demo=1). Tidak menyentuh server apa pun.
import { ApiError } from "./errors.js";

const HARI = 86400000;
const JAM = 3600000;

function acak(seed) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

const PRODUK = [
  { id: "pr1", nama: "DEMO PRODUK A", kategori: "APK", code: "DEMO-A", aktif: true, urutan: 1, warna: 200, image: null },
  { id: "pr2", nama: "DEMO PRODUK B", kategori: "PC", code: "DEMO-B", aktif: true, urutan: 2, warna: 260, image: null },
  { id: "pr3", nama: "DEMO PRODUK C", kategori: "ROOT", code: "DEMO-C", aktif: true, urutan: 3, warna: 20, image: null },
];
const PAKET = [
  { id: "pk1", product_id: "pr1", label: "1 Hari", harga: 5000, urutan: 1, sku: "DEMO-A-1D", stok: 20 },
  { id: "pk2", product_id: "pr1", label: "7 Hari", harga: 25000, urutan: 2, sku: "DEMO-A-7D", stok: 12 },
  { id: "pk3", product_id: "pr2", label: "1 Hari", harga: 4000, urutan: 1, sku: "DEMO-B-1D", stok: 0 },
  { id: "pk4", product_id: "pr2", label: "7 Hari", harga: 20000, urutan: 2, sku: "DEMO-B-7D", stok: 8 },
  { id: "pk5", product_id: "pr3", label: "1 Hari", harga: 2000, urutan: 1, sku: "DEMO-C-1H", stok: 5 },
  { id: "pk6", product_id: "pr3", label: "30 Hari", harga: 70000, urutan: 2, sku: "DEMO-C-30D", stok: 3 },
];
const MODAL = { "DEMO-A-1D": 3000, "DEMO-A-7D": 15000, "DEMO-B-1D": 2800, "DEMO-B-7D": 14000, "DEMO-C-1H": 3000, "DEMO-C-30D": 50000 };

function bangunData(now, kosong) {
  const r = acak(42);
  const pilih = (arr) => arr[Math.floor(r() * arr.length)];
  const iso = (t) => new Date(t).toISOString();
  const profiles = kosong ? [] : Array.from({ length: 8 }, (_, i) => ({
    id: "p" + (i + 1), uid: 1000 + i, username: "demo_user" + (i + 1),
    saldo_alstore: i % 3 === 0 ? 0 : 10000 * i, saldo_alxitter: i % 2 === 0 ? 5000 * i : 0, is_admin: i === 0,
    created_at: iso(now - (i === 0 ? 2 * JAM : i * 3 * HARI)),
    alstore_user_id: "AL-" + String(i + 1).padStart(4, "0"), alxitter_user_id: "AX-" + String(i + 1).padStart(4, "0"),
  }));
  const orders = [];
  const topups = [];
  if (!kosong) {
    const status = () => { const x = r(); return x < 0.65 ? "lunas" : x < 0.75 ? "menunggu" : x < 0.8 ? "diproses" : x < 0.95 ? "batal" : "gagal"; };
    for (let i = 0; i < 120; i++) {
      const pk = pilih(PAKET);
      const jumlah = 1 + Math.floor(r() * 3);
      const umur = i < 10 ? r() * 11 * JAM : r() * 30 * HARI;
      const st = status();
      const t = now - umur;
      orders.push({
        id: "o" + i, user_id: profiles[Math.floor(r() * profiles.length)].id, produk: PRODUK.find((p) => p.id === pk.product_id).nama, paket: pk.label,
        jumlah, total: pk.harga * jumlah, status: st, sku: pk.sku, app: r() < 0.5 ? "ALSTORE" : "ALXITTER", cara: r() < 0.7 ? "QRIS" : "Saldo",
        promo: null, created_at: iso(t), paid_at: st === "lunas" ? iso(t + 60000) : null,
      });
    }
    for (const o of orders) if (o.app === "ALXITTER" && Number(o.user_id.slice(1)) > 5) o.user_id = "p" + (1 + (Number(o.user_id.slice(1)) % 5));
    orders.push({ id: "o-rugi", user_id: "p2", produk: "DEMO PRODUK C", paket: "1 Hari", jumlah: 1, total: 2000, status: "lunas", sku: "DEMO-C-1H", app: "ALSTORE", cara: "QRIS", promo: null, created_at: iso(now - 2 * JAM), paid_at: iso(now - 2 * JAM + 60000) });
    orders.push({ id: "o-xss", user_id: "p3", produk: '<img src=x onerror="window.__xss=1">', paket: "<b>x</b>", jumlah: 1, total: 5000, status: "lunas", sku: "DEMO-A-1D", app: "ALSTORE", cara: "QRIS", promo: null, created_at: iso(now - JAM), paid_at: iso(now - JAM + 60000) });
    for (let i = 0; i < 40; i++) {
      const x = r();
      const t = now - r() * 30 * HARI;
      const st = x < 0.7 ? "lunas" : x < 0.9 ? "menunggu" : "batal";
      const appT = r() < 0.5 ? "ALSTORE" : "ALXITTER";
      let uT = pilih(profiles).id;
      if (appT === "ALXITTER" && Number(uT.slice(1)) > 5) uT = "p" + (1 + (Number(uT.slice(1)) % 5));
      topups.push({ id: "t" + i, user_id: uT, nominal: pilih([10000, 20000, 50000]), status: st, app: appT, created_at: iso(t), paid_at: st === "lunas" ? iso(t + 60000) : null });
    }
  }
  return {
    profiles, orders, topups,
    products: PRODUK.map((p) => ({ ...p })), product_packages: PAKET.map((p) => ({ ...p })),
    resellers: kosong ? [] : [{ email: "reseller1@example.com", created_at: iso(now - 2 * HARI) }],
    reseller_setting: [{ id: 1, diskon: 15 }],
    member_prices: kosong ? [] : [{ kunci: "DEMO PRODUK A|1 Hari", harga: 4500 }],
    promos: kosong ? [] : [
      { kode: "HEMAT10", jenis: "persen", nilai: 10, kuota: 0, terpakai: 3, sampai: null, created_at: iso(now - 5 * HARI) },
      { kode: "DISKON5K", jenis: "nominal", nilai: 5000, kuota: 50, terpakai: 12, sampai: "2026-12-31", created_at: iso(now - 9 * HARI) },
    ],
    redeem_codes: kosong ? [] : [
      { kode: "TKR-AAAA-BBBB", jenis: "saldo", nilai: 50000, produk: null, paket: null, sampai: null, dipakai_oleh: null, waktu: null, created_at: iso(now - 3 * HARI), app: "ALSTORE" },
      { kode: "TKR-CCCC-DDDD", jenis: "key", nilai: null, produk: "DEMO PRODUK A", paket: "1 Hari", sampai: null, dipakai_oleh: "p2", waktu: iso(now - HARI), created_at: iso(now - 4 * HARI), app: "ALXITTER" },
    ],
    prizes: kosong ? [] : [{ periode: "minggu", juara: 1, hadiah: "Saldo Rp50.000" }],
    drip_overrides: [],
    drip_saldo_log: kosong ? [] : Array.from({ length: 12 }, (_, i) => ({ id: i + 1, at: iso(now - (11 - i) * 6 * JAM), usd: 30 - i, idr: (30 - i) * 17000 })),
  };
}

function cocok(row, filter) {
  return Object.entries(filter || {}).every(([k, v]) => (v === null ? row[k] == null : Array.isArray(v) ? v.includes(row[k]) : row[k] === v));
}

const KUNCI_UNIK = { resellers: "email", promos: "kode", redeem_codes: "kode", member_prices: "kunci", drip_overrides: "key" };

export function createDemoApi({ mode = "rest", kosong = false, kedaluwarsa = false, lambat = 0, now = Date.now() } = {}) {
  const db = bangunData(now, kosong);
  const pendengar = [];
  let masuk = true;
  globalThis.__demoCalls = globalThis.__demoCalls || [];
  const catat = (fn, ...args) => globalThis.__demoCalls.push({ fn, args: JSON.parse(JSON.stringify(args)) });
  const tunda = () => (lambat ? new Promise((res) => setTimeout(res, lambat)) : Promise.resolve());

  function wajib() {
    if (kedaluwarsa || !masuk) {
      masuk = false;
      for (const cb of pendengar) cb();
      throw new ApiError(401, "Sesi habis. Masuk lagi.");
    }
  }

  return {
    mode,
    isLoggedIn: () => masuk,
    onExpired: (cb) => { pendengar.push(cb); },
    async login() { masuk = true; },
    logout() { masuk = false; },

    async select(tabel, { filter, order, limit } = {}) {
      wajib();
      if (!db[tabel]) throw new ApiError(404, "Tabel tidak ada: " + tabel);
      let rows = db[tabel].filter((r) => cocok(r, filter)).map((r) => ({ ...r }));
      if (order) {
        const [kol, arah] = order.split(".");
        rows.sort((a, b) => (a[kol] < b[kol] ? -1 : a[kol] > b[kol] ? 1 : 0) * (arah === "desc" ? -1 : 1));
      }
      return limit ? rows.slice(0, limit) : rows;
    },

    async insert(tabel, row) {
      wajib();
      await tunda();
      catat("insert", tabel, row);
      const kunci = KUNCI_UNIK[tabel];
      if (kunci && db[tabel].some((r) => r[kunci] === row[kunci])) {
        throw new ApiError(409, `duplicate key value violates unique constraint "${tabel}_pkey"`);
      }
      db[tabel].push({ id: globalThis.crypto.randomUUID(), created_at: new Date(now).toISOString(), ...row });
    },

    async update(tabel, match, patch) {
      wajib();
      await tunda();
      catat("update", tabel, match, patch);
      for (const r of db[tabel]) if (cocok(r, match)) Object.assign(r, patch);
    },

    async remove(tabel, match) {
      wajib();
      await tunda();
      catat("remove", tabel, match);
      db[tabel] = db[tabel].filter((r) => !cocok(r, match));
    },

    async rpc(nama, args) {
      wajib();
      await tunda();
      catat("rpc", nama, args);
      if (nama === "simpan_harga_member") db.member_prices = Object.entries(args.p_harga || {}).map(([kunci, harga]) => ({ kunci, harga }));
      else if (nama === "simpan_hadiah") {
        db.prizes = Object.entries(args.p_hadiah || {}).flatMap(([periode, m]) => Object.entries(m).map(([juara, hadiah]) => ({ periode, juara: Number(juara), hadiah })));
      } else throw new ApiError(404, "RPC tidak ada: " + nama);
    },

    async drip(jalur, body) {
      wajib();
      if (mode === "mcp") throw new ApiError(501, "Saldo dan modal Drip asli hanya bisa dibaca dari dashboard yang di-host (login).");
      if (jalur === "balance") return { usd: "25.00", idr: 425000, rate: 17000 };
      if (jalur === "catalog") {
        if (kosong) return { products: [] };
        return {
          products: db.products.map((p) => ({
            title: p.nama,
            items: db.product_packages.filter((k) => k.product_id === p.id).map((k) => {
              const ov = db.drip_overrides.find((o) => o.key === k.sku);
              return { sku: k.sku, label: k.label, price: ov?.price ?? k.harga, auto: k.harga, manual: ov?.price ?? null, hidden: !!ov?.hidden, cost: MODAL[k.sku] };
            }),
          })),
        };
      }
      if (jalur === "save") {
        await tunda();
        catat("drip.save", body);
        for (const it of body.items) {
          db.drip_overrides = db.drip_overrides.filter((o) => o.key !== it.key);
          if (it.price !== null || it.hidden) db.drip_overrides.push({ key: it.key, price: it.price, hidden: it.hidden });
        }
        return { saved: body.items.length };
      }
      throw new ApiError(404, "Jalur Drip tidak dikenal");
    },
  };
}
