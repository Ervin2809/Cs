import { SUPABASE_URL, SUPABASE_KEY, DRIP_URL, PROJECT_ID } from "./config.js";
import { createApi } from "./api.js";
import { createMcpApi, createRunSql } from "./api-mcp.js";
import { createDemoApi } from "./demo.js";
import { buatStore } from "./data.js";
import { parseHash } from "./router.js";
import { esc } from "./html.js";
import * as ui from "./ui.js";

const MENU = [
  ["Ringkasan", [["dashboard", "Dashboard", "▦"]]],
  ["Transaksi", [["order", "Order", "🧾"], ["manual-order", "Konfirmasi Manual", "✍️"], ["topup", "Top-up", "💳"], ["user", "User", "👤"]]],
  ["Akun", [["akun", "Akun per web", "🗂"], ["gabungan", "Gabungan", "🔗"]]],
  ["Kelola", [["reseller", "Atur reseller", "🤝"], ["harga-member", "Harga reseller", "🏷"], ["modal-drip", "Modal Drip", "💧"], ["promo", "Kode promo", "🎟"], ["tukar", "Tukar kode", "🎁"], ["hadiah", "Hadiah juara", "🏆"]]],
  ["Sistem", [["maintenance", "Maintenance Mode", "🛠"]]],
];
const JUDUL = Object.fromEntries(MENU.flatMap(([, m]) => m.map(([k, n]) => [k, n])));

const root = document.getElementById("app");
const q = new URLSearchParams(location.search);
let api, store, token = 0, app = "SEMUA";

try { const t = localStorage.getItem("tema"); document.documentElement.dataset.tema = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "gelap" : "terang"); } catch { /* abaikan */ }

async function pilihApi() {
  const demo = q.get("demo");
  if (demo) return createDemoApi({ mode: demo === "mcp" ? "mcp" : "rest", kosong: demo === "kosong", kedaluwarsa: demo === "kedaluwarsa", lambat: Number(q.get("lambat")) || 0 });
  if (globalThis.claude && typeof globalThis.claude.use === "function") {
    const mcp = await globalThis.claude.use("mcp");
    if (!mcp) throw new Error("Konektor Supabase belum aktif untuk halaman ini. Buka lewat claude.ai dan izinkan konektor Supabase.");
    return createMcpApi({ runSql: createRunSql(mcp, PROJECT_ID) });
  }
  return createApi({ url: SUPABASE_URL, key: SUPABASE_KEY, workerUrl: DRIP_URL });
}

function tampilLogin(pesan = "") {
  token++;
  root.innerHTML = `<main class="login"><form id="form-login" class="kotak-login"><h1>Dashboard Admin</h1><p>ALSTORE + ALXITTER</p>
    <label>Email<input id="login-email" type="email" autocomplete="username" required></label>
    <label>Kata sandi<input id="login-sandi" type="password" autocomplete="current-password" required></label>
    <p class="pesan-err" id="login-err" role="alert">${esc(pesan)}</p><button class="tombol" type="submit">Masuk</button></form></main>`;
  const f = document.getElementById("form-login");
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = f.querySelector("button");
    b.disabled = true;
    try { await api.login(f.querySelector("#login-email").value.trim(), f.querySelector("#login-sandi").value); store = buatStore(api); mulai(); }
    catch (er) { document.getElementById("login-err").textContent = ui.pesanGalat(er); b.disabled = false; }
  });
}

function tautan(k, n, ikon) { return `<a href="#${k}" data-nav="${k}"><span class="ik" aria-hidden="true">${ikon}</span><span>${esc(n)}</span></a>`; }

function mulai() {
  const sidebar = MENU.map(([g, m]) => `<p class="grup">${esc(g)}</p>${m.map(([k, n, i]) => tautan(k, n, i)).join("")}`).join("");
  const bawah = MENU.flatMap(([, m]) => m).map(([k, n, i]) => tautan(k, n, i)).join("");
  root.innerHTML = `<nav class="sidebar" aria-label="Menu utama"><div class="merek">Dashboard Admin</div>${sidebar}</nav>
    <div class="utama"><header class="atas"><h2 id="judul-halaman"></h2><div class="kontrol">
      <select id="pilih-app" aria-label="Pilih web"><option value="SEMUA">SEMUA</option><option value="ALSTORE">ALSTORE</option><option value="ALXITTER">ALXITTER</option></select>
      <button type="button" id="segarkan" class="tombol sekunder kecil">Muat ulang</button>
      <button type="button" id="tema" class="tombol sekunder kecil" aria-label="Ganti tema">Tema</button>
      ${api.mode === "mcp" ? "" : '<button type="button" id="keluar" class="tombol sekunder kecil">Keluar</button>'}
    </div></header><main id="konten" data-halaman="" data-siap="0"></main></div>
    <nav class="tab-bawah" aria-label="Menu">${bawah}</nav>`;
  const sel = document.getElementById("pilih-app");
  sel.value = app;
  sel.addEventListener("change", () => { app = sel.value; render(); });
  document.getElementById("tema").addEventListener("click", () => {
    const t = document.documentElement.dataset.tema === "gelap" ? "terang" : "gelap";
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem("tema", t); } catch { /* abaikan */ }
  });
  document.getElementById("segarkan").addEventListener("click", () => { store.segarkan().catch(() => {}); render(); });
  const k = document.getElementById("keluar");
  if (k) k.addEventListener("click", () => { api.logout(); tampilLogin(); });
  render();
}

async function render() {
  const el = document.getElementById("konten");
  if (!el) return;
  const my = ++token;
  const { page } = parseHash(location.hash);
  el.dataset.halaman = page;
  el.dataset.siap = "0";
  document.getElementById("judul-halaman").textContent = JUDUL[page];
  document.querySelectorAll("[data-nav]").forEach((a) => { if (a.dataset.nav === page) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const bar = document.querySelector("nav.tab-bawah [aria-current]");
  if (bar && bar.scrollIntoView) bar.scrollIntoView({ inline: "center", block: "nearest" });
  try {
    const mod = await import(`./pages/${page}.js`);
    await mod.render({ api, app, el, data: store, ui, aktif: () => my === token, muat: () => render() });
  } catch (e) {
    if (my !== token || (e && e.status === 401)) return;
    el.innerHTML = `<div class="galat"><p>${esc(ui.pesanGalat(e))}</p><button type="button" class="tombol" id="ulang">Coba lagi</button></div>`;
    document.getElementById("ulang").addEventListener("click", () => { store.segarkan().catch(() => {}); render(); });
  }
  if (my === token) el.dataset.siap = "1";
}

async function awal() {
  try { api = await pilihApi(); } catch (e) { root.innerHTML = `<main class="login"><div class="kotak-login"><h1>Tidak bisa dibuka</h1><p>${esc(ui.pesanGalat(e))}</p></div></main>`; return; }
  store = buatStore(api);
  api.onExpired(() => tampilLogin("Sesi habis. Masuk lagi."));
  addEventListener("hashchange", () => { if (document.getElementById("konten")) render(); });
  if (api.mode === "rest" && !api.isLoggedIn()) tampilLogin(); else mulai();
}
awal();
