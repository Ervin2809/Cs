import { rupiah, tanggal } from "../format.js";
import { renderTable } from "../table.js";
import { cariBaris } from "../validasi.js";
import { judul, tulis } from "./util.js";

export async function render(ctx) {
  const { el, data } = ctx;
  const d = await data.ambil();
  if (!ctx.aktif()) return;
  const rows = d.profiles.map((p) => ({ ...p, admin: p.is_admin ? "Admin" : "" }));
  const kolom = [
    { key: "uid", label: "UID" },
    { key: "username", label: "Username" },
    { key: "saldo_alstore", label: "Saldo ALSTORE", format: rupiah },
    { key: "saldo_alxitter", label: "Saldo ALXITTER", format: rupiah },
    { key: "created_at", label: "Daftar", format: tanggal },
    { key: "admin", label: "Peran" },
  ];
  tulis(ctx, `${judul("User", `${rows.length} akun (satu akun dipakai di kedua web)`)}
    <input id="cari" class="cari" type="search" placeholder="Cari username atau UID..." autocomplete="off">
    <div id="hasil"></div>`);
  const hasil = el.querySelector("#hasil");
  const gambar = (q) => { hasil.innerHTML = renderTable(kolom, cariBaris(rows, q, ["username", "uid"])); };
  gambar("");
  el.querySelector("#cari").addEventListener("input", (e) => gambar(e.target.value));
}
