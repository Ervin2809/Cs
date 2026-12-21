# Dashboard Admin ALSTORE + ALXITTER Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (pemilik memilih dikerjakan sendiri, tanpa subagent). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dashboard admin responsif (gaya Fluorite) di `dashboard/` repo `Cs` yang memuat semua fitur panel admin ALSTORE dan ALXITTER, plus grafik omzet, modal, untung, rugi, dan saldo Drip.

**Architecture:** Situs statis HTML/CSS/ES-module tanpa build. Login Supabase Auth (email + password); data dibaca/ditulis lewat REST Supabase dengan token admin (RLS dan RPC yang sudah ada), dan modal/saldo/harga Drip lewat worker `drip`. Logika murni dipisah ke modul kecil yang dites dengan `node --test`; tampilan dites dengan Playwright pada data demo.

**Tech Stack:** HTML, CSS (grid + breakpoint), JavaScript ES modules (tanpa dependensi runtime), Node 22 test runner, Playwright (hanya untuk tes tampilan, dipasang di luar repo).

**Spec:** `docs/superpowers/specs/2026-12-20-admin-dashboard-design.md`

## Global Constraints

- Semua file dashboard di `dashboard/`. File APK/zip yang sudah ada di root tidak disentuh. Repo `Al` dan `Chat` tidak diubah.
- Tanpa build step dan tanpa framework. Tidak ada service-role key di browser; hanya URL `https://ajtlmaltpzxduqzgfvum.supabase.co` dan publishable key (ambil dengan `mcp__Supabase__get_publishable_keys`).
- Nilai app persis `ALSTORE`, `ALXITTER`; mode gabungan bernama `SEMUA`.
- Worker Drip: `https://dripervin.al-store.biz.id`, `POST /admin/catalog`, `/admin/balance`, `/admin/save` dengan `Authorization: Bearer <access_token>`; body save `{items:[{key, price, hidden}]}`, `price` integer 1–100000000 atau `null`.
- RPC: `simpan_harga_member(p_harga: object)`, `simpan_hadiah(p_hadiah: object)`. Tabel tulis langsung: `promos`, `redeem_codes`, `products`, `product_packages`.
- Rumus (spec): omzet = `total` order `lunas`; modal = `jumlah` x `cost[sku]`; untung = `total` - modal; order tanpa modal dihitung terpisah; rugi = untung negatif.
- Responsif: sidebar penuh di layar lebar, tab bawah di HP, tabel jadi kartu di layar sempit; terang dan gelap; antarmuka berbahasa Indonesia.
- Perubahan Supabase/Cloudflare dan push GitHub hanya setelah pemilik mengizinkan.

## Review Focus

- Token kedaluwarsa atau akun bukan admin: kembali ke layar login, tidak ada data tersisa di layar.
- Data kosong (0 order, 0 topup, katalog Drip kosong): `Rp 0`, grafik datar, tanpa `NaN` atau `undefined`.
- `SEMUA` = ALSTORE + ALXITTER untuk omzet, modal, untung.
- Order dengan `sku` tanpa modal tidak membuat untung `NaN`; muncul sebagai "tanpa modal".
- Worker Drip tidak bisa dihubungi (CORS/jaringan): halaman Modal/Saldo menampilkan pesan, halaman lain tetap jalan.
- Layar 320px tanpa scroll horizontal; angka miliaran tidak memecah kartu.

---

### Task 1: Format dan statistik (logika murni)

**Files:** Create `dashboard/js/format.js`, `dashboard/js/stats.js`; Test `dashboard/tests/format.test.js`, `dashboard/tests/stats.test.js`

