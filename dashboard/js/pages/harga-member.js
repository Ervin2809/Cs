import { esc } from "../html.js";
import { cekDiskon } from "../validasi.js";
import { toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

// Satu pengaturan: diskon persen untuk semua akun reseller (email di menu Atur reseller), berlaku ke semua harga.
export async function render(ctx) {
  const { api, el } = ctx;
  const rows = await api.select("reseller_setting", { select: "id,diskon" });
  if (!ctx.aktif()) return;
  const diskon = rows[0]?.diskon ?? 0;
  tulis(ctx, `${judul("Harga reseller", "Atur diskon untuk semua akun reseller. Diskon dipotong dari harga normal semua produk, lalu kode promo (kalau ada) dihitung setelahnya.")}
    <div class="form-grid">
      <label>Diskon reseller (%)<input id="rs-diskon" inputmode="numeric" value="${esc(diskon)}" aria-label="Diskon reseller persen"></label>
      <div class="aksi"><button type="button" id="rs-simpan" class="tombol">Simpan diskon</button></div>
    </div>
    <p id="rs-err" class="pesan-err" role="alert"></p>
    <p class="catatan">0 = reseller tidak dapat diskon. Siapa yang jadi reseller diatur di menu Atur reseller.</p>`);
  const err = el.querySelector("#rs-err");
  const b = el.querySelector("#rs-simpan");
  b.addEventListener("click", async () => {
    err.textContent = "";
    const h = cekDiskon(el.querySelector("#rs-diskon").value);
    if (!h.ok) { err.textContent = h.pesan; return; }
    b.disabled = true;
    try {
      const baris = await api.select("reseller_setting", { select: "id" });
      if (baris.length) await api.update("reseller_setting", { id: 1 }, { diskon: h.nilai });
      else await api.insert("reseller_setting", { id: 1, diskon: h.nilai });
      toast(`Diskon reseller ${h.nilai}% tersimpan.`);
    } catch (e) { if (!(e && e.status === 401)) err.textContent = pesanGalat(e); } finally { b.disabled = false; }
  });
}
