'use strict';
/* Simulasi Tambang Batubara — semua rumus ada di FORMULAS dan dibekukan (Object.freeze).
   Sel hasil rumus ditampilkan sebagai <output> (tidak bisa diketik). Hanya data input yang bisa diubah. */
const KEY = 'simtambang.v1';
const $ = s => document.querySelector(s);
const nf = (n, d = 0) => Number.isFinite(n) ? n.toLocaleString('id-ID', {minimumFractionDigits: d, maximumFractionDigits: d}) : '–';
const rp = n => 'Rp ' + nf(n);
const rpM = n => 'Rp ' + nf(n / 1e9, 2) + ' M'; // M = miliar

// d = jumlah desimal; t = teks rumus yang ditampilkan; f = fungsi hitung; kind: 'text' | 'rp'
const FORMULAS = Object.freeze([
  {id: 'jam_op', s: 'waktu', l: 'Jam operasi efektif per hari', u: 'jam', d: 2, t: 'shift × jam/shift × PA', f: v => v.shift_hari * v.jam_shift * v.pa},

  {id: 'exc_q', s: 'excavator', l: 'Produktivitas 1 excavator', u: 'BCM/jam', d: 1, t: '3600/CT × bucket × fill × SF × eff', f: v => 3600 / v.exc_ct * v.bucket * v.fill * v.sf * v.eff},
  {id: 'exc_total', s: 'excavator', l: 'Produktivitas seluruh excavator', u: 'BCM/jam', d: 1, t: 'produktivitas × jumlah unit', f: v => v.exc_q * v.exc_n},

  {id: 'pass', s: 'truk', l: 'Jumlah pengisian bucket per truk', u: 'kali', d: 0, t: 'ceil(vessel / (bucket × fill))', f: v => Math.ceil(v.vessel / (v.bucket * v.fill))},
  {id: 't_muat', s: 'truk', l: 'Waktu muat', u: 'menit', d: 2, t: 'pengisian × CT excavator / 60', f: v => v.pass * v.exc_ct / 60},
  {id: 't_isi', s: 'truk', l: 'Waktu angkut bermuatan', u: 'menit', d: 2, t: 'jarak / kecepatan isi × 60', f: v => v.jarak / v.v_isi * 60},
  {id: 't_kosong', s: 'truk', l: 'Waktu kembali kosong', u: 'menit', d: 2, t: 'jarak / kecepatan kosong × 60', f: v => v.jarak / v.v_kosong * 60},
  {id: 't_ct', s: 'truk', l: 'Cycle time truk', u: 'menit', d: 2, t: 'muat + isi + dumping + kosong + spotting', f: v => v.t_muat + v.t_isi + v.t_dump + v.t_kosong + v.t_spot},
  {id: 'trk_q', s: 'truk', l: 'Produktivitas 1 truk', u: 'BCM/jam', d: 1, t: '60/CT × vessel × SF × eff', f: v => 60 / v.t_ct * v.vessel * v.sf * v.eff},
  {id: 'trk_total', s: 'truk', l: 'Produktivitas seluruh truk', u: 'BCM/jam', d: 1, t: 'produktivitas × jumlah unit', f: v => v.trk_q * v.trk_n},
  {id: 'trk_butuh', s: 'truk', l: 'Truk dibutuhkan agar seimbang dengan excavator', u: 'unit', d: 0, t: 'ceil(excavator total / produktivitas 1 truk)', f: v => Math.ceil(v.exc_total / v.trk_q)},
  {id: 'mf', s: 'truk', l: 'Match factor (MF)', u: '', d: 2, t: '(truk × waktu muat) / (excavator × CT truk)', f: v => v.trk_n * v.t_muat / (v.exc_n * v.t_ct)},

  {id: 'q_arm', s: 'produksi', l: 'Kapasitas armada (terbatas)', u: 'BCM/jam', d: 1, t: 'min(excavator total, truk total)', f: v => Math.min(v.exc_total, v.trk_total)},
  {id: 'pembatas', s: 'produksi', l: 'Alat pembatas produksi', u: '', kind: 'text', t: 'alat dengan kapasitas lebih kecil', f: v => v.exc_total < v.trk_total ? 'Excavator' : 'Dump truck'},
  {id: 'mat_hari', s: 'produksi', l: 'Material tergali per hari', u: 'BCM', d: 0, t: 'kapasitas armada × jam operasi', f: v => v.q_arm * v.jam_op},
  {id: 'ton_hari', s: 'produksi', l: 'Produksi batubara per hari', u: 'ton', d: 0, t: 'material / (SR + 1/densitas)', f: v => v.mat_hari / (v.sr + 1 / v.dens)},
  {id: 'ob_hari', s: 'produksi', l: 'Overburden per hari', u: 'BCM', d: 0, t: 'ton/hari × SR', f: v => v.ton_hari * v.sr},
  {id: 'ton_bulan', s: 'produksi', l: 'Produksi batubara per bulan', u: 'ton', d: 0, t: 'ton/hari × hari kerja', f: v => v.ton_hari * v.hari_bulan},
  {id: 'ob_bulan', s: 'produksi', l: 'Overburden per bulan', u: 'BCM', d: 0, t: 'OB/hari × hari kerja', f: v => v.ob_hari * v.hari_bulan},

  {id: 'tertambang', s: 'geologi', l: 'Batubara dapat ditambang', u: 'ton', d: 0, t: 'sumber daya × recovery', f: v => v.reserve * v.recovery / 100},
  {id: 'umur_bln', s: 'geologi', l: 'Umur tambang', u: 'bulan', d: 1, t: 'dapat ditambang / produksi per bulan', f: v => v.tertambang / v.ton_bulan},
  {id: 'umur_thn', s: 'geologi', l: 'Umur tambang', u: 'tahun', d: 2, t: 'umur bulan / 12', f: v => v.umur_bln / 12},

  {id: 'rev', s: 'ekonomi', l: 'Pendapatan per bulan', u: 'Rp', d: 0, kind: 'rp', t: 'ton × harga × kurs', f: v => v.ton_bulan * v.harga * v.kurs},
  {id: 'royalti', s: 'ekonomi', l: 'Royalti', u: 'Rp', d: 0, kind: 'rp', t: 'pendapatan × royalti%', f: v => v.rev * v.roy / 100},
  {id: 'c_ob', s: 'ekonomi', l: 'Biaya pengupasan overburden', u: 'Rp', d: 0, kind: 'rp', t: 'OB bulan × Rp/BCM', f: v => v.ob_bulan * v.biaya_ob},
  {id: 'c_coal', s: 'ekonomi', l: 'Biaya penggalian batubara', u: 'Rp', d: 0, kind: 'rp', t: 'ton × Rp/ton', f: v => v.ton_bulan * v.biaya_coal},
  {id: 'c_haul', s: 'ekonomi', l: 'Biaya angkut & pelabuhan', u: 'Rp', d: 0, kind: 'rp', t: 'ton × Rp/ton', f: v => v.ton_bulan * v.biaya_haul},
  {id: 'c_total', s: 'ekonomi', l: 'Total biaya per bulan', u: 'Rp', d: 0, kind: 'rp', t: 'royalti + OB + coal + angkut + tetap', f: v => v.royalti + v.c_ob + v.c_coal + v.c_haul + v.tetap},
  {id: 'laba', s: 'ekonomi', l: 'Laba operasi per bulan', u: 'Rp', d: 0, kind: 'rp', t: 'pendapatan − total biaya', f: v => v.rev - v.c_total},
  {id: 'margin', s: 'ekonomi', l: 'Margin laba', u: '%', d: 1, t: 'laba / pendapatan × 100', f: v => v.laba / v.rev * 100},
  {id: 'cogs', s: 'ekonomi', l: 'Biaya per ton batubara', u: 'Rp/ton', d: 0, t: 'total biaya / ton', f: v => v.c_total / v.ton_bulan},
  {id: 'bep_sr', s: 'ekonomi', l: 'Stripping ratio titik impas (BESR)', u: 'BCM/ton', d: 2, t: '(harga×kurs×(1−roy) − coal − angkut) / Rp per BCM', f: v => (v.harga * v.kurs * (1 - v.roy / 100) - v.biaya_coal - v.biaya_haul) / v.biaya_ob},
  {id: 'status', s: 'ekonomi', l: 'Status kelayakan bulanan', u: '', kind: 'text', t: 'laba ≥ 0 dan SR ≤ BESR', f: v => (v.laba >= 0 && v.sr <= v.bep_sr) ? 'Layak' : 'Tidak layak'}
].map(Object.freeze));

