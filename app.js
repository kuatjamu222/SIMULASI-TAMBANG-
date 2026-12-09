'use strict';
/* Simulasi Tambang Batubara — tampilan, penyimpanan, dan ekspor Excel. Rumus: engine.js; model sel: model.json */
const KEY = 'simtambang.v2';
const $ = s => document.querySelector(s);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const H = Engine;
let MODEL, WB, ACTIVE = 'Ringkasan'; const CALC = [], PANELS = {}; // {el, sh, a, fi}
const NOTES = {
  'Harga Batubara': 'Catatan: rumus HPB perusahaan (sel H23) pada Excel asli rusak (#REF! pada nama HPB_limaA/HPB_limaB/HPB_empat). Di sini diganti dengan rumus HPB marker yang sama dengan tabel di atasnya, dihitung dengan kualitas batubara perusahaan (CV, TM, TS, Ash; FKA dipakai bila CV < 4.300).',
  'Daftar': 'Data acuan kepadatan material serta kapasitas loader dan hauler. Di Excel asli sheet ini tersembunyi.',
  'Alat': 'Sel putih bergaris kuning: input. Sel abu-abu bergaris biru: hasil rumus (terkunci). Pilih tipe loader dan hauler lewat daftar pilihan.'
};

// ---------- format angka ----------
const fcache = new Map();
function fi(f) {
  if (!f || f === 'General' || f === '@') return {g: 1};
  if (fcache.has(f)) return fcache.get(f);
  const p = f.split(';')[0], m = /\.(0+)/.exec(p), q = /"([^"]+)"/.exec(p);
  const o = {pct: p.includes('%'), dec: m ? m[1].length : 0, sfx: q ? q[1] : '', sci: /E\+0/.test(p)};
  fcache.set(f, o); return o;
}
const nf = (n, d) => n.toLocaleString('id-ID', {minimumFractionDigits: d, maximumFractionDigits: d});
function show(v, f) {
  if (v === null || v === undefined) return '';
  if (H.isErr(v)) return v.code;
  if (typeof v === 'boolean') return v ? 'BENAR' : 'SALAH';
  if (typeof v === 'string') return v;
  const o = fi(f);
  if (o.g) return Number.isInteger(v) ? nf(v, 0) : nf(v, 0).length > 0 ? v.toLocaleString('id-ID', {maximumFractionDigits: 6}) : String(v);
  if (o.sci) return v.toExponential(2);
  if (o.pct) return nf(v * 100, o.dec) + '%';
  return nf(v, o.dec) + (o.sfx ? ' ' + o.sfx : '');
}

