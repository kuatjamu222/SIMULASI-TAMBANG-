/* Dibuat otomatis dari data.json (cadangan agar jalan saat dibuka dari file://) */
window.DATA_BAWAAN = {
 "versi": "1.0.0",
 "judul": "Simulasi Tambang Batubara (Open Pit)",
 "catatan": "Nilai di bawah adalah contoh awal. Semua isian input boleh diubah; hasil perhitungan dikunci oleh rumus di app.js.",
 "sections": [
  {
   "id": "profil",
   "title": "1. Profil IUP",
   "note": "Data identitas, tidak dipakai dalam rumus."
  },
  {
   "id": "waktu",
   "title": "2. Waktu kerja & ketersediaan alat",
   "note": "Jam operasi efektif dihitung dari shift dan ketersediaan alat (PA)."
  },
  {
   "id": "excavator",
   "title": "3. Alat gali-muat (excavator)",
   "note": "Produktivitas = (3600 / CT) × bucket × fill factor × swell factor × efisiensi."
  },
  {
   "id": "truk",
   "title": "4. Alat angkut (dump truck)",
   "note": "Siklus truk = muat + angkut isi + dumping + kembali kosong + spotting."
  },
  {
   "id": "produksi",
   "title": "5. Produksi",
   "note": "Armada dibatasi oleh kapasitas yang lebih kecil antara excavator dan truk."
  },
  {
   "id": "geologi",
   "title": "6. Sumber daya & umur tambang",
   "note": "Stripping ratio (SR) dalam BCM overburden per ton batubara."
  },
  {
   "id": "ekonomi",
   "title": "7. Ekonomi bulanan",
   "note": "Semua biaya dalam Rupiah. Harga jual dalam USD per ton."
  }
 ],
 "inputs": [
  {
   "id": "nama_iup",
   "s": "profil",
   "l": "Nama IUP / blok",
   "u": "",
   "type": "text",
   "value": "IUP MPK - Blok A"
  },
  {
   "id": "lokasi",
   "s": "profil",
   "l": "Lokasi",
   "u": "",
   "type": "text",
   "value": "Kalimantan Selatan"
  },
  {
   "id": "komoditas",
   "s": "profil",
   "l": "Komoditas",
   "u": "",
   "type": "text",
   "value": "Batubara"
  },
  {
   "id": "hari_bulan",
   "s": "waktu",
   "l": "Hari kerja per bulan",
   "u": "hari",
   "value": 25,
   "min": 1,
   "max": 31,
   "step": 1
  },
  {
   "id": "shift_hari",
   "s": "waktu",
   "l": "Jumlah shift per hari",
   "u": "shift",
   "value": 2,
   "min": 1,
   "max": 3,
   "step": 1
  },
  {
   "id": "jam_shift",
   "s": "waktu",
   "l": "Jam kerja per shift",
   "u": "jam",
   "value": 8,
   "min": 1,
   "max": 12,
   "step": 0.5
  },
  {
   "id": "pa",
   "s": "waktu",
   "l": "Ketersediaan alat (PA)",
   "u": "fraksi",
   "value": 0.85,
   "min": 0.1,
   "max": 1,
   "step": 0.01,
   "hint": "0,1 – 1"
  },
  {
   "id": "eff",
   "s": "waktu",
   "l": "Efisiensi kerja",
   "u": "fraksi",
   "value": 0.83,
   "min": 0.1,
   "max": 1,
   "step": 0.01,
   "hint": "50 menit/jam = 0,83"
  },
  {
   "id": "exc_n",
   "s": "excavator",
   "l": "Jumlah excavator",
   "u": "unit",
   "value": 2,
   "min": 1,
   "max": 50,
   "step": 1
  },
  {
   "id": "bucket",
   "s": "excavator",
   "l": "Kapasitas bucket",
   "u": "m³",
   "value": 2.5,
   "min": 0.3,
   "max": 30,
   "step": 0.1
  },
  {
   "id": "fill",
   "s": "excavator",
   "l": "Fill factor bucket",
   "u": "fraksi",
   "value": 0.85,
   "min": 0.3,
   "max": 1.2,
   "step": 0.01
  },
  {
   "id": "sf",
   "s": "excavator",
   "l": "Swell factor (loose → bank)",
   "u": "fraksi",
   "value": 0.8,
   "min": 0.4,
   "max": 1,
   "step": 0.01
  },
  {
   "id": "exc_ct",
   "s": "excavator",
   "l": "Cycle time excavator",
   "u": "detik",
   "value": 28,
   "min": 8,
   "max": 120,
   "step": 1
  },
  {
   "id": "trk_n",
   "s": "truk",
   "l": "Jumlah dump truck",
   "u": "unit",
   "value": 8,
   "min": 1,
   "max": 200,
   "step": 1
  },
  {
   "id": "vessel",
   "s": "truk",
   "l": "Kapasitas vessel truk",
   "u": "m³",
   "value": 20,
   "min": 3,
   "max": 300,
   "step": 0.5
  },
  {
   "id": "jarak",
   "s": "truk",
   "l": "Jarak angkut satu arah",
   "u": "km",
   "value": 3.5,
   "min": 0.1,
   "max": 50,
   "step": 0.1
  },
  {
   "id": "v_isi",
   "s": "truk",
   "l": "Kecepatan truk bermuatan",
   "u": "km/jam",
   "value": 20,
   "min": 3,
   "max": 60,
   "step": 1
  },
  {
   "id": "v_kosong",
   "s": "truk",
   "l": "Kecepatan truk kosong",
   "u": "km/jam",
   "value": 30,
   "min": 3,
   "max": 80,
   "step": 1
  },
  {
   "id": "t_dump",
   "s": "truk",
   "l": "Waktu dumping",
   "u": "menit",
   "value": 1,
   "min": 0,
   "max": 10,
   "step": 0.1
  },
  {
   "id": "t_spot",
   "s": "truk",
   "l": "Waktu spotting / manuver",
   "u": "menit",
   "value": 0.8,
   "min": 0,
   "max": 10,
   "step": 0.1
  },
  {
   "id": "reserve",
   "s": "geologi",
   "l": "Sumber daya batubara (in situ)",
   "u": "ton",
   "value": 1200000,
   "min": 1000,
   "max": 1000000000,
   "step": 1000
  },
  {
   "id": "recovery",
   "s": "geologi",
   "l": "Mining recovery",
   "u": "%",
   "value": 95,
   "min": 50,
   "max": 100,
   "step": 1
  },
  {
   "id": "sr",
   "s": "geologi",
   "l": "Stripping ratio (SR)",
   "u": "BCM/ton",
   "value": 7,
   "min": 0.5,
   "max": 40,
   "step": 0.1
  },
  {
   "id": "dens",
   "s": "geologi",
   "l": "Densitas batubara",
   "u": "ton/BCM",
   "value": 1.3,
   "min": 1,
   "max": 1.8,
   "step": 0.01
  },
  {
   "id": "harga",
   "s": "ekonomi",
   "l": "Harga jual batubara",
   "u": "USD/ton",
   "value": 45,
   "min": 1,
   "max": 500,
   "step": 0.5
  },
  {
   "id": "kurs",
   "s": "ekonomi",
   "l": "Kurs",
   "u": "Rp/USD",
   "value": 16000,
   "min": 1000,
   "max": 50000,
   "step": 50
  },
  {
   "id": "roy",
   "s": "ekonomi",
   "l": "Royalti",
   "u": "% dari pendapatan",
   "value": 7,
   "min": 0,
   "max": 30,
   "step": 0.1
  },
  {
   "id": "biaya_ob",
   "s": "ekonomi",
   "l": "Biaya pengupasan overburden",
   "u": "Rp/BCM",
   "value": 42000,
   "min": 0,
   "max": 500000,
   "step": 500
  },
  {
   "id": "biaya_coal",
   "s": "ekonomi",
   "l": "Biaya penggalian batubara (coal getting)",
   "u": "Rp/ton",
   "value": 25000,
   "min": 0,
   "max": 500000,
   "step": 500
  },
  {
   "id": "biaya_haul",
   "s": "ekonomi",
   "l": "Biaya angkut & pelabuhan batubara",
   "u": "Rp/ton",
   "value": 30000,
   "min": 0,
   "max": 1000000,
   "step": 500
  },
  {
   "id": "tetap",
   "s": "ekonomi",
   "l": "Biaya tetap bulanan (gaji, sewa, overhead)",
   "u": "Rp/bulan",
   "value": 1500000000,
   "min": 0,
   "max": 100000000000,
   "step": 10000000
  }
 ]
};
