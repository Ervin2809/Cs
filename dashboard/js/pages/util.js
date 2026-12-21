import { esc } from "../html.js";

export const tulis = (ctx, html) => { if (ctx.aktif()) ctx.el.innerHTML = html; };

export function banner(daftar) {
  return daftar.filter(Boolean).map((t) => `<div class="peringatan" role="note">${esc(t)}</div>`).join("");
}

export function judul(teks, info = "") {
  return `<div class="judul"><h1>${esc(teks)}</h1>${info ? `<p>${esc(info)}</p>` : ""}</div>`;
}

export function peringatanModal(api, d) {
  const out = [];
  if (d?.modal?.peringatan) out.push(d.modal.peringatan);
  else if (d?.modal?.sumber === "perkiraan") out.push("Modal dan untung masih perkiraan (harga jual dibagi 1 ditambah markup). Buka dashboard yang di-host untuk modal asli dari Drip.");
  return out;
}

export function namaUser(profiles) {
  const m = new Map();
  for (const p of profiles) m.set(p.id, p.username || "-");
  return (id) => m.get(id) || "-";
}
