import { esc } from "../html.js";
import { rupiah, tanggal } from "../format.js";
import { filterApp } from "../data.js";
import { ringkasan, seri } from "../stats.js";
import { areaChartSvg, barChartSvg } from "../chart.js";
import { muatSaldoDrip } from "../modal.js";
import { renderTable } from "../table.js";
import { banner, judul, tulis, peringatanModal, namaUser } from "./util.js";

const RENTANG = { "12j": { jam: 12 }, "7h": { hari: 7 }, "30h": { hari: 30 } };
const NAMA_RENTANG = { "12j": "12 jam", "7h": "7 hari", "30h": "30 hari" };
let rentang = "7h";

const kpi = (id, label, nilai, teks, kelas = "", catatan = "") =>
  `<div class="kpi ${kelas}" data-kpi="${id}" data-nilai="${esc(nilai)}"><span class="kl">${esc(label)}</span><strong>${esc(teks)}</strong>${catatan ? `<small>${esc(catatan)}</small>` : ""}</div>`;

function kartuGrafik(id, judulTeks, seriData, jenis, warna) {
  const nilai = seriData.map((s) => s.nilai);
  const total = nilai.reduce((a, b) => a + b, 0);
  const labels = seriData.map((s) => s.label);
  const svg = (jenis === "area" ? areaChartSvg : barChartSvg)(nilai, { width: 600, height: 160, warna, labels, label: judulTeks });
  const ujung = labels.length ? `<span>${esc(labels[0])}</span><span>${esc(labels[labels.length - 1])}</span>` : "";
  return `<section class="kartu-grafik" data-chart="${id}" data-n="${seriData.length}"><header><h3>${esc(judulTeks)}</h3><strong>${esc(rupiah(total))}</strong></header><div class="chart">${svg}</div><footer>${ujung}</footer></section>`;
}

function grafikHtml(d, app, riwayat, now) {
  const orders = filterApp(d.orders, app);
  const mode = RENTANG[rentang];
  const s = (f) => seri(orders, f, mode, now);
  const saldo = riwayat.map((r) => ({ label: tanggal(r.at ?? r.created_at), nilai: Number(r.idr) || 0 }));
  const saldoKartu = kartuGrafik("saldo-drip", "Saldo Drip", saldo, "area", "var(--aksen)");
  const kosongSaldo = riwayat.length ? "" : '<p class="catatan">Belum ada riwayat saldo Drip.</p>';
  return `<div class="grid-grafik">
    ${kartuGrafik("omzet", "Omzet (order lunas)", s("total"), "area", "var(--aksen)")}
    ${kartuGrafik("untung", "Keuntungan", s("untung"), "bar", "var(--ok)")}
    ${kartuGrafik("modal", "Modal Drip terpakai", s("modal"), "bar", "var(--aksen2)")}
    ${kartuGrafik("rugi", "Rugi", s("rugi"), "bar", "var(--rugi)")}
    <div>${saldoKartu}${kosongSaldo}</div>
  </div>`;
}

export async function render(ctx) {
  const { api, app, el, data } = ctx;
  const d = await data.ambil();
  const saldo = await muatSaldoDrip(api);
  let riwayat = [];
  try { riwayat = await api.select("drip_saldo_log", { order: "at.asc" }); } catch (e) { if (e && e.status === 401) throw e; }
  if (!ctx.aktif()) return;

  const now = new Date();
  const orders = filterApp(d.orders, app);
  const topups = filterApp(d.topups, app);
  const r = ringkasan(orders, topups, d.profiles, now);
  const nama = namaUser(d.profiles);
  const peringatan = [...peringatanModal(api, d)];
  if (saldo === null) peringatan.push("Saldo Drip tidak tersedia di mode ini.");
  const sendiri = (a) => ringkasan(filterApp(d.orders, a), filterApp(d.topups, a), d.profiles, now);

  const perWeb = ["ALSTORE", "ALXITTER"].map((a) => {
    const x = sendiri(a);
    return `<tr data-perweb="${a}"><th>${a}</th><td>${esc(rupiah(x.omzet))}</td><td>${esc(rupiah(x.modal))}</td><td class="${x.untung < 0 ? "neg" : "pos"}">${esc(rupiah(x.untung))}</td><td class="neg">${esc(rupiah(x.rugi))}</td><td>${x.orderLunas}</td><td>${esc(rupiah(x.topupLunas))}</td></tr>`;
  }).join("");

  const orderRugi = orders.filter((o) => o.untung != null && o.untung < 0).slice(0, 10).map((o) => ({ ...o, user: nama(o.user_id), rugi: -o.untung }));
  const kolomRugi = [
    { key: "created_at", label: "Waktu", format: tanggal },
    { key: "app", label: "Web" },
    { key: "user", label: "User" },
    { key: "produk", label: "Produk" },
    { key: "paket", label: "Paket" },
    { key: "total", label: "Jual", format: rupiah },
    { key: "modal", label: "Modal", format: rupiah },
    { key: "rugi", label: "Rugi", format: rupiah, cls: () => "neg" },
  ];

  tulis(ctx, `${judul("Dashboard", app === "SEMUA" ? "Gabungan ALSTORE + ALXITTER" : app)}
    ${banner(peringatan)}
    <div class="kpi-grid">
      ${kpi("omzet", "Omzet", r.omzet, rupiah(r.omzet))}
      ${kpi("modal", "Modal", r.modal, rupiah(r.modal), "", r.orderTanpaModal ? `${r.orderTanpaModal} order tanpa modal` : "")}
      ${kpi("untung", "Untung", r.untung, rupiah(r.untung), r.untung < 0 ? "neg" : "pos")}
      ${kpi("rugi", "Rugi", r.rugi, rupiah(r.rugi), "neg")}
      ${kpi("order-lunas", "Order lunas", r.orderLunas, String(r.orderLunas), "", `${r.orderMenunggu} menunggu`)}
      ${kpi("topup-lunas", "Top-up lunas", r.topupLunas, rupiah(r.topupLunas))}
      ${kpi("user-baru", "User baru 24 jam", r.userBaru24j, String(r.userBaru24j))}
      ${kpi("saldo-drip", "Saldo Drip", saldo ? saldo.idr : "", saldo ? rupiah(saldo.idr) : "Tidak tersedia", "", saldo ? `$${saldo.usd}` : "")}
    </div>
    <div class="bar-rentang" role="group" aria-label="Rentang grafik">${Object.keys(RENTANG).map((k) => `<button type="button" class="chip${k === rentang ? " on" : ""}" data-rentang="${k}">${NAMA_RENTANG[k]}</button>`).join("")}</div>
    <div id="area-grafik">${grafikHtml(d, app, riwayat, now)}</div>
    <h2>Per web</h2>
    <div class="scroll-x"><table class="tabel-kecil"><thead><tr><th>Web</th><th>Omzet</th><th>Modal</th><th>Untung</th><th>Rugi</th><th>Order lunas</th><th>Top-up</th></tr></thead><tbody>${perWeb}</tbody></table></div>
    <h2>Order rugi</h2>
    <div id="order-rugi">${renderTable(kolomRugi, orderRugi, { kelasBaris: () => "rugi" })}</div>`);

  el.querySelectorAll("[data-rentang]").forEach((b) => {
    b.addEventListener("click", () => {
      rentang = b.dataset.rentang;
      el.querySelectorAll("[data-rentang]").forEach((x) => x.classList.toggle("on", x === b));
      el.querySelector("#area-grafik").innerHTML = grafikHtml(d, app, riwayat, new Date());
    });
  });
}
