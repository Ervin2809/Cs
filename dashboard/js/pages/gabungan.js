import { esc } from "../html.js";
import { hitungAkun } from "../stats.js";
import { judul, tulis } from "./util.js";

export async function render(ctx) {
  const { data } = ctx;
  const d = await data.ambil();
  if (!ctx.aktif()) return;
  const g = hitungAkun(d.profiles, d.orders, d.topups).gabungan;
  const kartu = (id, label, nilai, catatan) => `<div class="kpi" data-gab="${id}" data-nilai="${esc(nilai)}"><span class="kl">${esc(label)}</span><strong>${esc(nilai)}</strong><small>${esc(catatan)}</small></div>`;
  tulis(ctx, `${judul("Gabungan 2 web", "Total orang dari ALSTORE dan ALXITTER, tiap orang dihitung sekali.")}
    <div class="kpi-grid">
      ${kartu("orang-unik", "Total orang unik", g.orangUnik, "Jumlah akun terdaftar")}
      ${kartu("di-dua-web", "Aktif di kedua web", g.diDuaWeb, "Pernah order/top-up di dua web")}
      ${kartu("hanya-alstore", "Aktif hanya di ALSTORE", g.hanyaAlstore, "Belum pernah di ALXITTER")}
      ${kartu("hanya-alxitter", "Aktif hanya di ALXITTER", g.hanyaAlxitter, "Belum pernah di ALSTORE")}
    </div>`);
}
