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
/**
 * Zeichenbreite der Diagrammfläche (Inhaltsbreite ohne Innenabstand).
 * Ist die Fläche gerade ausgeblendet (leer per .chart:empty), zählt die Breite des Elternelements.
 * Die gemessene Breite wird in data-w gemerkt, damit der ResizeObserver erkennt, wenn neu gezeichnet werden muss.
 */
const chartW = el => {
  const cs = getComputedStyle(el),
    pad = parseFloat(cs.paddingLeft || 0) + parseFloat(cs.paddingRight || 0),
    bord = parseFloat(cs.borderLeftWidth || 0) + parseFloat(cs.borderRightWidth || 0);
  let w = el.clientWidth - pad;
  if (!(w > 0) && el.parentElement) w = el.parentElement.clientWidth - pad - bord;
  w = w > 0 ? Math.round(w) : 0;
  el.dataset.w = w ? String(w) : '';
  return Math.max(280, w || 640);
};
/**
 * y-Maßstab für Histogramme: Die Achse endet knapp über dem höchsten Balken (nicht erst am nächsten
 * „runden“ Teilstrich), damit die Glocke bei jedem n und p fast die ganze Höhe ausfüllt.
 */
function histScale(mx) {
  if (!(mx > 0 && Number.isFinite(mx))) return { yMax: 1, yStep: 0.2 };
  const yMax = mx * 1.08;
  return { yMax, yStep: niceStep(yMax / 5) };
}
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
/** Erwartungswert als senkrechte violette Linie mit Beschriftung oben (lab: 'μ' oder 'μ₁'). */
function muMark(x, top, base, lab) {
  const ln = cls =>
    '<line class="' + cls + '" x1="' + x + '" x2="' + x + '" y1="' + (top - 4) + '" y2="' + base + '"/>';
  return (
    ln('mu-halo') + // weißer Rand, damit die Linie auch auf farbigen Balken sichtbar bleibt
    ln('mu-line') +
    '<text class="mu-lab" x="' +
    x +
    '" y="' +
    (top - 8) +
    '" text-anchor="middle">' +
    lab +
    '</text>'
  );
}
/** μ für die Legende: glatte Werte genau (12,5), sonst auf zwei Nachkommastellen gerundet (≈ 16,67). */
const muTex = (mu, lab) =>
  Math.abs(mu * 100 - Math.round(mu * 100)) < 1e-9
    ? lab + ' = ' + dT(mu)
    : lab + ' \\approx ' + mu.toFixed(2).replace('.', '{,}');
const muSw = 'width:3px;height:14px;border-radius:1px;background:var(--mu);vertical-align:-2px';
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

/**
 * Gemeinsamer Ausschnitt {a, b} und Höchstwert mx für eine oder mehrere Verteilungen auf 0 … nn.
 * Unsichtbare Ränder fallen weg, damit die Glocke bei jedem n und p das Diagramm füllt.
 */
function binomFrame(nn, pmfs, k, rej) {
  let a = nn,
    b = 0,
    mx = 0;
  for (const f of pmfs) {
    let fm = 0;
    for (let i = 0; i <= nn; i++) if (f[i] > fm) fm = f[i];
    const thr = fm * 5e-3; // Balken unter 0,5 % des Höchstwerts sind nicht mehr zu sehen
    let fa = 0,
      fb = nn;
    while (fa < nn && f[fa] < thr) fa++;
    while (fb > 0 && f[fb] < thr) fb--;
    a = Math.min(a, fa);
    b = Math.max(b, fb);
    mx = Math.max(mx, fm);
  }
  const hasK = k !== null && k >= 0 && k <= nn;
  /* k nur einbeziehen, wenn sein Balken sichtbar ist; sonst würde die Glocke zusammengedrückt */
  const kOut = hasK && (k < a - 1 || k > b + 1);
  if (hasK && !kOut) {
    a = Math.min(a, k);
    b = Math.max(b, k);
  }
  if (rej) {
    if (rej.kL >= 0) a = Math.min(a, rej.kL);
    if (rej.kR <= nn) b = Math.max(b, rej.kR);
  }
  return { frame: { a: Math.max(0, a - 1), b: Math.min(nn, b + 1), mx }, hasK, kOut };
}

