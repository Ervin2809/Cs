import { esc } from "../html.js";
import { tanggal } from "../format.js";
import { cekEmail } from "../validasi.js";
import { konfirmasi, toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

export async function render(ctx) {
  const { api, el } = ctx;
  tulis(ctx, `${judul("Atur reseller", "Masukkan email akun yang jadi reseller. Mereka otomatis dapat diskon reseller (diatur di menu Harga reseller) di ALSTORE dan ALXITTER.")}
    <form id="rs-form" class="form-grid" autocomplete="off">
      <label>Email reseller<input id="rs-email" type="text" inputmode="email" placeholder="nama@gmail.com"></label>
      <div class="aksi"><button type="submit" id="rs-tambah" class="tombol">Jadikan reseller</button></div>
    </form><p id="rs-email-err" class="pesan-err" role="alert"></p>
    <div id="rs-daftar"></div>`);
  const err = el.querySelector("#rs-email-err");
  const daftar = el.querySelector("#rs-daftar");

  async function muat() {
    const rows = await api.select("resellers", { select: "email,created_at", order: "created_at.desc" });
    if (!ctx.aktif()) return;
    daftar.innerHTML = rows.length ? `<h2>${rows.length} reseller</h2><div class="daftar-kartu">${rows.map((r) => `
      <div class="item" data-reseller="${esc(r.email)}"><div><strong>${esc(r.email)}</strong><small>Sejak ${esc(tanggal(r.created_at))}</small></div>
      <button type="button" class="tombol bahaya hapus">Cabut</button></div>`).join("")}</div>` : '<p class="kosong">Belum ada data.</p>';
    daftar.querySelectorAll("[data-reseller]").forEach((it) => {
      it.querySelector(".hapus").addEventListener("click", async () => {
        const email = it.dataset.reseller;
        if (!(await konfirmasi(`Cabut status reseller ${email}? Harganya kembali normal.`, { ya: "Ya, cabut" }))) return;
        try { await api.remove("resellers", { email }); toast("Reseller dicabut."); await muat(); }
        catch (e) { if (!(e && e.status === 401)) toast(pesanGalat(e), "err"); }
      });
    });
  }

  el.querySelector("#rs-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    err.textContent = "";
    const h = cekEmail(el.querySelector("#rs-email").value);
    if (!h.ok) { err.textContent = h.pesan; return; }
    const b = el.querySelector("#rs-tambah");
    b.disabled = true;
    try {
      await api.insert("resellers", { email: h.nilai });
      toast(`${h.nilai} sekarang reseller.`);
      el.querySelector("#rs-email").value = "";
      await muat();
    } catch (e) {
      if (e && e.status === 401) return;
      err.textContent = /duplicate|unique|23505/i.test(pesanGalat(e)) ? "Email ini sudah terdaftar sebagai reseller." : pesanGalat(e);
    } finally { b.disabled = false; }
  });
  await muat();
}
