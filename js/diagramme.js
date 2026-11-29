/*
 * Rechenkontrolle – diagramme.js
 * SVG-Diagramme: gemeinsame Achsen/Tooltips, Histogramm der Binomialverteilung,
 * Dichtekurve der Normalverteilung und Neuzeichnen bei Größenänderung.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Diagramme */
const chartState = {};
function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw))),
    f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
const fmtTick = (v, step) => {
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return v.toFixed(dec).replace('.', ',');
};
const chartW = el => Math.max(280, Math.round(el.clientWidth) || 640);
function yGrid(m, W, ph, yMax, yStep) {
  let g = '';
  for (let v = 0; v <= yMax + yStep / 1e6; v += yStep) {
    const y = m.t + ph - (v / yMax) * ph;
    g +=
      '<line class="grid" x1="' +
      m.l +
      '" x2="' +
      (W - m.r) +
      '" y1="' +
      y +
      '" y2="' +
      y +
      '"/><text class="tick" x="' +
      (m.l - 8) +
      '" y="' +
      (y + 4) +
      '" text-anchor="end">' +
      fmtTick(v, yStep) +
      '</text>';
  }
  return g;
}
function legendHtml(items) {
  return items.length < 2
    ? ''
    : '<div class="legend">' +
        items.map(([sw, label]) => '<span><i style="' + sw + '"></i>' + label + '</span>').join('') +
        '</div>';
}
function showTip(el, x, y, html) {
  let tip = el.querySelector('.tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'tip';
    el.appendChild(tip);
  }
  tip.innerHTML = html;
  tip.hidden = false;
  const w = el.clientWidth,
    tw = tip.offsetWidth;
  tip.style.left = Math.min(w - tw / 2, Math.max(tw / 2, x)) + 'px';
  tip.style.top = y + 'px';
}
function hideTip(el) {
  const t = el.querySelector('.tip');
  if (t) t.hidden = true;
}

