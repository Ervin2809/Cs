import { rupiah, tanggal } from "../format.js";
import { filterApp } from "../data.js";
import { renderTable } from "../table.js";
import { cariBaris, kelasStatus } from "../validasi.js";
import { judul, tulis, namaUser } from "./util.js";

export async function render(ctx) {
  const { app, el, data } = ctx;
  const d = await data.ambil();
  if (!ctx.aktif()) return;
  const nama = namaUser(d.profiles);
  const rows = filterApp(d.topups, app).map((t) => ({ ...t, user: nama(t.user_id) }));
  const kolom = [
    { key: "created_at", label: "Waktu", format: tanggal },
    { key: "app", label: "Web" },
    { key: "user", label: "User" },
    { key: "nominal", label: "Nominal", format: rupiah },
    { key: "status", label: "Status", cls: (v) => kelasStatus(v) },
  ];
  tulis(ctx, `${judul("Top-up", `${rows.length} top-up`)}
    <input id="cari" class="cari" type="search" placeholder="Cari user atau status..." autocomplete="off">
    <div id="hasil"></div>`);
  const hasil = el.querySelector("#hasil");
  const gambar = (q) => { hasil.innerHTML = renderTable(kolom, cariBaris(rows, q, ["user", "status", "app"])); };
  gambar("");
  el.querySelector("#cari").addEventListener("input", (e) => gambar(e.target.value));
}
