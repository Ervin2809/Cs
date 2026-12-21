import { esc } from "../html.js";
import { rupiah } from "../format.js";
import { cekHarga } from "../validasi.js";
import { simpanOverride } from "../modal.js";
import { konfirmasi, toast, pesanGalat } from "../ui.js";
import { banner, judul, tulis, peringatanModal } from "./util.js";

async function muatBaris(api, d) {
  if (api.mode !== "mcp") {
    try {
      const cat = await api.drip("catalog");
      return (cat?.products ?? []).flatMap((p) => (p.items ?? []).map((i) => ({
        sku: i.sku, produk: p.title, label: i.label, cost: Number.isFinite(Number(i.cost)) ? Number(i.cost) : null,
        harga: Number(i.price), manual: i.manual ?? null, hidden: !!i.hidden,
      })));
    } catch (e) { if (e && e.status === 401) throw e; }
  }
  const [produk, paket, ov] = await Promise.all([
    api.select("products", { select: "id,nama,urutan", order: "urutan.asc" }),
    api.select("product_packages", { select: "id,product_id,label,harga,sku,urutan", order: "urutan.asc" }),
    api.select("drip_overrides", { select: "key,price,hidden" }).catch(() => []),
  ]);
  const o = new Map(ov.map((x) => [x.key, x]));
  return paket.filter((k) => k.sku).map((k) => {
    const p = produk.find((x) => x.id === k.product_id);
    const x = o.get(k.sku);
    return { sku: k.sku, produk: p?.nama ?? "-", label: k.label, cost: d.modal.map[k.sku] ?? null, harga: Number(x?.price ?? k.harga), manual: x?.price ?? null, hidden: !!x?.hidden };
  });
}

function hitung(b) {
  const untung = b.cost == null ? null : b.harga - b.cost;
  return { untung, rugi: untung != null && untung < 0 };
}

export async function render(ctx) {
  const { api, el, data } = ctx;
  const d = await data.ambil();
  const baris = await muatBaris(api, d);
  if (!ctx.aktif()) return;
  const markup = api.mode === "mcp"
    ? `<div class="aksi"><label>Markup Drip (%) <input id="markup" type="number" min="0" max="500" value="${esc(data.markup)}"></label><button type="button" id="markup-set" class="tombol">Hitung ulang perkiraan</button></div>` : "";
  const html = baris.map((b) => {
    const h = hitung(b);
    return `<tr data-sku="${esc(b.sku)}" class="${h.rugi ? "rugi" : ""}">
      <td data-label="Produk">${esc(b.produk)}<small>${esc(b.label)}</small></td>
      <td data-label="Modal">${b.cost == null ? "-" : esc(rupiah(b.cost))}</td>
      <td data-label="Harga jual" class="harga">${esc(rupiah(b.harga))}</td>
      <td data-label="Untung" class="untung ${h.rugi ? "neg" : "pos"}">${h.untung == null ? "-" : esc(rupiah(h.untung))}</td>
      <td data-label="Harga manual (Rp)"><input class="in-harga-manual" inputmode="numeric" value="${b.manual == null ? "" : esc(b.manual)}" placeholder="kosong = otomatis" aria-label="Harga manual ${esc(b.sku)}"></td>
      <td data-label="Sembunyi"><input class="in-sembunyi" type="checkbox"${b.hidden ? " checked" : ""} aria-label="Sembunyikan ${esc(b.sku)}"></td>
      <td data-label=""><button type="button" class="tombol simpan">Simpan</button><p class="pesan-err" role="alert"></p></td></tr>`;
  }).join("");
  tulis(ctx, `${judul("Modal Drip", "Modal tiap produk dari Drip, harga jual, dan untungnya. Merah = dijual di bawah modal.")}
    ${banner(peringatanModal(api, d))}${markup}
    <div class="tabel-edit"><table class="resp"><thead><tr><th>Produk</th><th>Modal</th><th>Harga jual</th><th>Untung</th><th>Harga manual</th><th>Sembunyi</th><th></th></tr></thead><tbody>${html || '<tr><td colspan="7" class="kosong">Belum ada data.</td></tr>'}</tbody></table></div>`);

  const mu = el.querySelector("#markup-set");
  if (mu) mu.addEventListener("click", async () => {
    const n = Number(el.querySelector("#markup").value);
    if (!Number.isFinite(n) || n < 0 || n > 500) { toast("Markup harus 0 sampai 500.", "err"); return; }
    mu.disabled = true;
    try { await data.setMarkup(n); await ctx.muat(); } catch (e) { if (!(e && e.status === 401)) toast(pesanGalat(e), "err"); } finally { mu.disabled = false; }
  });

  el.querySelectorAll("tr[data-sku]").forEach((tr) => {
    const sku = tr.dataset.sku;
    const b = baris.find((x) => x.sku === sku);
    const err = tr.querySelector(".pesan-err");
    const tombol = tr.querySelector(".simpan");
    tombol.addEventListener("click", async () => {
      err.textContent = "";
      const mentah = tr.querySelector(".in-harga-manual").value.trim();
      let price = null;
      if (mentah !== "") {
        const h = cekHarga(mentah);
        if (!h.ok) { err.textContent = h.pesan; return; }
        price = h.nilai;
      }
      const hidden = tr.querySelector(".in-sembunyi").checked;
      const ket = price === null ? "kembali ke harga otomatis" : `harga manual ${rupiah(price)}`;
      if (!(await konfirmasi(`Simpan ${sku}: ${ket}${hidden ? ", disembunyikan" : ""}?`))) return;
      tombol.disabled = true;
      try {
        await simpanOverride(api, { key: sku, price, hidden });
        b.manual = price; b.hidden = hidden;
        if (price !== null) b.harga = price;
        const h = hitung(b);
        tr.classList.toggle("rugi", h.rugi);
        tr.querySelector(".harga").textContent = rupiah(b.harga);
        const u = tr.querySelector(".untung");
        u.textContent = h.untung == null ? "-" : rupiah(h.untung);
        u.className = "untung " + (h.rugi ? "neg" : "pos");
        toast("Tersimpan.");
      } catch (e) {
        if (!(e && e.status === 401)) err.textContent = pesanGalat(e);
      } finally { tombol.disabled = false; }
    });
  });
}