/** Histogramm der Binomialverteilung; k türkis, Ablehnungsbereich A orange. */
function drawBinom(d) {
  const el = $('#bchart');
  chartState.b = d;
  if (!d || !d.pmf) {
    el.innerHTML = '';
    return;
  }
  const { nn, pmf, k, rej, PP } = d;
  const W = chartW(el),
    H = 280,
    m = { l: 58, r: 14, t: 14, b: 40 };
  let mx = 0;
  for (let i = 0; i <= nn; i++) if (pmf[i] > mx) mx = pmf[i];
  const thr = mx * 1e-3;
  let a = 0,
    b = nn;
  while (a < nn && pmf[a] < thr) a++;
  while (b > 0 && pmf[b] < thr) b--;
  const hasK = k !== null && k >= 0 && k <= nn;
  if (hasK) {
    a = Math.min(a, k);
    b = Math.max(b, k);
  }
  const hasA = rej && (rej.kL >= 0 || rej.kR <= nn);
  if (rej) {
    if (rej.kL >= 0) a = Math.min(a, rej.kL);
    if (rej.kR <= nn) b = Math.max(b, rej.kR);
  }
  a = Math.max(0, a - 1);
  b = Math.min(nn, b + 1);
  const cnt = b - a + 1,
    pw = W - m.l - m.r,
    ph = H - m.t - m.b,
    bw = pw / cnt;
  const gap = bw >= 8 ? 2 : bw >= 4 ? 1 : 0;
  const yStep = niceStep((mx * 1.08) / 4),
    yMax = Math.ceil((mx * 1.08) / yStep) * yStep;
  const Y = v => m.t + ph - (v / yMax) * ph,
    base = m.t + ph;
  const inA = i => rej && (i <= rej.kL || i >= rej.kR);
  let g = yGrid(m, W, ph, yMax, yStep);
  for (let i = a; i <= b; i++) {
    const x = m.l + (i - a) * bw + gap / 2,
      w = Math.max(0.6, bw - gap),
      y = Y(pmf[i]),
      h = base - y;
    const cls = hasK && i === k ? 'bar-k' : inA(i) ? 'bar-a' : 'bar-0';
    if (h > 0.3) {
      const r = Math.min(4, w / 2, h);
      g +=
        '<path class="' +
        cls +
        '" d="M' +
        x +
        ',' +
        base +
        'V' +
        (y + r) +
        'Q' +
        x +
        ',' +
        y +
        ' ' +
        (x + r) +
        ',' +
        y +
        'H' +
        (x + w - r) +
        'Q' +
        (x + w) +
        ',' +
        y +
        ' ' +
        (x + w) +
        ',' +
        (y + r) +
        'V' +
        base +
        'Z"/>';
    }
  }
  g += '<line class="axis" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + base + '" y2="' + base + '"/>';
  const xs = Math.max(1, niceStep(cnt / Math.max(4, Math.floor(pw / 56))));
  for (let i = Math.ceil(a / xs) * xs; i <= b; i += xs)
    g +=
      '<text class="tick" x="' +
      (m.l + (i - a + 0.5) * bw) +
      '" y="' +
      (base + 18) +
      '" text-anchor="middle">' +
      i +
      '</text>';
  g += '<text class="tick" x="' + (W - m.r) + '" y="' + (H - 4) + '" text-anchor="end">k</text>';
  g += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '"/>';
  const leg = [['background:var(--c1)', 'übrige Werte']];
  if (hasA) leg.unshift(['background:var(--c2)', 'Ablehnungsbereich ' + tex('A')]);
  if (hasK) leg.unshift(['background:var(--c3)', tex('X = ' + k)]);
  el.innerHTML =
    legendHtml(leg) +
    '<svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" width="' +
    W +
    '" height="' +
    H +
    '" role="img" aria-label="Histogramm der Binomialverteilung mit n = ' +
    nn +
    '">' +
    g +
    '</svg>';
  const svg = el.querySelector('svg'),
    hit = el.querySelector('.hit');
  let last = null;
  hit.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width;
    const i = Math.min(b, Math.max(a, a + Math.floor((px - m.l) / bw)));
    if (i === last) return;
    last = i;
    svg.querySelectorAll('.hov').forEach(n => n.remove());
    const hx = m.l + (i - a) * bw;
    svg.insertAdjacentHTML(
      'beforeend',
      '<rect class="hov" x="' + hx + '" y="' + m.t + '" width="' + bw + '" height="' + ph + '"/>'
    );
    const off = svg.getBoundingClientRect().top - el.getBoundingClientRect().top;
    showTip(
      el,
      ((hx + bw / 2) * r.width) / W,
      off + ((Y(pmf[i]) - 6) * r.height) / H,
      tex(PP + '(X = ' + i + ') \\approx ' + dT(pmf[i])) +
        (inA(i) ? '<span class="note">im Ablehnungsbereich</span>' : '')
    );
  });
  hit.addEventListener('pointerleave', () => {
    last = null;
    svg.querySelectorAll('.hov').forEach(n => n.remove());
    hideTip(el);
  });
}

