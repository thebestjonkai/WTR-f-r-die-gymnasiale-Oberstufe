/*
 * Rechenkontrolle – 01-grundlagen.js
 * Grundlagen: DOM-Helfer, KaTeX-Ausgabe, Speicher (localStorage), Zustand und Zahlenhilfen
 * (Brüche erkennen, exakte Darstellung mit Wurzeln und π, Dezimalformat mit Komma).
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
// Ohne math.js funktioniert nichts: Hinweis zeigen, main.js startet dann nicht.
const MATH_OK = typeof math !== 'undefined';
if (!MATH_OK) $('#fatal').hidden = false;
const hasK = typeof katex !== 'undefined';
/** LaTeX → HTML über KaTeX. disp = true setzt \displaystyle (große Brüche). */
function tex(t, disp) {
  if (!hasK) return '<span>' + esc(t) + '</span>';
  try {
    return katex.renderToString((disp ? '\\displaystyle ' : '') + t, {
      throwOnError: false,
      strict: 'ignore',
      trust: c => c.command === '\\htmlClass'
    });
  } catch (e) {
    return '<span>' + esc(t) + '</span>';
  }
}

/* ---------------- Speicher ---------------- */
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem('rk.' + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('rk.' + k, JSON.stringify(v));
    } catch (e) {}
  }
};
const VARS = ['x', 'y', 'z', 't', 'a', 'b', 'c', 'd'];
const state = { angle: store.get('angle', 'DEG') === 'RAD' ? 'RAD' : 'DEG', fix: null };

const scope = new Map();
for (const v of VARS) scope.set(v, 0);

/* ---------------- Zahlenhilfen ---------------- */
const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
};
const lcm = (a, b) => (a / gcd(a, b)) * b;
const bgcd = (a, b) => {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
};

/** Kettenbruch: findet p/q mit q ≤ maxDen, falls x bis auf tol ein Bruch ist, sonst null. */
function rat(x, maxDen, tol) {
  if (!isFinite(x)) return null;
  const sign = x < 0 ? -1 : 1,
    a = Math.abs(x);
  let h0 = 0,
    h1 = 1,
    k0 = 1,
    k1 = 0,
    b = a;
  for (let i = 0; i < 64; i++) {
    const ai = Math.floor(b);
    const h2 = ai * h1 + h0,
      k2 = ai * k1 + k0;
    if (k2 > maxDen) break;
    h0 = h1;
    h1 = h2;
    k0 = k1;
    k1 = k2;
    if (Math.abs(a - h1 / k1) <= tol * Math.max(1, a)) return { p: sign * h1, q: k1 };
    const fr = b - ai;
    if (fr < 1e-16) break;
    b = 1 / fr;
  }
  return null;
}
/** Zerlegt N = s²·m mit quadratfreiem m, z. B. 12 → [2, 3]. */
function sqrtSplit(N) {
  let s = 1,
    m = N;
  for (let i = 2; i * i <= m; i++) {
    while (m % (i * i) === 0) {
      m /= i * i;
      s *= i;
    }
  }
  return [s, m];
}
const fracTex = (p, q) =>
  q === 1 ? String(p) : (p < 0 ? '-' : '') + '\\frac{' + Math.abs(p) + '}{' + q + '}';