// ---------- membangun tabel sheet ----------
function styleOf(d) { return MODEL.styles[d.s] || {}; }
function applyStyle(td, st) {
  if (st.b) td.style.fontWeight = '600'; if (st.i) td.style.fontStyle = 'italic';
  if (st.f) td.style.background = '#' + st.f; if (st.c) td.style.color = '#' + st.c; if (st.a) td.style.textAlign = st.a;
}
function options(kind) {
  const sh = MODEL.sheets.find(s => s.id === 'Daftar'), out = [];
  const col = kind === 'loader' ? 'G' : 'M', last = kind === 'loader' ? 44 : 26;
  for (let r = 3; r <= last; r++) { const d = sh.cells[col + r]; if (d && d.v) out.push(d.v); }
  return out;
}
function buildSheet(sh) {
  const [r1, c1, r2, c2] = sh.box, wrap = el('div', 'sheet'); wrap.dataset.sheet = sh.id; wrap.hidden = true; PANELS[sh.id] = wrap;
  if (NOTES[sh.id]) wrap.append(el('p', 'note', NOTES[sh.id]));
  const sc = el('div', 'scroll'), tb = el('table', 'grid'), cg = document.createElement('colgroup');
  for (let c = c1; c <= c2; c++) { const col = document.createElement('col'); col.style.width = Math.round((sh.cols[H.colName(c)] || 10) * 7.2) + 'px'; cg.append(col); }
  tb.append(cg);
  const skip = new Set(), span = {};
  sh.merges.forEach(m => { const [a, b] = m.split(':'), A = /([A-Z]+)(\d+)/.exec(a), B = /([A-Z]+)(\d+)/.exec(b);
    span[a] = [+B[2] - +A[2] + 1, H.colNum(B[1]) - H.colNum(A[1]) + 1];
    for (let r = +A[2]; r <= +B[2]; r++) for (let c = H.colNum(A[1]); c <= H.colNum(B[1]); c++) if (r + ',' + c !== A[2] + ',' + H.colNum(A[1])) skip.add(H.colName(c) + r); });
  let prevBlank = false;
  for (let r = r1; r <= r2; r++) {
    let any = false; for (let c = c1; c <= c2; c++) if (sh.cells[H.colName(c) + r]) { any = true; break; }
    if (!any) { if (!prevBlank) { const tr = el('tr', 'sp'); tr.append(el('td')); tb.append(tr); } prevBlank = true; continue; }
    prevBlank = false; const tr = el('tr');
    for (let c = c1; c <= c2; c++) {
      const a = H.colName(c) + r; if (skip.has(a)) continue;
      const d = sh.cells[a], td = el('td'); if (span[a]) { td.rowSpan = span[a][0]; td.colSpan = span[a][1]; }
      if (d) {
        const f = MODEL.fmts[d.n || 0];
        if (!d.k) applyStyle(td, styleOf(d));
        else if (d.k === 'label') { td.className = 'lb'; applyStyle(td, styleOf(d)); td.textContent = typeof d.v === 'number' ? show(d.v, f) : d.v; }
        else if (d.k === 'calc') { const o = document.createElement('output'); o.title = 'Terkunci (hasil rumus): =' + d.f; td.className = 'cl'; td.append(o); CALC.push({el: o, sh: sh.id, a, f}); }
        else td.append(inputFor(sh, a, d, f));
        if (d.s && styleOf(d).f && d.k === 'calc') td.style.background = '';
      }
      tr.append(td);
    }
    tb.append(tr);
  }
  sc.append(tb); wrap.append(sc); return wrap;
}
function inputFor(sh, a, d, f) {
  const key = sh.id + '!' + a, o = fi(f), cur = () => WB.get(sh.id, a);
  let inp;
  if (d.k === 'select') {
    inp = el('select'); options(d.o).forEach(v => inp.append(new Option(v, v))); inp.value = cur();
    inp.onchange = () => commit(sh.id, a, inp.value);
  } else if (d.k === 'text') {
    inp = el('input'); inp.type = 'text'; inp.value = cur() ?? ''; inp.oninput = () => commit(sh.id, a, inp.value);
  } else {
    inp = el('input'); inp.type = 'number'; inp.step = 'any'; inp.min = 0; inp.inputMode = 'decimal';
    const toShow = v => o.pct ? +(v * 100).toFixed(8) : v; inp.value = toShow(cur());
    inp.oninput = () => { const n = parseFloat(inp.value); if (!Number.isFinite(n) || n < 0) { inp.setCustomValidity('Isi angka 0 atau lebih'); inp.reportValidity(); return; } inp.setCustomValidity(''); commit(sh.id, a, o.pct ? n / 100 : n); };
    if (o.pct) inp.title = 'Dalam persen (%)'; else if (o.sfx) inp.title = 'Satuan: ' + o.sfx;
  }
  inp.className = 'in'; inp.dataset.key = key; inp.setAttribute('aria-label', key); return inp;
}

