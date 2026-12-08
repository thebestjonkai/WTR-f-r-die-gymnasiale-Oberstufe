/*
 * Rechenkontrolle – kurvendiskussion.js
 * Polynom: Graphen von f, f', f'', f''' und die Kurvendiskussion
 * (D, W, Grenzverhalten, Achsenschnittpunkte, Extrema, Wendepunkte, Symmetrie).
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Graphen von f, f', f'', f''' und der Stammfunktion F */
const pDeriv = c => (c.length <= 1 ? [0] : c.slice(0, -1).map((a, i) => a * (c.length - 1 - i)));
const pEval = (c, x) => c.reduce((v, a) => v * x + a, 0);
const realRoots = c => {
  let d = c.slice();
  while (d.length > 1 && d[0] === 0) d.shift();
  if (d.length < 2) return [];
  if (d.length === 2) return [-d[1] / d[0]];
  return numericRoots(d)
    .filter(r => r.im === 0)
    .map(r => r.re);
};
/** Stammfunktion mit C = 0: a·x^p → a/(p+1)·x^(p+1). */
const pInteg = c => [...c.map((a, i) => a / (c.length - i)), 0];
/** Graphen: Index 0–3 = f bis f''', 4 = Stammfunktion F. Reihenfolge in Legende und CSV: F, f, f', f'', f'''. */
const P_ORDER = [4, 0, 1, 2, 3];
const P_NAMES = ['f(x)', "f'(x)", "f''(x)", "f'''(x)", 'F(x)'];
const P_SHORT = ['f', 'f′', 'f″', 'f‴', 'F'];
/** Per Haken gewählte Graphen (#pshow). */
const polyShown = () =>
  P_ORDER.filter(k => {
    const i = document.querySelector('#pshow input[value="' + k + '"]');
    return i && i.checked;
  });