const surd = (s, m) => (m === 1 ? String(s) : (s === 1 ? '' : s) + '\\sqrt{' + m + '}');
function surdTex(neg, s, m, q) {
  const n = surd(s, m);
  return (neg ? '-' : '') + (q === 1 ? n : '\\frac{' + n + '}{' + q + '}');
}
/** LaTeX für (A + B·√m)/L, Minus wird vor den Bruch gezogen. */
function comboTex(A, B, m, L) {
  // (A + B√m)/L
  const sn = surd(Math.abs(B), m);
  if (A === 0) return (B < 0 ? '-' : '') + (L === 1 ? sn : '\\frac{' + sn + '}{' + L + '}');
  const numr = A + (B < 0 ? ' - ' : ' + ') + sn;
  return L === 1 ? numr : '\\frac{' + numr + '}{' + L + '}';
}
const SQF = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30];
/** Sucht x = p/q + (j/d)·√n mit kleinen Zahlen, z. B. (1 + √5)/2. */
function mixedSurd(x) {
  if (Math.abs(x) > 1e4) return null;
  for (let d = 1; d <= 12; d++)
    for (let j = 1; j <= 60; j++) {
      if (gcd(j, d) !== 1) continue;
      for (const n of SQF)
        for (const sg of [1, -1]) {
          const rest = x - ((sg * j) / d) * Math.sqrt(n);
          const r = rat(rest, 24, 1e-11);
          if (r && r.p !== 0) {
            const L0 = lcm(r.q, d);
            let A = r.p * (L0 / r.q),
              B = sg * j * (L0 / d),
              L = L0;
            const g = gcd(gcd(A, B), L);
            A /= g;
            B /= g;
            L /= g;
            return comboTex(A, B, n, L);
          }
        }
    }
  return null;
}
// Exakte Darstellung (null, wenn die Dezimalzahl schon exakt ganzzahlig ist oder nichts gefunden wird)
/** Exakte Darstellung von x (Bruch, Wurzel, π-Vielfaches, a + b√n) oder null. */
function exactTex(x) {
  if (!isFinite(x)) return null;
  const ax = Math.abs(x);
  if (ax < 1e-12 || ax >= 1e9) return null;
  if (Math.abs(x - Math.round(x)) <= 1e-12 * Math.max(1, ax)) return null;
  const r = rat(x, 9999, 1e-12);
  if (r) return fracTex(r.p, r.q);
  const r2 = rat(x * x, 9999, 1e-11);
  if (r2 && r2.p > 0) {
    const N = r2.p * r2.q;
    if (N <= 1e9) {
      let [s, m] = sqrtSplit(N);
      if (m > 1 && m <= 99999) {
        let q = r2.q;
        const g = gcd(s, q);
        s /= g;
        q /= g;
        return surdTex(x < 0, s, m, q);
      }
    }
  }
  const rp = rat(x / Math.PI, 100, 1e-12);
  if (rp && Math.abs(rp.p) <= 1000) {
    const n = (Math.abs(rp.p) === 1 ? '' : Math.abs(rp.p)) + '\\pi';
    return (rp.p < 0 ? '-' : '') + (rp.q === 1 ? n : '\\frac{' + n + '}{' + rp.q + '}');
  }
  return mixedSurd(x);
}
const stripZ = s => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
/** Dezimaldarstellung (10 gültige Stellen bzw. FIX), Komma als Dezimalzeichen. */
function decFmt(x) {
  if (Object.is(x, -0) || x === 0) return { tex: '0', plain: '0', eq: true };
  const ax = Math.abs(x);
  let mant,
    exp = null;
  if (state.fix === null) {
    const s = ax >= 1e10 || ax < 1e-9 ? x.toExponential(9) : x.toPrecision(10);
    if (s.includes('e')) {
      const [m, e] = s.split('e');
      mant = stripZ(m);
      exp = parseInt(e, 10);
    } else mant = stripZ(s);
  } else {
    if (ax >= 1e10) {
      const [m, e] = x.toExponential(state.fix).split('e');
      mant = m;
      exp = parseInt(e, 10);
    } else {
      mant = x.toFixed(state.fix);
      if (/^-0(\.0*)?$/.test(mant)) mant = mant.slice(1);
    }
  }
  const plain = (exp === null ? mant : mant + 'ᴇ' + exp).replace('.', ',');
  const t = mant.replace('.', '{,}') + (exp === null ? '' : '\\cdot 10^{' + exp + '}');
  const back = exp === null ? parseFloat(mant) : parseFloat(mant + 'e' + exp);
  return { tex: t, plain, eq: back === x };
}
// Wert für Ergebnislisten: exakt + Näherung
/** Ergebnis-HTML: exakte Form ≈ Dezimalzahl. */
function V(x) {
  if (typeof x !== 'number' || !isFinite(x)) return '<span class="approx">nicht definiert</span>';
  const ex = exactTex(x),
    d = decFmt(x);
  return tex(ex ? ex + ' \\approx ' + d.tex : d.tex, !!ex);
}
const D = x =>
  typeof x === 'number' && isFinite(x) ? tex(decFmt(x).tex) : '<span class="approx">nicht definiert</span>';
const TX = x => exactTex(x) || decFmt(x).tex;