/** Dichtekurve mit eingefärbter Fläche P(a ≤ X ≤ b) und Fadenkreuz. */
function drawNorm(d) {
  const el = $('#nchart');
  chartState.n = d;
  if (!d) {
    el.innerHTML = '';
    return;
  }
  const { mu, sg, lo, hi, x } = d;
  const W = chartW(el),
    H = 280,
    m = { l: 58, r: 14, t: 14, b: 40 };
  const x0 = mu - 4 * sg,
    x1 = mu + 4 * sg;
  const f = t => Math.exp(-(((t - mu) / sg) ** 2) / 2) / (sg * Math.sqrt(2 * Math.PI));
  const pw = W - m.l - m.r,
    ph = H - m.t - m.b,
    base = m.t + ph;
  const top = f(mu) * 1.1,
    yStep = niceStep(top / 4),
    yMax = Math.ceil(top / yStep) * yStep;
  const X = t => m.l + ((t - x0) / (x1 - x0)) * pw,
    Y = v => m.t + ph - (v / yMax) * ph;
  let g = yGrid(m, W, ph, yMax, yStep);
  const a = Math.max(lo, x0),
    b = Math.min(hi, x1);
  if (b > a) {
    let p = 'M' + X(a) + ',' + base;
    for (let i = 0; i <= 120; i++) {
      const t = a + ((b - a) * i) / 120;
      p += 'L' + X(t) + ',' + Y(f(t));
    }
    g += '<path class="area" d="' + p + 'L' + X(b) + ',' + base + 'Z"/>';
  }
  let c = '';
  for (let i = 0; i <= 240; i++) {
    const t = x0 + ((x1 - x0) * i) / 240;
    c += (i ? 'L' : 'M') + X(t) + ',' + Y(f(t));
  }
  g += '<path class="curve" d="' + c + '"/>';
  g += '<line class="axis" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + base + '" y2="' + base + '"/>';
  const lab = ['μ−3σ', 'μ−2σ', 'μ−σ', 'μ', 'μ+σ', 'μ+2σ', 'μ+3σ'];
  for (let j = -3; j <= 3; j++) {
    const t = mu + j * sg;
    g +=
      '<text class="tick" x="' +
      X(t) +
      '" y="' +
      (base + 18) +
      '" text-anchor="middle">' +
      esc(decFmt(t).plain) +
      '</text>';
    if (pw > 420)
      g +=
        '<text class="tick sub" x="' +
        X(t) +
        '" y="' +
        (base + 34) +
        '" text-anchor="middle">' +
        lab[j + 3] +
        '</text>';
  }
  if (x !== null && x >= x0 && x <= x1)
    g +=
      '<line class="mark" x1="' +
      X(x) +
      '" x2="' +
      X(x) +
      '" y1="' +
      base +
      '" y2="' +
      Y(f(x)) +
      '"/><circle class="dot" cx="' +
      X(x) +
      '" cy="' +
      Y(f(x)) +
      '" r="4"/>';
  g +=
    '<line class="xh" x1="0" x2="0" y1="' +
    m.t +
    '" y2="' +
    base +
    '" visibility="hidden"/><circle class="xdot" r="4" visibility="hidden"/>';
  g += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '"/>';
  const bt = v => (v === -Infinity ? '-\\infty' : v === Infinity ? '\\infty' : dT(v));
  const leg = [
    [
      'background:var(--c1);height:3px;border-radius:2px;vertical-align:4px',
      'Dichte ' + tex('\\varphi_{\\mu;\\sigma}')
    ]
  ];
  if (b > a)
    leg.push(['background:var(--c2);opacity:.45', tex('P(' + bt(lo) + ' \\le X \\le ' + bt(hi) + ')')]);
  if (x !== null) leg.push(['background:var(--c3)', 'Stelle ' + tex('x = ' + dT(x))]);
  el.innerHTML =
    legendHtml(leg) +
    '<svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" width="' +
    W +
    '" height="' +
    H +
    '" role="img" aria-label="Dichtefunktion der Normalverteilung">' +
    g +
    '</svg>';
  const svg = el.querySelector('svg'),
    hit = el.querySelector('.hit'),
    xh = el.querySelector('.xh'),
    xd = el.querySelector('.xdot');
  hit.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width;
    const t = Number((x0 + ((px - m.l) / pw) * (x1 - x0)).toPrecision(4)),
      y = Y(f(t));
    xh.setAttribute('x1', X(t));
    xh.setAttribute('x2', X(t));
    xh.setAttribute('visibility', 'visible');
    xd.setAttribute('cx', X(t));
    xd.setAttribute('cy', y);
    xd.setAttribute('visibility', 'visible');
    const off = r.top - el.getBoundingClientRect().top;
    showTip(
      el,
      (X(t) * r.width) / W,
      off + ((y - 8) * r.height) / H,
      tex('\\varphi(' + dT(t) + ') \\approx ' + dT(f(t))) +
        '<span class="note">' +
        tex('P(X \\le ' + dT(t) + ') \\approx ' + dT(Phi((t - mu) / sg))) +
        '</span>'
    );
  });
  hit.addEventListener('pointerleave', () => {
    xh.setAttribute('visibility', 'hidden');
    xd.setAttribute('visibility', 'hidden');
    hideTip(el);
  });
}
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(entries => {
    for (const en of entries) {
      const id = en.target.id,
        w = Math.round(en.contentRect.width);
      if (!w || en.target.dataset.w === String(w)) continue;
      en.target.dataset.w = w;
      if (id === 'bchart' && chartState.b) drawBinom(chartState.b);
      if (id === 'nchart' && chartState.n) drawNorm(chartState.n);
      if (id === 'pchart' && chartState.p) drawPoly(chartState.p);
    }
  });
  ro.observe($('#bchart'));
  ro.observe($('#nchart'));
  ro.observe($('#pchart'));
}
