# Dashboard Admin ALSTORE + ALXITTER Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dashboard admin responsif (gaya Fluorite) untuk mengelola ALSTORE dan ALXITTER dari satu situs di folder `dashboard/` repo `Cs`.

**Architecture:** Situs statis HTML/CSS/ES-module tanpa build. Browser login ke Supabase Auth (email + password, sama seperti web Al), lalu memanggil edge function `admin` yang memverifikasi `profiles.is_admin` dan membaca/menulis dengan service role. Logika murni (format, statistik, router, validasi) dipisah ke modul kecil yang dites dengan `node --test`.

**Tech Stack:** HTML, CSS (grid + breakpoint), JavaScript ES modules, `@supabase/supabase-js` tidak dipakai (fetch langsung ke `/auth/v1` dan `/functions/v1`), Deno edge function (`index.ts`) + `lib.js` murni, Node 20+ test runner.

**Spec:** `docs/superpowers/specs/2026-12-20-admin-dashboard-design.md`

## Global Constraints

- Semua file dashboard di `dashboard/`; function di `supabase/functions/admin/`. File APK/zip yang sudah ada di root tidak disentuh.
- Tanpa build step dan tanpa framework.
- Service-role key tidak pernah ada di browser; hanya URL `https://ajtlmaltpzxduqzgfvum.supabase.co` dan publishable key.
- Hanya `profiles.is_admin = true` yang dapat data; selain itu 403 tanpa baris data.
- Switch app: `ALSTORE` / `ALXITTER` / `SEMUA` (nilai kolom `app` persis `ALSTORE`, `ALXITTER`).
- Responsif: sidebar penuh di layar lebar, tab bawah di HP, tabel jadi kartu di layar sempit; terang dan gelap.
- Bahasa antarmuka: Indonesia.
- Deploy edge function dan perubahan Supabase hanya setelah pemilik mengizinkan.
- Omzet = jumlah `orders.total` berstatus `lunas` (pilihan saya, tidak ada di spec; ubah di `stats.js` kalau salah).

## Review Focus

- Token bukan admin / token kedaluwarsa: function balas 403/401, dashboard kembali ke layar login, tanpa data tersisa di layar.
- Data kosong (0 order, 0 topup): kartu tampil `0` / `Rp 0`, grafik datar, tidak ada `NaN` atau `undefined`.
- Mode `SEMUA`: total sama dengan ALSTORE + ALXITTER.
- Kolom null (`paid_at`, `qris_image`, `promo`): tampil `-`, tidak error.
- Layar 320px: tidak ada scroll horizontal; angka rupiah besar (miliaran) tidak memecah kartu.

---

### Task 1: Format dan statistik (logika murni)

**Files:**
- Create: `dashboard/js/format.js`, `dashboard/js/stats.js`
- Test: `dashboard/tests/format.test.js`, `dashboard/tests/stats.test.js`

**Interfaces:**
- Produces: `rupiah(n: number | null): string`, `tanggal(iso: string | null): string`,
  `ringkasan(orders, topups, users, now: Date): {omzet:number, orderLunas:number, orderMenunggu:number, topupLunas:number, userBaru24j:number}`,
  `seriJam(rows, field: 'total'|'nominal'|null, jam: number, now: Date): {label:string, nilai:number}[]`,
  `seriHari(rows, field, hari: number, now: Date): {label:string, nilai:number}[]` (`field null` = hitung baris).

- [ ] **Step 1: Write failing tests.** `format.test.js`: `rupiah(1234567) === "Rp 1.234.567"`, `rupiah(0) === "Rp 0"`, `rupiah(null) === "-"`, `rupiah(2500000000) === "Rp 2.500.000.000"`; `tanggal(null) === "-"`, `tanggal("2026-12-20T11:47:00Z")` berisi `"20 Des 2026"`. `stats.test.js`: `ringkasan([], [], [], now)` semua `0` (bukan `NaN`); order `lunas` 10000 + `menunggu` 5000 → `omzet 10000`, `orderLunas 1`, `orderMenunggu 1`; `seriJam(rows, 'total', 12, now)` panjang 12, bucket terakhir = jam sekarang; `seriHari(..., 7, now)` panjang 7.
- [ ] **Step 2: Run** `node --test dashboard/tests/` → FAIL (modul belum ada).
- [ ] **Step 3: Implement** kedua modul sesuai signature; `rupiah` memakai `Intl.NumberFormat("id-ID")`; `tanggal` memakai zona waktu browser; bucket jam/hari memakai waktu lokal.
- [ ] **Step 4: Run** `node --test dashboard/tests/` → PASS.
- [ ] **Step 5: Commit** `git add dashboard/js dashboard/tests && git commit -m "dashboard: format dan statistik"`

