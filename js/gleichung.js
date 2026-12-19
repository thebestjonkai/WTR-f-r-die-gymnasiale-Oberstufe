/*
 * Rechenkontrolle – gleichung.js
 * Reiter „Gleichungen → Beliebige Gleichung“: alle Lösungen im Intervall
 * (Vorzeichenwechsel + Bisektion, Berührstellen per Minimumsuche).
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Numerischer Löser */
/** Numerische Nullstellen im Intervall: Raster, Bisektion, Berührstellen. */
function findRoots(f, a, b) {
  const N = 4000,
    xs = [],
    ys = [];
  const sf = x => {
    try {
      const y = f(x);
      return isFinite(y) ? y : NaN;
    } catch (e) {
      return NaN;
    }
  };
  for (let i = 0; i <= N; i++) {
    const x = a + ((b - a) * i) / N;
    xs.push(x);
    ys.push(sf(x));
  }
  const roots = [];
  const yMax = Math.max(0, ...ys.filter(isFinite).map(Math.abs));
  const bis = (lo, hi, flo) => {
    for (let k = 0; k < 200; k++) {
      const mid = (lo + hi) / 2;
      if (mid === lo || mid === hi) break;
      const fm = sf(mid);
      if (fm === 0) return mid;
      if (Number.isNaN(fm)) return null;
      if (fm < 0 === flo < 0) {
        lo = mid;
        flo = fm;
      } else hi = mid;
    }
    return (lo + hi) / 2;
  };
  for (let i = 0; i <= N; i++) {
    const y0 = ys[i];
    if (y0 === 0) {
      roots.push(xs[i]);
      continue;
    }
    if (i < N) {
      const y1 = ys[i + 1];
      if (isFinite(y0) && isFinite(y1) && y1 !== 0 && y0 < 0 !== y1 < 0) {
        const r = bis(xs[i], xs[i + 1], y0);
        if (r !== null && Math.abs(sf(r)) <= Math.min(Math.abs(y0), Math.abs(y1))) roots.push(r);
      }
    }
    if (i > 0 && i < N) {
      const yl = ys[i - 1],
        yr = ys[i + 1];
      if (
        [yl, y0, yr].every(isFinite) &&
        Math.abs(y0) <= Math.abs(yl) &&
        Math.abs(y0) <= Math.abs(yr) &&
        Math.abs(y0) < Math.max(Math.abs(yl), Math.abs(yr)) && // kein Plateau (konstante Funktion)
        Math.abs(y0) <= 1e-3 * yMax && // nur Minima nahe 0, nicht Rauschen auf großen Werten
        yl < 0 === y0 < 0 &&
        yr < 0 === y0 < 0
      ) {
        let lo = xs[i - 1],
          hi = xs[i + 1];
        const gr = (Math.sqrt(5) - 1) / 2;
        for (let k = 0; k < 120; k++) {
          const c1 = hi - gr * (hi - lo),
            c2 = lo + gr * (hi - lo);
          if (Math.abs(sf(c1)) < Math.abs(sf(c2))) hi = c2;
          else lo = c1;
        }
        const m = (lo + hi) / 2;
        if (Math.abs(sf(m)) < 1e-10) roots.push(m);
      }
    }
  }
  roots.sort((p, q) => p - q);
  const out = [];
  for (const r of roots) {
    if (!out.length || Math.abs(r - out[out.length - 1]) > 1e-6 * Math.max(1, Math.abs(r))) out.push(r);
  }
  return out;
}
function calcNum() {
  const out = $('#nout');
  try {
    const s = $('#neq').value;
    const parts = s.split('=');
    if (parts.length > 2) throw new Error('Nur ein Gleichheitszeichen erlaubt');
    const expr =
      parts.length === 2
        ? '(' + closeParens(preprocess(parts[0])) + ')-(' + closeParens(preprocess(parts[1])) + ')'
        : closeParens(preprocess(parts[0]));
    if (!parts[0].trim() || (parts.length === 2 && !parts[1].trim()))
      throw new Error('Gleichung ist unvollständig');
    let code;
    try {
      code = M.parse(expr).compile();
    } catch (e) {
      throw new Error('Gleichung: ' + germanError(e));
    }
    const m = copyScope();
    const f = t => {
      m.set('x', t);
      return num(code.evaluate(m));
    };
    try {
      f(0.1234);
    } catch (e) {
      const g = germanError(e);
      if (/Unbekannt|Syntax|Argument/.test(g)) throw new Error('Gleichung: ' + g);
    }
    const a = evalNum($('#na').value, 'von'),
      b = evalNum($('#nb').value, 'bis');
    if (!(b > a)) throw new Error('Die obere Intervallgrenze muss größer als die untere sein');
    const roots = findRoots(f, a, b);
    if (!roots.length) {
      out.innerHTML =
        '<p class="lede" style="margin-top:14px">Keine Lösung im Intervall [' +
        esc(decFmt(a).plain) +
        '; ' +
        esc(decFmt(b).plain) +
        '] gefunden.</p>';
      return;
    }
    const shown = roots.slice(0, 40);
    out.innerHTML =
      '<h3 class="sub">' +
      roots.length +
      (roots.length === 1 ? ' Lösung' : ' Lösungen') +
      ' im Intervall</h3>' +
      resList(
        shown.map((r, i) => [esc('x' + subIdx(i + 1)), V(Math.abs(r) < 1e-14 ? 0 : r)]),
        true
      ) +
      (roots.length > 40 ? '<p class="lede">Weitere Lösungen ausgeblendet. Intervall verkleinern.</p>' : '');
  } catch (e) {
    out.innerHTML = errBox(e);
  }
}
