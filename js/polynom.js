/*
 * Rechenkontrolle – polynom.js
 * Reiter „Gleichungen → Polynom“: Nullstellen bis Grad 4, exakt wo möglich
 * (rationale Nullstellen per Teilertest, Rest per Mitternachtsformel, sonst numerisch).
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Funktion: Term (Formelfeld), Suchbereich von/bis, Parameter */
// Formelfeld von MathLive, falls geladen; sonst einfaches Textfeld mit Termschreibweise
const HAS_MF = !!(window.customElements && customElements.get('math-field'));
if (HAS_MF) MathLive.MathfieldElement.soundsDirectory = null;
const polyVals = [HAS_MF ? 'x^3-2x^2-5x+6' : 'x^3 - 2x^2 - 5x + 6', '-10', '10', ''];
function buildPolyFields() {
  $('#pfields').classList.add('wide');
  $('#pfields').innerHTML =
    '<label class="fld span-all"><span>' +
    tex('f(x) =') +
    ' <em>(oder Polynom-Gleichung)</em></span>' +
    (HAS_MF
      ? '<math-field id="pc0" data-kb math-virtual-keyboard-policy="manual">' +
        esc(polyVals[0]) +
        '</math-field>'
      : '<input id="pc0" data-kb value="' + esc(polyVals[0]) + '">') +
    '</label>' +
    '<label class="fld"><span>' +
    tex('D =') +
    ' <em>(leer: maximal; z. B. [0; 5] oder ]0; inf[)</em></span><input id="pc3" placeholder="ℝ" value="' +
    esc(polyVals[3]) +
    '"></label>' +
    ['x von', 'x bis']
      .map(
        (l, i) =>
          '<label class="fld"><span>' +
          l +
          ' <em>(Suchbereich, nicht bei Polynomen)</em></span><input id="pc' +
          (i + 1) +
          '" value="' +
          esc(polyVals[i + 1]) +
          '"></label>'
      )
      .join('');
}
/** Eingegebener Term in Termschreibweise; ein „f(x) =“ davor wird entfernt. */
function polyTerm() {
  if (!HAS_MF) return polyVals[0].replace(/^\s*[a-z]\s*\(\s*x\s*\)\s*=/i, '');
  const l = polyVals[0].replace(/^\s*[a-zA-Z]\s*(?:\m?left)?\(\s*x\s*(?:\m?right)?\)\s*=/, '');
  if (!l.trim()) throw new Error('Term fehlt');
  return latexToTerm(l);
}
/* Selbst festgelegter Definitionsbereich (Feld „D =“) als { lo, hi, cl, cr }, null = maximaler Definitionsbereich */
let polyD = null;
/** Liest „D =“: Intervall in deutscher Schreibweise, z. B. [0; 5], ]0; inf[, [-2; 3[ (auch runde Klammern). */
function polyDomain() {
  const s = polyVals[3].trim();
  if (!s || /^(ℝ|R|\\mathbb\{R\})$/.test(s)) return null;
  const m = s.match(/^([\[\]\(])(.*);(.*)([\[\]\)])$/);
  if (!m) throw new Error('D als Intervall eingeben, z. B. [0; 5] oder ]0; inf[');
  const val = t =>
    /^\s*[-−+]?\s*(inf|unendlich|∞)\s*$/i.test(t)
      ? (/[-−]/.test(t) ? -1 : 1) * Infinity
      : evalNum(t.replace(',', '.'), 'Definitionsbereich');
  const lo = val(m[2]),
    hi = val(m[3]);
  if (!(hi > lo)) throw new Error('D: Die rechte Grenze muss größer als die linke sein');
  return { lo, hi, cl: m[1] === '[' && isFinite(lo), cr: m[4] === ']' && isFinite(hi) };
}
/* Parameter: jeder einzelne Buchstabe außer x, e, i (auch mit Index wie a_1), Vorgabe 1 */
const polyParams = new Map();
/* Beschriftung der x-Achse bei Winkelfunktionen: 'rad' (Bogenmaß), 'deg' (Gradmaß), 'pi' (Vielfache von π) */
let polyUnit = 'rad';
/** Auswahl „Bogenmaß | Gradmaß | Vielfache von π“ nur zeigen, wenn der Term eine Winkelfunktion enthält. */
function showUnitChoice(on) {
  $('#punit-row').hidden = !on;
}
let polyParamKey = '';
function termParams(term) {
  let node;
  try {
    node = M.parse(closeParens(preprocess(term.replace(/=/g, '-'))));
  } catch (e) {
    return [];
  }
  const fns = new Set(node.filter(n => M.isFunctionNode(n)).map(n => n.fn.name));
  const names = node
    .filter(n => M.isSymbolNode(n) && !fns.has(n.name))
    .map(n => n.name)
    .filter(n => /^[a-zA-Z](_\w+)?$/.test(n) && !/^[xei]$/.test(n));
  return [...new Set(names)].sort();
}
/** Felder mit Schieberegler je Parameter; nur neu aufbauen, wenn sich die Parameter ändern (Fokus bleibt). */
function buildParams(names) {
  const key = names.join(',');
  if (key === polyParamKey) return;
  polyParamKey = key;
  for (const n of names) if (!polyParams.has(n)) polyParams.set(n, '1');
  const el = $('#pparams');
  el.hidden = !names.length;
  el.innerHTML = names
    .map(n => {
      const v = polyParams.get(n),
        num = Number(v);
      return (
        '<label class="fld"><span>' +
        tex(n.replace(/_(\w+)/, '_{$1}')) +
        '</span><input id="pp-' +
        n +
        '" data-p="' +
        n +
        '" value="' +
        esc(v) +
        '"><input type="range" class="slide" data-p="' +
        n +
        '" min="-10" max="10" step="0.1" value="' +
        (isFinite(num) ? num : 1) +
        '" aria-label="Parameter ' +
        n +
        '"></label>'
      );
    })
    .join('');
}
/** Parameterwerte als Map für den Rechenbereich (compileFn, fnModel). */
function paramScope(names) {
  return new Map(names.map(n => [n, evalNum(polyParams.get(n), 'Parameter ' + n)]));
}
function polyTex(c, v = 'x') {
  const deg = c.length - 1;
  let s = '';
  c.forEach((a, i) => {
    if (a === 0) return;
    const p = deg - i,
      abs = Math.abs(a);
    let ct = TX(abs);
    if (abs === 1 && p > 0) ct = '';
    const term = ct + (p > 1 ? v + '^{' + p + '}' : p === 1 ? v : '');
    s += s === '' ? (a < 0 ? '-' : '') + term : (a < 0 ? ' - ' : ' + ') + term;
  });
  return (s || '0') + ' = 0';
}
function hornerBig(P, p, q) {
  let v = P[0];
  let qp = 1n;
  for (let i = 1; i < P.length; i++) {
    qp *= q;
    v = v * p + P[i] * qp;
  }
  return v;
}
function divisors(N) {
  const out = [];
  for (let i = 1; i * i <= N; i++)
    if (N % i === 0) {
      out.push(i);
      if (i * i !== N) out.push(N / i);
    }
  return out.sort((a, b) => a - b);
}
/** Rationaler Nullstellentest: p | a₀, q | aₙ, Auswertung exakt mit BigInt. */
function findRatRoot(P) {
  const a0 = Number(P[P.length - 1] < 0n ? -P[P.length - 1] : P[P.length - 1]),
    an = Number(P[0] < 0n ? -P[0] : P[0]);
  if (a0 > 1e12 || an > 1e12) return null;
  const dp = divisors(a0),
    dq = divisors(an);
  for (const q of dq)
    for (const p of dp) {
      if (gcd(p, q) !== 1) continue;
      for (const sg of [1n, -1n]) {
        const bp = sg * BigInt(p),
          bq = BigInt(q);
        if (hornerBig(P, bp, bq) === 0n) return { p: bp, q: bq };
      }
    }
  return null;
}
function deflate(P, p, q) {
  const b = [P[0] / q];
  for (let i = 1; i < P.length - 1; i++) b.push((P[i] + p * b[i - 1]) / q);
  return b;
}
function ratRoot(p, q) {
  if (q < 0n) {
    p = -p;
    q = -q;
  }
  const g = bgcd(p, q) || 1n;
  p /= g;
  q /= g;
  return {
    re: Number(p) / Number(q),
    im: 0,
    tex: q === 1n ? String(p) : fracTex(Number(p), Number(q)),
    q: [p, q]
  };
}
/** Mitternachtsformel exakt; merkt sich die Form (A ± S√m)/Q für spätere Rechnungen. */
function quadExact(a, b, c) {
  const Dd = b * b - 4 * a * c;
  if (!Number.isSafeInteger(Dd) || !Number.isSafeInteger(b * b)) return numericRoots([a, b, c]);
  if (Dd < 0) return numericRoots([a, b, c]);
  if (Dd === 0) {
    const r = ratRoot(BigInt(-b), BigInt(2 * a));
    return [r, { ...r }];
  }
  const [s, m] = sqrtSplit(Dd);
  if (m === 1) return [ratRoot(BigInt(-b - s), BigInt(2 * a)), ratRoot(BigInt(-b + s), BigInt(2 * a))];
  let B = -b,
    S = s,
    Q = 2 * a;
  if (Q < 0) {
    B = -B;
    Q = -Q;
  }
  const g = gcd(gcd(B, S), Q);
  B /= g;
  S /= g;
  Q /= g;
  return [-1, 1].map(sg => ({
    re: (B + sg * S * Math.sqrt(m)) / Q,
    im: 0,
    tex: comboTex(B, sg * S, m, Q),
    surd: [B, sg * S, m, Q]
  }));
}
function cmul(a, b) {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cdiv(a, b) {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}
function cpoly(c, z) {
  let v = [c[0], 0];
  for (let i = 1; i < c.length; i++) {
    v = cmul(v, z);
    v[0] += c[i];
  }
  return v;
}
/** Durand-Kerner für alle komplexen Nullstellen, danach Newton-Nachbesserung. */
function numericRoots(c) {
  const n = c.length - 1;
  const a = c.map(v => v / c[0]);
  let z = [];
  let w = [1, 0];
  for (let k = 0; k < n; k++) {
    z.push(w.slice());
    w = cmul(w, [0.4, 0.9]);
  }
  for (let it = 0; it < 2000; it++) {
    let maxd = 0;
    for (let i = 0; i < n; i++) {
      let den = [1, 0];
      for (let j = 0; j < n; j++) if (j !== i) den = cmul(den, [z[i][0] - z[j][0], z[i][1] - z[j][1]]);
      const dlt = cdiv(cpoly(a, z[i]), den);
      z[i] = [z[i][0] - dlt[0], z[i][1] - dlt[1]];
      maxd = Math.max(maxd, Math.hypot(dlt[0], dlt[1]));
    }
    if (maxd < 1e-15) break;
  }
  const dc = a.slice(0, -1).map((v, i) => v * (n - i));
  return z.map(r => {
    for (let k = 0; k < 4; k++) {
      const fv = cpoly(a, r),
        dv = cpoly(dc, r);
      if (Math.hypot(dv[0], dv[1]) < 1e-300) break;
      const s = cdiv(fv, dv);
      r = [r[0] - s[0], r[1] - s[1]];
    }
    if (Math.abs(r[1]) < 1e-7 * Math.max(1, Math.abs(r[0]))) {
      let x = r[0];
      for (let k = 0; k < 6; k++) {
        const fv = cpoly(a, [x, 0])[0],
          dv = cpoly(dc, [x, 0])[0];
        if (!dv) break;
        const nx = x - fv / dv;
        if (!isFinite(nx)) break;
        x = nx;
      }
      return { re: x, im: 0, tex: TX(x) };
    }
    return { re: r[0], im: r[1], tex: null };
  });
}
/** Nullstellen eines Polynoms (Koeffizienten absteigend), exakt wo möglich. */
function polySolve(coef) {
  let c = coef.slice();
  while (c.length && c[0] === 0) c.shift();
  if (c.length === 0) return { all: true };
  if (c.length === 1) return { roots: [] };
  const roots = [];
  const rs = c.map(v => rat(v, 99999, 1e-12));
  if (rs.every(Boolean)) {
    let L = 1;
    for (const r of rs) L = lcm(L, r.q);
    let P = rs.map(r => BigInt(r.p) * BigInt(L / r.q));
    let g = 0n;
    for (const v of P) g = bgcd(g, v);
    if (g > 1n) P = P.map(v => v / g);
    while (P.length > 1 && P[P.length - 1] === 0n) {
      P.pop();
      roots.push(ratRoot(0n, 1n));
    }
    while (P.length > 3) {
      const f = findRatRoot(P);
      if (!f) break;
      P = deflate(P, f.p, f.q);
      roots.push(ratRoot(f.p, f.q));
    }
    const deg = P.length - 1;
    if (deg === 1) roots.push(ratRoot(-P[1], P[0]));
    else if (deg === 2) roots.push(...quadExact(Number(P[0]), Number(P[1]), Number(P[2])));
    else if (deg >= 3) roots.push(...numericRoots(P.map(Number)));
  } else roots.push(...numericRoots(c));
  roots.sort((a, b) => (a.im !== 0) - (b.im !== 0) || a.re - b.re || a.im - b.im);
  return { roots };
}
/** Koeffizienten (höchste Potenz zuerst) eines frei eingegebenen Polynoms bis Grad 4, per Interpolation. */
function polyFromTerm(str, extra) {
  const parts = str.split('=');
  if (parts.length > 2) throw new Error('Nur ein Gleichheitszeichen erlaubt');
  if (parts.some(t => !t.trim())) throw new Error('Term fehlt');
  const fs = parts.map(t => compileFn(t, 'Term', 'x', extra));
  const f = parts.length === 2 ? x => fs[0](x) - fs[1](x) : fs[0];
  // Interpolation durch x = -2 … 2 (Vandermonde, Gauß mit Spaltenpivot), Koeffizienten aufsteigend
  const A = [-2, -1, 0, 1, 2].map(x => [1, x, x * x, x ** 3, x ** 4, f(x)]);
  if (A.some(r => !isFinite(r[5]))) throw new Error('Term ist für x = −2 … 2 nicht überall definiert');
  for (let i = 0; i < 5; i++) {
    let m = i;
    for (let r = i + 1; r < 5; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]];
    for (let r = 0; r < 5; r++)
      if (r !== i) {
        const k = A[r][i] / A[i][i];
        for (let j = i; j < 6; j++) A[r][j] -= k * A[i][j];
      }
  }
  let c = A.map((r, i) => r[5] / r[i]);
  const big = Math.max(...c.map(Math.abs), 1e-300);
  c = c.map(v => (Math.abs(v) < 1e-11 * big ? 0 : v)).reverse();
  const p = x => c.reduce((s, a) => s * x + a, 0);
  for (const x of [-13.1, -3.7, -0.43, 0.61, 2.9, 9.7, 31.7]) {
    const y = f(x);
    if (!(Math.abs(y - p(x)) <= 1e-7 * Math.max(1, Math.abs(y))))
      throw new Error('Der Term ist kein Polynom bis Grad 4');
  }
  while (c.length > 1 && c[0] === 0) c.shift();
  if (c.length < 2) throw new Error('Der Term enthält kein x');
  return c;
}
/** Nur den Graphen neu zeichnen, solange ein Schieberegler gezogen wird; die Analyse folgt danach in calcPoly.
 *  Der Ausschnitt bleibt dabei stehen, sonst springt er mit jedem Schritt. */
