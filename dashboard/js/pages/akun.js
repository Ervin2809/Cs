import { esc } from "../html.js";
import { rupiah } from "../format.js";
import { hitungAkun } from "../stats.js";
import { judul, tulis } from "./util.js";

const baris = (kunci, label, nilai, teks) => `<div class="baris-angka"><span>${esc(label)}</span><strong data-akun="${kunci}" data-nilai="${esc(nilai)}">${esc(teks)}</strong></div>`;

export async function render(ctx) {
  const { data } = ctx;
  const d = await data.ambil();
  if (!ctx.aktif()) return;
  const h = hitungAkun(d.profiles, d.orders, d.topups);
  const panel = (app) => {
    const a = h[app];
    return `<section class="panel" data-panel="${app}"><h2>${app}</h2>
      ${baris("terdaftar", "Akun terdaftar", a.terdaftar, String(a.terdaftar))}
      ${baris("aktif", "Akun aktif (pernah order/top-up)", a.aktif, String(a.aktif))}
      ${baris("bersaldo", "Akun bersaldo", a.bersaldo, String(a.bersaldo))}
      ${baris("total-saldo", "Total saldo", a.totalSaldo, rupiah(a.totalSaldo))}
    </section>`;
  };
  tulis(ctx, `${judul("Akun per web", "Dihitung terpisah untuk tiap web, tidak digabung dan tidak ikut pilihan web di atas.")}
    <div class="grid-panel">${panel("ALSTORE")}${panel("ALXITTER")}</div>`);
}
