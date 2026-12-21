import { esc } from "../html.js";
import { rupiah } from "../format.js";
import { susunHargaMember } from "../validasi.js";
import { konfirmasi, toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

export async function render(ctx) {
  const { api, el } = ctx;
  const [produk, paket, member] = await Promise.all([
    api.select("products", { select: "id,nama,urutan", order: "urutan.asc" }),
    api.select("product_packages", { select: "id,product_id,label,harga,urutan", order: "urutan.asc" }),
    api.select("member_prices", { select: "kunci,harga" }),
  ]);
  if (!ctx.aktif()) return;
  const peta = new Map(member.map((m) => [m.kunci, m.harga]));
  const baris = produk.flatMap((p) => paket.filter((k) => k.product_id === p.id).map((k) => {
    const kunci = `${p.nama}|${k.label}`;
    return `<tr><td data-label="Produk">${esc(p.nama)}</td><td data-label="Paket">${esc(k.label)}</td><td data-label="Harga normal">${esc(rupiah(k.harga))}</td>
      <td data-label="Harga reseller (Rp)"><input data-kunci="${esc(kunci)}" inputmode="numeric" value="${peta.has(kunci) ? esc(peta.get(kunci)) : ""}" placeholder="kosong = pakai harga normal" aria-label="Harga reseller ${esc(kunci)}"></td></tr>`;
  })).join("");
  tulis(ctx, `${judul("Harga reseller", "Isi hanya paket yang punya harga khusus reseller. Kolom kosong atau 0 dihapus.")}
    <div class="tabel-edit"><table class="resp"><thead><tr><th>Produk</th><th>Paket</th><th>Harga normal</th><th>Harga reseller (Rp)</th></tr></thead><tbody>${baris || '<tr><td colspan="4" class="kosong">Belum ada data.</td></tr>'}</tbody></table></div>
    <div class="aksi"><button type="button" id="hm-simpan" class="tombol">Simpan harga reseller</button><button type="button" id="hm-hapus" class="tombol bahaya">Hapus semua harga reseller</button></div>
    <p id="hm-err" class="pesan-err" role="alert"></p>`);

  const err = el.querySelector("#hm-err");
  const kirim = async (p_harga, pesan) => {
    err.textContent = "";
    try { await api.rpc("simpan_harga_member", { p_harga }); toast(pesan); return true; }
    catch (e) { if (!(e && e.status === 401)) err.textContent = pesanGalat(e); return false; }
  };
  const bSimpan = el.querySelector("#hm-simpan");
  bSimpan.addEventListener("click", async () => {
    const entri = [...el.querySelectorAll("[data-kunci]")].map((i) => ({ kunci: i.dataset.kunci, nilai: i.value }));
    bSimpan.disabled = true;
    await kirim(susunHargaMember(entri), "Harga reseller tersimpan.");
    bSimpan.disabled = false;
  });
  el.querySelector("#hm-hapus").addEventListener("click", async () => {
    if (!(await konfirmasi("Hapus SEMUA harga reseller? Semua akan kembali ke harga normal.", { ya: "Ya, hapus semua" }))) return;
    if (await kirim({}, "Semua harga reseller dihapus.")) el.querySelectorAll("[data-kunci]").forEach((i) => { i.value = ""; });
  });
}