let DATA, state = {};

function compute(inp) {
  const v = Object.assign({}, inp);
  for (const f of FORMULAS) v[f.id] = f.f(v);
  return v;
}

function proyeksi(v) {
  // biaya variabel per ton = royalti + OB + coal + angkut
  const vc = v.harga * v.kurs * v.roy / 100 + v.sr * v.biaya_ob + v.biaya_coal + v.biaya_haul;
  let sisa = v.tertambang, kum = 0;
  const rows = [];
  for (let m = 1; m <= 12; m++) {
    const ton = Math.max(0, Math.min(v.ton_bulan, sisa));
    sisa -= ton;
    const rev = ton * v.harga * v.kurs;
    const biaya = ton > 0 ? ton * vc + v.tetap : 0;
    const laba = rev - biaya;
    kum += laba;
    rows.push({m, ton, ob: ton * v.sr, rev, biaya, laba, kum, sisa});
  }
  return rows;
}

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

function build() {
  $('#sub').textContent = `${DATA.judul} · versi ${DATA.versi}`;
  const root = $('#sections');
  root.innerHTML = '';
  DATA.sections.forEach(s => {
    const sec = el('section', 'block', `<h2>${s.title}</h2><p class="note">${s.note || ''}</p>`);
    const tb = el('table');
    DATA.inputs.filter(i => i.s === s.id).forEach(i => {
      const tr = el('tr');
      tr.append(el('th', '', `${i.l}${i.hint ? `<small>${i.hint}</small>` : ''}`));
      tr.firstChild.scope = 'row';
      const td = el('td'), inp = el('input');
      inp.id = 'in-' + i.id;
      inp.type = i.type === 'text' ? 'text' : 'number';
      if (inp.type === 'number') { inp.min = i.min; inp.max = i.max; inp.step = i.step; inp.inputMode = 'decimal'; }
      inp.value = state[i.id];
      inp.setAttribute('aria-label', i.l);
      inp.addEventListener('input', () => onInput(i, inp));
      td.append(inp);
      tr.append(td, el('td', 'u', i.u), el('td', 'rm', 'Input (bisa diubah)'));
      tb.append(tr);
    });
    FORMULAS.filter(f => f.s === s.id).forEach(f => {
      const tr = el('tr');
      tr.append(el('th', '', f.l));
      tr.firstChild.scope = 'row';
      const td = el('td'), out = document.createElement('output');
      out.id = 'out-' + f.id;
      out.title = 'Terkunci. Rumus: ' + f.t;
      td.append(out);
      tr.append(td, el('td', 'u', f.u), el('td', 'rm', '🔒 ' + f.t));
      tb.append(tr);
    });
    sec.append(tb);
    root.append(sec);
  });
}

