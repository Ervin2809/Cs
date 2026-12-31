export const HALAMAN = [
  "dashboard", "order", "manual-order", "topup", "user", "akun", "gabungan",
  "reseller", "harga-member", "modal-drip", "promo", "tukar", "hadiah", "maintenance",
];
export const APPS = ["ALSTORE", "ALXITTER", "SEMUA"];

export function parseHash(hash) {
  const mentah = String(hash || "").replace(/^#\/?/, "");
  const [path, query = ""] = mentah.split("?");
  const page = HALAMAN.includes(path) ? path : "dashboard";
  const app = (new URLSearchParams(query).get("app") || "").toUpperCase();
  return { page, app: APPS.includes(app) ? app : "SEMUA" };
}
