import { esc } from "../html.js";
import { rupiah, tanggal } from "../format.js";
import { cekTukar, buatKodeAcak } from "../validasi.js";
import { toast, pesanGalat } from "../ui.js";
import { judul, tulis, namaUser } from "./util.js";

export async function render(ctx) {
  const { api, el } = ctx;
  const produk = await api.select("products", { select: "id,nama,urutan", order: "urutan.asc" });
  if (!ctx.aktif()) return;
  tulis(ctx, `${judul("Tukar kode", "Kode yang bisa ditukar pembeli jadi saldo atau key.")}
    <form id="tk-form" class="form-grid" autocomplete="off">
      <label>Kode<span class="baris-input"><input id="tk-kode" maxlength="24" placeholder="TKR-XXXX-XXXX"><button type="button" id="tk-acak" class="tombol kecil">Acak</button></span></label>
      <label>Web<select id="tk-app"><option value="ALSTORE">ALSTORE</option><option value="ALXITTER">ALXITTER</option></select></label>
      <label>Jenis<select id="tk-jenis"><option value="saldo">Saldo</option><option value="key">Key produk</option></select></label>
      <label class="f-saldo">Nominal (Rp)<input id="tk-nilai" inputmode="numeric"></label>
      <label class="f-key" hidden>Produk<select id="tk-produk">${produk.map((p) => `<option value="${esc(p.nama)}">${esc(p.nama)}</option>`).join("")}</select></label>
      <label class="f-key" hidden>Paket<input id="tk-paket" placeholder="mis. 7 Hari"></label>
      <label class="f-key" hidden>Isi key<input id="tk-key" autocomplete="off"></label>
      <label>Berlaku sampai<input id="tk-sampai" type="date"></label>
      <div class="aksi"><button type="submit" id="tk-buat" class="tombol">Buat kode</button></div>
    </form><p id="tk-err" class="pesan-err" role="alert"></p>
    <div id="tk-daftar"></div>`);
  const err = el.querySelector("#tk-err");
  const jenis = el.querySelector("#tk-jenis");
  const atur = () => {
    el.querySelectorAll(".f-saldo").forEach((x) => { x.hidden = jenis.value !== "saldo"; });
    el.querySelectorAll(".f-key").forEach((x) => { x.hidden = jenis.value !== "key"; });
  };
  jenis.addEventListener("change", atur);
  el.querySelector("#tk-acak").addEventListener("click", () => { el.querySelector("#tk-kode").value = buatKodeAcak(); });

  async function muat() {
    const [rows, profil] = await Promise.all([
      api.select("redeem_codes", { select: "kode,jenis,nilai,produk,paket,sampai,dipakai_oleh,waktu,created_at,app", order: "created_at.desc" }),
      api.select("profiles", { select: "id,username" }),
    ]);
    if (!ctx.aktif()) return;
    const nama = namaUser(profil);
    el.querySelector("#tk-daftar").innerHTML = rows.length ? `<div class="daftar-kartu">${rows.map((r) => {
      const isi = r.jenis === "saldo" ? rupiah(r.nilai) : `Key ${esc(r.produk ?? "")} ${esc(r.paket ?? "")}`;
      const status = r.dipakai_oleh ? `Ditukar oleh ${esc(nama(r.dipakai_oleh))} (${esc(tanggal(r.waktu))})` : "Belum dipakai";
      return `<div class="item" data-tukar="${esc(r.kode)}"><div><strong>${esc(r.kode)}</strong><small>${esc(r.app ?? "")} · ${isi} · ${status}${r.sampai ? " · sampai " + esc(r.sampai) : ""}</small></div></div>`;
    }).join("")}</div>` : '<p class="kosong">Belum ada data.</p>';
  }

  el.querySelector("#tk-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    err.textContent = "";
    const v = (s) => el.querySelector(s).value;
    const h = cekTukar({ kode: v("#tk-kode"), app: v("#tk-app"), jenis: v("#tk-jenis"), nilai: v("#tk-nilai"), produk: v("#tk-produk"), paket: v("#tk-paket"), key: v("#tk-key"), sampai: v("#tk-sampai") });
    if (!h.ok) { err.textContent = h.pesan; return; }
    const b = el.querySelector("#tk-buat");
    b.disabled = true;
    try {
      await api.insert("redeem_codes", h.data);
      toast("Kode dibuat.");
      el.querySelector("#tk-kode").value = "";
      el.querySelector("#tk-nilai").value = "";
      el.querySelector("#tk-key").value = "";
      await muat();
    } catch (e) { if (!(e && e.status === 401)) err.textContent = pesanGalat(e); } finally { b.disabled = false; }
  });
  await muat();
}