### Task 2: Router, grafik SVG, tabel/kartu (logika tampilan murni)

**Files:**
- Create: `dashboard/js/router.js`, `dashboard/js/chart.js`, `dashboard/js/table.js`
- Test: `dashboard/tests/router.test.js`, `dashboard/tests/chart.test.js`, `dashboard/tests/table.test.js`

**Interfaces:**
- Consumes: `rupiah`, `tanggal` dari Task 1.
- Produces: `parseHash(hash: string): {page: string, app: "ALSTORE"|"ALXITTER"|"SEMUA"}`; `areaChartSvg(values: number[], opts: {width:number,height:number}): string`; `renderTable(columns: {key:string,label:string,format?:(v:any,row:any)=>string}[], rows: object[]): string` (satu markup berisi `<table>` dan daftar `.kartu`; CSS memilih salah satu).

- [ ] **Step 1: Write failing tests.** `parseHash("")` → `{page:"dashboard",app:"SEMUA"}`; `parseHash("#/order?app=ALSTORE")` → `{page:"order",app:"ALSTORE"}`; `parseHash("#/order?app=lain")` → app `SEMUA`; `areaChartSvg([], …)` dan `areaChartSvg([0,0,0], …)` tidak mengandung `NaN`; `areaChartSvg([1,5,2], …)` berisi `<svg`; `renderTable` dengan nilai `null` menampilkan `-`, dan HTML di dalam sel di-escape (`<script>` jadi `&lt;script&gt;`).
- [ ] **Step 2: Run** `node --test dashboard/tests/` → FAIL.
- [ ] **Step 3: Implement** ketiganya; `areaChartSvg` menangani nilai maksimum 0 tanpa pembagian nol; `renderTable` meng-escape semua nilai.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "dashboard: router, grafik, tabel"` (pakai `git add` per path).

### Task 3: Edge function `admin` (baca + tulis, pure `lib.js`)

**Files:**
- Create: `supabase/functions/admin/lib.js`, `supabase/functions/admin/index.ts`
- Test: `supabase/functions/admin/lib.test.js`

**Interfaces:**
- Produces (`lib.js`): `class HttpError extends Error {status:number}`; `RESOURCES: Record<string,{table:string, order:string, appColumn:string|null}>` dengan kunci `order→orders (app)`, `topup→topups (app)`, `user→profiles (null)`, `produk→products`, `paket→product_packages`, `redeem→redeem_codes (app)`, `transfer→wallet_transfers (source_app/target_app)`; `parseQuery(url: URL): {app: "ALSTORE"|"ALXITTER"|null, dari: string|null, sampai: string|null, limit: number}` (limit default 200, maksimum 1000, app tidak dikenal → `HttpError(400)`); `adminOk(profile: {is_admin?: boolean} | null): boolean`; `validateHarga(b): {package_id:string, harga:number}` (harga integer 1–100000000); `validateStok(b): {package_id:string, stok:number}` (integer ≥ 0); `validateRedeem(b): {kode,jenis,nilai,produk?,paket?,key?,sampai?,app}` (`jenis` `saldo`|`key`, `nilai` 1000–10000000, `app` salah satu dari dua).
- `index.ts`: Deno, pola sama dengan `toko-alstore/index.ts` (CORS, `createClient` service role, ambil user dari header `Authorization` via `db.auth.getUser`). Rute: `GET /admin/<resource>` memakai `RESOURCES`; `POST /admin/produk/harga`, `/produk/stok`, `/redeem`. Respon `{data}` atau `{error}`.

- [ ] **Step 1: Write failing tests** di `lib.test.js`: `parseQuery` default limit 200; limit 99999 → 1000; `?app=XYZ` melempar `HttpError` status 400; `adminOk(null)` dan `adminOk({is_admin:false})` → `false`, `adminOk({is_admin:true})` → `true`; `validateHarga({package_id:"a",harga:0})` melempar 400; `validateRedeem({jenis:"saldo",nilai:500,...})` melempar 400, nilai 5000 valid; `RESOURCES` tidak punya kunci `kunci_internal` atau `telegram_*` (allowlist).
- [ ] **Step 2: Run** `node --test supabase/functions/admin/` → FAIL.
- [ ] **Step 3: Implement** `lib.js`, lalu `index.ts` yang memakainya; request tanpa token valid → 401, token valid tapi bukan admin → 403 sebelum query apa pun.
- [ ] **Step 4: Run** `node --test supabase/functions/admin/` → PASS.
- [ ] **Step 5: Commit** `git commit -m "admin function: lib dan handler"`.
- [ ] **Step 6 (butuh izin pemilik): Deploy** dengan `mcp__Supabase__deploy_edge_function` (project `ajtlmaltpzxduqzgfvum`, nama `admin`, `verify_jwt` true). Verifikasi: `curl` tanpa token → 401; dengan token non-admin → 403; dengan token admin → `{data:[…]}`. Jangan deploy sebelum pemilik bilang boleh.

### Task 4: Klien API dan login

**Files:**
- Create: `dashboard/js/api.js`, `dashboard/js/config.js`
- Test: `dashboard/tests/api.test.js`

**Interfaces:**
- Consumes: function `admin` (Task 3).
- Produces: `createApi({url: string, key: string, fetchFn?: typeof fetch, storage?: Storage}): {login(email:string, password:string): Promise<void>, logout(): void, isLoggedIn(): boolean, get(resource:string, params?:object): Promise<any[]>, post(path:string, body:object): Promise<any>}`; `class ApiError extends Error {status:number}`; `config.js` mengekspor `SUPABASE_URL` dan `SUPABASE_KEY` (publishable key diambil via `mcp__Supabase__get_publishable_keys`).
- Login: `POST {url}/auth/v1/token?grant_type=password`; request data: `{url}/functions/v1/admin/<resource>?app=…` dengan header `Authorization: Bearer <access_token>` dan `apikey`.

- [ ] **Step 1: Write failing tests** dengan `fetchFn` palsu: login sukses menyimpan token dan `isLoggedIn()` true; `get("order",{app:"ALSTORE"})` memanggil URL berisi `/admin/order?app=ALSTORE` dengan header Bearer; respon 401 atau 403 menghapus token dan melempar `ApiError` dengan status tersebut; login gagal melempar `ApiError` tanpa menyimpan token.
- [ ] **Step 2: Run** `node --test dashboard/tests/` → FAIL.
- [ ] **Step 3: Implement** `api.js` dan `config.js`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "dashboard: klien API dan login"`.

