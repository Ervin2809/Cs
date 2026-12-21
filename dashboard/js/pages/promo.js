import { esc } from "../html.js";
import { rupiah } from "../format.js";
import { cekPromo } from "../validasi.js";
import { konfirmasi, toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

export async function render(ctx) {
  const { api, el } = ctx;
  tulis(ctx, `${judul("Kode promo", "Potongan harga untuk pembeli. Kuota 0 = tanpa batas. Maks pakai per akun membatasi berapa kali satu akun boleh memakai kode (pembeli wajib login). Maks perangkat membatasi berapa perangkat berbeda yang boleh memakai kode: kalau diisi 1, hanya perangkat yang memakai duluan yang bisa, perangkat lain ditolak.")}
    <form id="pr-form" class="form-grid" autocomplete="off">
      <label>Kode<input id="pr-kode" maxlength="20" placeholder="HEMAT10"></label>
      <label>Jenis<select id="pr-jenis"><option value="persen">Persen (%)</option><option value="nominal">Nominal (Rp)</option></select></label>
      <label>Nilai<input id="pr-nilai" inputmode="numeric"></label>
      <label>Kuota<input id="pr-kuota" inputmode="numeric" placeholder="0"></label>
      <label>Maks pakai per akun<input id="pr-maks-akun" inputmode="numeric" placeholder="0 = tanpa batas"></label>
      <label>Maks perangkat<input id="pr-maks-perangkat" inputmode="numeric" placeholder="0 = tanpa batas"></label>
      <label>Berlaku sampai<input id="pr-sampai" type="date"></label>
      <div class="aksi"><button type="submit" id="pr-buat" class="tombol">Buat promo</button></div>
    </form><p id="pr-err" class="pesan-err" role="alert"></p>
    <div id="pr-daftar"></div>`);
  const daftar = el.querySelector("#pr-daftar");
  const err = el.querySelector("#pr-err");

  async function muat() {
    const rows = await api.select("promos", { select: "kode,jenis,nilai,kuota,terpakai,maks_per_akun,maks_perangkat,sampai,created_at", order: "created_at.desc" });
    if (!ctx.aktif()) return;
    daftar.innerHTML = rows.length ? `<div class="daftar-kartu">${rows.map((p) => `
      <div class="item" data-promo="${esc(p.kode)}"><div><strong>${esc(p.kode)}</strong><small>${p.jenis === "persen" ? esc(p.nilai) + "%" : esc(rupiah(p.nilai))} · terpakai ${esc(p.terpakai ?? 0)}/${Number(p.kuota) ? esc(p.kuota) : "∞"}${Number(p.maks_per_akun) ? " · " + esc(p.maks_per_akun) + " per akun" : ""}${Number(p.maks_perangkat) ? " · " + esc(p.maks_perangkat) + " perangkat" : ""}${p.sampai ? " · sampai " + esc(p.sampai) : ""}</small></div>
      <button type="button" class="tombol bahaya hapus">Hapus</button></div>`).join("")}</div>` : '<p class="kosong">Belum ada data.</p>';
    daftar.querySelectorAll("[data-promo]").forEach((it) => {
      it.querySelector(".hapus").addEventListener("click", async () => {
        const kode = it.dataset.promo;
        if (!(await konfirmasi(`Hapus promo ${kode}?`, { ya: "Ya, hapus" }))) return;
        try { await api.remove("promos", { kode }); toast("Promo dihapus."); await muat(); }
        catch (e) { if (!(e && e.status === 401)) toast(pesanGalat(e), "err"); }
      });
    });
  }

  el.querySelector("#pr-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    err.textContent = "";
    const h = cekPromo({ kode: el.querySelector("#pr-kode").value, jenis: el.querySelector("#pr-jenis").value, nilai: el.querySelector("#pr-nilai").value, kuota: el.querySelector("#pr-kuota").value, maksPerAkun: el.querySelector("#pr-maks-akun").value, maksPerangkat: el.querySelector("#pr-maks-perangkat").value, sampai: el.querySelector("#pr-sampai").value });
    if (!h.ok) { err.textContent = h.pesan; return; }
    const b = el.querySelector("#pr-buat");
    b.disabled = true;
    try {
      await api.insert("promos", h.data);
      toast("Promo dibuat.");
      el.querySelector("#pr-form").reset();
      await muat();
    } catch (e) { if (!(e && e.status === 401)) err.textContent = pesanGalat(e); } finally { b.disabled = false; }
  });
  await muat();
}
