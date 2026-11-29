/*
 * Rechenkontrolle – statistik.js
 * Reiter „Statistik“: Kennwerte einer Liste (mit Häufigkeiten), Quartile nach TI-Methode,
 * lineare Regression.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Statistik */
function parseList(str, label) {
  const out = [];
  for (const t of str.split(/[\s;]+/).filter(Boolean)) {
    const parts = (t.match(/,/g) || []).length > 1 ? t.split(',') : [t];
    for (let p of parts) {
      if (!p) continue;
      const q = p.replace(',', '.');
      const v = Number(q);
      out.push(isFinite(v) && q !== '' ? v : evalNum(p, label));
    }
  }
  return out;
}
const median = arr => {
  const n = arr.length;
  if (!n) return NaN;
  const m = Math.floor(n / 2);
  return n % 2 ? arr[m] : (arr[m - 1] + arr[m]) / 2;
};
/** Statistik-Kennwerte und lineare Regression. */
function calcStat() {
  const out = $('#sout');
  const mode = $('#smode').value;
  $('#sylab').hidden = mode === 'none';
  $('#sylabt').textContent = mode === 'freq' ? 'Häufigkeiten' : 'Liste y';
  try {
    const xs = parseList($('#sx').value, 'Liste x');
    if (!xs.length) throw new Error('Liste x ist leer');
    let fr = xs.map(() => 1),
      ys = null;
    if (mode !== 'none') {
      const l2 = parseList($('#sy').value, mode === 'freq' ? 'Häufigkeiten' : 'Liste y');
      if (l2.length !== xs.length)
        throw new Error('Beide Listen müssen gleich lang sein (' + xs.length + ' gegen ' + l2.length + ')');
      if (mode === 'freq') {
        if (l2.some(f => f < 0)) throw new Error('Häufigkeiten dürfen nicht negativ sein');
        fr = l2;
      } else ys = l2;
    }
    const n = fr.reduce((s, f) => s + f, 0);
    if (!(n > 0)) throw new Error('Summe der Häufigkeiten ist 0');
    const sx = xs.reduce((s, x, i) => s + fr[i] * x, 0),
      sx2 = xs.reduce((s, x, i) => s + fr[i] * x * x, 0);
    const mean = sx / n;
    const ss = xs.reduce((s, x, i) => s + fr[i] * (x - mean) ** 2, 0);
    const items = [
      ['n', V(n)],
      [T('\\bar{x}'), V(mean)],
      [T('\\Sigma x'), V(sx)],
      [T('\\Sigma x^2'), V(sx2)],
      [
        T('s_x') + ' <span class="approx">Stichprobe</span>',
        n > 1 ? V(Math.sqrt(ss / (n - 1))) : '<span class="approx">n &gt; 1 nötig</span>'
      ],
      [T('\\sigma_x') + ' <span class="approx">Grundgesamtheit</span>', V(Math.sqrt(ss / n))],
      [T('\\sigma_x^2') + ' <span class="approx">Varianz</span>', V(ss / n)]
    ];
    if (fr.every(f => Number.isInteger(f)) && n <= 1e5) {
      const L = [];
      xs.forEach((x, i) => {
        for (let k = 0; k < fr[i]; k++) L.push(x);
      });
      L.sort((p, q) => p - q);
      const h = Math.floor(L.length / 2);
      items.push(['Minimum', V(L[0])]);
      if (L.length > 1) items.push([T('Q_1'), V(median(L.slice(0, h)))]);
      items.push(['Median', V(median(L))]);
      if (L.length > 1) items.push([T('Q_3'), V(median(L.slice(L.length - h)))]);
      items.push(['Maximum', V(L[L.length - 1])]);
    }
    let html = resList(items);
    if (ys) {
      const my = ys.reduce((s, y) => s + y, 0) / xs.length;
      let sxx = 0,
        syy = 0,
        sxy = 0;
      xs.forEach((x, i) => {
        sxx += (x - mean) ** 2;
        syy += (ys[i] - my) ** 2;
        sxy += (x - mean) * (ys[i] - my);
      });
      if (sxx === 0) throw new Error('Regression nicht möglich: alle x-Werte sind gleich');
      const a = sxy / sxx,
        b = my - a * mean,
        r = syy ? sxy / Math.sqrt(sxx * syy) : NaN;
      const sign = b < 0 ? ' - ' : ' + ';
      html +=
        '<h3 class="sub">Lineare Regression</h3>' +
        resList([
          ['Gerade', tex('y = ' + TX(a) + 'x' + sign + TX(Math.abs(b)), true)],
          ['a (Steigung)', V(a)],
          ['b (y-Achsenabschnitt)', V(b)],
          [T('\\bar{y}'), V(my)],
          ['r', V(r)],
          [T('r^2'), V(r * r)]
        ]);
    }
    out.innerHTML = html;
  } catch (e) {
    out.innerHTML = errBox(e);
  }
}