/** Gewählte Graphen von f, f', f'', f''' und F mit Fadenkreuz; Ausschnitt aus den markanten Punkten aller gewählten. */
function drawPoly(c) {
  const el = $('#pchart');
  chartState.p = c;
  if (!c) {
    el.innerHTML = '';
    return;
  }
  const all = [c];
  for (let i = 0; i < 3; i++) all.push(pDeriv(all[i]));
  all.push(pInteg(c));
  const ks = polyShown();
  if (!ks.length) {
    el.innerHTML = '<p class="chart-note">Keine Funktion ausgewählt.</p>';
    return;
  }
  const fs = ks.map(k => all[k]);
  /* Markante Punkte ALLER gewählten Graphen: Nullstellen, Extrema (Nullstellen der 1. Ableitung) und
     Wendepunkte (Nullstellen der 2. Ableitung), bei f zusätzlich der y-Achsenabschnitt, bei einer waagerechten
     Geraden ihr Wert. Sie bestimmen x- und y-Bereich, damit sie alle im Diagramm zu sehen sind; was dazwischen
     und außerhalb steil wird, schneidet der Rand ab. */
  const trimP = q => {
    let d = q;
    while (d.length > 1 && d[0] === 0) d = d.slice(1);
    return d;
  };
  const keyPts = [];
  ks.forEach((k, j) => {
    const g = trimP(fs[j]),
      g1 = pDeriv(g),
      g2 = pDeriv(g1);
    for (const x of [...realRoots(g), ...realRoots(g1), ...realRoots(g2)])
      if (isFinite(x)) keyPts.push({ x, y: pEval(g, x) });
    if (g.length === 1) keyPts.push({ x: 0, y: g[0] });
    if (k === 0) keyPts.push({ x: 0, y: pEval(g, 0) });
  });
  const curved = fs.some(f => trimP(f).length >= 3);
  // x-Bereich: alle markanten Stellen plus Rand
  const pts = keyPts.map(p => p.x);
  let x0, x1;
  if (pts.length) {
    x0 = Math.min(...pts);
    x1 = Math.max(...pts);
    const pad = Math.max(1, (x1 - x0) * 0.25);
    x0 -= pad;
    x1 += pad;
  } else {
    x0 = -5;
    x1 = 5;
  }
  if (x1 - x0 < 4) {
    const mid = (x0 + x1) / 2;
    x0 = mid - 2;
    x1 = mid + 2;
  }
  const N = 400,
    xs = Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N);
  const vals = fs.map(f => xs.map(x => pEval(f, x)));
  /* y-Bereich: Werte an allen markanten Punkten; nur bei lauter Geraden der Verlauf im ganzen x-Bereich */
  const ys = curved ? keyPts.filter(p => p.x >= x0 && p.x <= x1).map(p => p.y) : vals.flat();
  let y0 = Math.min(0, ...ys),
    y1 = Math.max(0, ...ys);
  if (y1 - y0 < 1e-9) {
    y0 -= 1;
    y1 += 1;
  }
  const yp = (y1 - y0) * (curved ? 0.15 : 0.06);
  y0 -= yp;
  y1 += yp;
  const W = chartW(el),
    H = Math.round(Math.min(420, Math.max(280, W * 0.55))),
    m = { l: 50, r: 14, t: 12, b: 34 };
  const pw = W - m.l - m.r,
    ph = H - m.t - m.b;
  const X = x => m.l + ((x - x0) / (x1 - x0)) * pw,
    Y = y => m.t + ((y1 - y) / (y1 - y0)) * ph;
  const xStep = niceStep((x1 - x0) / Math.max(4, Math.floor(pw / 70))),
    yStep = niceStep((y1 - y0) / Math.max(3, Math.floor(ph / 50)));
  const fmt = (v, st) => fmtTick(Math.abs(v) < st / 1e6 ? 0 : v, st).replace('-', '−');
  let g =
    '<defs><clipPath id="pclip"><rect x="' +
    m.l +
    '" y="' +
    m.t +
    '" width="' +
    pw +
    '" height="' +
    ph +
    '"/></clipPath></defs>';
  const yAxisX = x0 <= 0 && x1 >= 0 ? X(0) : m.l,
    xAxisY = y0 <= 0 && y1 >= 0 ? Y(0) : m.t + ph;
  for (let v = Math.ceil(x0 / xStep) * xStep; v <= x1; v += xStep) {
    g += '<line class="grid" x1="' + X(v) + '" x2="' + X(v) + '" y1="' + m.t + '" y2="' + (m.t + ph) + '"/>';
    if (Math.abs(v) > xStep / 1e6)
      g +=
        '<text class="tick" x="' +
        X(v) +
        '" y="' +
        Math.min(m.t + ph + 16, xAxisY + 16) +
        '" text-anchor="middle">' +
        fmt(v, xStep) +
        '</text>';
  }
  for (let v = Math.ceil(y0 / yStep) * yStep; v <= y1; v += yStep) {
    g += '<line class="grid" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>';
    if (Math.abs(v) > yStep / 1e6)
      g +=
        '<text class="tick" x="' +
        Math.max(m.l - 6, yAxisX - 6) +
        '" y="' +
        (Y(v) + 4) +
        '" text-anchor="end">' +
        fmt(v, yStep) +
        '</text>';
  }
  g +=
    '<line class="axis0" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + xAxisY + '" y2="' + xAxisY + '"/>';
  g +=
    '<line class="axis0" x1="' + yAxisX + '" x2="' + yAxisX + '" y1="' + m.t + '" y2="' + (m.t + ph) + '"/>';
  g += '<text class="tick" x="' + (m.l + pw - 2) + '" y="' + (xAxisY - 6) + '" text-anchor="end">x</text>';
  g += '<g clip-path="url(#pclip)">';
  // f zuletzt zeichnen, damit der Graph von f obenauf liegt
  for (let j = fs.length - 1; j >= 0; j--) if (ks[j] !== 0) g += fnPath(ks[j], vals[j]);
  const j0 = ks.indexOf(0);
  if (j0 >= 0) g += fnPath(0, vals[j0]);
  g += '</g>';
  /* Beschriftung am rechten Ende jedes sichtbaren Graphen, damit die Zuordnung nicht nur an der Farbe hängt */
  const labs = [];
  ks.forEach((k, j) => {
    for (let i = N; i >= 0; i--) {
      const v = vals[j][i];
      if (v >= y0 && v <= y1) {
        labs.push({ k, x: X(xs[i]), y: Math.max(m.t + 14, Y(v) - 6) });
        break;
      }
    }
  });
  labs.sort((p, q) => p.y - q.y);
  for (let i = 1; i < labs.length; i++)
    if (Math.abs(labs[i].x - labs[i - 1].x) < 40 && labs[i].y - labs[i - 1].y < 15)
      labs[i].y = labs[i - 1].y + 15;
  for (const l of labs)
    g +=
      '<text class="fnlab" x="' +
      (l.x - 4) +
      '" y="' +
      l.y +
      '" text-anchor="end">' +
      P_SHORT[l.k] +
      '</text>';
  g += '<line class="xh" x1="0" x2="0" y1="' + m.t + '" y2="' + (m.t + ph) + '" visibility="hidden"/>';
  for (const k of ks) g += '<circle class="pdot fd' + k + '" r="4" visibility="hidden"/>';
  g += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '"/>';
  function fnPath(k, v) {
    return (
      '<path class="fn fn' +
      k +
      '" d="' +
      v.map((y, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(y).toFixed(1)).join('') +
      '"/>'
    );
  }
  const leg = ks
    .map(
      (k, j) =>
        '<span><i class="ln ln' +
        k +
        '"></i>' +
        tex(P_NAMES[k] + ' = ' + polyTex(fs[j]).replace(/ = 0$/, '')) +
        '</span>'
    )
    .join('');
  el.innerHTML =
    '<div class="legend fnleg">' +
    leg +
    '</div><svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" width="' +
    W +
    '" height="' +
    H +
    '" role="img" aria-label="Graphen von f, Ableitungen und Stammfunktion">' +
    g +
    '</svg>';
  chartDownloads(el, 'kurvendiskussion', () => [
    ['x', ...ks.map(k => P_NAMES[k])],
    ...xs.map((x, i) => [x, ...vals.map(v => v[i])])
  ]);
  const svg = el.querySelector('svg'),
    hit = el.querySelector('.hit'),
    xh = el.querySelector('.xh'),
    dots = ks.map(k => el.querySelector('.fd' + k));
  hit.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width;
    const x = Number((x0 + ((px - m.l) / pw) * (x1 - x0)).toPrecision(3));
    xh.setAttribute('x1', X(x));
    xh.setAttribute('x2', X(x));
    xh.setAttribute('visibility', 'visible');
    const ys = fs.map(f => pEval(f, x));
    ys.forEach((y, j) => {
      const vis = y >= y0 && y <= y1;
      dots[j].setAttribute('cx', X(x));
      dots[j].setAttribute('cy', Y(y));
      dots[j].setAttribute('visibility', vis ? 'visible' : 'hidden');
    });
    const off = r.top - el.getBoundingClientRect().top;
    const txt =
      tex('x = ' + dT(x)) +
      ys
        .map(
          (y, j) =>
            '<span class="note"><i class="ln ln' +
            ks[j] +
            '"></i>' +
            tex(
              P_NAMES[ks[j]].replace('(x)', '') + '(' + dT(x) + ') \\approx ' + dT(Number(y.toPrecision(6)))
            ) +
            '</span>'
        )
        .join('');
    showTip(el, (X(x) * r.width) / W, off + ((m.t + 8) * r.height) / H + 110, txt);
  });
  hit.addEventListener('pointerleave', () => {
    xh.setAttribute('visibility', 'hidden');
    dots.forEach(d => d.setAttribute('visibility', 'hidden'));
    hideTip(el);
  });
}