// ---------- hitung & tampilkan ----------
const stateOverrides = () => Object.fromEntries(WB.overrides);
function commit(sh, a, v) { WB.set(sh, a, v); try { localStorage.setItem(KEY, JSON.stringify(stateOverrides())); } catch (e) {} refresh(); }
function refresh() {
  CALC.forEach(c => { const v = WB.get(c.sh, c.a); c.el.textContent = show(v, MODEL.fmts[MODEL.sheets.find(s => s.id === c.sh).cells[c.a].n || 0]); c.el.classList.toggle('neg', typeof v === 'number' && v < 0); });
  summary();
}
const g = (s, a) => WB.get(s, a);
function summary() {
  const best = (row) => { const v = ['E', 'F', 'G', 'H'].map(c => g('Biaya', c + row)); let i = 0; v.forEach((x, k) => { if (typeof x === 'number' && x < v[i]) i = k; }); return i; };
  const bc = best(198), bo = best(205), L = 'ABCD';
  const t = [
    ['HBA', show(g('Harga Batubara', 'D5'), '#,##0.00') + ' US$/ton'],
    ['Price marker perusahaan', String(g('Harga Batubara', 'B23')).trim()],
    ['HPB perusahaan', show(g('Harga Batubara', 'H23'), '#,##0.00') + ' US$/ton'],
    ['BESR', show(g('BESR', 'F34'), '#,##0.00') + ' BCM/ton'],
    ['SR ekonomis', show(g('BESR', 'F35'), '#,##0.00') + ' BCM/ton'],
    ['SR rencana (OB ÷ batubara)', show(g('Alat', 'D18'), '#,##0.00')],
    ['Kombinasi batubara termurah', 'Kombinasi ' + L[bc] + ' · ' + show(g('Biaya', 'EFGH'[bc] + 198), '#,##0.00') + ' US$/ton'],
    ['Kombinasi OB termurah', 'Kombinasi ' + L[bo] + ' · ' + show(g('Biaya', 'EFGH'[bo] + 205), '#,##0.00') + ' US$/ton']
  ];
  $('#tiles').innerHTML = t.map(x => `<div class="tile"><b>${x[1]}</b><span>${x[0]}</span></div>`).join('');
  const rows = [
    ['Loader batubara', 'Biaya', 10, ''], ['Hauler batubara', 'Biaya', 11, ''], ['Unit loader / hauler (batubara)', null],
    ['Produksi dicapai (ton/tahun)', 'Biaya', 196, '#,##0'], ['Harga satuan batubara (Rp/ton)', 'Biaya', 197, '#,##0'], ['Harga satuan batubara (US$/ton)', 'Biaya', 198, '#,##0.00'],
    ['Loader OB', 'Biaya', 14, ''], ['Hauler OB', 'Biaya', 15, ''], ['Unit loader / hauler (OB)', null, 1],
    ['Produksi dicapai OB (BCM/tahun)', 'Biaya', 203, '#,##0'], ['Harga satuan OB (Rp/BCM)', 'Biaya', 204, '#,##0'], ['Harga satuan OB (US$/BCM)', 'Biaya', 205, '#,##0.00']
  ];
  let h = '<tr><th>Uraian</th>' + L.split('').map(x => `<th>Kombinasi ${x}</th>`).join('') + '</tr>';
  rows.forEach(r => { h += `<tr><td>${r[0]}</td>` + ['E', 'F', 'G', 'H'].map(c => { let v;
    if (r[1]) v = show(g(r[1], c + r[2]), r[3]); else v = r[2] ? g('Biaya', c + 25) + ' / ' + g('Biaya', c + 26) : g('Biaya', c + 21) + ' / ' + g('Biaya', c + 22); return `<td>${v}</td>`; }).join('') + '</tr>'; });
  $('#cmp').innerHTML = h;
  chart();
}
function chart() {
  const cv = $('#chart'), dpr = window.devicePixelRatio || 1, W = Math.max(320, cv.clientWidth || 700), Ht = 300;
  cv.width = W * dpr; cv.height = Ht * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, Ht);
  const cols = ['E', 'F', 'G', 'H'], coal = cols.map(x => +g('Biaya', x + 198) || 0), ob = cols.map(x => +g('Biaya', x + 205) || 0);
  const mx = Math.max(1, ...coal, ...ob) * 1.15, p = {l: 52, r: 12, t: 34, b: 30}, pw = W - p.l - p.r, ph = Ht - p.t - p.b, y = v => p.t + ph * (1 - v / mx), gw = pw / 4;
  c.font = '12px Segoe UI, sans-serif'; c.textBaseline = 'middle';
  for (let k = 0; k <= 4; k++) { const v = mx * k / 4; c.strokeStyle = '#e3e7ea'; c.beginPath(); c.moveTo(p.l, y(v)); c.lineTo(W - p.r, y(v)); c.stroke(); c.fillStyle = '#4a5963'; c.textAlign = 'right'; c.fillText(nf(v, 1), p.l - 6, y(v)); }
  cols.forEach((x, i) => {
    const x0 = p.l + i * gw + gw * 0.15, bw = gw * 0.34;
    [[coal[i], '#0f3b46'], [ob[i], '#c98a1b']].forEach(([v, col], j) => { c.fillStyle = col; c.fillRect(x0 + j * bw, y(v), bw - 2, y(0) - y(v)); c.fillStyle = '#14202b'; c.textAlign = 'center'; c.fillText(nf(v, 2), x0 + j * bw + bw / 2, y(v) - 8); });
    c.fillStyle = '#14202b'; c.textAlign = 'center'; c.fillText('Kombinasi ' + 'ABCD'[i], x0 + bw, Ht - p.b + 14);
  });
  c.textAlign = 'left'; c.fillStyle = '#0f3b46'; c.fillRect(p.l, 10, 14, 10); c.fillStyle = '#14202b'; c.fillText('Batubara (US$/ton)', p.l + 20, 15);
  c.fillStyle = '#c98a1b'; c.fillRect(p.l + 170, 10, 14, 10); c.fillStyle = '#14202b'; c.fillText('Overburden (US$/BCM)', p.l + 190, 15);
}

