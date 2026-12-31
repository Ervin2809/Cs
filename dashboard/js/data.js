import { tambahModal } from "./stats.js";
import { muatModal } from "./modal.js";

// Kolom ditulis eksplisit supaya keys lisensi, token pembayaran, gambar QRIS, dan nomor HP tidak pernah ikut terambil.
const KOLOM_ORDER = "id,user_id,produk,paket,jumlah,total,status,catatan,sku,app,cara,promo,created_at,paid_at";
const KOLOM_TOPUP = "id,user_id,nominal,status,app,created_at,paid_at";
const KOLOM_PROFIL = "id,uid,username,saldo_alstore,saldo_alxitter,is_admin,created_at,alstore_user_id,alxitter_user_id";

export function filterApp(rows, app) {
  return app === "SEMUA" ? rows : rows.filter((r) => r.app === app);
}

export function buatStore(api) {
  let markup = 30;
  let janji = null;

  async function muat() {
    const [orders, topups, profiles] = await Promise.all([
      api.select("orders", { select: KOLOM_ORDER, order: "created_at.desc" }),
      api.select("topups", { select: KOLOM_TOPUP, order: "created_at.desc" }),
      api.select("profiles", { select: KOLOM_PROFIL, order: "created_at.desc" }),
    ]);
    const modal = await muatModal(api, { markup });
    return { orders: tambahModal(orders, modal.map), topups, profiles, modal, dimuat: new Date() };
  }

  const store = {
    ambil() {
      if (!janji) janji = muat().catch((e) => { janji = null; throw e; });
      return janji;
    },
    segarkan() {
      janji = null;
      return store.ambil();
    },
    async setMarkup(n) {
      markup = n;
      janji = null;
      await store.ambil();
    },
    get markup() { return markup; },
  };
  return store;
}