/* Kurvendiskussion */
function kdRoots(coef) {
  let d = coef.slice();
  while (d.length > 1 && d[0] === 0) d.shift();
  if (d.length < 2) return [];
  const r = polySolve(d);
  if (r.all) return [];
  const out = [];
  for (const z of r.roots.filter(z => z.im === 0)) {
    if (!out.some(o => Math.abs(o.re - z.re) < 1e-7 * Math.max(1, Math.abs(z.re)))) out.push(z);
  }
  return out.sort((a, b) => a.re - b.re);
}
/** Wertet ein Polynom exakt an einer Stelle der Form p/q oder (A + B√m)/L aus. */
function exactAt(c, z) {
  if (!z.q && !z.surd) return null;
  const qs = c.map(v => {
    const r = rat(v, 1e6, 1e-13);
    return r ? new Q(r.p, r.q) : null;
  });
  if (qs.some(x => !x)) return null;
  let xa,
    xb = Q0,
    m = 1;
  if (z.q) xa = new Q(z.q[0], z.q[1]);
  else {
    const [A, B, mm, L] = z.surd;
    xa = new Q(A, L);
    xb = new Q(B, L);
    m = mm;
  }
  const Mq = new Q(m);
  let u = Q0,
    v = Q0;
  for (const a of qs) {
    const nu = u.mul(xa).add(v.mul(xb).mul(Mq)).add(a),
      nv = u.mul(xb).add(v.mul(xa));
    u = nu;
    v = nv;
  }
  if (v.isZero()) return u.tex();
  const L = (u.d * v.d) / bgcd(u.d, v.d);
  let A = u.n * (L / u.d),
    B = v.n * (L / v.d),
    D = L;
  const g = bgcd(bgcd(A, B), D) || 1n;
  A /= g;
  B /= g;
  D /= g;
  if (u.isZero()) return comboTex(0, Number(B), m, Number(D));
  return comboTex(Number(A), Number(B), m, Number(D));
}
/** HTML der Kurvendiskussion in der Reihenfolge D, W, Grenzverhalten, Schnittpunkte, Extrema, WP, Symmetrie. */
function kurvendiskussion(c) {
  const fs = [c];
  for (let i = 0; i < 4; i++) fs.push(pDeriv(fs[i]));
  const f = (k, x) => pEval(fs[k], x);
  const scale = Math.max(1, ...c.map(Math.abs));
  const isZero = (v, x) => Math.abs(v) < 1e-9 * scale * Math.max(1, Math.abs(x) ** 4);
  const clean = v => (Math.abs(v) < 1e-12 * scale ? 0 : v);
  const yT = y => TX(clean(y));
  const pt = (name, z, y, ytex) => {
    const xt = z.tex || TX(z.re),
      yy = ytex || yT(y);
    let h = tex(name + '\\left(' + xt + '\\;\\middle|\\;{' + yy + '}\\right)', true);
    const xd = decFmt(clean(z.re)),
      yd = decFmt(clean(y));
    if (xt !== xd.tex || yy !== yd.tex)
      h += ' <span class="approx">≈ (' + esc(xd.plain) + ' | ' + esc(yd.plain) + ')</span>';
    return h;
  };
  const firstNonzero = (x, from) => {
    for (let k = from; k <= 4; k++) {
      const v = f(k, x);
      if (!isZero(v, x)) return { k, v };
    }
    return null;
  };
  const primes = ['f', "f'", "f''", "f'''", 'f^{(4)}'];
  let html = '';

  // Achsenschnittpunkte
  const ax = [];
  const nul = kdRoots(c);
  if (nul.length) nul.forEach((z, i) => ax.push(['Nullstelle', pt('N_{' + (i + 1) + '}', z, 0)]));
  else ax.push(['x-Achse', 'keine Schnittpunkte']);
  ax.push(['y-Achsenabschnitt', pt('S_y', { re: 0, tex: '0' }, c[c.length - 1])]);
  html += '<h3 class="sub">Schnittpunkte mit den Achsen</h3>' + resList(ax);

  // Extrema und Sattelpunkte
  const ex = [];
  let nH = 0,
    nT = 0,
    nS = 0;
  const hochs = [],
    tiefs = [];
  for (const z of kdRoots(fs[1])) {
    const x = z.re,
      y = f(0, x),
      t = firstNonzero(x, 2);
    if (!t) continue;
    const at = primes[t.k] + '(' + (z.tex || TX(x)) + ')';
    if (t.k % 2 === 0) {
      const hoch = t.v < 0,
        name = hoch ? 'H_{' + ++nH + '}' : 'T_{' + ++nT + '}';
      (hoch ? hochs : tiefs).push({ y, ytex: exactAt(c, z) || yT(y), name });
      ex.push([
        hoch ? 'Hochpunkt' : 'Tiefpunkt',
        pt(name, z, y, exactAt(c, z)) +
          '<span class="note">' +
          tex(at + ' = ' + (exactAt(fs[t.k], z) || yT(t.v)) + (hoch ? ' < 0' : ' > 0')) +
          '</span>'
      ]);
    } else {
      ex.push([
        'Sattelpunkt',
        pt('S_{' + ++nS + '}', z, y, exactAt(c, z)) +
          '<span class="note">' +
          tex("f''(" + (z.tex || TX(x)) + ') = 0') +
          ' und ' +
          tex(at + ' \\ne 0') +
          ': kein Extremum</span>'
      ]);
    }
  }
  html +=
    '<h3 class="sub">Lokale Extrema</h3>' +
    (ex.length ? resList(ex) : '<p class="lede tight">keine lokalen Extrema</p>');

  // Wendepunkte
  const wp = [];
  let nW = 0;
  for (const z of kdRoots(fs[2])) {
    const x = z.re,
      t = firstNonzero(x, 3);
    if (!t || t.k % 2 === 0) continue;
    const sattel = isZero(f(1, x), x);
    wp.push([
      sattel ? 'Wendepunkt (Sattelpunkt)' : 'Wendepunkt',
      pt('W_{' + ++nW + '}', z, f(0, x), exactAt(c, z)) +
        '<span class="note">' +
        tex(primes[t.k] + '(' + (z.tex || TX(x)) + ') = ' + (exactAt(fs[t.k], z) || yT(t.v)) + ' \\ne 0') +
        (sattel ? ', zusätzlich ' + tex("f'(x) = 0") : '') +
        '</span>'
    ]);
  }
  html +=
    '<h3 class="sub">Wendepunkte</h3>' +
    (wp.length ? resList(wp) : '<p class="lede tight">keine Wendepunkte</p>');

  // Symmetrie
  const n = c.length - 1;
  const odd = c.some((a, i) => (n - i) % 2 === 1 && a !== 0),
    even = c.some((a, i) => (n - i) % 2 === 0 && a !== 0);
  const sy = [];
  sy.push([
    'zur y-Achse',
    !odd
      ? '<span class="yes">achsensymmetrisch</span><span class="note">Nur gerade Exponenten, also ' +
        tex('f(-x) = f(x)') +
        '.</span>'
      : 'nicht achsensymmetrisch<span class="note">Es kommen ungerade Exponenten vor, also ' +
        tex('f(-x) \\ne f(x)') +
        '.</span>'
  ]);
  sy.push([
    'zum Ursprung',
    !even
      ? '<span class="yes">punktsymmetrisch</span><span class="note">Nur ungerade Exponenten, also ' +
        tex('f(-x) = -f(x)') +
        '.</span>'
      : 'nicht punktsymmetrisch<span class="note">Es kommen gerade Exponenten vor' +
        ', also ' +
        tex('f(-x) \\ne -f(x)') +
        '.</span>'
  ]);
  if (odd && even) {
    const x0 = clean(-c[1] / (n * c[0])),
      y0 = f(0, x0);
    const ts = [0.37, 1.3, 2.9];
    const axial = ts.every(
      t => Math.abs(f(0, x0 + t) - f(0, x0 - t)) < 1e-9 * (scale + Math.abs(f(0, x0 + t)))
    );
    const point = ts.every(
      t => Math.abs(f(0, x0 + t) + f(0, x0 - t) - 2 * y0) < 1e-9 * (scale + Math.abs(f(0, x0 + t)))
    );
    if (axial)
      sy.push([
        'allgemein',
        '<span class="yes">achsensymmetrisch</span> zur Geraden ' +
          tex('x = ' + TX(x0)) +
          '<span class="note">' +
          tex('f(' + TX(x0) + ' + h) = f(' + TX(x0) + ' - h)') +
          '</span>'
      ]);
    else if (point)
      sy.push([
        'allgemein',
        '<span class="yes">punktsymmetrisch</span> zum Punkt ' +
          tex('\\left(' + TX(x0) + '\\;\\middle|\\;{' + yT(y0) + '}\\right)', true) +
          '<span class="note">' +
          (n === 3
            ? 'Jede kubische Funktion ist punktsymmetrisch zu ihrem Wendepunkt.'
            : tex('f(x_0 + h) + f(x_0 - h) = 2f(x_0)')) +
          '</span>'
      ]);
  }
  html += '<h3 class="sub">Symmetrie</h3>' + resList(sy);

  // Definitionsbereich, Wertebereich, Verhalten im Unendlichen (stehen am Anfang)
  const lead = c[0],
    inf = v => (v > 0 ? '\\infty' : '-\\infty');
  let wTex = null,
    wNote = '';
  if (n % 2 === 1) {
    wTex = 'W = \\mathbb{R}';
    wNote =
      'Ungerader Grad: Der Graph verläuft von ' +
      tex(inf(-lead)) +
      ' nach ' +
      tex(inf(lead)) +
      ' und nimmt jeden Wert an.';
  } else {
    const pool = lead > 0 ? tiefs : hochs;
    let best = null;
    for (const e of pool) if (!best || (lead > 0 ? e.y < best.y : e.y > best.y)) best = e;
    if (best) {
      wTex =
        lead > 0
          ? 'W = \\left[' + best.ytex + ';\\, \\infty\\right['
          : 'W = \\left]-\\infty;\\, ' + best.ytex + '\\right]';
      wNote =
        'Gerader Grad mit ' +
        (lead > 0 ? 'positivem' : 'negativem') +
        ' Leitkoeffizienten: globales ' +
        (lead > 0 ? 'Minimum' : 'Maximum') +
        ' im ' +
        (lead > 0 ? 'Tiefpunkt ' : 'Hochpunkt ') +
        tex(best.name) +
        '.';
    }
  }
  const sp = '<span class="sp10"></span>';
  const top =
    '<h3 class="sub">Definitionsbereich</h3><div class="kd-line">' +
    tex('D = \\mathbb{R}', true) +
    '</div>' +
    '<h3 class="sub">Wertebereich</h3><div class="kd-line">' +
    (wTex ? tex(wTex, true) : 'nicht bestimmbar') +
    (wNote ? '<span class="note">' + wNote + '</span>' : '') +
    '</div>' +
    '<h3 class="sub">Verhalten im Unendlichen</h3>' +
    '<div class="kd-line">für ' +
    tex('x \\rightarrow \\infty') +
    ':' +
    sp +
    tex('f(x) \\rightarrow ' + inf(lead)) +
    '</div>' +
    '<div class="kd-line">für ' +
    tex('x \\rightarrow -\\infty') +
    ':' +
    sp +
    tex('f(x) \\rightarrow ' + inf(n % 2 ? -lead : lead)) +
    '</div>';
  return top + html;
}
