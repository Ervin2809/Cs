# Dashboard admin ALSTORE + ALXITTER (repo Cs)

Tanggal: 2026-12-20. Revisi 2 (20 Des 2026, setelah pemilik menambah permintaan). Pemilik mengerjakan secara manual lewat dashboard;
saya (Claude) membangunnya sendiri tanpa subagent.

## Tujuan dan alasan

Pemilik ingin satu dashboard admin bergaya "Fluorite Licensing Console" (sidebar, kartu statistik, grafik, tabel, mode gelap)
untuk mengatur semuanya sendiri secara manual dari satu tempat, untuk dua web:

- ALSTORE: web di repo `Ervin2809/Al`
- ALXITTER: web di repo `Ervin2809/Chat`

Semua fitur Panel Admin yang sekarang ada di web harus ada dan bisa diedit di dashboard. Pemilik juga ingin melihat keuntungan,
modal, saldo Drip, dan rugi dari semua pembelian di kedua toko dalam bentuk grafik.
Dashboard dibuat dan di-host dari repo `Ervin2809/Cs`, folder `dashboard/`, dan harus responsif (HP sampai laptop).

## Goals

- Switch app: ALSTORE / ALXITTER / Semua.
- Fitur panel admin yang sudah ada, dipindah dan bisa diedit: **Harga Member**, **Modal dan Harga Drip** (harga jual manual, sembunyikan produk),
  **Kode Promo**, **Kode Tukar**, **Hadiah leaderboard**.
- Halaman tambahan: **Dashboard** (kartu dan grafik), **Order**, **Topup**, **Pengguna dan saldo** (baca saja),
  **Produk dan paket** (edit nama, harga, stok, aktif).
- Grafik (per app dan Semua; 12 jam, 7 hari, 30 hari): omzet, modal terpakai, keuntungan, rugi.
- Kartu **Saldo Drip** (live) dan grafik **riwayat saldo Drip**.
- Daftar **order rugi** (harga jual di bawah modal) supaya terlihat jelas.
- Menu **Akun**: jumlah akun tiap web ditampilkan terpisah (panel ALSTORE dan panel ALXITTER berdampingan, tidak digabung, tidak ikut switch app),
  masing-masing dengan akun terdaftar, akun aktif, akun bersaldo, total saldo, dan daftar akunnya.
- Menu **Gabungan**: total orang dari dua web (orang unik, aktif di kedua web, hanya ALSTORE, hanya ALXITTER).
- Login admin dengan akun Supabase (email + password); hanya `profiles.is_admin = true` yang dapat masuk.
- Responsif: sidebar penuh di layar lebar, tab bawah di HP, tabel jadi kartu di layar sempit; terang dan gelap.

## Non-goals

- Tidak meniru fitur panel lisensi per-device Fluorite (HWID, offsets, menu cheat): toko tidak punya data itu.
- Tidak mengubah repo `Al` dan `Chat`, dan tidak menyentuh file APK/zip Painel 07 yang sudah ada di `Cs`.
- Tidak ada halaman Transfer saldo di versi ini: policy RLS `wallet_transfers` hanya mengizinkan baca milik sendiri.
- Tidak mengubah saldo pengguna dari dashboard.
- Tidak ada build step atau framework.

## Anti-goals

- Service-role key tidak pernah masuk ke browser.
- Pengguna non-admin tidak boleh melihat satu baris data pun.
- Angka untung tidak boleh tampil seolah pasti: modal dihitung dari harga modal Drip saat ini (perkiraan), sama seperti panel admin lama.

## Fakta dari kode dan database (diverifikasi 20 Des 2026)

- Supabase project `AlSTORE` (`ajtlmaltpzxduqzgfvum`). RLS sudah mengizinkan admin lewat `is_admin()`: baca `orders`, `topups`, `profiles`;
  semua operasi pada `products`, `product_packages`, `promos`, `redeem_codes`. Harga member dan hadiah ditulis lewat RPC
  `simpan_harga_member(p_harga)` dan `simpan_hadiah(p_hadiah)`; dibaca dari `member_prices` dan `prizes` (publik).
- Tabel `orders`, `topups`, `redeem_codes`, `binance_trx` punya kolom `app` (`ALSTORE`/`ALXITTER`). `orders` punya `sku`, `jumlah`, `total`, `status`
  (`menunggu|dibayar|diproses|lunas|gagal|tinjau|batal`).
