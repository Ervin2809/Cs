import { rupiah, tanggal } from "../format.js";
import { filterApp } from "../data.js";
import { renderTable } from "../table.js";
import { cariBaris, kelasStatus } from "../validasi.js";
import { banner, judul, tulis, peringatanModal, namaUser } from "./util.js";

export async function render(ctx) {
  const { api, app, el, data } = ctx;
  const d = await data.ambil();
  if (!ctx.aktif()) return;
  const nama = namaUser(d.profiles);
  const rows = filterApp(d.orders, app).map((o) => ({ ...o, user: nama(o.user_id) }));
  const kolom = [
    { key: "created_at", label: "Waktu", format: tanggal },
    { key: "app", label: "Web" },
    { key: "user", label: "User" },
    { key: "produk", label: "Produk" },
    { key: "paket", label: "Paket" },
    { key: "jumlah", label: "Jml" },
    { key: "total", label: "Total", format: rupiah },
    { key: "modal", label: "Modal", format: rupiah },
    { key: "untung", label: "Untung", format: rupiah, cls: (v) => (v < 0 ? "neg" : v > 0 ? "pos" : "") },
    { key: "status", label: "Status", cls: (v) => kelasStatus(v) },
  ];
  tulis(ctx, `${judul("Order", `${rows.length} order`)}${banner(peringatanModal(api, d))}
    <input id="cari" class="cari" type="search" placeholder="Cari user, produk, paket, status..." autocomplete="off">
    <div id="hasil"></div>`);
  const hasil = el.querySelector("#hasil");
  const gambar = (q) => {
    hasil.innerHTML = renderTable(kolom, cariBaris(rows, q, ["user", "produk", "paket", "status", "app", "id"]), { kelasBaris: (r) => (r.untung != null && r.untung < 0 ? "rugi" : "") });
  };
  gambar("");
  el.querySelector("#cari").addEventListener("input", (e) => gambar(e.target.value));
}
