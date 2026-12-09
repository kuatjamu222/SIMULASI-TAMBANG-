'use strict';
/* Mesin rumus mini (subset Excel): IF, IFERROR, INDEX, MATCH, ROUND, ROUNDUP, SUM, MIN, MAX, LEFT, RIGHT, AND, OR.
   Dipakai app.js (peramban) dan tools/test.js (Node). */
(function (root) {
  class XlErr { constructor(c) { this.code = c; } toString() { return this.code; } }
  const E = { div0: new XlErr('#DIV/0!'), val: new XlErr('#VALUE!'), na: new XlErr('#N/A'), ref: new XlErr('#REF!'), name: new XlErr('#NAME?'), circ: new XlErr('#REF!') };
  const isErr = v => v instanceof XlErr;

  function colNum(s) { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
  function colName(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26 | 0; } return s; }

  // ---------- tokenizer ----------
  const RE = /\s*(?:("(?:[^"]|"")*")|(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|((?:'[^']+'|[A-Za-z_][A-Za-z0-9_.]*)!)?(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)(?![A-Za-z0-9_(])|([A-Za-z_][A-Za-z0-9_.]*)\(|(<=|>=|<>|[-+*\/^&=<>(),%]))/y;
  function tokenize(src) {
    const out = []; RE.lastIndex = 0; let m;
    while (RE.lastIndex < src.length) {
      const last = RE.lastIndex; m = RE.exec(src);
      if (!m) { if (/^\s*$/.test(src.slice(last))) break; throw new Error('Rumus tidak dapat dibaca: ' + src); }
      if (m[1] !== undefined) out.push({t: 's', v: m[1].slice(1, -1).replace(/""/g, '"')});
      else if (m[2] !== undefined) out.push({t: 'n', v: parseFloat(m[2])});
      else if (m[4] !== undefined) out.push({t: 'r', sh: m[3] ? m[3].slice(0, -1).replace(/^'|'$/g, '') : null, ref: m[4].replace(/\$/g, '')});
      else if (m[5] !== undefined) out.push({t: 'f', v: m[5].toUpperCase()});
      else out.push({t: 'o', v: m[6]});
    }
    return out;
  }

  // ---------- parser (precedence climbing) -> AST ----------
  function parse(src) {
    const tk = tokenize(src); let i = 0;
    const peek = () => tk[i], next = () => tk[i++];
    const isOp = (...o) => peek() && peek().t === 'o' && o.includes(peek().v);
    function cmp() { let l = cat(); while (isOp('=', '<>', '<', '>', '<=', '>=')) { const o = next().v; l = {k: 'b', o, l, r: cat()}; } return l; }
    function cat() { let l = add(); while (isOp('&')) { next(); l = {k: 'b', o: '&', l, r: add()}; } return l; }
    function add() { let l = mul(); while (isOp('+', '-')) { const o = next().v; l = {k: 'b', o, l, r: mul()}; } return l; }
    function mul() { let l = pow(); while (isOp('*', '/')) { const o = next().v; l = {k: 'b', o, l, r: pow()}; } return l; }
    function pow() { let l = un(); while (isOp('^')) { next(); l = {k: 'b', o: '^', l, r: un()}; } return l; }
    function un() { if (isOp('-')) { next(); return {k: 'u', o: '-', a: un()}; } if (isOp('+')) { next(); return un(); } return post(); }
    function post() { let a = prim(); while (isOp('%')) { next(); a = {k: 'b', o: '/', l: a, r: {k: 'n', v: 100}}; } return a; }
    function prim() {
      const t = next(); if (!t) throw new Error('Rumus terpotong');
      if (t.t === 'n') return {k: 'n', v: t.v};
      if (t.t === 's') return {k: 's', v: t.v};
      if (t.t === 'r') return {k: 'r', sh: t.sh, ref: t.ref};
      if (t.t === 'f') { const args = []; if (!isOp(')')) { do { if (isOp(',')) next(); args.push(cmp()); } while (isOp(',')); } if (!isOp(')')) throw new Error('Kurung tidak seimbang'); next(); return {k: 'f', n: t.v, args}; }
      if (t.t === 'o' && t.v === '(') { const e = cmp(); if (!isOp(')')) throw new Error('Kurung tidak seimbang'); next(); return e; }
      throw new Error('Token tidak terduga: ' + t.v);
    }
    const ast = cmp(); if (i < tk.length) throw new Error('Sisa token pada rumus'); return ast;
  }

  // ---------- evaluasi ----------
  function Workbook(model) {
    const cells = new Map(), asts = new Map(), memo = new Map(), busy = new Set(); this.overrides = new Map();
    for (const sh of model.sheets) for (const [a, d] of Object.entries(sh.cells)) cells.set(sh.id + '!' + a, d);
    const num = v => { if (isErr(v)) return v; if (v === null || v === undefined) return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'string') { const n = Number(v.trim()); return v.trim() !== '' && Number.isFinite(n) ? n : E.val; } return E.val; };
    const rank = v => typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2;
    const compare = (a, b) => { if (a === null) a = typeof b === 'string' ? '' : 0; if (b === null) b = typeof a === 'string' ? '' : 0;
      if (rank(a) !== rank(b)) return rank(a) - rank(b); if (typeof a === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); } return a < b ? -1 : a > b ? 1 : 0; };
    const self = this;
    function cellValue(key) {
      if (memo.has(key)) return memo.get(key);
      const d = cells.get(key); let v;
      if (!d) v = null;
      else if (d.f) {
        if (busy.has(key)) return E.circ; busy.add(key);
        try { if (!asts.has(key)) asts.set(key, parse(d.f)); v = ev(asts.get(key), key.split('!')[0]); } catch (e) { v = E.name; }
        busy.delete(key); if (v === null) v = 0;
      } else if (self.overrides.has(key)) v = self.overrides.get(key);
      else v = d.v === undefined ? null : d.v;
      memo.set(key, v); return v;
    }
    function range(sh, ref) {
      const [p, q] = ref.includes(':') ? ref.split(':') : [ref, ref];
      const m1 = /([A-Z]+)(\d+)/.exec(p), m2 = /([A-Z]+)(\d+)/.exec(q);
      const c1 = colNum(m1[1]), c2 = colNum(m2[1]), r1 = +m1[2], r2 = +m2[2], out = [];
      for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) { const row = []; for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) row.push(cellValue(sh + '!' + colName(c) + r)); out.push(row); }
      return out;
    }
    const flat = a => Array.isArray(a) ? a.flat() : [a];
    function nums(args, ev2) { const out = []; for (const a of args) { const v = ev2(a);
      if (Array.isArray(v)) { for (const x of v.flat()) { if (isErr(x)) return x; if (typeof x === 'number') out.push(x); } }
      else { if (isErr(v)) return v; const n = num(v); if (isErr(n)) return n; out.push(n); } } return out; }
    function ev(n, sh) {
      const e = x => ev(x, sh);
      switch (n.k) {
        case 'n': case 's': return n.v;
        case 'r': { const s2 = n.sh || sh; if (n.ref.includes(':')) return range(s2, n.ref); return cellValue(s2 + '!' + n.ref); }
        case 'u': { const v = num(e(n.a)); return isErr(v) ? v : -v; }
        case 'b': {
          let l = e(n.l), r = e(n.r); if (Array.isArray(l)) l = l[0][0]; if (Array.isArray(r)) r = r[0][0];
          if (isErr(l)) return l; if (isErr(r)) return r;
          if (n.o === '&') return String(l ?? '') + String(r ?? '');
          if ('= <> < > <= >='.split(' ').includes(n.o)) { const c = compare(l, r); return n.o === '=' ? c === 0 : n.o === '<>' ? c !== 0 : n.o === '<' ? c < 0 : n.o === '>' ? c > 0 : n.o === '<=' ? c <= 0 : c >= 0; }
          const a = num(l), b = num(r); if (isErr(a)) return a; if (isErr(b)) return b;
          switch (n.o) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return b === 0 ? E.div0 : a / b; case '^': return Math.pow(a, b); }
          return E.val;
        }
        case 'f': return call(n, e);
      }
    }
    const rnd = (x, d, up) => { const f = Math.pow(10, d), s = x < 0 ? -1 : 1, y = Math.abs(x) * f; return s * (up ? Math.ceil(y - 1e-9) : Math.round(y + 1e-9)) / f; };
    function call(n, e) {
      const a = n.args;
      switch (n.n) {
        case 'IF': { const c = e(a[0]); if (isErr(c)) return c; const t = typeof c === 'string' ? E.val : !!c; if (t === E.val) return t; return t ? (a[1] ? e(a[1]) : true) : (a[2] ? e(a[2]) : false); }
        case 'IFERROR': { const v = e(a[0]); return isErr(v) ? e(a[1]) : v; }
        case 'AND': { for (const x of a) { const v = e(x); if (isErr(v)) return v; if (!v) return false; } return true; }
        case 'OR': { for (const x of a) { const v = e(x); if (isErr(v)) return v; if (v) return true; } return false; }
        case 'SUM': { const v = nums(a, e); return isErr(v) ? v : v.reduce((s, x) => s + x, 0); }
        case 'MIN': { const v = nums(a, e); return isErr(v) ? v : (v.length ? Math.min(...v) : 0); }
        case 'MAX': { const v = nums(a, e); return isErr(v) ? v : (v.length ? Math.max(...v) : 0); }
        case 'ROUND': case 'ROUNDUP': { const x = num(e(a[0])), d = num(e(a[1])); if (isErr(x)) return x; if (isErr(d)) return d; return rnd(x, d, n.n === 'ROUNDUP'); }
        case 'LEFT': case 'RIGHT': { const s = String(e(a[0]) ?? ''), k = a[1] ? num(e(a[1])) : 1; return n.n === 'LEFT' ? s.slice(0, k) : s.slice(Math.max(0, s.length - k)); }
        case 'MATCH': { const v = e(a[0]); if (isErr(v)) return v; const arr = flat(e(a[1])); for (let i = 0; i < arr.length; i++) if (arr[i] !== null && compare(arr[i], v) === 0 && rank(arr[i]) === rank(v)) return i + 1; return E.na; }
        case 'INDEX': { const arr = e(a[0]); const r = num(e(a[1])), c = a[2] ? num(e(a[2])) : 1; if (isErr(r)) return r; if (isErr(c)) return c;
          const row = arr[r - 1]; if (!row || row[c - 1] === undefined) return E.ref; return row[c - 1]; }
      }
      return E.name;
    }
    this.get = (sh, addr) => cellValue(sh + '!' + addr);
    this.set = (sh, addr, v) => { this.overrides.set(sh + '!' + addr, v); memo.clear(); };
    this.clearMemo = () => memo.clear();
    this.reset = () => { this.overrides.clear(); memo.clear(); };
    this.cells = cells;
  }
  const api = {Workbook, XlErr, isErr, colNum, colName, parse};
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
