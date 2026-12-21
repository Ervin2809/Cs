import { esc } from "../html.js";
import { susunHadiah } from "../validasi.js";
import { toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

const PERIODE = [["minggu", "Mingguan"], ["bulan", "Bulanan"], ["semua", "Sepanjang waktu"]];

export async function render(ctx) {
  const { api, el } = ctx;
  const rows = await api.select("prizes", { select: "periode,juara,hadiah" });
  if (!ctx.aktif()) return;
  const nilai = (p, j) => rows.find((r) => r.periode === p && Number(r.juara) === j)?.hadiah ?? "";
  tulis(ctx, `${judul("Hadiah juara", "Hadiah untuk juara 1 sampai 3 tiap periode. Kosongkan untuk menghapus.")}
    <div class="grid-panel">${PERIODE.map(([p, nama]) => `<section class="panel"><h2>${nama}</h2>${[1, 2, 3].map((j) => `
      <label>Juara ${j}<input data-periode="${p}" data-juara="${j}" value="${esc(nilai(p, j))}" maxlength="80"></label>`).join("")}</section>`).join("")}</div>
    <div class="aksi"><button type="button" id="hd-simpan" class="tombol">Simpan hadiah</button></div><p id="hd-err" class="pesan-err" role="alert"></p>`);
  const b = el.querySelector("#hd-simpan");
  b.addEventListener("click", async () => {
    const entri = [...el.querySelectorAll("[data-periode]")].map((i) => ({ periode: i.dataset.periode, juara: Number(i.dataset.juara), teks: i.value }));
    el.querySelector("#hd-err").textContent = "";
    b.disabled = true;
    try { await api.rpc("simpan_hadiah", { p_hadiah: susunHadiah(entri) }); toast("Hadiah tersimpan."); }
    catch (e) { if (!(e && e.status === 401)) { const x = el.querySelector("#hd-err"); if (x) x.textContent = pesanGalat(e); }; }
    finally { b.disabled = false; }
  });
}