function onInput(i, inp) {
  if (i.type === 'text') { state[i.id] = inp.value; }
  else {
    const n = parseFloat(inp.value);
    if (!Number.isFinite(n) || n < i.min || n > i.max) { inp.setCustomValidity(`Isi angka ${nf(i.min, 2)} – ${nf(i.max, 0)}`); inp.reportValidity(); return; }
    inp.setCustomValidity('');
    state[i.id] = n;
  }
  save(); update();
}

function update() {
  const v = compute(state);
  FORMULAS.forEach(f => {
    const o = $('#out-' + f.id), val = v[f.id];
    if (!o) return;
    o.textContent = f.kind === 'text' ? val : nf(val, f.d);
    o.classList.toggle('neg', typeof val === 'number' && val < 0 || val === 'Tidak layak');
  });
  const tiles = [
    ['Produksi batubara / bulan', nf(v.ton_bulan) + ' ton', ''],
    ['Umur tambang', nf(v.umur_thn, 1) + ' tahun', ''],
    ['Laba operasi / bulan', rpM(v.laba), v.laba >= 0 ? 'pos' : 'neg'],
    ['Margin laba', nf(v.margin, 1) + ' %', v.margin >= 0 ? 'pos' : 'neg'],
    ['SR aktual vs impas', `${nf(v.sr, 1)} vs ${nf(v.bep_sr, 1)}`, v.sr <= v.bep_sr ? 'pos' : 'neg'],
    ['Pembatas produksi', v.pembatas + ` (MF ${nf(v.mf, 2)})`, '']
  ];
  $('#summary').innerHTML = tiles.map(t => `<div class="tile ${t[2]}"><b>${t[1]}</b><span>${t[0]}</span></div>`).join('');
  const rows = proyeksi(v);
  $('#proj').innerHTML = '<tr><th>Bln</th><th>Batubara (ton)</th><th>OB (BCM)</th><th>Pendapatan (Rp M)</th><th>Biaya (Rp M)</th><th>Laba (Rp M)</th><th>Laba kumulatif (Rp M)</th><th>Sisa cadangan (ton)</th></tr>' +
    rows.map(r => `<tr><td>${r.m}</td><td>${nf(r.ton)}</td><td>${nf(r.ob)}</td><td>${nf(r.rev / 1e9, 2)}</td><td>${nf(r.biaya / 1e9, 2)}</td><td>${nf(r.laba / 1e9, 2)}</td><td>${nf(r.kum / 1e9, 2)}</td><td>${nf(r.sisa)}</td></tr>`).join('');
  drawChart(rows);
}