**Interfaces:**
- Produces: `rupiah(n: number | null): string`; `tanggal(iso: string | null): string`;
  `tambahModal(orders: Order[], costBySku: Record<string, number>): (Order & {modal: number | null, untung: number | null})[]` (hanya status `lunas`; `null` bila `sku` tak ada di `costBySku`);
  `ringkasan(orders, topups, users, now: Date): {omzet, modal, untung, rugi, orderLunas, orderMenunggu, orderTanpaModal, topupLunas, userBaru24j}` (orders sudah lewat `tambahModal`);
  `seri(rows, field: "total"|"modal"|"untung"|"rugi"|"nominal"|null, mode: {jam:number}|{hari:number}, now: Date): {label: string, nilai: number}[]` (`rugi` = hanya nilai `untung` negatif, ditampilkan positif; `null` = hitung baris);
  `hitungAkun(profiles, orders, topups): {ALSTORE: AkunWeb, ALXITTER: AkunWeb, gabungan: {orangUnik, diDuaWeb, hanyaAlstore, hanyaAlxitter}}` dengan `AkunWeb = {terdaftar, aktif, bersaldo, totalSaldo}`
  (terdaftar = profil dengan ID web itu; aktif = punya order/topup ber-`app` web itu, status apa pun kecuali `batal`; bersaldo = saldo web itu > 0; `diDuaWeb` = aktif di kedua web; `orangUnik` = jumlah profil).

- [ ] **Step 1: Write failing tests.** `rupiah(1234567)==="Rp 1.234.567"`, `rupiah(0)==="Rp 0"`, `rupiah(null)==="-"`, `rupiah(2500000000)==="Rp 2.500.000.000"`; `tanggal(null)==="-"`. `tambahModal`: order lunas total 10000 jumlah 2 sku A cost 3000 → modal 6000, untung 4000; sku tak dikenal → `modal null`, `untung null`; order `batal` → keduanya `null`. `hitungAkun([],[],[])` semua `0` tanpa `NaN`; dua profil, satu hanya order `ALSTORE`, satu order di kedua app → `ALSTORE.aktif 2`, `ALXITTER.aktif 1`, `gabungan.orangUnik 2`, `diDuaWeb 1`, `hanyaAlstore 1`, `hanyaAlxitter 0`; order `batal` tidak membuat akun aktif; `bersaldo` hanya menghitung saldo > 0 dari web yang bersangkutan; `ringkasan([],[],[],now)` semua `0`; order rugi (total 2000, modal 3000) → `rugi 1000`, `untung -1000`; order tanpa modal menambah `orderTanpaModal` tapi tidak `untung`. `seri(rows,"untung",{jam:12},now)` panjang 12, bucket terakhir = jam sekarang; `{hari:30}` panjang 30.
- [ ] **Step 2: Run** `node --test dashboard/tests/` → FAIL.
- [ ] **Step 3: Implement** sesuai signature; `rupiah` dengan `Intl.NumberFormat("id-ID")`; bucket memakai waktu lokal browser.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git add dashboard/js dashboard/tests && git commit -m "dashboard: format, modal, untung"`

### Task 2: Router, grafik SVG, tabel/kartu (logika tampilan murni)

**Files:** Create `dashboard/js/router.js`, `chart.js`, `table.js`; Test `dashboard/tests/router.test.js`, `chart.test.js`, `table.test.js`

**Interfaces:**
- Produces: `parseHash(hash: string): {page: string, app: "ALSTORE"|"ALXITTER"|"SEMUA"}`; `areaChartSvg(values: number[], opts: {width:number, height:number, warna?: string}): string`;
  `barChartSvg(values: number[], opts: {width:number, height:number, warna?: string}): string`; `renderTable(columns: {key:string, label:string, format?:(v,row)=>string}[], rows: object[]): string` (satu markup berisi `<table>` dan daftar `.kartu`).

- [ ] **Step 1: Write failing tests.** `parseHash("")`→`{page:"dashboard",app:"SEMUA"}`; `parseHash("#/order?app=ALSTORE")`→`{page:"order",app:"ALSTORE"}`; app tak dikenal→`SEMUA`; `areaChartSvg([])`, `areaChartSvg([0,0,0])`, `barChartSvg([0,0])` tidak mengandung `NaN`; `areaChartSvg([1,5,2])` berisi `<svg`; `renderTable` menampilkan `-` untuk `null` dan meng-escape `<script>` jadi `&lt;script&gt;`.
- [ ] **Step 2: Run** `node --test dashboard/tests/` → FAIL.
- [ ] **Step 3: Implement** ketiganya; maksimum 0 tidak boleh membagi nol; semua nilai sel di-escape.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "dashboard: router, grafik, tabel"`