// ---------- tab, berkas, ekspor ----------
function tabs() {
  const nav = $('#tabs'); nav.innerHTML = '';
  [['Ringkasan', 'Ringkasan'], ...MODEL.sheets.map(s => [s.id, s.title])].forEach(([id, t]) => {
    const b = el('button', 'tab', t); b.type = 'button'; b.dataset.id = id; b.setAttribute('role', 'tab'); b.onclick = () => show_(id); nav.append(b);
  });
  show_(ACTIVE);
}
function show_(id) {
  ACTIVE = id; document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', b.dataset.id === id));
  $('#sh-Ringkasan').hidden = id !== 'Ringkasan'; MODEL.sheets.forEach(s => { PANELS[s.id].hidden = id !== s.id; }); if (id === 'Ringkasan') chart();
}
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
function validKey(k) { const [s, a] = k.split('!'), sh = MODEL.sheets.find(x => x.id === s), d = sh && sh.cells[a]; return d && (d.k === 'input' || d.k === 'text' || d.k === 'select') ? d : null; }
function applyOverrides(obj) { // hanya sel input yang diterima; sel rumus selalu diabaikan
  let n = 0; for (const [k, v] of Object.entries(obj || {})) { const d = validKey(k); if (!d) continue; const [s, a] = k.split('!');
    if (d.k === 'input') { const x = Number(v); if (Number.isFinite(x) && x >= 0) { WB.set(s, a, x); n++; } } else { WB.set(s, a, String(v)); n++; } } return n;
}
function rebuild() {
  CALC.length = 0; const root = $('#sheets'); [...root.querySelectorAll('.sheet:not(#sh-Ringkasan)')].forEach(e => e.remove());
  MODEL.sheets.forEach(s => root.append(buildSheet(s))); tabs(); refresh();
}
function wire() {
  $('#btn-xlsx').onclick = () => download('Simulasi_Tambang_Batubara.xlsx', new Blob([XlsxWriter.buildXlsx(MODEL, WB, Engine)], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  $('#btn-json').onclick = () => download('simulasi-tambang.json', new Blob([JSON.stringify({versi: 2, input: stateOverrides()}, null, 2)], {type: 'application/json'}));
  $('#btn-open').onclick = () => $('#file').click();
  $('#file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); WB.reset(); const n = applyOverrides(j.input || j); localStorage.setItem(KEY, JSON.stringify(stateOverrides())); rebuild(); alert(n + ' isian dimuat.'); } catch (x) { alert('File JSON tidak valid.'); } e.target.value = ''; };
  $('#btn-reset').onclick = () => { if (!confirm('Kembalikan semua isian ke nilai awal?')) return; WB.reset(); localStorage.removeItem(KEY); rebuild(); };
  $('#btn-png').onclick = () => { show_('Ringkasan'); chart(); $('#chart').toBlob(b => download('grafik-biaya-satuan.png', b)); };
  window.addEventListener('resize', () => { if (ACTIVE === 'Ringkasan') chart(); });
}
async function init() {
  MODEL = window.MODEL_BAWAAN;
  if (location.protocol.startsWith('http')) { try { const r = await fetch('model.json', {cache: 'no-cache'}); if (r.ok) MODEL = await r.json(); } catch (e) {} }
  WB = new Engine.Workbook(MODEL);
  try { applyOverrides(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  wire(); rebuild();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