/** Reiter „Histogramm“: Binomialverteilung allein, ohne Hypothesentest (k optional türkis). */
function drawHist(d) {
  const el = $('#hchart');
  chartState.h = d;
  if (!d || !d.pmf) {
    el.innerHTML = '';
    return;
  }
  const { nn, pmf, k, PP, mu, sig, xFix, yFix } = d;
  let { frame, hasK, kOut } = binomFrame(nn, [pmf], k, null);
  if (xFix) {
    /* k-Achse fest: eingestellter Bereich, auch über n hinaus (dort ist P = 0) */
    frame.a = xFix.a;
    frame.b = xFix.b;
    kOut = hasK && (k < xFix.a || k > xFix.b);
  } else {
    /* Grenzen der σ-Umgebungen müssen im Ausschnitt liegen */
    for (const s of sig) {
      frame.a = Math.max(0, Math.min(frame.a, s.a - 1));
      frame.b = Math.min(nn, Math.max(frame.b, s.b + 1));
    }
  }
  frame.yMax = yFix || histScale(frame.mx).yMax;
  chartState.hView = { a: frame.a, b: frame.b, yMax: frame.yMax }; // zum Vorausfüllen beim Abschalten der Automatik
  binomHisto(el, frame, {
    nn,
    pmf,
    k: hasK ? k : null,
    kOut,
    rej: null,
    PP,
    mu,
    sig,
    scheme: null,
    cap: ''
  });
}

/**
 * Histogramm der Binomialverteilung; k türkis, Ablehnungsbereich A orange.
 * Mit d.alt (Fehler 2. Art) zusätzlich ein zweites Histogramm für B_{n;p1} direkt darunter,
 * mit gleicher k-Achse und gleichem Maßstab, damit sich beide Verteilungen vergleichen lassen.
 */
function drawBinom(d) {
  const el = $('#bchart'),
    el2 = $('#bchart2');
  chartState.b = d;
  if (!d || !d.pmf) {
    el.innerHTML = '';
    el2.innerHTML = '';
    el2.hidden = true;
    $('#bview').hidden = true;
    return;
  }
  const { nn, pmf, k, rej, alt } = d;
  const { frame, hasK, kOut } = binomFrame(nn, alt ? [pmf, alt.pmf] : [pmf], k, rej);
  $('#bview').hidden = !alt;
  if (alt && binomView === 'overlay') {
    el2.hidden = true;
    el2.innerHTML = '';
    binomOverlay(el, frame, { nn, rej, h0: { pmf, PP: d.PP, pT: d.pT }, h1: alt });
    return;
  }
  const cap = (txt, dist) =>
    '<p class="chart-cap">' +
    txt +
    ': ' +
    tex('X') +
    ' ist ' +
    tex('B_{' + nn + ';\\,' + dist + '}') +
    '-verteilt</p>';
  binomHisto(el, frame, {
    nn,
    pmf,
    k: hasK && !alt ? k : null,
    kOut,
    rej,
    PP: d.PP,
    scheme: alt ? 'h0' : null,
    cap: alt ? cap('Gilt ' + tex('H_0'), d.pT) : ''
  });
  if (alt) {
    el2.hidden = false;
    binomHisto(el2, frame, {
      nn,
      pmf: alt.pmf,
      k: null,
      kOut: false,
      rej,
      PP: alt.PP,
      scheme: 'h1',
      cap: cap('Gilt ' + tex('p = ' + alt.pT), alt.pT)
    });
  } else {
    el2.hidden = true;
    el2.innerHTML = '';
  }
}

/** Ansicht bei aktivem Fehler 2. Art: 'overlay' (überlagert) oder 'split' (untereinander). */
let binomView = 'overlay';

/** SVG-Pfad eines Balkens von der Grundlinie bis y mit abgerundeten oberen Ecken. */
function barPath(x, y, w, base) {
  const r = Math.min(4, w / 2, base - y);
  return (
    'M' +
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
    'Z'
  );
}

/**
 * Beide Verteilungen halbtransparent übereinander („Hologramm“): B_{n;p} orange, B_{n;p1} grün.
 * Der Ablehnungsbereich A ist grau hinterlegt. Rot sind die H_0-Balken in A (α),
 * dunkelblau die p1-Balken außerhalb von A (Fehler 2. Art β).
 */