- Modal Drip tidak ada di database. Worker Cloudflare `drip` (`https://dripervin.al-store.biz.id`) menyediakan, dengan header
  `Authorization: Bearer <token admin Supabase>`: `POST /admin/catalog` (produk dengan item `{sku, label, price, cost, auto, manual, hidden}`),
  `POST /admin/balance` (`{usd, idr, rate}` saldo Drip sekarang), `POST /admin/save` (body `{items:[{key, price, hidden}]}`).
  Modal item = USD x Rp20.000, dibulatkan ke atas per Rp200.
- Saldo Drip hanya tersedia sebagai nilai sekarang, tanpa riwayat.
- Akun dibagi dua web: satu baris `profiles` punya `alstore_user_id` dan `alxitter_user_id` sekaligus, dengan `saldo_alstore` dan `saldo_alxitter` terpisah.
  Saat dicek, 5 dari 5 profil punya kedua ID, jadi hitungan "terdaftar" per web sama persis dengan jumlah orang. Karena itu per web dipakai juga
  "aktif" (pernah order atau topup dengan `app` web itu) dan "bersaldo" (saldo web itu > 0).

## Rumus (pilihan saya, mudah diubah)

- Omzet = jumlah `orders.total` berstatus `lunas`.
- Modal terpakai = jumlah (`jumlah` x `cost[sku]`) untuk order `lunas`.
- Untung order = `total` - `jumlah` x `cost[sku]`. Order dengan `cost` tidak ditemukan dihitung terpisah ("tanpa modal") dan tidak masuk untung.
- Rugi = untung order yang negatif; grafik rugi menjumlahkan nilai negatif per periode.

## Approaches

1. **Situs statis + Supabase REST dengan token admin + RLS/RPC yang sudah ada + worker Drip (dipilih).** Tanpa function baru dan tanpa perubahan policy
   untuk fitur utama. Aman karena RLS sudah membatasi ke admin.
2. Situs statis + edge function `admin` baru (desain revisi 1). Tidak perlu lagi karena RLS dan RPC sudah ada; menambah deploy dan permukaan serangan.
3. Framework (Vite/Next). Butuh build dan hosting lain; berlebihan.

Revisi 1 memakai pendekatan 2; revisi 2 mengganti ke pendekatan 1 karena temuan RLS di atas. Pemilik perlu menyetujui penggantian ini.

## Rancangan

- `dashboard/index.html`, `dashboard/css/`, `dashboard/js/` (modul murni + halaman per fitur).
- Klien tipis tanpa dependensi: login `POST /auth/v1/token?grant_type=password`, data lewat `/rest/v1/<tabel>` (dengan paging `Range` karena batas 1000 baris),
  `/rest/v1/rpc/<nama>`, dan worker Drip.
- Riwayat saldo Drip: tabel baru `drip_saldo_log(id, at, usd, idr)` dengan RLS khusus admin; dashboard mencatat satu snapshot setiap kali dibuka
  (maksimal satu per jam). Membutuhkan migrasi Supabase, **hanya dijalankan setelah pemilik mengizinkan**. Tanpa migrasi, kartu Saldo Drip tetap jalan
  dan grafik riwayat menampilkan pesan "belum ada data".

## Risiko dan asumsi

- Worker `drip` memakai `ALLOWED_ORIGIN` (default `*`). Bila diisi domain web toko, halaman Modal dan Saldo Drip gagal dari domain dashboard sampai domain
  dashboard ditambahkan (perubahan di Cloudflare, butuh izin pemilik).
- ALXITTER diasumsikan memakai katalog dan modal Drip yang sama dan Supabase yang sama (kolom `app` mengarah ke situ). Belum diverifikasi langsung di repo `Chat`.
- Modal memakai harga modal saat ini, bukan saat order dibuat, jadi untung lama bisa bergeser bila harga modal Drip berubah.

## Diserahkan ke pembangun (pilihan saya, bisa diubah)

- Palet dan tipografi mengikuti foto referensi (biru, putih, kartu abu muda), tema gelap sebagai varian.
- Perubahan Supabase (tabel `drip_saldo_log`) dan push ke GitHub hanya setelah pemilik mengizinkan.
