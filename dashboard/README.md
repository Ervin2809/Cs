# Dashboard Admin ALSTORE + ALXITTER

Web statis (HTML + JavaScript modul, tanpa build). Responsif: sidebar di laptop, tab bawah di HP.

## Menu
Dashboard (omzet, modal Drip, untung, rugi, saldo Drip, grafik, per web) · Order · Top-up · User · Akun per web (terpisah) · Gabungan (total orang 2 web) · Produk & stok · Harga member · Modal Drip · Kode promo · Tukar kode · Hadiah juara · Maintenance Mode (AL-STORE / ALXITTER).

## Menjalankan
```
python3 -m http.server -d dashboard 8080
```
Buka `http://localhost:8080` lalu login dengan akun admin Supabase. Coba tanpa login: `?demo=1` (data rekaan).
Bisa juga dipasang di GitHub Pages / Cloudflare Pages dengan folder `dashboard` sebagai root.

## Rumus
- Omzet = total order berstatus lunas.
- Modal = jumlah x modal per SKU dari katalog Drip. Untung = total - modal. Rugi = untung negatif.
- Order tanpa data modal dihitung terpisah ("tanpa modal").
- Akun aktif = pernah order/top-up (bukan batal) di web itu.

## Catatan
- Worker Drip (`dripervin.al-store.biz.id`) harus mengizinkan domain dashboard di CORS (`ALLOWED_ORIGIN`), kalau tidak modal asli diganti perkiraan dan saldo Drip tidak tampil.
- Riwayat saldo Drip butuh tabel `drip_saldo_log` (belum dibuat); sebelum itu grafiknya kosong.
- Tes: `node --test dashboard/tests/*.test.js` dan `PW=<path playwright> node --test dashboard/tests/layout.spec.mjs`.