function binomOverlay(el, { a, b, mx }, { nn, rej, h0, h1 }) {
  const W = chartW(el),
    H = 300,
    m = { l: 58, r: 14, t: 26, b: 40 };
  const cnt = b - a + 1,
    pw = W - m.l - m.r,
    ph = H - m.t - m.b,
    bw = pw / cnt;
  const gap = bw >= 8 ? 2 : bw >= 4 ? 1 : 0;
  const { yMax, yStep } = histScale(mx);
  const Y = v => m.t + ph - (v / yMax) * ph,
    base = m.t + ph,
    X = i => m.l + (i - a) * bw;
  const inA = i => rej && (i <= rej.kL || i >= rej.kR);
  let g = '';
  /* Grenzen des Ablehnungsbereichs als gestrichelte Linien */
  const edge = x =>
    '<line class="zone-edge" x1="' + x + '" x2="' + x + '" y1="' + m.t + '" y2="' + base + '"/>';
  if (rej && rej.kL >= 0 && rej.kL < b) g += edge(X(rej.kL + 1));
  if (rej && rej.kR <= nn && rej.kR > a) g += edge(X(rej.kR));
  g += yGrid(m, W, ph, yMax, yStep);
  const bars = (pmf, cls) => {
    let s = '';
    for (let i = a; i <= b; i++) {
      const y = Y(pmf[i]);
      if (base - y > 0.3)
        s +=
          '<path class="holo ' +
          cls(i) +
          '" d="' +
          barPath(X(i) + gap / 2, y, Math.max(0.6, bw - gap), base) +
          '"/>';
    }
    return s;
  };
  g += bars(h0.pmf, i => (inA(i) ? 'holo-a strong' : 'holo-0'));
  g += bars(h1.pmf, i => (inA(i) ? 'holo-1' : 'holo-b strong'));
  g += bars(h0.pmf, i => (inA(i) ? 'holo-a outline' : 'holo-0 outline')); // H_0-Umrisse obenauf, damit beide Formen sichtbar bleiben
  g += '<line class="axis" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + base + '" y2="' + base + '"/>';
  const xs = Math.max(1, niceStep(cnt / Math.max(4, Math.floor(pw / 56))));
  for (let i = Math.ceil(a / xs) * xs; i <= b; i += xs)
    g +=
      '<text class="tick" x="' +
      (X(i) + bw / 2) +
      '" y="' +
      (base + 18) +
      '" text-anchor="middle">' +
      i +
      '</text>';
  g += '<text class="tick" x="' + (W - m.r) + '" y="' + (H - 4) + '" text-anchor="end">k</text>';
  g += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '"/>';
  const sw = c =>
    'background:color-mix(in srgb, var(' +
    c +
    ') 40%, transparent);box-shadow:inset 0 0 0 1.5px var(' +
    c +
    ')';
  const dist = pT => tex('X') + ' ist ' + tex('B_{' + nn + ';\\,' + pT + '}') + '-verteilt';
  const leg = [
    [sw('--h0'), 'Gilt ' + tex('H_0') + ': ' + dist(h0.pT)],
    ['background:var(--ha)', 'Fehler 1. Art ' + tex('\\alpha')],
    [sw('--h1'), 'Gilt ' + tex('p = ' + h1.pT) + ': ' + dist(h1.pT)],
    ['background:var(--hb)', 'Fehler 2. Art ' + tex('\\beta')]
  ];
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
    '" role="img" aria-label="Überlagerte Histogramme der Binomialverteilungen unter H0 und unter p1">' +
    g +
    '</svg>' +
    '<p class="chart-note">Rot: ' +
    tex('\\alpha') +
    ' (Balken von ' +
    tex('H_0') +
    ' in ' +
    tex('A') +
    '), dunkelblau: ' +
    tex('\\beta') +
    ' (Balken von ' +
    tex('B_{' + nn + ';\\,' + h1.pT + '}') +
    ' außerhalb von ' +
    tex('A') +
    ').</p>';
  chartDownloads(el, chartFile(el), () => [
    [
      'k',
      'P(X = k) für p = ' + plainNum(h0.pT) + ' (H0)',
      'P(X = k) für p = ' + plainNum(h1.pT),
      'im Ablehnungsbereich A'
    ],
    ...Array.from({ length: nn + 1 }, (_, i) => [i, h0.pmf[i], h1.pmf[i], inA(i) ? 'ja' : 'nein'])
  ]);
  const svg = el.querySelector('svg:not(.katex svg)'),
    hit = el.querySelector('.hit');
  let last = null;
  tapToHover(hit);
  hit.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width;
    const i = Math.min(b, Math.max(a, a + Math.floor((px - m.l) / bw)));
    if (i === last) return;
    last = i;
    svg.querySelectorAll('.hov').forEach(n => n.remove());
    svg.insertAdjacentHTML(
      'beforeend',
      '<rect class="hov" x="' + X(i) + '" y="' + m.t + '" width="' + bw + '" height="' + ph + '"/>'
    );
    const off = svg.getBoundingClientRect().top - el.getBoundingClientRect().top;
    showTip(
      el,
      ((X(i) + bw / 2) * r.width) / W,
      off + ((Y(Math.max(h0.pmf[i], h1.pmf[i])) - 6) * r.height) / H,
      tex(h0.PP + '(X = ' + i + ') \\approx ' + dT(h0.pmf[i])) +
        '<span class="note">' +
        tex(h1.PP + '(X = ' + i + ') \\approx ' + dT(h1.pmf[i])) +
        '</span>' +
        (inA(i) ? '<span class="note">im Ablehnungsbereich</span>' : '')
    );
  });
  hit.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch') return; // nach dem Tippen stehen lassen
    last = null;
    svg.querySelectorAll('.hov').forEach(n => n.remove());
    hideTip(el);
  });
}

