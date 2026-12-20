# Dashboard admin ALSTORE + ALXITTER (repo Cs)

Tanggal: 2026-12-20. Status: desain disetujui pemilik (20 Des 2026).

## Tujuan dan alasan

Pemilik ingin satu dashboard admin bergaya "Fluorite Licensing Console" (sidebar, kartu statistik,
grafik, tabel, mode gelap) untuk mengelola dua web sekaligus:

- ALSTORE: web ada di repo `Ervin2809/Al`
- ALXITTER: web ada di repo `Ervin2809/Chat`

Dashboard sendiri dibuat dan di-host dari repo `Ervin2809/Cs`, folder `dashboard/`.
Dashboard harus responsif: ikut ukuran layar, nyaman di HP maupun laptop.

## Goals

- Satu situs, switch app: ALSTORE / ALXITTER / Semua.
- Halaman: Dashboard (omzet, jumlah order, topup, user baru, grafik 12 jam dan 7 hari), Order, Topup,
  Pengguna dan saldo, Produk dan harga, Kode redeem, Transfer saldo.
- Login admin memakai akun Supabase, hanya `profiles.is_admin = true` yang boleh masuk.
- Responsif: sidebar penuh di layar lebar, tab bawah di HP, tabel jadi kartu di layar sempit.
- Mode terang dan gelap.

## Non-goals

- Tidak meniru fitur panel lisensi per-device Fluorite (HWID, offsets, menu cheat): toko tidak punya data itu.
- Tidak mengubah repo `Al` dan `Chat`.
- Tidak menyentuh file APK/zip Painel 07 yang sudah ada di `Cs`.
- Tidak ada build step atau framework.

## Anti-goals

- Service-role key Supabase tidak pernah masuk ke browser.
- Pengguna non-admin tidak boleh melihat satu baris data pun.

## Constraints

- Data ada di Supabase project `AlSTORE` (`ajtlmaltpzxduqzgfvum`): `orders`, `topups`, `profiles`
  (saldo_alstore, saldo_alxitter, is_admin), `products`, `product_packages`, `redeem_codes`,
  `wallet_transfers`, `binance_trx`. Tabel `orders`, `topups`, `redeem_codes`, `binance_trx` punya kolom `app`
  (ALSTORE/ALXITTER) untuk memisahkan dua toko.
- Asumsi (belum diverifikasi): web di repo `Chat` memakai Supabase project yang sama. Kolom `app` dan
  `telegram-bot-alxitter` mengarah ke sana.
- Hosting statis (di folder `dashboard/` repo `Cs`).

## Approaches

1. **Situs statis + edge function `admin` (dipilih).** Browser login lewat Supabase Auth, memanggil edge
   function `admin` yang memeriksa `is_admin` lalu membaca data dengan service role di server. Aman, tabel
   tidak perlu dibuka lewat RLS. Trade-off: menambah satu function di Supabase (perlu izin pemilik sebelum deploy).
2. **Situs statis + supabase-js langsung dengan policy RLS khusus admin.** Tanpa function baru, tapi
   menambah policy ke banyak tabel dan lebih mudah salah konfigurasi.
3. **Framework (Vite/Next).** Lebih rapi untuk jangka panjang, tapi butuh build dan hosting lain; berlebihan untuk kebutuhan ini.

Pemilik menyetujui desain yang memakai pendekatan 1 (HTML/CSS/JS statis dan edge function `admin`).

## Rancangan

- `dashboard/index.html`, `dashboard/css/`, `dashboard/js/` (modul per halaman).
- Edge function `admin`: rute baca (ringkasan, daftar order/topup/user/produk/redeem/transfer, dengan filter `app`
  dan rentang waktu) dan aksi admin yang dibutuhkan nanti (ubah harga/stok, buat kode redeem).
- Grafik digambar dengan SVG/canvas sederhana tanpa dependensi berat.
- Responsif dengan CSS grid dan breakpoint; tabel di layar sempit dirender sebagai kartu.

## Diserahkan ke pembangun (pilihan saya, bisa diubah)

- Palet dan tipografi mengikuti nuansa foto referensi (biru, putih, kartu abu muda), tema gelap sebagai varian.
- Aksi tulis (ubah harga, buat kode redeem) di versi pertama dibatasi ke produk dan kode redeem. Saldo pengguna hanya dibaca.
- Deploy edge function `admin` dan setiap perubahan Supabase hanya setelah pemilik mengizinkan.
