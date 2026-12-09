# Simulasi Tambang Batubara

Aplikasi web (PWA) berbahasa Indonesia yang meniru file Excel **Simulasi_Tambang_Batubara_1.xlsx**: pemilihan alat (loader–hauler), biaya penambangan, harga batubara (HPB), dan BESR. Hasilnya bisa **diekspor kembali ke Excel**.

## Aturan isian
- **Input** (sel putih bergaris kuning): boleh diubah, termasuk pilihan tipe loader/hauler.
- **Hasil rumus** (sel abu-abu bergaris biru): terkunci. Rumusnya sama dengan Excel asli (640 rumus diuji: hasilnya identik).
- File JSON yang dibuka hanya menerima sel input; nilai sel rumus diabaikan.

## Ekspor ke Excel
Tombol **Ekspor ke Excel** menghasilkan `Simulasi_Tambang_Batubara.xlsx` dengan 5 lembar (Alat, Biaya, Harga Batubara, BESR, Daftar; lembar Daftar tersembunyi seperti aslinya), rumus asli tetap hidup, nilai input sesuai isian di aplikasi. Sel input terbuka dan sel rumus terkunci lewat proteksi lembar (tanpa kata sandi: Review → Unprotect Sheet).

## Catatan perbedaan dari Excel asli
Rumus HPB perusahaan (`Harga Batubara!H23`) pada Excel asli rusak (`#REF!` pada nama HPB_limaA/HPB_limaB/HPB_empat), sehingga royalti, cash cost, BESR, dan SR ekonomis di Excel asli berisi error. Di aplikasi ini H23 diganti dengan rumus HPB marker yang sama dengan tabel di atasnya (H10:H17), dihitung dengan kualitas batubara perusahaan (rumus FKA dipakai bila CV < 4.300, seperti baris Ecocoal). Silakan ganti bila Anda punya rumus HPB resmi.

## Isi repositori
| File | Fungsi |
|---|---|
| `index.html`, `style.css` | Halaman (buka di Chrome) |
| `app.js` | Tampilan, simpan/buka JSON, grafik PNG, ekspor Excel |
| `engine.js` | Mesin rumus (IF, IFERROR, INDEX, MATCH, ROUND, ROUNDUP, SUM, MIN, ...) |
| `xlsx.js` | Penulis file .xlsx tanpa pustaka luar |
| `model.json`, `model.js` | Seluruh sel, rumus, dan label hasil baca Excel (`model.js` = salinan agar jalan dari file://) |
| `manifest.json`, `sw.js`, `icons/` | PWA (bisa dipasang, jalan offline) dan ikon PNG |
| `.github/workflows/pages.yml` | Publikasi otomatis ke GitHub Pages |
| `tools/build_model.py` | Membuat ulang `model.json` dari file Excel |
| `tools/test.js`, `tools/export_test.js` | Uji rumus terhadap Excel asli dan uji ekspor |

## Menjalankan di GitHub
1. Buat repositori baru, unggah semua file (termasuk `.github`, `icons`, `tools`).
2. Settings → Pages → Source: **GitHub Actions**.
3. Push ke `main`. Alamat: `https://NAMA-ANDA.github.io/NAMA-REPO/`.

## Memperbarui dari Excel baru
```
python3 tools/build_model.py Simulasi_Tambang_Batubara_1.xlsx .
node tools/test.js
```