/** Zeichnet ein Histogramm in el; frame = gemeinsamer Ausschnitt {a, b} und Höchstwert mx. */
function binomHisto(
  el,
  { a, b, mx, yMax: yFix },
  { nn, pmf, k, kOut, rej, PP, mu = null, sig = [], scheme, cap }
) {
  const beta = scheme === 'h1';
  const W = chartW(el),
    H = 280 + 16 * sig.length, // je σ-Umgebung eine Zeile für die Klammer über den Balken
    m = { l: 58, r: 14, t: 26 + 16 * sig.length, b: 40 };
  const hasK = k !== null;
  const hasA = rej && (rej.kL >= 0 || rej.kR <= nn);
  const cnt = b - a + 1,
    pw = W - m.l - m.r,
    ph = H - m.t - m.b,
    bw = pw / cnt;
  const gap = bw >= 8 ? 2 : bw >= 4 ? 1 : 0;
  /* y-Achse automatisch nach dem höchsten Balken oder fest (yFix, Reiter „Histogramm“) */
  const { yMax, yStep } = yFix > 0 ? { yMax: yFix, yStep: niceStep(yFix / 5) } : histScale(mx);
  // feste Achsen: Balken über yMax oben abschneiden, k außerhalb 0 … n hat Wahrscheinlichkeit 0
  const Y = v => Math.max(m.t, m.t + ph - (v / yMax) * ph),
    base = m.t + ph,
    pv = i => (i >= 0 && i <= nn ? pmf[i] : 0);
  const inA = i => rej && (i <= rej.kL || i >= rej.kR);
  let g = yGrid(m, W, ph, yMax, yStep);
  for (let i = a; i <= b; i++) {
    const x = m.l + (i - a) * bw + gap / 2,
      w = Math.max(0.6, bw - gap),
      y = Y(pv(i)),
      h = base - y;
    const cls =
      scheme === 'h0'
        ? inA(i)
          ? 'bar-ha'
          : 'bar-h0'
        : scheme === 'h1'
          ? inA(i)
            ? 'bar-h1'
            : 'bar-hb'
          : hasK && i === k
            ? 'bar-k'
            : inA(i)
              ? 'bar-a'
              : 'bar-0';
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
  /* σ-Umgebungen (nach innen gerundet): Klammer über den Balken, gestrichelte Grenzen bis zur k-Achse */
  sig.forEach((s, r) => {
    if (s.b < a || s.a > b) return; // ganz außerhalb des (festen) Ausschnitts
    const xl = m.l + (Math.max(s.a, a) - a) * bw,
      xr = m.l + (Math.min(s.b, b) - a + 1) * bw,
      y = m.t - 18 - r * 16,
      right = xr + 30 <= W;
    const edge = x =>
      '<line class="sig-edge" x1="' + x + '" x2="' + x + '" y1="' + y + '" y2="' + base + '"/>';
    g +=
      '<g class="sig s' +
      s.z +
      '">' +
      edge(xl) +
      edge(xr) +
      '<path class="sig-br" d="M' +
      xl +
      ',' +
      (y + 5) +
      'V' +
      y +
      'H' +
      xr +
      'V' +
      (y + 5) +
      '"/><text class="sig-lab" x="' +
      (right ? xr + 4 : xl - 4) +
      '" y="' +
      (y + 4) +
      '" text-anchor="' +
      (right ? 'start' : 'end') +
      '">' +
      s.z +
      'σ</text></g>';
  });
  if (mu != null && mu >= a - 0.5 && mu <= b + 0.5) g += muMark(m.l + (mu - a + 0.5) * bw, m.t, base, 'μ');
  g += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '"/>';
  const leg =
    scheme === 'h0'
      ? [
          ['background:var(--ha)', 'Ablehnungsbereich ' + tex('A') + ' (' + tex('\\alpha') + ')'],
          ['background:var(--h0)', 'übrige Werte']
        ]
      : scheme === 'h1'
        ? [
            ['background:var(--h1)', 'Ablehnungsbereich ' + tex('A')],
            [
              'background:var(--hb)',
              'Fehler 2. Art ' + tex('\\beta') + ' (' + tex('H_0') + ' nicht verworfen)'
            ]
          ]
        : [['background:var(--c1)', (hasK && !kOut) || hasA ? 'übrige Werte' : tex(PP + '(X = k)')]];
  if (hasA && !scheme) leg.unshift(['background:var(--c2)', 'Ablehnungsbereich ' + tex('A')]);
  if (hasK && !kOut) leg.unshift(['background:var(--c3)', tex('X = ' + k)]);
  if (mu != null) leg.push([muSw, 'Erwartungswert ' + tex(muTex(mu, '\\mu'))]);
  for (const s of sig)
    leg.push([
      'width:18px;height:0;border-radius:0;border-top:2px dashed var(--s' + s.z + ');vertical-align:4px',
      s.z + 'σ-Umgebung: ' + tex(s.a + ' \\le X \\le ' + s.b)
    ]);
  const note = kOut
    ? '<p class="chart-note">' +
      tex('X = ' + k) +
      ' liegt außerhalb des Ausschnitts (' +
      tex(PP + '(X = ' + k + ') \\approx ' + dT(pmf[k])) +
      ').</p>'
    : '';
  el.innerHTML =
    cap +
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
    '</svg>' +
    note;
  chartDownloads(el, chartFile(el), () => {
    let s = 0;
    return [
      [
        'k',
        'P(X = k)',
        'P(X ≤ k)',
        ...(hasA ? ['im Ablehnungsbereich A'] : []),
        ...sig.map(u => 'in ' + u.z + 'σ-Umgebung')
      ],
      ...Array.from({ length: nn + 1 }, (_, i) => [
        i,
        pmf[i],
        Math.min(1, (s += pmf[i])),
        ...(hasA ? [inA(i) ? 'ja' : 'nein'] : []),
        ...sig.map(u => (i >= u.a && i <= u.b ? 'ja' : 'nein'))
      ])
    ];
  });
  const svg = el.querySelector('svg:not(.katex svg)'),
    hit = el.querySelector('.hit');
  let last = null;
  tapToHover(hit);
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
      off + ((Y(pv(i)) - 6) * r.height) / H,
      tex(PP + '(X = ' + i + ') \\approx ' + dT(pv(i))) +
        (inA(i)
          ? '<span class="note">im Ablehnungsbereich</span>'
          : beta
            ? '<span class="note">Fehler 2. Art</span>'
            : '')
    );
  });
  hit.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch') return; // nach dem Tippen stehen lassen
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
  chartDownloads(el, 'normalverteilung', () => [
    ['x', 'φ(x)', 'P(X ≤ x)'],
    ...Array.from({ length: 241 }, (_, i) => {
      const t = x0 + ((x1 - x0) * i) / 240;
      return [t, f(t), Phi((t - mu) / sg)];
    })
  ]);
  const svg = el.querySelector('svg:not(.katex svg)'),
    hit = el.querySelector('.hit'),
    xh = el.querySelector('.xh'),
    xd = el.querySelector('.xdot');
  tapToHover(hit);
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
  hit.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch') return; // nach dem Tippen stehen lassen
    xh.setAttribute('visibility', 'hidden');
    xd.setAttribute('visibility', 'hidden');
    hideTip(el);
  });
}
/* Herunterladen: jedes Diagramm als CSV, SVG oder PNG */