function drawPolyFast() {
  let md;
  try {
    const s = polyTerm(),
      extra = paramScope(termParams(s));
    try {
      if (polyD) throw new Error(); // eigener Definitionsbereich: wie freie Funktionen
      md = polyFromTerm(s, extra);
    } catch (e) {
      md = fnGraph(s, extra);
    }
  } catch (e) {
    return; // Fehler zeigt die vollständige Rechnung
  }
  if (!chartState.pView && chartState.pCur) chartState.pView = { ...chartState.pCur };
  drawPoly(md);
}
/** Freie Funktion (kein Polynom bis Grad 4): Nullstellen, Graph und Kurvendiskussion numerisch. */
function calcFree(str, extra) {
  let a = evalNum(polyVals[1], 'x von'),
    b = evalNum(polyVals[2], 'x bis');
  if (!(b > a)) throw new Error('„x bis“ muss größer als „x von“ sein');
  // eigener Definitionsbereich: seine Grenzen ersetzen den Suchbereich, offene Seiten behalten ihn
  if (polyD) {
    const w = b - a;
    if (isFinite(polyD.lo)) a = polyD.lo;
    if (isFinite(polyD.hi)) b = polyD.hi;
    if (!(b > a)) isFinite(polyD.lo) ? (b = a + w) : (a = b - w);
  }
  const md = fnModel(str, a, b, extra);
  showUnitChoice(kdTermCache.trig);
  $('#pprev').innerHTML = tex('f(x) = ' + md.tex(0), true);
  const nul = md.roots(0);
  $('#pout').innerHTML = nul.length
    ? resList(
        nul.slice(0, 30).map((x, i) => [esc('x' + subIdx(i + 1)), V(Math.abs(x) < 1e-12 ? 0 : x)]),
        true
      )
    : '<p class="lede" style="margin-top:14px">Keine Nullstellen im Bereich ' +
      esc(decFmt(a).plain) +
      ' ≤ x ≤ ' +
      esc(decFmt(b).plain) +
      '.</p>';
  drawPoly(md);
  $('#pdisk').innerHTML = kdFree(md);
}
/** Reiter Polynom: Eingaben lesen, lösen, Graph und Kurvendiskussion zeichnen. */
function calcPoly() {
  const out = $('#pout'),
    prev = $('#pprev');
  try {
    let c;
    const s = polyTerm(),
      names = termParams(s);
    buildParams(names);
    const extra = paramScope(names);
    polyD = polyDomain();
    if (polyD && s.includes('='))
      throw new Error('Mit eigenem Definitionsbereich nur Funktionsterme eingeben');
    // eigener Definitionsbereich: auch Polynome numerisch (Ränder, Randwerte, Wertebereich auf D)
    if (polyD) return calcFree(s, extra);
    try {
      c = polyFromTerm(s, extra);
    } catch (e) {
      if (!/kein Polynom|nicht überall definiert/.test(e.message)) throw e;
      if (s.includes('='))
        throw new Error(
          'Gleichungen hier nur mit Polynomen bis Grad 4. Andere Gleichungen löst „Beliebige Gleichung“'
        );
      return calcFree(s, extra);
    }
    showUnitChoice(false);
    prev.innerHTML = tex(polyTex(c), true);
    const res = polySolve(c);
    const items = [];
    const real = res.roots.filter(r => r.im === 0),
      cpx = res.roots.filter(r => r.im !== 0);
    const groups = [];
    for (const r of real) {
      const last = groups[groups.length - 1];
      if (last && (last.r.tex === r.tex || Math.abs(last.r.re - r.re) < 1e-7 * Math.max(1, Math.abs(r.re))))
        last.k++;
      else groups.push({ r, k: 1 });
    }
    let idx = 1;
    const mult = ['', '', 'doppelte Nullstelle', 'dreifache Nullstelle', 'vierfache Nullstelle'];
    for (const g of groups) {
      const label = 'x' + subIdx(idx) + (g.k > 1 ? ' = x' + subIdx(idx + g.k - 1) : '');
      const ex = exactTex(g.r.re),
        d = decFmt(g.r.re);
      let v = tex(g.r.tex, true);
      if (
        g.r.tex !== d.tex &&
        !(ex === null && Number.isInteger(Math.round(g.r.re * 1e9) / 1e9) && g.r.tex === d.tex)
      )
        v += ' <span class="approx">≈ ' + esc(d.plain) + '</span>';
      if (g.k > 1) v += '<span class="note">' + mult[g.k] + '</span>';
      items.push([esc(label), v]);
      idx += g.k;
    }
    for (let i = 0; i < cpx.length; i++) {
      const r = cpx[i];
      if (r.im < 0 && cpx.some(o => o !== r && Math.abs(o.re - r.re) < 1e-9 && Math.abs(o.im + r.im) < 1e-9))
        continue;
      const t = (Math.abs(r.re) < 1e-13 ? '' : TX(r.re) + ' ') + '\\pm ' + TX(Math.abs(r.im)) + '\\,i';
      items.push([
        esc('x' + subIdx(idx) + ', x' + subIdx(idx + 1)),
        tex(t) + '<span class="note">nicht reell</span>'
      ]);
      idx += 2;
    }
    let html = real.length
      ? resList(items, true)
      : '<p class="lede" style="margin-top:14px">Keine reellen Lösungen.</p>' +
        (items.length ? resList(items, true) : '');
    if (c.length === 3) {
      const [a, b, cc] = c,
        xs = -b / (2 * a),
        ys = cc - (b * b) / (4 * a);
      html +=
        '<h3 class="sub">Scheitelpunkt</h3>' +
        resList(
          [
            [
              'S',
              tex('\\left(' + TX(xs) + '\\;\\middle|\\;{' + TX(ys) + '}\\right)', true) +
                (exactTex(xs) || exactTex(ys)
                  ? ' <span class="approx">≈ (' +
                    esc(decFmt(xs).plain) +
                    ' | ' +
                    esc(decFmt(ys).plain) +
                    ')</span>'
                  : '')
            ],
            ['Diskriminante', V(b * b - 4 * a * cc)]
          ],
          true
        );
    }
    out.innerHTML = html;
    drawPoly(c);
    $('#pdisk').innerHTML = kurvendiskussion(c);
  } catch (e) {
    prev.innerHTML = '';
    out.innerHTML = errBox(e);
    drawPoly(null);
    $('#pdisk').innerHTML = '';
  }
}