### Task 3: Klien API (Supabase REST + worker Drip) dan login

**Files:** Create `dashboard/js/api.js`, `dashboard/js/config.js`; Test `dashboard/tests/api.test.js`

**Interfaces:**
- Produces: `createApi({url, key, workerUrl, fetchFn?, storage?}): Api` dengan
  `login(email, password): Promise<void>` (menolak bila `profiles.is_admin` bukan `true`, token tidak disimpan), `logout(): void`, `isLoggedIn(): boolean`,
  `select(table, {select?, filter?, order?, limit?}): Promise<any[]>` (paging `Range` 1000 baris sampai habis atau `limit`),
  `insert(table, row)`, `update(table, match: object, patch: object)`, `remove(table, match: object)`, `rpc(name, args): Promise<any>`,
  `drip(path: "catalog"|"balance"|"save", body?: object): Promise<any>`; `class ApiError extends Error {status: number}`; `onExpired(cb)` dipanggil saat respons 401/403.
- `config.js` mengekspor `SUPABASE_URL`, `SUPABASE_KEY`, `DRIP_URL`.

- [ ] **Step 1: Write failing tests** dengan `fetchFn` palsu: login admin menyimpan token; login akun non-admin melempar `ApiError` dan `isLoggedIn()` tetap `false`; `select("orders",{filter:{app:"ALSTORE"}})` memanggil `/rest/v1/orders?...app=eq.ALSTORE` dengan header `apikey` dan `Authorization: Bearer`; hasil 1000 baris memicu permintaan `Range` berikutnya; respons 401 menghapus token dan memanggil `onExpired`; `drip("balance")` memanggil `POST {DRIP_URL}/admin/balance` dengan Bearer; kegagalan jaringan ke worker melempar `ApiError` berpesan jelas.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `api.js`, `config.js`. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "dashboard: klien API dan login"`

### Task 4: Shell responsif dan halaman Dashboard

**Files:** Create `dashboard/index.html`, `css/app.css`, `js/app.js`, `js/pages/login.js`, `js/pages/dashboard.js`, `js/demo.js`; Test `dashboard/tests/layout.spec.mjs` (Playwright, `?demo=1` memakai `demo.js` sebagai `Api` palsu dengan data contoh)

**Interfaces:**
- Consumes: semua modul Task 1–3.
- Produces: setiap halaman mengekspor `render(ctx: {api: Api, app: string, el: HTMLElement}): Promise<void>`.
- Halaman Dashboard: kartu Omzet, Modal terpakai, Untung, Rugi, Order lunas, Topup lunas, User baru 24 jam, Saldo Drip (`api.drip("balance")`); grafik omzet, modal, untung, rugi dengan pilihan 12 jam / 7 hari / 30 hari; grafik riwayat saldo Drip (dari `drip_saldo_log`, lihat Task 9; sebelum itu tampil "belum ada data"); daftar order rugi; kartu "tanpa modal" bila > 0.

- [ ] **Step 1: Write failing test.** Lebar 1280/768/390/320 pada `?demo=1#/dashboard`: tanpa scroll horizontal; di 1280 sidebar terlihat dan tab bawah tersembunyi, di 390 sebaliknya; tombol tema mengubah `data-tema` di `<html>`; demo yang membalas 401 menampilkan layar login; data demo kosong menampilkan `Rp 0` tanpa `NaN`; switch app `SEMUA` = jumlah dua app pada data demo.
- [ ] **Step 2: Run** `npx playwright test dashboard/tests/layout.spec.mjs` → FAIL (pasang Playwright dan Chromium bila belum ada).
- [ ] **Step 3: Implement** semua file; kartu `grid-template-columns: repeat(auto-fit, minmax(150px, 1fr))`, variabel CSS untuk terang/gelap, breakpoint ±900px.
- [ ] **Step 4: Run** → PASS; ambil screenshot 1280 dan 390 untuk dilihat pemilik.
- [ ] **Step 5: Commit** `git commit -m "dashboard: shell responsif dan halaman dashboard"`

### Task 5: Halaman Order, Topup, Pengguna, Akun, Gabungan (baca saja)