/** Touch: Tippen zeigt die Werte wie das Überfahren mit der Maus (dort gibt es kein „Hover“). */
function tapToHover(hit) {
  hit.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch')
      hit.dispatchEvent(
        new PointerEvent('pointermove', { clientX: e.clientX, clientY: e.clientY, pointerType: 'touch' })
      );
  });
}
/** Dateiname je Diagrammfläche. */
const chartFile = el =>
  ({ bchart: 'binomialverteilung', bchart2: 'binomialverteilung-p1', hchart: 'histogramm' })[el.id] ||
  'diagramm';
/** Zahl aus dT() (LaTeX mit {,}) als Klartext. */
const plainNum = s => String(s).split('{,}').join(',');
/** Hängt unter das Diagramm in el die Knöpfe „CSV | SVG | PNG“ an. rows() liefert die Tabelle für die CSV-Datei;
 *  name ist der Dateiname ohne Endung oder eine Funktion, die ihn beim Klick liefert. */
function chartDownloads(el, name, rows) {
  el.insertAdjacentHTML(
    'beforeend',
    '<div class="dl"><span>Herunterladen:</span>' +
      '<button type="button" data-fmt="csv">CSV</button>' +
      '<button type="button" data-fmt="svg">SVG</button>' +
      '<button type="button" data-fmt="png">Bild (PNG)</button></div>'
  );
  el.querySelector('.dl').addEventListener('click', e => {
    const fmt = e.target.dataset && e.target.dataset.fmt;
    if (!fmt) return;
    const nm = typeof name === 'function' ? name() : name;
    if (fmt === 'csv') saveBlob(new Blob(['﻿' + csvText(rows())], { type: 'text/csv' }), nm + '.csv');
    if (fmt === 'svg') saveBlob(new Blob([chartSvg(el)], { type: 'image/svg+xml' }), nm + '.svg');
    if (fmt === 'png') chartPng(el, nm + '.png');
  });
}
function saveBlob(blob, file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/** CSV für deutsches Excel: Semikolon als Trenner, Dezimalkomma. */
function csvText(rows) {
  const cell = v => {
    if (typeof v === 'number') return isFinite(v) ? String(Number(v.toPrecision(12))).replace('.', ',') : '';
    const s = String(v);
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

/* Formeln aus KaTeX (MathML) als Klartext mit Hoch-/Tiefstellung in Unicode, z. B. f(x) = x² − 2x */
const SUP = {
  0: '⁰',
  1: '¹',
  2: '²',
  3: '³',
  4: '⁴',
  5: '⁵',
  6: '⁶',
  7: '⁷',
  8: '⁸',
  9: '⁹',
  '+': '⁺',
  '−': '⁻',
  '-': '⁻',
  n: 'ⁿ',
  '(': '⁽',
  ')': '⁾',
  '′': '′',
  '″': '″',
  '‴': '‴'
};
const SUB = {
  0: '₀',
  1: '₁',
  2: '₂',
  3: '₃',
  4: '₄',
  5: '₅',
  6: '₆',
  7: '₇',
  8: '₈',
  9: '₉',
  '+': '₊',
  '−': '₋',
  '-': '₋',
  a: 'ₐ',
  e: 'ₑ',
  o: 'ₒ',
  x: 'ₓ',
  n: 'ₙ',
  p: 'ₚ',
  k: 'ₖ',
  '(': '₍',
  ')': '₎'
};
function scriptText(s, map, mark) {
  s = s.replace(/\s+/g, ''); // schmale Leerzeichen aus \, entfernen
  const keep = ',;.';
  if ([...s].every(ch => map[ch] || keep.includes(ch))) return [...s].map(ch => map[ch] || ch).join('');
  return mark + (s.length > 1 ? '(' + s + ')' : s);
}
function mathText(n) {
  if (n.nodeType === 3) return n.textContent;
  const t = n.tagName.toLowerCase(),
    c = [...n.children].map(mathText);
  if (t === 'annotation') return '';
  if (t === 'msup') return c[0] + scriptText(c[1], SUP, '^');
  if (t === 'msub') return c[0] + scriptText(c[1], SUB, '_');
  if (t === 'msubsup') return c[0] + scriptText(c[1], SUB, '_') + scriptText(c[2], SUP, '^');
  if (t === 'mfrac') return wrapText(c[0]) + '/' + wrapText(c[1]);
  if (t === 'msqrt') return '√' + wrapText(c.join(''));
  if (t === 'mspace') return ' ';
  if (t === 'mo') {
    const s = n.textContent.trim();
    return '=≈≤≥<>+−∪'.includes(s) && s ? ' ' + s + ' ' : s;
  }
  if (!n.children.length) return n.textContent;
  return c.join('');
}
const wrapText = s => (/^[\w.,]+$/.test(s) ? s : '(' + s + ')');
/** Klartext eines HTML-Knotens mit KaTeX-Formeln. */
function plainText(node) {
  let s = '';
  for (const ch of node.childNodes) {
    if (ch.nodeType === 3) s += ch.textContent;
    else if (ch.classList && ch.classList.contains('katex')) {
      const mm = ch.querySelector('math');
      s += mm ? mathText(mm) : ch.textContent;
    } else if (ch.nodeType === 1) s += plainText(ch);
  }
  return s
    .replace(/\s+/g, ' ')
    .replace(/ ([,)])/g, '$1')
    .trim();
}

const SVG_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
  'paint-order',
  'font-size',
  'font-style',
  'font-weight'
];
const SVG_FONT = "KaTeX_Main, 'Latin Modern Roman', 'Times New Roman', serif";
const escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/**
 * Eigenständige SVG-Datei aus dem Diagramm in el: Stile werden aus dem CSS übernommen,
 * Überschrift und Legende als Text darüber gesetzt, Hilfselemente (Fadenkreuz, Tooltip-Fläche) entfernt.
 */
function chartSvg(el) {
  const src = el.querySelector('svg:not(.katex svg)'),
    W = +src.getAttribute('width'),
    H = +src.getAttribute('height');
  const clone = src.cloneNode(true),
    a = [src, ...src.querySelectorAll('*')],
    b = [clone, ...clone.querySelectorAll('*')],
    drop = [];
  a.forEach((n, i) => {
    const cl = n.classList;
    if (
      cl &&
      (cl.contains('hit') ||
        cl.contains('hov') ||
        cl.contains('xh') ||
        cl.contains('pdot') ||
        cl.contains('xdot'))
    )
      drop.push(b[i]);
    if (n.getAttribute && n.getAttribute('visibility') === 'hidden') drop.push(b[i]);
    if (n === src || n.tagName === 'defs' || n.tagName === 'clipPath') return;
    const cs = getComputedStyle(n);
    b[i].setAttribute('style', SVG_PROPS.map(p => p + ':' + cs.getPropertyValue(p)).join(';'));
    b[i].removeAttribute('class');
  });
  drop.forEach(n => n.remove());
  /* Überschrift und Legende als SVG-Text */
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = '15px ' + SVG_FONT;
  const cap = el.querySelector('.chart-cap'),
    items = [...el.querySelectorAll('.legend > span')].map(sp => {
      const i = sp.querySelector('i'),
        cs = getComputedStyle(i);
      return { cs, text: plainText(sp) };
    });
  let head = '',
    y = 0;
  if (cap) {
    y += 20;
    head +=
      '<text x="4" y="' +
      (y - 4) +
      '" style="font-size:16px;font-weight:600;fill:#16202b">' +
      escXml(plainText(cap)) +
      '</text>';
  }
  let x = 4,
    rowY = y + 18;
  if (items.length) y += 22;
  for (const it of items) {
    const w = 22 + meas.measureText(it.text).width + 18;
    if (x > 4 && x + w > W) {
      x = 4;
      rowY += 22;
      y += 22;
    }
    const lineW = parseFloat(it.cs.borderTopWidth);
    if (lineW > 0) {
      const st = it.cs.borderTopStyle,
        dash = st === 'dashed' ? '6 4' : st === 'dotted' ? '2 3' : 'none';
      head +=
        '<line x1="' +
        x +
        '" x2="' +
        (x + 18) +
        '" y1="' +
        (rowY - 5) +
        '" y2="' +
        (rowY - 5) +
        '" style="stroke:' +
        it.cs.borderTopColor +
        ';stroke-width:' +
        lineW +
        ';stroke-dasharray:' +
        dash +
        '"/>';
    } else {
      const sw = Math.min(12, parseFloat(it.cs.width) || 12),
        sh = parseFloat(it.cs.height) || 12;
      head +=
        '<rect x="' +
        (x + 9 - sw / 2) +
        '" y="' +
        (rowY - 5 - sh / 2) +
        '" width="' +
        sw +
        '" height="' +
        sh +
        '" rx="2" style="fill:' +
        it.cs.backgroundColor +
        '"/>';
    }
    head +=
      '<text x="' +
      (x + 22) +
      '" y="' +
      rowY +
      '" style="font-size:15px;fill:#566273">' +
      escXml(it.text) +
      '</text>';
    x += w;
  }
  if (y) y += 6;
  const TH = H + y;
  const body = new XMLSerializer()
    .serializeToString(clone)
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>$/, '');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    W +
    '" height="' +
    TH +
    '" viewBox="0 0 ' +
    W +
    ' ' +
    TH +
    '" style="font-family:' +
    SVG_FONT.replace(/'/g, '&apos;') +
    '">' +
    '<rect width="100%" height="100%" fill="#ffffff"/>' +
    head +
    '<g transform="translate(0,' +
    y +
    ')">' +
    body +
    '</g></svg>'
  );
}
/** PNG in doppelter Auflösung über ein Canvas. */
function chartPng(el, file) {
  const svg = chartSvg(el),
    W = +svg.match(/ width="([\d.]+)"/)[1],
    H = +svg.match(/ height="([\d.]+)"/)[1],
    img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = W * 2;
    cv.height = H * 2;
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    cv.toBlob(b => b.arrayBuffer().then(buf => saveBlob(pngDpi(buf, 192), file)), 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** PNG mit Auflösungsangabe (pHYs nach IHDR): doppelte Pixelzahl bei 192 dpi, so setzen Word & Co. das Bild
    in Originalgröße ein (z. B. Kästchen der Kurvendiskussion 0,5 cm bis 1 cm). */
function pngDpi(buf, dpi) {
  const ppm = Math.round(dpi / 0.0254),
    c = new Uint8Array(21),
    dv = new DataView(c.buffer);
  dv.setUint32(0, 9);
  c.set([112, 72, 89, 115], 4); // „pHYs“
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  c[16] = 1; // Einheit: Meter
  let crc = -1;
  for (let i = 4; i < 17; i++) {
    crc ^= c[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  dv.setUint32(17, ~crc >>> 0);
  const a = new Uint8Array(buf);
  return new Blob([a.slice(0, 33), c, a.slice(33)], { type: 'image/png' });
}

if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(entries => {
    for (const en of entries) {
      const id = en.target.id,
        w = Math.round(en.contentRect.width);
      // nur neu zeichnen, wenn die Fläche jetzt anders breit ist als beim letzten Zeichnen (data-w aus chartW)
      if (!w || en.target.dataset.w === String(w)) continue;
      if ((id === 'bchart' || id === 'bchart2') && chartState.b) drawBinom(chartState.b);
      if (id === 'hchart' && chartState.h) drawHist(chartState.h);
      if (id === 'nchart' && chartState.n) drawNorm(chartState.n);
      if (id === 'pchart' && chartState.p) drawPoly(chartState.p);
    }
  });
  ro.observe($('#bchart'));
  ro.observe($('#bchart2'));
  ro.observe($('#hchart'));
  ro.observe($('#nchart'));
  ro.observe($('#pchart'));
}