### Task 5: Shell responsif dan halaman Dashboard

**Files:**
- Create: `dashboard/index.html`, `dashboard/css/app.css`, `dashboard/js/app.js`, `dashboard/js/pages/dashboard.js`, `dashboard/js/pages/login.js`
- Test: `dashboard/tests/layout.spec.mjs` (Playwright, jalan terhadap `dashboard/` yang disajikan statis dengan data palsu lewat `?demo=1` yang mengganti `createApi` dengan data contoh)

**Interfaces:**
- Consumes: `parseHash`, `areaChartSvg`, `renderTable`, `ringkasan`, `seriJam`, `seriHari`, `createApi`.
- Produces: `app.js` merender layar login atau shell (sidebar, switch app, toggle tema, area konten); `pages/*.js` masing-masing mengekspor `render(ctx: {api, app, el: HTMLElement}): Promise<void>`.
- Halaman Dashboard: 4 kartu (Omzet, Order lunas, Topup lunas, User baru 24 jam), grafik 12 jam dan 7 hari, daftar order terbaru.

- [ ] **Step 1: Write failing test.** Untuk lebar 1280 / 768 / 390 / 320: halaman `?demo=1#/dashboard` tidak punya scroll horizontal (`document.documentElement.scrollWidth <= window.innerWidth`); di 1280 sidebar terlihat dan tab bawah tersembunyi, di 390 sebaliknya; tombol tema mengubah atribut `data-tema` di `<html>`; login dengan token kedaluwarsa (demo menyimulasikan 401) menampilkan layar login.
- [ ] **Step 2: Run** `npx playwright test dashboard/tests/layout.spec.mjs` → FAIL (pasang Playwright dan Chromium bila belum ada, di luar repo).
- [ ] **Step 3: Implement** semua file di atas; CSS memakai variabel warna untuk terang/gelap dan breakpoint ±900px; kartu memakai `grid-template-columns: repeat(auto-fit, minmax(150px, 1fr))`.
- [ ] **Step 4: Run** → PASS; ambil screenshot 1280 dan 390 untuk dilihat pemilik.
- [ ] **Step 5: Commit** `git commit -m "dashboard: shell responsif dan halaman dashboard"`.