**Files:** Create `js/pages/order.js`, `topup.js`, `user.js`, `akun.js`, `gabungan.js`; Modify `js/app.js`, `tests/layout.spec.mjs`

Halaman `akun.js` menampilkan dua panel berdampingan (ALSTORE dan ALXITTER, di HP bertumpuk), tiap panel berisi `AkunWeb` dari `hitungAkun` dan daftar akunnya;
halaman ini mengabaikan switch app supaya tidak pernah tergabung. `gabungan.js` menampilkan `gabungan` dari `hitungAkun` (kartu orang unik, di dua web, hanya ALSTORE, hanya ALXITTER).

**Interfaces:**
- Consumes: `api.select`, `renderTable`, `rupiah`, `tanggal`, `tambahModal`.
- Kolom: Order (`id`, `produk`, `paket`, `jumlah`, `total`, `modal`, `untung`, `status`, `app`, `created_at`; baris rugi diberi warna merah), Topup (`id`, `nominal`, `status`, `app`, `created_at`, `paid_at`), Pengguna (`uid`, `username`, `saldo_alstore`, `saldo_alxitter`, `is_admin`); pencarian teks dan filter status di sisi klien.

- [ ] **Step 1: Extend failing tests** (demo): `#/akun` menampilkan dua panel dengan angka berbeda per web dan tetap sama saat switch app diubah ke `ALSTORE`; `#/gabungan` menampilkan orang unik = jumlah profil demo; tiap rute `#/order`, `#/topup`, `#/user` menampilkan tabel; di 390px menjadi kartu tanpa scroll horizontal; `null` tampil `-`; order rugi memiliki kelas rugi; `SEMUA` = jumlah dua app.
- [ ] **Step 2–4:** Run → FAIL; implement; Run → PASS. **Step 5: Commit** `git commit -m "dashboard: order, topup, pengguna"`

### Task 6: Produk dan paket, Harga Member, Modal dan Harga Drip

**Files:** Create `js/pages/produk.js`, `harga-member.js`, `modal-drip.js`; Modify `js/app.js`, `tests/layout.spec.mjs`

**Interfaces:**
- Consumes: `api.select/update`, `api.rpc("simpan_harga_member", {p_harga})` (objek `{"<nama>|<label>": harga}`, hanya nilai > 0, seperti panel lama), `api.drip("catalog")`, `api.drip("save", {items})`.
- `produk.js`: ubah `products` (nama, aktif, urutan) dan `product_packages` (label, harga, stok); `harga-member.js`: input per paket + tombol Simpan dan Hapus Semua; `modal-drip.js`: per produk tampil modal, harga jual, otomatis/manual, perkiraan untung (merah bila rugi), edit harga manual dan sembunyikan produk, simpan lewat worker.
- Semua aksi ubah meminta konfirmasi dan menonaktifkan tombol saat request berjalan.

- [ ] **Step 1: Extend failing tests** (demo): harga 0 atau non-angka ditolak di klien dengan pesan; harga valid memanggil `update`/`drip("save")` dengan angka bulat; Hapus Semua memanggil `rpc("simpan_harga_member",{p_harga:{}})` hanya setelah konfirmasi; tombol simpan nonaktif saat request berjalan; kegagalan worker menampilkan pesan tanpa merusak halaman lain.
- [ ] **Step 2–4:** Run → FAIL; implement; Run → PASS. **Step 5: Commit** `git commit -m "dashboard: produk, harga member, modal drip"`

### Task 7: Kode Promo, Kode Tukar, Hadiah

**Files:** Create `js/pages/promo.js`, `tukar.js`, `hadiah.js`; Modify `js/app.js`, `tests/layout.spec.mjs`

**Interfaces:**
- `promo.js`: `promos` (`kode` 3–20 huruf/angka/`_-` huruf besar, `jenis` `persen`|`nominal`, `nilai` 1–100 bila persen, `kuota` ≥ 0 (0 = tanpa batas), `sampai` opsional); daftar dan hapus.
- `tukar.js`: `redeem_codes` (`kode`, `jenis` `saldo`|`key`, `nilai` 1000–10000000 untuk saldo, `produk`/`paket`/`key` untuk key, `sampai`, `app` `ALSTORE`|`ALXITTER`); tombol acak kode; daftar (dengan `dipakai_oleh`) dan hapus.
- `hadiah.js`: `prizes` per `periode` (`minggu|bulan|semua`) dan `juara` 1–3; simpan lewat `api.rpc("simpan_hadiah", {p_hadiah})`.

