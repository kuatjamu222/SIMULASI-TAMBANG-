# Simulasi Tambang Batubara

Aplikasi web (PWA) untuk mensimulasikan tambang batubara open pit: produktivitas excavator dan dump truck, produksi, umur tambang, ekonomi bulanan, dan proyeksi 12 bulan.

## Aturan isian
- **Input** (sel putih, garis kuning): boleh diubah. Nilai awal ada di `data.json`.
- **Hasil rumus** (sel abu-abu, garis biru, ikon 🔒): tidak bisa diubah. Rumus ada di `app.js` (`FORMULAS`, dibekukan). File JSON yang dibuka hanya menerima kunci input; kunci hasil rumus diabaikan.

## Isi repositori
| File | Fungsi |
|---|---|
| `index.html` | Halaman utama (buka di Chrome) |
| `style.css` | Tampilan |
| `app.js` | Rumus, tampilan, grafik, simpan/buka JSON |
| `data.json` | Nilai awal dan daftar isian |
| `data.js` | Salinan `data.json` agar bisa dibuka langsung dari file (file://) |
| `manifest.json`, `sw.js` | PWA: bisa dipasang dan jalan offline |
| `icons/` | Ikon PNG 192 dan 512 |
| `.github/workflows/pages.yml` | Publikasi otomatis ke GitHub Pages |

## Menjalankan di GitHub
1. Buat repositori baru di GitHub, lalu unggah semua file (termasuk folder `.github` dan `icons`).
2. Buka **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push ke branch `main`. Alamat aplikasi: `https://NAMA-ANDA.github.io/NAMA-REPO/`.

## Menjalankan lokal
Buka `index.html` di Chrome, atau jalankan `python3 -m http.server` lalu buka `http://localhost:8000`.

## Mengubah nilai awal atau menambah isian
Edit `data.json`, lalu jalankan ulang pembuatan `data.js`:
`python3 -c "import json;print('window.DATA_BAWAAN = '+json.dumps(json.load(open('data.json')),ensure_ascii=False)+';')" > data.js`
Rumus baru ditambahkan di `FORMULAS` pada `app.js`.
