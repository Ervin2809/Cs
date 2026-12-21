// Tes tampilan dengan Playwright terhadap ?demo=... (data rekaan, tanpa server nyata).
// Jalankan: PW=/path/ke/playwright/index.mjs node --test dashboard/tests/layout.spec.mjs
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };

let server, browser, BASE;

before(async () => {
  const { chromium } = await import(process.env.PW || "playwright");
  server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const f = path.join(akar, u.pathname === "/" ? "index.html" : u.pathname);
    if (!f.startsWith(akar) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("tidak ada"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  BASE = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
});

after(async () => {
  await browser?.close();
  await new Promise((r) => server?.close(r));
});

async function baru(lebar = 1280, tinggi = 900) {
  const ctx = await browser.newContext({ viewport: { width: lebar, height: tinggi } });
  const page = await ctx.newPage();
  page.galat = [];
  page.on("pageerror", (e) => page.galat.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") page.galat.push(m.text()); });
  page.tutup = () => ctx.close();
  return page;
}

async function buka(page, hash = "dashboard", qs = "demo=1") {
  await page.goto(`${BASE}/index.html?${qs}#${hash}`);
  await tunggu(page, hash.split("?")[0]);
}

async function tunggu(page, halaman) {
  await page.waitForSelector(`#konten[data-halaman="${halaman}"][data-siap="1"]`, { timeout: 8000 });
}

async function ke(page, halaman) {
  await page.evaluate((h) => { location.hash = h; }, halaman);
  await tunggu(page, halaman);
}

const nilai = async (page, kpi) => Number(await page.locator(`[data-kpi="${kpi}"]`).getAttribute("data-nilai"));
const panggilan = (page) => page.evaluate(() => globalThis.__demoCalls || []);
const tanpaGalat = (page) => assert.deepEqual(page.galat, []);

/* ---------- Task 4: shell dan dashboard ---------- */

for (const lebar of [1280, 768, 390, 320]) {
  test(`dashboard tidak punya scroll horizontal di lebar ${lebar}`, async () => {
    const page = await baru(lebar);
    await buka(page, "dashboard");
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert.ok(sw <= iw, `scrollWidth ${sw} > innerWidth ${iw}`);
    tanpaGalat(page);
    await page.tutup();
  });
}

test("di layar lebar sidebar tampil dan tab bawah tersembunyi", async () => {
  const page = await baru(1280);
  await buka(page);
  assert.equal(await page.locator("nav.sidebar").isVisible(), true);
  assert.equal(await page.locator("nav.tab-bawah").isVisible(), false);
  await page.tutup();
});

test("di HP tab bawah tampil dan sidebar tersembunyi", async () => {
  const page = await baru(390);
  await buka(page);
  assert.equal(await page.locator("nav.tab-bawah").isVisible(), true);
  assert.equal(await page.locator("nav.sidebar").isVisible(), false);
  await page.tutup();
});

test("menu memuat semua 12 halaman", async () => {
  const page = await baru(1280);
  await buka(page);
  const n = await page.locator("nav.sidebar a[data-nav]").count();
  assert.equal(n, 12);
  await page.tutup();
});

test("tombol tema mengganti data-tema di html", async () => {
  const page = await baru(1280);
  await buka(page);
  const awal = await page.evaluate(() => document.documentElement.dataset.tema);
  await page.click("#tema");
  const akhir = await page.evaluate(() => document.documentElement.dataset.tema);
  assert.notEqual(awal, akhir);
  await page.tutup();
});

test("dashboard menampilkan delapan kartu angka", async () => {
  const page = await baru(1280);
  await buka(page);
  for (const k of ["omzet", "modal", "untung", "rugi", "order-lunas", "topup-lunas", "user-baru", "saldo-drip"]) {
    assert.equal(await page.locator(`[data-kpi="${k}"]`).count(), 1, k);
  }
  tanpaGalat(page);
  await page.tutup();
});

test("dashboard menampilkan lima grafik dan pilihan rentang mengubah jumlah titik", async () => {
  const page = await baru(1280);
  await buka(page);
  for (const c of ["omzet", "modal", "untung", "rugi", "saldo-drip"]) assert.equal(await page.locator(`[data-chart="${c}"]`).count(), 1, c);
  await page.click('[data-rentang="12j"]');
  assert.equal(await page.locator('[data-chart="omzet"]').getAttribute("data-n"), "12");
  await page.click('[data-rentang="30h"]');
  assert.equal(await page.locator('[data-chart="omzet"]').getAttribute("data-n"), "30");
  await page.tutup();
});

test("ALSTORE ditambah ALXITTER sama dengan SEMUA untuk omzet, modal, untung", async () => {
  const page = await baru(1280);
  await buka(page);
  const hasil = {};
  for (const app of ["ALSTORE", "ALXITTER", "SEMUA"]) {
    await page.selectOption("#pilih-app", app);
    await tunggu(page, "dashboard");
    hasil[app] = { omzet: await nilai(page, "omzet"), modal: await nilai(page, "modal"), untung: await nilai(page, "untung") };
  }
  for (const k of ["omzet", "modal", "untung"]) assert.equal(hasil.ALSTORE[k] + hasil.ALXITTER[k], hasil.SEMUA[k], k);
  assert.ok(hasil.SEMUA.omzet > 0);
  await page.tutup();
});

test("dashboard menampilkan rugi dari order di bawah modal dan daftarnya", async () => {
  const page = await baru(1280);
  await buka(page);
  assert.ok((await nilai(page, "rugi")) >= 1000);
  assert.ok((await page.locator("#order-rugi tr.rugi, #order-rugi .kartu.rugi").count()) >= 1);
  await page.tutup();
});

test("tabel per web menampilkan ALSTORE dan ALXITTER", async () => {
  const page = await baru(1280);
  await buka(page);
  assert.equal(await page.locator('[data-perweb="ALSTORE"]').count(), 1);
  assert.equal(await page.locator('[data-perweb="ALXITTER"]').count(), 1);
  await page.tutup();
});

test("saldo Drip tampil di mode REST dan tidak tersedia di mode konektor", async () => {
  const rest = await baru(1280);
  await buka(rest);
  assert.equal(await nilai(rest, "saldo-drip"), 425000);
  await rest.tutup();
  const mcp = await baru(1280);
  await buka(mcp, "dashboard", "demo=mcp");
  assert.equal(await mcp.locator('[data-kpi="saldo-drip"]').getAttribute("data-nilai"), "");
  assert.match(await mcp.locator('[data-kpi="saldo-drip"]').innerText(), /Tidak tersedia/i);
  assert.ok((await mcp.locator(".peringatan").count()) >= 1);
  await mcp.tutup();
});

test("data kosong menampilkan Rp 0 tanpa NaN atau undefined", async () => {
  const page = await baru(1280);
  await buka(page, "dashboard", "demo=kosong");
  assert.equal(await nilai(page, "omzet"), 0);
  const teks = await page.locator("body").innerText();
  assert.equal(/NaN|undefined|Infinity/.test(teks), false);
  assert.equal(await page.locator('[data-chart="omzet"] svg').count(), 1);
  tanpaGalat(page);
  await page.tutup();
});

test("sesi kedaluwarsa mengembalikan layar login tanpa data tersisa", async () => {
  const page = await baru(1280);
  await page.goto(`${BASE}/index.html?demo=kedaluwarsa#dashboard`);
  await page.waitForSelector("#form-login", { timeout: 8000 });
  assert.equal(await page.locator("[data-kpi]").count(), 0);
  await page.tutup();
});

/* ---------- Task 5: halaman daftar, akun, gabungan ---------- */

for (const halaman of ["order", "topup", "user"]) {
  test(`halaman ${halaman} berupa tabel di laptop dan kartu di HP tanpa scroll horizontal`, async () => {
    const lebar = await baru(1280);
    await buka(lebar, halaman);
    assert.equal(await lebar.locator(".tabel table").isVisible(), true);
    assert.equal(await lebar.locator(".kartu-daftar").isVisible(), false);
    tanpaGalat(lebar);
    await lebar.tutup();
    const hp = await baru(390);
    await buka(hp, halaman);
    assert.equal(await hp.locator(".kartu-daftar").isVisible(), true);
    assert.equal(await hp.locator(".tabel table").isVisible(), false);
    const { sw, iw } = await hp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert.ok(sw <= iw);
    await hp.tutup();
  });
}

test("order meng-escape isi data dan menandai order rugi", async () => {
  const page = await baru(1280);
  await buka(page, "order");
  assert.equal(await page.evaluate(() => globalThis.__xss), undefined);
  assert.match(await page.locator(".tabel").innerText(), /<img src=x/);
  assert.ok((await page.locator(".tabel tr.rugi").count()) >= 1);
  await page.tutup();
});

test("pencarian order menyaring baris dan menampilkan pesan kosong", async () => {
  const page = await baru(1280);
  await buka(page, "order");
  await page.fill("#cari", "zzzz-tidak-ada");
  assert.match(await page.locator("#konten").innerText(), /Belum ada data/);
  await page.tutup();
});

test("akun menampilkan dua panel terpisah yang tidak ikut switch app", async () => {
  const page = await baru(1280);
  await buka(page, "akun");
  const baca = async (app) => Number(await page.locator(`[data-panel="${app}"] [data-akun="aktif"]`).getAttribute("data-nilai"));
  const a1 = await baca("ALSTORE");
  const x1 = await baca("ALXITTER");
  assert.notEqual(a1, x1);
  await page.selectOption("#pilih-app", "ALSTORE");
  await tunggu(page, "akun");
  assert.equal(await baca("ALSTORE"), a1);
  assert.equal(await baca("ALXITTER"), x1);
  await page.tutup();
});

test("gabungan menampilkan total orang unik sama dengan jumlah profil", async () => {
  const page = await baru(1280);
  await buka(page, "gabungan");
  assert.equal(await page.locator('[data-gab="orang-unik"]').getAttribute("data-nilai"), "8");
  await page.tutup();
});

/* ---------- Task 6: produk, harga member, modal Drip ---------- */

test("harga reseller menyimpan diskon persen dan menolak di atas 100", async () => {
  const page = await baru(1280);
  await buka(page, "harga-member");
  assert.equal(await page.inputValue("#rs-diskon"), "15");
  await page.fill("#rs-diskon", "150");
  await page.click("#rs-simpan");
  assert.match(await page.locator("#rs-err").innerText(), /0 sampai 100/);
  await page.fill("#rs-diskon", "20");
  await page.click("#rs-simpan");
  await page.waitForSelector(".toast");
  const u = (await panggilan(page)).filter((c) => c.fn === "update" && c.args[0] === "reseller_setting");
  assert.equal(u.length, 1);
  assert.deepEqual(u[0].args[2], { diskon: 20 });
  await page.tutup();
});

test("atur reseller: tambah email, tolak email salah dan ganda, hapus meminta konfirmasi", async () => {
  const page = await baru(1280);
  await buka(page, "reseller");
  assert.equal(await page.locator('[data-reseller="reseller1@example.com"]').count(), 1);
  await page.fill("#rs-email", "bukan-email");
  await page.click("#rs-tambah");
  assert.match(await page.locator("#rs-email-err").innerText(), /email/i);
  await page.fill("#rs-email", "  Baru@Example.com ");
  await page.click("#rs-tambah");
  await page.waitForSelector('[data-reseller="baru@example.com"]');
  await page.fill("#rs-email", "baru@example.com");
  await page.click("#rs-tambah");
  await page.waitForFunction(() => /duplicate|sudah/i.test(document.querySelector("#rs-email-err")?.innerText || ""));
  await page.locator('[data-reseller="baru@example.com"] .hapus').click();
  assert.equal(await page.locator("#dialog").isVisible(), true);
  await page.click("#dialog-batal");
  assert.equal(await page.locator('[data-reseller="baru@example.com"]').count(), 1);
  await page.locator('[data-reseller="baru@example.com"] .hapus').click();
  await page.click("#dialog-ya");
  await page.waitForSelector('[data-reseller="baru@example.com"]', { state: "detached" });
  await page.tutup();
});

test("promo menyimpan maksimal pemakaian per akun", async () => {
  const page = await baru(1280);
  await buka(page, "promo");
  await page.fill("#pr-kode", "satukali");
  await page.fill("#pr-nilai", "10");
  await page.fill("#pr-maks-akun", "1");
  await page.fill("#pr-maks-perangkat", "3");
  await page.click("#pr-buat");
  await page.waitForSelector('[data-promo="SATUKALI"]');
  const i = (await panggilan(page)).filter((c) => c.fn === "insert" && c.args[0] === "promos");
  assert.equal(i[0].args[1].maks_per_akun, 1);
  assert.equal(i[0].args[1].maks_perangkat, 3);
  assert.match(await page.locator('[data-promo="SATUKALI"]').innerText(), /1 per akun/);
  assert.match(await page.locator('[data-promo="SATUKALI"]').innerText(), /3 perangkat/);
  await page.tutup();
});

test("modal Drip menampilkan modal, harga jual, untung, dan menandai rugi", async () => {
  const page = await baru(1280);
  await buka(page, "modal-drip");
  assert.ok((await page.locator("[data-sku]").count()) >= 6);
  assert.ok((await page.locator("tr.rugi[data-sku], .kartu.rugi[data-sku]").count()) >= 1);
  assert.equal(await page.locator("#markup").count(), 0);
  await page.tutup();
});

test("modal Drip mode konektor memberi tahu perkiraan dan menyediakan markup", async () => {
  const page = await baru(1280);
  await buka(page, "modal-drip", "demo=mcp");
  assert.equal(await page.locator("#markup").count(), 1);
  assert.match(await page.locator(".peringatan").first().innerText(), /perkiraan/i);
  await page.tutup();
});

test("modal Drip menolak harga manual 0 dan menyimpan harga valid lewat worker", async () => {
  const page = await baru(1280);
  await buka(page, "modal-drip");
  const baris = page.locator('tr[data-sku="DEMO-A-1D"]');
  await baris.locator(".in-harga-manual").fill("0");
  await baris.locator(".simpan").click();
  assert.match(await baris.locator(".pesan-err").innerText(), /Rp1/);
  await baris.locator(".in-harga-manual").fill("6000");
  await baris.locator(".simpan").click();
  await page.click("#dialog-ya");
  await page.waitForSelector(".toast");
  const s = (await panggilan(page)).filter((c) => c.fn === "drip.save");
  assert.equal(s.length, 1);
  assert.deepEqual(s[0].args[0].items[0], { key: "DEMO-A-1D", price: 6000, hidden: false });
  await page.tutup();
});

/* ---------- Task 7: promo, kode tukar, hadiah ---------- */

test("promo menolak persen 150 dan membuat promo valid", async () => {
  const page = await baru(1280);
  await buka(page, "promo");
  await page.fill("#pr-kode", "baru10");
  await page.selectOption("#pr-jenis", "persen");
  await page.fill("#pr-nilai", "150");
  await page.click("#pr-buat");
  assert.match(await page.locator("#pr-err").innerText(), /1 sampai 100/);
  await page.fill("#pr-nilai", "10");
  await page.click("#pr-buat");
  await page.waitForSelector('[data-promo="BARU10"]');
  await page.tutup();
});

test("hapus promo meminta konfirmasi lebih dulu", async () => {
  const page = await baru(1280);
  await buka(page, "promo");
  await page.locator('[data-promo="HEMAT10"] .hapus').click();
  assert.equal(await page.locator("#dialog").isVisible(), true);
  await page.click("#dialog-batal");
  assert.equal(await page.locator('[data-promo="HEMAT10"]').count(), 1);
  await page.locator('[data-promo="HEMAT10"] .hapus').click();
  await page.click("#dialog-ya");
  await page.waitForSelector('[data-promo="HEMAT10"]', { state: "detached" });
  await page.tutup();
});

test("kode tukar: acak, validasi nominal, dan kode ganda menampilkan pesan server", async () => {
  const page = await baru(1280);
  await buka(page, "tukar");
  await page.click("#tk-acak");
  assert.match(await page.inputValue("#tk-kode"), /^TKR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  await page.selectOption("#tk-jenis", "saldo");
  await page.selectOption("#tk-app", "ALSTORE");
  await page.fill("#tk-nilai", "500");
  await page.click("#tk-buat");
  assert.match(await page.locator("#tk-err").innerText(), /Rp1\.000/);
  await page.fill("#tk-kode", "TKR-AAAA-BBBB");
  await page.fill("#tk-nilai", "5000");
  await page.click("#tk-buat");
  await page.waitForFunction(() => /duplicate/i.test(document.querySelector("#tk-err")?.innerText || ""));
  await page.fill("#tk-kode", "TKR-NEWW-CODE");
  await page.click("#tk-buat");
  await page.waitForSelector('[data-tukar="TKR-NEWW-CODE"]');
  await page.tutup();
});

test("daftar kode tukar menampilkan status ditukar tanpa membuka isi key", async () => {
  const page = await baru(1280);
  await buka(page, "tukar");
  const teks = await page.locator("#konten").innerText();
  assert.match(teks, /demo_user2/);
  assert.equal(/DEMO-KEY-123/.test(teks), false);
  await page.tutup();
});

test("hadiah menyimpan isian lewat rpc simpan_hadiah", async () => {
  const page = await baru(1280);
  await buka(page, "hadiah");
  await page.fill('[data-periode="bulan"][data-juara="1"]', "Key 30 Hari");
  await page.click("#hd-simpan");
  await page.waitForSelector(".toast");
  const r = (await panggilan(page)).filter((c) => c.fn === "rpc" && c.args[0] === "simpan_hadiah");
  assert.equal(r.length, 1);
  assert.equal(r[0].args[1].p_hadiah.bulan[1], "Key 30 Hari");
  assert.equal(r[0].args[1].p_hadiah.minggu[1], "Saldo Rp50.000");
  await page.tutup();
});

test("semua halaman terbuka tanpa galat JavaScript di lebar 390 dan 1280", async () => {
  for (const lebar of [390, 1280]) {
    const page = await baru(lebar);
    await buka(page, "dashboard");
    for (const h of ["order", "topup", "user", "akun", "gabungan", "reseller", "harga-member", "modal-drip", "promo", "tukar", "hadiah"]) {
      await ke(page, h);
      const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      assert.ok(sw <= iw, `${h} @${lebar}: scrollWidth ${sw} > ${iw}`);
    }
    tanpaGalat(page);
    await page.tutup();
  }
});