- [ ] **Step 1: Extend failing tests** (demo): promo persen 150 ditolak; kode < 3 karakter ditolak; tukar saldo 500 ditolak, 5000 valid; kode duplikat menampilkan pesan dari server; hapus meminta konfirmasi; hadiah tersimpan memanggil `rpc` dengan struktur `{minggu:{1:...}}` seperti panel lama.
- [ ] **Step 2–4:** Run → FAIL; implement; Run → PASS. **Step 5: Commit** `git commit -m "dashboard: promo, kode tukar, hadiah"`

### Task 8: Dokumentasi dan penyerahan

**Files:** Create `dashboard/README.md`

- [ ] **Step 1:** Tulis README: cara jalan lokal (`python3 -m http.server -d dashboard`), `?demo=1`, daftar menu, rumus untung/rugi, dan catatan risiko CORS worker.
- [ ] **Step 2:** Jalankan semua tes: `node --test dashboard/tests/` dan `npx playwright test dashboard/tests/layout.spec.mjs` → PASS.
- [ ] **Step 3: Commit** `git add dashboard/README.md && git commit -m "dashboard: dokumentasi"`
- [ ] **Step 4 (butuh izin pemilik): Push** branch `dashboard-admin` ke `Ervin2809/Cs`; tanyakan PR atau langsung ke `main` dan di mana dashboard di-host.

### Task 9 (butuh izin pemilik): Riwayat saldo Drip

**Files:** Create `supabase/migrations/2026-12-20-drip-saldo-log.sql`, `dashboard/js/saldo-log.js`; Test `dashboard/tests/saldo-log.test.js`

**Interfaces:**
- Migrasi: tabel `drip_saldo_log(id bigint identity primary key, at timestamptz not null default now(), usd numeric not null, idr bigint not null)`, RLS aktif, policy `SELECT` dan `INSERT` hanya untuk `(select is_admin())`.
- `perluCatat(last: {at: string} | null, now: Date): boolean` (true bila belum ada catatan atau sudah ≥ 1 jam); `catatSaldo(api, now): Promise<void>` mengambil `api.drip("balance")` dan `api.insert("drip_saldo_log", {usd, idr})` bila `perluCatat`; `riwayatSaldo(api, hari): Promise<{label, nilai}[]>`.

- [ ] **Step 1: Write failing tests:** `perluCatat(null, now)` true; catatan 30 menit lalu false; 61 menit lalu true; `catatSaldo` tidak memanggil `insert` bila belum waktunya; `riwayatSaldo` dengan 0 baris mengembalikan `[]`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `saldo-log.js` dan tulis file migrasi. **Step 4: Run** → PASS.
- [ ] **Step 5: Tanyakan izin pemilik**, lalu terapkan migrasi dengan `mcp__Supabase__apply_migration` (project `ajtlmaltpzxduqzgfvum`, nama `drip_saldo_log`) dan verifikasi dengan `mcp__Supabase__execute_sql`: akun non-admin tidak bisa `select` baris. Sambungkan ke halaman Dashboard (grafik riwayat saldo).
- [ ] **Step 6: Commit** `git commit -m "dashboard: riwayat saldo Drip"`

---

## Self-review

- **Spec coverage:** switch app (T1, T2, T4); fitur panel lama: Harga Member, Modal Drip, Promo, Tukar, Hadiah (T6, T7); halaman Order/Topup/Pengguna/Produk (T5, T6); grafik omzet/modal/untung/rugi dan order rugi (T1, T4, T5); saldo Drip live (T4) dan riwayat (T9); login admin (T3); responsif dan tema (T4); tanpa Transfer (non-goal).
- **Konsistensi tipe:** `tambahModal` → `ringkasan`/`seri`; `Api` dipakai seragam di semua halaman; `render(ctx)` seragam.
- **Proporsi:** hanya signature, nama tes, dan nilai dari spec; tidak ada transkrip kode.
