'use strict';
/* Penulis .xlsx minimal (tanpa pustaka): rumus asli + nilai hasil hitung, sel input tidak terkunci, sel rumus terkunci. */
(function (root) {
  const enc = new TextEncoder();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

  function zip(files) { // files: [{name, data(Uint8Array)}], metode "store"
    const parts = [], central = []; let off = 0;
    const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
      const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const lh = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0), ...u16(0), ...u16(0x21), ...u16(0x5a21 & 0xffff), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0)]);
      parts.push(lh, nm, f.data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0x21), ...u16(0x5a21 & 0xffff), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
      off += lh.length + nm.length + sz;
    }
    let cs = 0; central.forEach(c => cs += c.length);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), 0, 0]);
    const all = [...parts, ...central, end]; const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let p = 0;
    all.forEach(a => { out.set(a, p); p += a.length; }); return out;
  }

  function buildXlsx(model, wbk, Engine) {
    const {colNum, colName, isErr} = Engine;
    const xfs = [], xfIx = new Map();
    const fonts = ['<font><sz val="10"/><name val="Arial"/></font>'], fontIx = new Map();
    const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], fillIx = new Map();
    const numFmts = [], nfIx = new Map();
    const font = (b, i, c) => { const k = [b, i, c].join('|'); if (!fontIx.has(k)) { fontIx.set(k, fonts.length); fonts.push(`<font>${b ? '<b/>' : ''}${i ? '<i/>' : ''}<sz val="10"/>${c ? `<color rgb="FF${c}"/>` : ''}<name val="Arial"/></font>`); } return fontIx.get(k); };
    const fill = c => { if (!c) return 0; if (!fillIx.has(c)) { fillIx.set(c, fills.length); fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`); } return fillIx.get(c); };
    const nf = f => { if (!f || f === 'General') return 0; if (!nfIx.has(f)) { nfIx.set(f, 164 + numFmts.length); numFmts.push(`<numFmt numFmtId="${nfIx.get(f)}" formatCode="${esc(f)}"/>`); } return nfIx.get(f); };
    function xf(st, fmt, input) {
      const fl = input ? 'FFF2CC' : st.f, fc = input ? '0000FF' : st.c;
      const k = [st.b, st.i, fc, fl, st.a, fmt, input ? 1 : 0].join('|');
      if (!xfIx.has(k)) { xfIx.set(k, xfs.length);
        xfs.push(`<xf numFmtId="${nf(fmt)}" fontId="${font(st.b, st.i, fc)}" fillId="${fill(fl)}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${st.a ? ' applyAlignment="1"' : ''} applyProtection="1">${st.a ? `<alignment horizontal="${st.a}"/>` : ''}<protection locked="${input ? 0 : 1}"/></xf>`); }
      return xfIx.get(k);
    }
    xf({}, 'General', false);
    const sheetsXml = [];
    model.sheets.forEach(sh => {
      const [r1, c1, r2, c2] = sh.box; const rows = {};
      for (const [a, d] of Object.entries(sh.cells)) { const m = /([A-Z]+)(\d+)/.exec(a); (rows[+m[2]] = rows[+m[2]] || []).push([colNum(m[1]), a, d]); }
      let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
      x += '<sheetViews><sheetView workbookViewId="0" showGridLines="0">';
      if (sh.freeze) { const m = /([A-Z]+)(\d+)/.exec(sh.freeze), xs = colNum(m[1]) - 1, ys = +m[2] - 1; x += `<pane${xs ? ` xSplit="${xs}"` : ''}${ys ? ` ySplit="${ys}"` : ''} topLeftCell="${sh.freeze}" activePane="bottomRight" state="frozen"/>`; }
      x += '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>';
      for (let c = 1; c <= c2 + 1; c++) { const L = colName(c); x += `<col min="${c}" max="${c}" width="${sh.cols[L] || 11}" customWidth="1"/>`; }
      x += '</cols><sheetData>';
      Object.keys(rows).map(Number).sort((a, b) => a - b).forEach(r => {
        x += `<row r="${r}">`;
        rows[r].sort((a, b) => a[0] - b[0]).forEach(([ci, a, d]) => {
          const st = model.styles[d.s] || {}, fmt = model.fmts[d.n || 0];
          const isIn = d.k === 'input' || d.k === 'text' || d.k === 'select'; const s = xf(st, fmt, isIn);
          if (d.f) {
            const v = wbk.get(sh.id, a); let t = '', vv = '';
            if (isErr(v)) { t = ' t="e"'; vv = v.code; } else if (typeof v === 'string') { t = ' t="str"'; vv = esc(v); } else if (typeof v === 'boolean') { t = ' t="b"'; vv = v ? 1 : 0; } else vv = v;
            x += `<c r="${a}" s="${s}"${t}><f>${esc(d.f)}</f><v>${vv}</v></c>`;
          } else {
            const v = wbk.overrides.has(sh.id + '!' + a) ? wbk.overrides.get(sh.id + '!' + a) : d.v;
            if (v === undefined || v === null) x += `<c r="${a}" s="${s}"/>`;
            else if (typeof v === 'number') x += `<c r="${a}" s="${s}"><v>${v}</v></c>`;
            else x += `<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
          }
        });
        x += '</row>';
      });
      x += '</sheetData><sheetProtection sheet="1" objects="1" scenarios="1"/>';
      if (sh.merges.length) x += `<mergeCells count="${sh.merges.length}">${sh.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`;
      if (sh.id === 'Alat') x += '<dataValidations count="2"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="D30:G30 D75:G75"><formula1>Daftar!$G$3:$G$44</formula1></dataValidation><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="D31:G31 D76:G76"><formula1>Daftar!$M$3:$M$26</formula1></dataValidation></dataValidations>';
      x += '<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>';
      sheetsXml.push(x);
    });
    const q = s => /[ ']/.test(s) ? `'${s}'` : s; void q;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numFmts.length ? `<numFmts count="${numFmts.length}">${numFmts.join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const n = model.sheets.length;
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${model.sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${model.sheets.map((s, i) => `<sheet name="${esc(s.id)}" sheetId="${i + 1}"${s.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${model.sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', styles], ...sheetsXml.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, x])
    ].map(([name, s]) => ({name, data: enc.encode(s)}));
    return zip(files);
  }
  const api = {buildXlsx};
  if (typeof module !== 'undefined') module.exports = api; else root.XlsxWriter = api;
})(typeof window !== 'undefined' ? window : globalThis);
