/*
 * Rechenkontrolle – vektoren.js
 * Reiter „Vektoren“: Summe, Differenz, Skalar- und Kreuzprodukt, Beträge, Winkel, Flächen, Spat.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Vektoren */
const vecVals = { a: ['1', '2', '3'], b: ['4', '-1', '2'], c: ['0', '1', '1'] };
function buildVec() {
  let h = '<div></div>' + [0, 1, 2].map(j => '<div class="hd">' + tex(xv(j)) + '</div>').join('');
  for (const k of ['a', 'b', 'c']) {
    h += '<div class="lbl">' + tex('\\vec{' + k + '}') + '</div>';
    for (let j = 0; j < 3; j++)
      h +=
        '<input id="v' +
        k +
        j +
        '" data-v="' +
        k +
        '" data-j="' +
        j +
        '" value="' +
        esc(vecVals[k][j]) +
        '" aria-label="Vektor ' +
        k +
        ', Komponente ' +
        (j + 1) +
        '">';
  }
  $('#vgrid').innerHTML = h;
}
const vtex = v =>
  tex(
    '\\begin{pmatrix}' + v.map(x => TX(Math.abs(x) < 1e-13 ? 0 : x)).join(' \\\\ ') + '\\end{pmatrix}',
    true
  );
function calcVec() {
  const out = $('#vout');
  try {
    const get = k => vecVals[k].map((s, j) => evalNum(s, k + (j + 1), true));
    const a = get('a'),
      b = get('b'),
      c0 = get('c');
    if (a.some(x => x === null)) throw new Error('Vektor a ist unvollständig');
    if (b.some(x => x === null)) throw new Error('Vektor b ist unvollständig');
    const hasC = c0.every(x => x !== null);
    const dot = (u, w) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
    const cross = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const nrm = u => Math.sqrt(dot(u, u));
    const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);
    const ab = clean(dot(a, b)),
      axb = cross(a, b).map(clean),
      na = nrm(a),
      nb = nrm(b),
      nx = nrm(axb);
    const unit = state.angle === 'DEG' ? '°' : '';
    let ang = null;
    if (na && nb) ang = fromRad(Math.acos(Math.max(-1, Math.min(1, ab / (na * nb)))));
    const items = [
      [T('\\vec a + \\vec b'), vtex(a.map((x, i) => x + b[i]))],
      [T('\\vec a - \\vec b'), vtex(a.map((x, i) => x - b[i]))],
      [T('\\vec a \\cdot \\vec b'), V(ab) + (ab === 0 ? '<span class="note yes">orthogonal</span>' : '')],
      [
        T('\\vec a \\times \\vec b'),
        vtex(axb) + (nx === 0 ? '<span class="note yes">kollinear (parallel)</span>' : '')
      ],
      [T('|\\vec a|'), V(na)],
      [T('|\\vec b|'), V(nb)],
      [
        T('\\angle(\\vec a, \\vec b)'),
        ang === null
          ? '<span class="approx">nicht definiert (Nullvektor)</span>'
          : (() => {
              const w = clean(ang),
                ex = exactTex(w),
                dg = unit ? '^{\\circ}' : '';
              return tex((ex ? ex + dg + ' \\approx ' : '') + decFmt(w).tex + dg, !!ex);
            })() +
            '<span class="note">im Winkelmaß ' +
            state.angle +
            '</span>'
      ],
      ['Fläche Parallelogramm', V(nx)],
      ['Fläche Dreieck', V(nx / 2)]
    ];
    if (hasC) {
      const sp = clean(dot(axb, c0));
      items.push([
        T('(\\vec a \\times \\vec b)\\cdot \\vec c'),
        V(sp) +
          (sp === 0
            ? '<span class="note yes">komplanar (linear abhängig)</span>'
            : '<span class="note">linear unabhängig</span>')
      ]);
      items.push(['Volumen Spat', V(Math.abs(sp))]);
      items.push(['Volumen Pyramide (dreiseitig)', V(Math.abs(sp) / 6)]);
    }
    out.innerHTML = resList(items);
  } catch (e) {
    out.innerHTML = errBox(e);
  }
}
