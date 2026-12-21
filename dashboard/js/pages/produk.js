import { esc } from "../html.js";
import { rupiah } from "../format.js";
import { cekHarga, cekStok } from "../validasi.js";
import { konfirmasi, toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

export async function render(ctx) {
  const { api, el } = ctx;
  const [produk, paket] = await Promise.all([
    api.select("products", { select: "id,nama,kategori,urutan", order: "urutan.asc" }),
    api.select("product_packages", { select: "id,product_id,label,harga,urutan,sku,stok", order: "urutan.asc" }),
  ]);
  if (!ctx.aktif()) return;
  const baris = produk.flatMap((p) => paket.filter((k) => k.product_id === p.id).map((k) => `
    <tr data-paket="${esc(k.id)}">
      <td data-label="Produk">${esc(p.nama)}<small>${esc(p.kategori ?? "")}</small></td>
      <td data-label="Paket">${esc(k.label)}<small>${esc(k.sku ?? "")}</small></td>
      <td data-label="Harga (Rp)"><input class="in-harga" inputmode="numeric" value="${esc(k.harga)}" aria-label="Harga ${esc(p.nama)} ${esc(k.label)}"></td>
      <td data-label="Stok"><input class="in-stok" inputmode="numeric" value="${esc(k.stok ?? 0)}" aria-label="Stok"></td>
      <td data-label=""><button type="button" class="tombol simpan">Simpan</button><p class="pesan-err" role="alert"></p></td>
    </tr>`)).join("");
  tulis(ctx, `${judul("Produk dan stok", "Ubah harga jual dan stok tiap paket. Berlaku untuk web yang memakai produk ini.")}
    <div class="tabel-edit"><table class="resp"><thead><tr><th>Produk</th><th>Paket</th><th>Harga (Rp)</th><th>Stok</th><th></th></tr></thead><tbody>${baris || '<tr><td colspan="5" class="kosong">Belum ada data.</td></tr>'}</tbody></table></div>`);

  el.querySelectorAll("tr[data-paket]").forEach((tr) => {
    const id = tr.dataset.paket;
    const err = tr.querySelector(".pesan-err");
    const tombol = tr.querySelector(".simpan");
    tombol.addEventListener("click", async () => {
      err.textContent = "";
      const h = cekHarga(tr.querySelector(".in-harga").value);
      if (!h.ok) { err.textContent = h.pesan; return; }
      const s = cekStok(tr.querySelector(".in-stok").value);
      if (!s.ok) { err.textContent = s.pesan; return; }
      if (!(await konfirmasi(`Simpan harga ${rupiah(h.nilai)} dan stok ${s.nilai}?`))) return;
      tombol.disabled = true;
      try {
        await api.update("product_packages", { id }, { harga: h.nilai, stok: s.nilai });
        toast("Tersimpan.");
      } catch (e) {
        if (e && e.status === 401) return;
        err.textContent = pesanGalat(e);
      } finally { tombol.disabled = false; }
    });
  });
}
