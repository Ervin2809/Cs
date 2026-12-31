import { rupiah, tanggal } from "../format.js";
import { filterApp } from "../data.js";
import { esc } from "../html.js";
import { toast, konfirmasi, pesanGalat } from "../ui.js";
import { judul, tulis, namaUser } from "./util.js";

const alasan = (o) => o.status === "gagal" && /saldo drip admin kurang/i.test(String(o.catatan || ""));

export async function render(ctx) {
  const { api, app, el, data } = ctx;
  const d = await data.ambil();
  if (!ctx.aktif()) return;
  const nama = namaUser(d.profiles);
  const rows = filterApp(d.orders, app).filter(alasan);
  tulis(ctx, `${judul("Konfirmasi Manual", `${rows.length} pesanan menunggu dikirim manual`)}
    <div class="peringatan">Gunakan halaman ini jika pembeli sudah membayar tetapi saldo Drip tidak cukup. Kirim produk/key kepada pembeli terlebih dahulu melalui jalur manual. Setelah benar-benar terkirim, tekan tombol konfirmasi agar status pesanan berubah menjadi SUKSES.</div>
    <div class="aksi"><button type="button" id="muat-ulang" class="tombol sekunder">Muat ulang daftar</button></div>
    <div id="manual-list" class="daftar-kartu"></div>`);
  const list = el.querySelector("#manual-list");
  if (!rows.length) {
    list.innerHTML = '<div class="kosong">Tidak ada pesanan yang menunggu konfirmasi manual.</div>';
    el.querySelector("#muat-ulang").onclick = async () => { await data.segarkan(); ctx.muat(); };
    return;
  }
  list.innerHTML = rows.map((o) => `
    <article class="panel" data-order="${esc(o.id)}">
      <div class="kb"><strong>${esc(o.produk || "Produk")}</strong><strong class="st-tunggu">MENUNGGU PESANAN</strong></div>
      <div class="kb"><span class="kl">Web</span><span class="kv">${esc(o.app || "-")}</span></div>
      <div class="kb"><span class="kl">User</span><span class="kv">@${esc(nama(o.user_id))}</span></div>
      <div class="kb"><span class="kl">Paket</span><span class="kv">${esc(o.paket || "-")}</span></div>
      <div class="kb"><span class="kl">Jumlah</span><span class="kv">${esc(o.jumlah ?? 1)}</span></div>
      <div class="kb"><span class="kl">Total dibayar</span><strong class="kv">${rupiah(Number(o.total) || 0)}</strong></div>
      <div class="kb"><span class="kl">ID order</span><span class="kv">${esc(o.id)}</span></div>
      <small>Dibuat: ${esc(tanggal(o.created_at))}</small>
      <label style="margin-top:10px">Catatan pengiriman (opsional)<input data-note maxlength="500" placeholder="Contoh: key dikirim lewat WhatsApp"></label>
      <div class="aksi">
        <button type="button" class="tombol sekunder" data-copy>Salin detail order</button>
        <button type="button" class="tombol" data-confirm>Konfirmasi sudah dikirim</button>
      </div>
    </article>`).join("");
  list.querySelectorAll("[data-order]").forEach((card) => {
    const order = rows.find((x) => String(x.id) === card.dataset.order);
    card.querySelector("[data-copy]").onclick = async () => {
      const text = [
        "Order: " + order.id,
        "Web: " + order.app,
        "User: @" + nama(order.user_id),
        "Produk: " + order.produk,
        "Paket: " + (order.paket || "-"),
        "Jumlah: " + (order.jumlah ?? 1),
        "Total: " + rupiah(Number(order.total) || 0),
      ].join("\n");
      try { await navigator.clipboard.writeText(text); toast("Detail order disalin."); }
      catch { toast("Clipboard tidak tersedia di browser ini.", "err"); }
    };
    card.querySelector("[data-confirm]").onclick = async (e) => {
      const b = e.currentTarget;
      const note = card.querySelector("[data-note]").value.trim();
      const ok = await konfirmasi(
        "Pastikan produk/key sudah benar-benar dikirim ke pembeli. Konfirmasi akan mengubah status order menjadi SUKSES dan tidak bisa dibatalkan dari halaman ini.",
        { ya: "Ya, sudah dikirim" }
      );
      if (!ok) return;
      b.disabled = true;
      try {
        await api.rpc("konfirmasi_pesanan_manual", { p_order_id: String(order.id), p_catatan: note });
        toast("Pesanan dikonfirmasi sukses.");
        await data.segarkan();
        ctx.muat();
      } catch (err) {
        toast(pesanGalat(err), "err");
        b.disabled = false;
      }
    };
  });
  el.querySelector("#muat-ulang").onclick = async () => { await data.segarkan(); ctx.muat(); };
}