function drawChart(rows) {
  const cv = $('#chart'), dpr = window.devicePixelRatio || 1;
  const W = Math.max(320, cv.clientWidth || 800), H = 320;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const p = {l: 62, r: 14, t: 34, b: 32}, pw = W - p.l - p.r, ph = H - p.t - p.b;
  const lab = rows.map(r => r.laba / 1e9), kum = rows.map(r => r.kum / 1e9);
  const mx = Math.max(0, ...lab, ...kum), mn = Math.min(0, ...lab, ...kum), rg = (mx - mn) || 1;
  const y = val => p.t + ph * (1 - (val - mn) / rg), bw = pw / rows.length;
  c.font = '12px Segoe UI, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle';
  for (let k = 0; k <= 4; k++) {
    const val = mn + rg * k / 4, yy = y(val);
    c.strokeStyle = '#e3e7ea'; c.beginPath(); c.moveTo(p.l, yy); c.lineTo(W - p.r, yy); c.stroke();
    c.fillStyle = '#4a5963'; c.fillText(nf(val, 1), p.l - 6, yy);
  }
  c.strokeStyle = '#14202b'; c.beginPath(); c.moveTo(p.l, y(0)); c.lineTo(W - p.r, y(0)); c.stroke();
  rows.forEach((r, i) => {
    const x = p.l + i * bw + bw * 0.2, h = y(0) - y(lab[i]);
    c.fillStyle = '#c98a1b'; c.fillRect(x, Math.min(y(0), y(lab[i])), bw * 0.6, Math.abs(h));
    c.fillStyle = '#4a5963'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(r.m, x + bw * 0.3, H - p.b + 8);
  });
  c.strokeStyle = '#0f3b46'; c.lineWidth = 2.5; c.beginPath();
  kum.forEach((val, i) => { const x = p.l + i * bw + bw / 2; i ? c.lineTo(x, y(val)) : c.moveTo(x, y(val)); });
  c.stroke(); c.lineWidth = 1;
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#c98a1b'; c.fillRect(p.l, 12, 14, 10);
  c.fillStyle = '#14202b'; c.fillText('Laba bulanan (Rp miliar)', p.l + 20, 17);
  c.fillStyle = '#0f3b46'; c.fillRect(p.l + 190, 16, 18, 3);
  c.fillStyle = '#14202b'; c.fillText('Laba kumulatif', p.l + 214, 17);
}

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

function defaults() { const o = {}; DATA.inputs.forEach(i => o[i.id] = i.value); return o; }

// Hanya kunci input yang dikenal diterima, kunci hasil rumus diabaikan agar rumus tidak bisa ditimpa.
function merge(src) {
  const o = defaults();
  DATA.inputs.forEach(i => {
    if (!(i.id in src)) return;
    if (i.type === 'text') o[i.id] = String(src[i.id]);
    else { const n = Number(src[i.id]); if (Number.isFinite(n) && n >= i.min && n <= i.max) o[i.id] = n; }
  });
  return o;
}

function download(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function wire() {
  $('#btn-reset').onclick = () => { state = defaults(); save(); build(); update(); };
  $('#btn-export').onclick = () => download('simulasi-tambang.json', new Blob([JSON.stringify({versi: DATA.versi, inputs: state}, null, 2)], {type: 'application/json'}));
  $('#btn-import').onclick = () => $('#file-import').click();
  $('#file-import').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); state = merge(j.inputs || j); save(); build(); update(); }
    catch (err) { alert('File JSON tidak valid.'); }
    e.target.value = '';
  };
  $('#btn-png').onclick = () => $('#chart').toBlob(b => download('grafik-simulasi-tambang.png', b));
  window.addEventListener('resize', () => update());
}

async function init() {
  try { const r = await fetch('data.json', {cache: 'no-cache'}); if (!r.ok) throw 0; DATA = await r.json(); }
  catch (e) { DATA = window.DATA_BAWAAN; }
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  state = merge(saved);
  build(); wire(); update();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
