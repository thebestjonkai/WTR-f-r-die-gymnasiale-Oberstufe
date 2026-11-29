/*
 * Rechenkontrolle – lgs.js
 * Reiter „Gleichungen → LGS“: exakte Brüche (Q), Gleitkomma (Fl) und Terme in einem
 * Parameter (Poly/RF). Löser mit Fallunterscheidung und geschickter Wahl der freien Variablen.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* LGS mit exakten Brüchen, optional mit einem Parameter */
/**
 * Exakter Bruch n/d mit BigInt, stets gekürzt und mit positivem Nenner.
 * Alle Zahlklassen (Q, Fl, RF) haben dieselbe Schnittstelle:
 * add, sub, mul, div, neg, isZero, isOne, isNeg, mag, tex, coefTex.
 * Dadurch laufen Löser und Gauß-Rechenweg für alle drei Arten unverändert.
 */
class Q {
  constructor(n, d = 1n) {
    n = BigInt(n);
    d = BigInt(d);
    if (d === 0n) throw new Error('Division durch 0');
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = bgcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }
  add(o) {
    return new Q(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o) {
    return new Q(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o) {
    return new Q(this.n * o.n, this.d * o.d);
  }
  div(o) {
    if (o.n === 0n) throw new Error('Division durch 0');
    return new Q(this.n * o.d, this.d * o.n);
  }
  neg() {
    return new Q(-this.n, this.d);
  }
  isZero() {
    return this.n === 0n;
  }
  isOne() {
    return this.n === 1n && this.d === 1n;
  }
  isNeg() {
    return this.n < 0n;
  }
  val() {
    return Number(this.n) / Number(this.d);
  }
  mag() {
    return Math.abs(this.val());
  }
  tex() {
    return this.d === 1n
      ? String(this.n)
      : (this.n < 0n ? '-' : '') + '\\frac{' + (this.n < 0n ? -this.n : this.n) + '}{' + this.d + '}';
  }
  coefTex() {
    return this.tex();
  }
}
const Q0 = new Q(0n),
  Q1 = new Q(1n);
/** Gleitkommazahl für Einträge, die keine Brüche sind (z. B. √2). Null gilt ab |v| < 1e-10. */
class Fl {
  constructor(v) {
    this.v = v;
  }
  add(o) {
    return new Fl(this.v + o.v);
  }
  sub(o) {
    return new Fl(this.v - o.v);
  }
  mul(o) {
    return new Fl(this.v * o.v);
  }
  div(o) {
    return new Fl(this.v / o.v);
  }
  neg() {
    return new Fl(-this.v);
  }
  isZero() {
    return Math.abs(this.v) < 1e-10;
  }
  isOne() {
    return Math.abs(this.v - 1) < 1e-12;
  }
  isNeg() {
    return !this.isZero() && this.v < 0;
  }
  val() {
    return this.v;
  }
  mag() {
    return Math.abs(this.v);
  }
  tex() {
    return TX(this.isZero() ? 0 : this.v);
  }
  coefTex() {
    return this.tex();
  }
}
// Polynome im Parameter (Koeffizienten exakt, niedrigster Grad zuerst)
/** Polynom im Parameter mit exakten Koeffizienten (Q), niedrigster Grad zuerst. */
class Poly {
  constructor(c) {
    c = c.slice();
    while (c.length && c[c.length - 1].isZero()) c.pop();
    this.c = c;
  }
  static k(q) {
    return new Poly([q]);
  }
  static X() {
    return new Poly([Q0, Q1]);
  }
  deg() {
    return this.c.length - 1;
  }
  isZero() {
    return this.c.length === 0;
  }
  lead() {
    return this.c[this.c.length - 1];
  }
  terms() {
    return this.c.filter(x => !x.isZero()).length;
  }
  add(o) {
    const n = Math.max(this.c.length, o.c.length),
      r = [];
    for (let i = 0; i < n; i++) r.push((this.c[i] || Q0).add(o.c[i] || Q0));
    return new Poly(r);
  }
  neg() {
    return new Poly(this.c.map(x => x.neg()));
  }
  sub(o) {
    return this.add(o.neg());
  }
  scale(q) {
    return new Poly(this.c.map(x => x.mul(q)));
  }
  mul(o) {
    if (this.isZero() || o.isZero()) return new Poly([]);
    const r = Array(this.c.length + o.c.length - 1).fill(Q0);
    this.c.forEach((a, i) =>
      o.c.forEach((b, j) => {
        r[i + j] = r[i + j].add(a.mul(b));
      })
    );
    return new Poly(r);
  }
  divmod(o) {
    if (o.isZero()) throw new Error('Division durch 0');
    let r = this;
    const qc = [],
      dd = o.deg(),
      dl = o.lead();
    while (!r.isZero() && r.deg() >= dd) {
      const k = r.deg() - dd,
        f = r.lead().div(dl);
      qc[k] = f;
      r = r.sub(
        new Poly(
          Array(k)
            .fill(Q0)
            .concat(o.c.map(x => x.mul(f)))
        )
      );
    }
    for (let i = 0; i < qc.length; i++) if (!qc[i]) qc[i] = Q0;
    return { q: new Poly(qc), r };
  }
  monic() {
    return this.isZero() ? this : this.scale(Q1.div(this.lead()));
  }
  static gcd(a, b) {
    while (!b.isZero()) {
      [a, b] = [b, a.divmod(b).r];
    }
    return a.monic();
  }
  evalQ(q) {
    let v = Q0;
    for (let i = this.c.length - 1; i >= 0; i--) v = v.mul(q).add(this.c[i]);
    return v;
  }
  evalN(x) {
    let v = 0;
    for (let i = this.c.length - 1; i >= 0; i--) v = v * x + this.c[i].val();
    return v;
  }
  tex(p) {
    if (this.isZero()) return '0';
    let s = '';
    for (let i = this.c.length - 1; i >= 0; i--) {
      const a = this.c[i];
      if (a.isZero()) continue;
      const neg = a.isNeg(),
        ab = neg ? a.neg() : a;
      const term = (ab.isOne() && i > 0 ? '' : ab.tex()) + (i > 1 ? p + '^{' + i + '}' : i === 1 ? p : '');
      s += s === '' ? (neg ? '-' : '') + term : (neg ? ' - ' : ' + ') + term;
    }
    return s;
  }
}
let PNAME = null;
// gebrochen-rationale Ausdrücke im Parameter, stets gekürzt
/** Gebrochen-rationaler Ausdruck n/d im Parameter (PNAME), stets gekürzt, Nenner normiert. */
class RF {
  constructor(n, d) {
    d = d || Poly.k(Q1);
    if (d.isZero()) throw new Error('Division durch 0');
    if (n.isZero()) {
      this.n = n;
      this.d = Poly.k(Q1);
      return;
    }
    const g = Poly.gcd(n, d);
    if (g.deg() > 0) {
      n = n.divmod(g).q;
      d = d.divmod(g).q;
    }
    const l = Q1.div(d.lead());
    this.n = n.scale(l);
    this.d = d.scale(l);
  }
  static q(q) {
    return new RF(Poly.k(q));
  }
  add(o) {
    return new RF(this.n.mul(o.d).add(o.n.mul(this.d)), this.d.mul(o.d));
  }
  sub(o) {
    return this.add(o.neg());
  }
  mul(o) {
    return new RF(this.n.mul(o.n), this.d.mul(o.d));
  }
  div(o) {
    if (o.isZero()) throw new Error('Division durch 0');
    return new RF(this.n.mul(o.d), this.d.mul(o.n));
  }
  neg() {
    return new RF(this.n.neg(), this.d);
  }
  isZero() {
    return this.n.isZero();
  }
  isOne() {
    return this.d.deg() === 0 && this.n.deg() === 0 && this.n.c[0].isOne();
  }
  isNeg() {
    return !this.isZero() && this.n.lead().isNeg();
  }
  mag() {
    return 1;
  }
  tex() {
    if (this.d.deg() === 0) return this.n.tex(PNAME);
    if (this.isNeg()) return '-\\frac{' + this.n.neg().tex(PNAME) + '}{' + this.d.tex(PNAME) + '}';
    return '\\frac{' + this.n.tex(PNAME) + '}{' + this.d.tex(PNAME) + '}';
  }
  coefTex() {
    return this.d.deg() === 0 && this.n.terms() > 1 ? '\\left(' + this.tex() + '\\right)' : this.tex();
  }
  at(v) {
    if (v.q) {
      const dv = this.d.evalQ(v.q);
      return dv.isZero() ? null : this.n.evalQ(v.q).div(dv);
    }
    const dv = this.d.evalN(v.x);
    return Math.abs(dv) < 1e-12 ? null : new Fl(this.n.evalN(v.x) / dv);
  }
}
const CONSTS = new Set(['pi', 'e', 'E', 'PI', 'Infinity', 'tau', 'phi', 'i', 'NaN']);
/** Alle freien Namen in einem Term (ohne Funktionsnamen und Konstanten). */
function paramsIn(node) {
  const s = new Set();
  node.traverse((nd, path, parent) => {
    if (M.isSymbolNode(nd) && !(parent && M.isFunctionNode(parent) && path === 'fn') && !CONSTS.has(nd.name))
      s.add(nd.name);
  });
  return s;
}
/** math.js-Term → gebrochen-rationaler Ausdruck im Parameter p. */
function toRF(node, p) {
  if (!paramsIn(node).has(p)) {
    const v = num(node.compile().evaluate(copyScope()));
    if (!isFinite(v)) throw new Error('kein gültiger Zahlenwert');
    const r = rat(v, 1e6, 1e-13);
    if (!r) throw new Error('Mit Parameter sind nur rationale Zahlen möglich (keine Wurzeln, kein π)');
    return RF.q(new Q(r.p, r.q));
  }
  if (M.isParenthesisNode(node)) return toRF(node.content, p);
  if (M.isSymbolNode(node)) return new RF(Poly.X());
  if (M.isOperatorNode(node)) {
    const a = node.args;
    switch (node.fn) {
      case 'add':
        return toRF(a[0], p).add(toRF(a[1], p));
      case 'subtract':
        return toRF(a[0], p).sub(toRF(a[1], p));
      case 'multiply':
        return toRF(a[0], p).mul(toRF(a[1], p));
      case 'divide':
        return toRF(a[0], p).div(toRF(a[1], p));
      case 'unaryMinus':
        return toRF(a[0], p).neg();
      case 'unaryPlus':
        return toRF(a[0], p);
      case 'pow': {
        if (paramsIn(a[1]).has(p)) break;
        const e = num(a[1].compile().evaluate(copyScope()));
        if (!Number.isInteger(e) || Math.abs(e) > 20) break;
        const b = toRF(a[0], p);
        let r = RF.q(Q1);
        for (let i = 0; i < Math.abs(e); i++) r = r.mul(b);
        return e < 0 ? RF.q(Q1).div(r) : r;
      }
    }
  }
  throw new Error(
    'Der Parameter darf nur in Summen, Produkten, Quotienten und ganzzahligen Potenzen vorkommen'
  );
}
// reelle Nullstellen eines Polynoms, rationale exakt
/** Reelle Nullstellen eines Parameter-Polynoms (für die kritischen Werte). */
function polyRoots(P) {
  if (P.deg() < 1) return [];
  let L = 1n;
  for (const c of P.c) L = (L / bgcd(L, c.d)) * c.d;
  let B = P.c.map(c => c.n * (L / c.d)).reverse();
  let g = 0n;
  for (const v of B) g = bgcd(g, v);
  if (g > 1n) B = B.map(v => v / g);
  const out = [];
  if (B[B.length - 1] === 0n) {
    while (B.length > 1 && B[B.length - 1] === 0n) B.pop();
    out.push({ q: new Q(0n) });
  }
  while (B.length > 1) {
    if (B.length === 2) {
      out.push({ q: new Q(-B[1], B[0]) });
      B = [B[0]];
      break;
    }
    const f = findRatRoot(B);
    if (!f) break;
    out.push({ q: new Q(f.p, f.q) });
    B = deflate(B, f.p, f.q);
  }
  if (B.length >= 3) {
    const rs =
      B.length === 3 ? quadExact(Number(B[0]), Number(B[1]), Number(B[2])) : numericRoots(B.map(Number));
    for (const r of rs) if (r.im === 0) out.push({ x: r.re, tex: r.tex });
  }
  const seen = [];
  const vOf = r => (r.q ? r.q.val() : r.x);
  return out
    .filter(r => {
      const v = vOf(r);
      if (seen.some(s => Math.abs(s - v) < 1e-9)) return false;
      seen.push(v);
      return true;
    })
    .sort((a, b) => vOf(a) - vOf(b));
}
let lgsN = 3,
  lgsM = 3;
let lgsCells = [
  ['1', '1', '1', '1'],
  ['1', 'a', '1', '2'],
  ['1', '1', 'a', 'a']
];
function resizeLgs() {
  lgsCells = Array.from({ length: lgsM }, (_, i) => {
    const old = lgsCells[i];
    return Array.from({ length: lgsN + 1 }, (_, j) => {
      if (!old) return '0';
      const oldN = old.length - 1;
      if (j === lgsN) return old[oldN];
      return j < oldN ? old[j] : '0';
    });
  });
}
function buildLgs() {
  const g = $('#lgrid');
  g.style.gridTemplateColumns = 'repeat(' + lgsN + ', minmax(56px,1fr)) auto minmax(56px,1fr)';
  let h = '';
  for (let j = 0; j < lgsN; j++) h += '<div class="hd">' + tex(xv(j)) + '</div>';
  h += '<div></div><div class="hd">rechte Seite</div>';
  lgsCells.forEach((row, i) => {
    row.forEach((v, j) => {
      if (j === lgsN) h += '<div class="eq">=</div>';
      h +=
        '<input id="lg' +
        i +
        '_' +
        j +
        '" data-i="' +
        i +
        '" data-j="' +
        j +
        '" value="' +
        esc(v) +
        '" aria-label="Zeile ' +
        (i + 1) +
        (j === lgsN ? ', rechte Seite' : ', Koeffizient von x' + (j + 1)) +
        '">';
    });
  });
  g.innerHTML = h;
}
const xv = j => 'x_{' + (j + 1) + '}';
/** Gauß-Jordan für Ergebnis und Rang. skip = Spalten, die frei bleiben sollen. */
function solveSystem(A0, n, skip) {
  const A = A0.map(r => r.slice());
  const rows = A.length,
    cols = n + 1;
  let r = 0,
    swaps = 0;
  const piv = [],
    pivVals = [];
  for (let c = 0; c < n && r < rows; c++) {
    if (skip && skip.includes(c)) continue;
    let p = -1;
    for (let i = r; i < rows; i++) if (!A[i][c].isZero() && (p < 0 || A[i][c].mag() > A[p][c].mag())) p = i;
    if (p < 0) continue;
    if (p !== r) {
      [A[r], A[p]] = [A[p], A[r]];
      swaps++;
    }
    const pv = A[r][c];
    pivVals.push(pv);
    A[r] = A[r].map(x => x.div(pv));
    for (let i = 0; i < rows; i++)
      if (i !== r && !A[i][c].isZero()) {
        const f = A[i][c];
        A[i] = A[i].map((x, j) => x.sub(f.mul(A[r][j])));
      }
    piv.push(c);
    r++;
  }
  const res = { rank: r, pivVals, swaps, restVals: A.slice(r).map(row => row[cols - 1]) };
  for (let i = r; i < rows; i++) if (!A[i][cols - 1].isZero()) return { ...res, type: 'none' };
  if (r === n)
    return {
      ...res,
      type: 'unique',
      sol: piv.map((c, i) => [c, A[i][cols - 1]]).sort((a, b) => a[0] - b[0])
    };
  const letters = ['t', 's', 'r', 'u', 'v'].filter(x => x !== PNAME);
  const free = [];
  for (let j = 0; j < n; j++) if (!piv.includes(j)) free.push(j);
  const pn = {};
  free.forEach((j, k) => (pn[j] = letters[k]));
  const items = [];
  for (let j = 0; j < n; j++) {
    let t;
    if (free.includes(j)) t = pn[j];
    else {
      const i = piv.indexOf(j),
        c0 = A[i][cols - 1];
      t = c0.isZero() ? '' : c0.tex();
      for (const f of free) {
        const co = A[i][f].neg();
        if (co.isZero()) continue;
        const neg = co.isNeg(),
          ab = neg ? co.neg() : co;
        t += (t === '' ? (neg ? '-' : '') : neg ? ' - ' : ' + ') + (ab.isOne() ? '' : ab.coefTex()) + pn[f];
      }
      if (t === '') t = '0';
    }
    items.push([T(xv(j)), tex(t, true)]);
  }
  // Bewertung für die Wahl der freien Variablen: Brüche stark, Faktoren ungleich ±1 leicht bestrafen
  const notInt = x =>
    x instanceof Q
      ? x.d !== 1n
      : x instanceof Fl
        ? Math.abs(x.v - Math.round(x.v)) > 1e-9
        : x.d.deg() > 0 || x.n.c.some(q => q.d !== 1n);
  let score = 0;
  piv.forEach((c, i) => {
    [A[i][cols - 1], ...free.map(f => A[i][f])].forEach((x, q) => {
      if (x.isZero()) return;
      if (notInt(x)) score += 10;
      else if (q > 0 && !(x.isOne() || x.neg().isOne())) score += 1;
    });
  });
  return { ...res, type: 'inf', items, freeNames: free.map(j => pn[j]), freeCols: free, score };
}
// freie Variable(n) geschickt wählen: alle zulässigen Kombinationen probieren
/** Probiert alle Wahlen der freien Variablen und nimmt die mit den wenigsten Brüchen. */
function chooseFree(A, n) {
  const base = solveSystem(A, n);
  if (base.type !== 'inf') return null;
  const k = n - base.rank,
    combos = [];
  const rec = (start, acc) => {
    if (acc.length === k) {
      combos.push(acc.slice());
      return;
    }
    for (let j = start; j < n; j++) {
      acc.push(j);
      rec(j + 1, acc);
      acc.pop();
    }
  };
  rec(0, []);
  let best = null;
  for (const fr of combos) {
    const sol = solveSystem(A, n, fr);
    if (sol.rank !== base.rank || sol.type !== 'inf') continue;
    const score = sol.score + fr.reduce((a, j) => a + 0.01 * (n - 1 - j), 0);
    if (!best || score < best.score) best = { fr, score };
  }
  return best ? best.fr : null;
}
function valHtml(x) {
  if (x instanceof Q)
    return (
      tex(x.tex(), true) +
      (x.d !== 1n ? ' <span class="approx">≈ ' + esc(decFmt(x.val()).plain) + '</span>' : '')
    );
  if (x instanceof Fl) return V(x.isZero() ? 0 : x.v);
  return tex(x.tex(), true);
}
/** HTML für „keine / genau eine / unendlich viele Lösungen“. */
function renderSolution(s) {
  if (s.type === 'none')
    return resList(
      [
        [
          'Ergebnis',
          '<b>keine Lösung</b><span class="note">Das System ist widersprüchlich (Rang ' +
            s.rank +
            ', erweiterter Rang ' +
            (s.rank + 1) +
            ').</span>'
        ]
      ],
      true
    );
  if (s.type === 'unique')
    return (
      '<p class="lede tight">Genau eine Lösung</p>' +
      resList(
        s.sol.map(([c, x]) => [T(xv(c)), valHtml(x)]),
        true
      )
    );
  return (
    '<p class="lede tight">Unendlich viele Lösungen: Rang ' +
    s.rank +
    ', ' +
    s.freeNames.length +
    ' freie' +
    (s.freeNames.length > 1 ? '' : 'r') +
    ' Parameter (' +
    s.freeNames.join(', ') +
    ' ∈ ℝ). Gewählt: ' +
    s.freeCols.map((c, k) => tex(xv(c) + ' = ' + s.freeNames[k])).join(', ') +
    ', damit möglichst keine Brüche entstehen.</p>' +
    resList(s.items, true)
  );
}