### Task 6: Halaman daftar (Order, Topup, Pengguna, Redeem, Transfer)

**Files:**
- Create: `dashboard/js/pages/order.js`, `topup.js`, `user.js`, `redeem.js`, `transfer.js`
- Modify: `dashboard/js/app.js` (daftar rute), `dashboard/tests/layout.spec.mjs`

**Interfaces:**
- Consumes: `api.get`, `renderTable`, `rupiah`, `tanggal`, `render(ctx)` dari Task 5.
- Produces: tiap halaman memakai kolom tetap: Order (`id`, `produk`, `paket`, `total`, `status`, `app`, `created_at`), Topup (`id`, `nominal`, `status`, `app`, `created_at`, `paid_at`), Pengguna (`uid`, `username`, `saldo_alstore`, `saldo_alxitter`, `is_admin`), Redeem (`kode`, `jenis`, `nilai`, `app`, `sampai`, `dipakai_oleh`), Transfer (`created_at`, `sender_uid`, `recipient_uid`, `source_app`, `target_app`, `amount`). Pencarian teks sederhana di sisi klien.

- [ ] **Step 1: Extend failing tests** di spec: tiap rute `#/order`, `#/topup`, `#/user`, `#/redeem`, `#/transfer` (mode demo) merender tabel, di 390px tampil sebagai kartu tanpa scroll horizontal, nilai `null` tampil `-`; mode `SEMUA` menampilkan jumlah baris = jumlah ALSTORE + ALXITTER pada data demo.
- [ ] **Step 2: Run** `npx playwright test dashboard/tests/layout.spec.mjs` → FAIL.
- [ ] **Step 3: Implement** kelima halaman dan daftarkan di `app.js`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "dashboard: halaman daftar"`.

### Task 7: Produk dan harga + buat kode redeem

**Files:**
- Create: `dashboard/js/pages/produk.js`
- Modify: `dashboard/js/pages/redeem.js` (form buat kode), `dashboard/js/app.js`, `dashboard/tests/layout.spec.mjs`

**Interfaces:**
- Consumes: `api.get("produk")`, `api.get("paket")`, `api.post("produk/harga", {package_id, harga})`, `api.post("produk/stok", {package_id, stok})`, `api.post("redeem", {...})` (Task 3).
- Produces: `produk.js` menampilkan produk dengan paketnya; edit harga/stok inline dengan konfirmasi sebelum kirim; form redeem (kode, jenis, nilai, app, sampai opsional). Saldo pengguna hanya dibaca (tidak ada aksi tulis).

- [ ] **Step 1: Extend failing tests** (mode demo): mengubah harga ke `0` ditolak di klien dengan pesan; harga valid memanggil `post` dengan `package_id` dan `harga` angka; form redeem dengan nilai 500 ditolak; tombol simpan tidak aktif saat request berjalan (cegah klik ganda).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** halaman dan form.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "dashboard: produk, harga, dan kode redeem"`.

### Task 8: Dokumentasi dan penyerahan

**Files:**
- Create: `dashboard/README.md`
- Modify: tidak ada

**Interfaces:**
- Consumes: semua task sebelumnya.

- [ ] **Step 1: Tulis `dashboard/README.md`:** cara menjalankan lokal (`python3 -m http.server -d dashboard`), cara mencoba demo (`?demo=1`), cara deploy function `admin`, dan daftar menu.
- [ ] **Step 2: Jalankan semua tes:** `node --test dashboard/tests/ supabase/functions/admin/` dan `npx playwright test dashboard/tests/layout.spec.mjs` → semua PASS.
- [ ] **Step 3: Commit** `git add dashboard/README.md && git commit -m "dashboard: dokumentasi"`.
- [ ] **Step 4 (butuh izin pemilik): Push** branch `dashboard-admin` ke `Ervin2809/Cs` dan tanyakan apakah mau PR atau langsung ke `main`.

---

## Self-review

- **Spec coverage:** switch app (Task 1, 2, 5), semua halaman (Task 5, 6, 7), login admin dan 403 (Task 3, 4), responsif dan tema (Task 5), function `admin` + izin deploy (Task 3), tanpa menyentuh APK (Global Constraints).
- **Konsistensi tipe:** `parseHash` mengembalikan `app` yang sama dengan `parseQuery` di function; `render(ctx)` dipakai seragam semua halaman.
- **Proporsi:** kode lengkap tidak ditulis di plan; hanya signature, nama tes, dan nilai dari spec.
