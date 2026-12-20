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
const trimP = q => {
  let d = q;
  while (d.length > 1 && d[0] === 0) d = d.slice(1);
  return d;
};
/** Graphen-Modell eines Polynoms: Auswertung, Term und markante Punkte von f, f', f'', f''' und F. */
function polyModel(c) {
  const all = [c];
  for (let i = 0; i < 3; i++) all.push(pDeriv(all[i]));
  all.push(pInteg(c));
  return {
    fn: k => x => pEval(all[k], x),
    tex: k => polyTex(all[k]).replace(/ = 0$/, ''),
    curved: k => trimP(all[k]).length >= 3,
    xMarks: [],
    /* Nullstellen, Extrema (Nullstellen der 1. Ableitung) und Wendepunkte (Nullstellen der 2. Ableitung),
       bei f zusätzlich der y-Achsenabschnitt, bei einer waagerechten Geraden ihr Wert */
    keys: k => {
      const g = trimP(all[k]),
        g1 = pDeriv(g),
        g2 = pDeriv(g1),
        pts = [];
      for (const x of [...realRoots(g), ...realRoots(g1), ...realRoots(g2)])
        if (isFinite(x)) pts.push({ x, y: pEval(g, x) });
      if (g.length === 1) pts.push({ x: 0, y: g[0] });
      if (k === 0) pts.push({ x: 0, y: pEval(g, 0) });
      return pts;
    }
  };
}
/* Gesten im Graphen. Maus und Stift: Ziehen verschiebt. Touch: ein Finger scrollt die Seite wie überall,
   zwei Finger verschieben und zoomen den Graphen (wie bei Karten-Apps, immer beide Achsen).
   drawPoly baut die Zeichnung bei jeder Bewegung neu auf; deshalb hängen die Gesten an window und rechnen vom
   Zustand bei Gestenbeginn aus (kdGest.v0, kdGest.starts). */
const kdPtrs = new Map();
let kdGest = null;
/** Neuer Ausgangszustand, z. B. wenn ein Finger dazukommt oder losgelassen wird (sonst springt der Ausschnitt). */
function kdGestBase() {
  kdGest.starts = new Map([...kdPtrs].map(([id, p]) => [id, { ...p }]));
  kdGest.v0 = { ...(chartState.pView || chartState.pCur) };
}
function kdGestDown(e, geo, axisAt) {
  kdPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!kdGest) {
    kdGest = { moved: false, raf: 0 };
    addEventListener('pointermove', kdGestMove);
    addEventListener('pointerup', kdGestUp);
    addEventListener('pointercancel', kdGestUp);
  }
  Object.assign(kdGest, geo);
  const p = [...kdPtrs.values()];
  // Zoom mit zwei Fingern: liegt ihr Mittelpunkt auf einer Achse, wird nur diese Achse gezoomt
  kdGest.axis =
    p.length === 2 ? axisAt({ clientX: (p[0].x + p[1].x) / 2, clientY: (p[0].y + p[1].y) / 2 }) : null;
  kdGestBase();
}
function kdGestMove(e) {
  if (!kdPtrs.has(e.pointerId)) return;
  kdPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!kdGest.raf) kdGest.raf = requestAnimationFrame(kdGestApply);
}
function kdGestApply() {
  const G = kdGest;
  if (!G) return;
  G.raf = 0;
  const { v0, r, g } = G,
    ids = [...kdPtrs.keys()].filter(id => G.starts.has(id)).slice(0, 2);
  if (!ids.length) return;
  const spanX = v0.x1 - v0.x0,
    spanY = v0.y1 - v0.y0,
    // Bildschirmpunkt → Bruchteil der Zeichenfläche bzw. Datenwert beim Gestenbeginn
    fx = cx => (((cx - r.left) * g.W) / r.width - g.ml) / g.pw,
    fy = cy => (((cy - r.top) * g.H) / r.height - g.mt) / g.ph;
  const a0 = G.starts.get(ids[0]),
    a1 = kdPtrs.get(ids[0]);
  if (ids.length === 1) {
    if (!G.moved && Math.hypot(a1.x - a0.x, a1.y - a0.y) < 6) return; // Tippen, nicht Ziehen
    const dx = (fx(a1.x) - fx(a0.x)) * spanX,
      dy = (fy(a1.y) - fy(a0.y)) * spanY;
    chartState.pView = { x0: v0.x0 - dx, x1: v0.x1 - dx, y0: v0.y0 + dy, y1: v0.y1 + dy };
  } else {
    const b0 = G.starts.get(ids[1]),
      b1 = kdPtrs.get(ids[1]),
      c0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 },
      c1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 },
      // Finger auseinander → kleinerer Bereich (hineinzoomen)
      f = Math.hypot(a0.x - b0.x, a0.y - b0.y) / Math.max(1, Math.hypot(a1.x - b1.x, a1.y - b1.y)),
      sX = spanX * (G.axis === 'y' ? 1 : f),
      sY = spanY * (G.axis === 'x' ? 1 : f);
    // der Datenpunkt unter dem Mittelpunkt der Finger bleibt unter ihm
    const dX = v0.x0 + fx(c0.x) * spanX,
      dY = v0.y1 - fy(c0.y) * spanY,
      nx0 = dX - fx(c1.x) * sX,
      ny1 = dY + fy(c1.y) * sY;
    chartState.pView = { x0: nx0, x1: nx0 + sX, y0: ny1 - sY, y1: ny1 };
  }
  if (!G.moved) hideTip($('#pchart'));
  G.moved = true;
  drawPoly(chartState.p);
}
/* Touch mit zwei Fingern über Touch-Events: nur so lässt sich das Scrollen bzw. Seitenzoomen des Browsers gezielt
   für Zwei-Finger-Gesten abschalten (iPad-Safari und Android-Chrome), während ein Finger die Seite scrollt. */
let kdTouchOn = false;
function kdTouchStart(e, geo) {
  if (e.touches.length !== 2) return;
  e.preventDefault();
  kdPtrs.clear();
  for (const t of e.touches) kdPtrs.set('t' + t.identifier, { x: t.clientX, y: t.clientY });
  kdGest = { moved: false, raf: 0, axis: null, ...geo };
  kdGestBase();
  hideTip($('#pchart'));
  if (!kdTouchOn) {
    addEventListener('touchmove', kdTouchMove, { passive: false });
    addEventListener('touchend', kdTouchEnd);
    addEventListener('touchcancel', kdTouchEnd);
    kdTouchOn = true;
  }
}
function kdTouchMove(e) {
  if (!kdGest) return;
  e.preventDefault();
  for (const t of e.touches) {
    const id = 't' + t.identifier;
    if (kdPtrs.has(id)) kdPtrs.set(id, { x: t.clientX, y: t.clientY });
  }
  if (!kdGest.raf) kdGest.raf = requestAnimationFrame(kdGestApply);
}
function kdTouchEnd(e) {
  if (e.touches.length >= 2) return;
  // Geste vorbei, sobald nicht mehr zwei Finger aufliegen
  removeEventListener('touchmove', kdTouchMove);
  removeEventListener('touchend', kdTouchEnd);
  removeEventListener('touchcancel', kdTouchEnd);
  kdTouchOn = false;
  if (kdGest && kdGest.raf) cancelAnimationFrame(kdGest.raf);
  kdGest = null;
  kdPtrs.clear();
}
function kdGestUp(e) {
  if (!kdPtrs.delete(e.pointerId)) return;
  if (kdPtrs.size) return kdGestBase(); // von zwei Fingern auf einen: ohne Sprung weiter verschieben
  removeEventListener('pointermove', kdGestMove);
  removeEventListener('pointerup', kdGestUp);
  removeEventListener('pointercancel', kdGestUp);
  if (kdGest.raf) cancelAnimationFrame(kdGest.raf);
  kdGest = null;
}
/**
 * Teilstriche der x-Achse (x im Bogenmaß) für unit 'rad' (Dezimalzahlen), 'deg' (Grad, z. B. 90°) oder
 * 'pi' (Vielfache von π, z. B. 3π/2). n: gewünschte Anzahl, step/fmt: Schritt und Format für 'rad'.
 */
/* Karopapier: Kästchen immer quadratisch, Kantenlänge 0,5 cm bis 1 cm (96 px = 1 Zoll, so auch im Download) */
const KD_CM = 96 / 2.54,
  KD_U = { rad: 1, deg: Math.PI / 180, pi: Math.PI }; // Wert einer Achseneinheit im Bogenmaß
/** Mögliche Kästchenweiten in der Einheit der Achse; benachbarte Werte höchstens Faktor 2 auseinander. */
function kdSteps(unit) {
  const dec = [];
  for (let e = -6; e <= 8; e++) for (const f of [1, 2, 2.5, 5]) dec.push(f * 10 ** e);
  if (unit === 'deg')
    return [...dec.filter(v => v < 1), 1, 2, 3, 5, 10, 15, 30, 45, 90, 180, 360, 720, 1440, 2880];
  if (unit === 'pi')
    return [
      ...dec.filter(v => v < 1 / 24),
      ...[1 / 24, 1 / 12, 1 / 6, 1 / 4, 1 / 3, 1 / 2],
      ...[1, 10, 100, 1000].flatMap(p => [1, 2, 3, 5].map(f => f * p))
    ];
  return dec;
}
/** Beschriftete Linien: c, 2c oder ein Vielfaches von c aus der Liste, mindestens min Pixel auseinander. */
const kdLabelStep = (list, c, px, need) =>
  [c, 2 * c, ...list.filter(L => L > 2 * c && Math.abs(L / c - Math.round(L / c)) < 1e-6)].find(
    L => L * px >= need(L)
  ) || c;
/** Breite einer Achsenzahl in Pixeln (Schrift wie .chart .tick) */
const kdTextW = (() => {
  const cx = document.createElement('canvas').getContext('2d');
  cx.font = '13px KaTeX_Main, serif';
  return s => cx.measureText(s).width;
})();
/** Linien der x-Achse: alle Kästchengrenzen (Schritt c), beschriftet an den Vielfachen von L (beides in der Einheit). */
function kdTicks(unit, x0, x1, c, L, fmt) {
  const u = KD_U[unit],
    out = [];
  for (let i = Math.ceil(x0 / u / c - 1e-9); i * c <= x1 / u + 1e-9; i++) {
    const v = i * c;
    let label = '';
    if (Math.abs(v) > c / 1e6 && Math.abs(v / L - Math.round(v / L)) < 1e-6) {
      if (unit === 'rad') label = fmt(v);
      else if (unit === 'deg') label = fmt(v) + '°';
      else {
        const q = rat(v, 48, 1e-9);
        label =
          (q.p < 0 ? '−' : '') +
          (Math.abs(q.p) === 1 ? '' : Math.abs(q.p)) +
          'π' +
          (q.q === 1 ? '' : '/' + q.q);
      }
    }
    out.push({ x: v * u, label });
  }
  return out;
}
/**
 * Beschriftung am rechten Ende jedes sichtbaren Graphen (Pixel, text-anchor end). clear = false, wenn sie nicht
 * eindeutig ist: Beschriftungen mussten auseinandergeschoben werden, zwei Kurvenenden liegen dicht beieinander
 * (unter 60 px waagerecht und 30 px senkrecht), oder eine fremde Kurve liegt näher bzw. dichter als 12 px daneben. Dann zeichnet drawPoly stattdessen eine Legende
 * neben das Koordinatensystem.
 */
function endLabels(ks, vals, xs, X, Y, y0, y1, top) {
  const px = vals.map(v => v.flatMap((y, i) => (y >= y0 && y <= y1 ? [{ x: X(xs[i]), y: Y(y) }] : [])));
  const labs = [];
  ks.forEach((k, j) => {
    const p = px[j][px[j].length - 1];
    if (p) labs.push({ k, j, x: p.x, y: Math.max(top + 14, p.y - 6) });
  });
  labs.sort((p, q) => p.y - q.y);
  let clear = true;
  for (let i = 1; i < labs.length; i++)
    if (Math.abs(labs[i].x - labs[i - 1].x) < 40 && labs[i].y - labs[i - 1].y < 15) {
      labs[i].y = labs[i - 1].y + 15;
      clear = false;
    }
  const dist = (bx, pts) =>
    Math.min(
      Infinity,
      ...pts.map(o => Math.hypot(Math.max(bx.l - o.x, 0, o.x - bx.r), Math.max(bx.t - o.y, 0, o.y - bx.b)))
    );
  const boxes = labs.map(l => {
    const w = 9 + 6 * (P_SHORT[l.k].length - 1);
    return { l: l.x - 4 - w, r: l.x - 4, t: l.y - 12, b: l.y + 3 };
  });
  labs.forEach((l, n) => {
    const bx = boxes[n],
      own = dist(bx, px[l.j]),
      other = Math.min(Infinity, ...px.map((p, j) => (j === l.j ? Infinity : dist(bx, p))));
    if (other < 12 || other < own + 6) clear = false;
    // zwei Kurvenenden dicht beieinander: welche Beschriftung gehört zu welcher Kurve?
    for (const q of labs.slice(n + 1))
      if (Math.abs(q.x - l.x) < 60 && Math.abs(q.y - l.y) < 30) clear = false;
  });
  return { labs, clear };
}
/** Gewählte Graphen von f, f', f'', f''' und F mit Fadenkreuz; Ausschnitt aus den markanten Punkten aller gewählten.
 *  md: Polynom (Koeffizienten) oder Modell aus polyModel / fnModel. */
function drawPoly(md) {
  const el = $('#pchart');
  chartState.p = md;
  if (!md) {
    el.innerHTML = '';
    $('#pleg').innerHTML = '';
    chartState.pFull = null;
    $('#pwrap').classList.remove('full');
    document.body.classList.remove('pfull');
    return;
  }
  if (Array.isArray(md)) md = polyModel(md);
  // ohne Haken „farbig“: alle Graphen schwarz, unterschieden durch die Linienart (style.css, .bw)
  const bw = !$('#pcolor').checked;
  el.classList.toggle('bw', bw);
  $('#pleg').classList.toggle('bw', bw);
  const wanted = polyShown(),
    ks = wanted.filter(k => md.fn(k));
  const noF =
    wanted.includes(4) && !md.fn(4)
      ? '<p class="chart-note">Die Stammfunktion F wird nur für Polynome gezeichnet.</p>'
      : '';
  if (!ks.length) {
    el.innerHTML = noF || '<p class="chart-note">Keine Funktion ausgewählt.</p>';
    $('#pleg').innerHTML = '';
    return;
  }
  const fs = ks.map(k => md.fn(k));
  /* Markante Punkte ALLER gewählten Graphen bestimmen x- und y-Bereich, damit sie alle im Diagramm zu sehen
     sind; was dazwischen und außerhalb steil wird, schneidet der Rand ab. */
  // eigener Ausschnitt nach Zoomen/Verschieben/Schieberegler (chartState.pView), sonst automatisch
  const view = chartState.pView;
  const keyPts = view ? [] : ks.flatMap(k => md.keys(k));
  const curved = ks.some(k => md.curved(k));
  // x-Bereich: alle markanten Stellen (bei freien Funktionen auch Definitionslücken) plus Rand
  const pts = [...keyPts.map(p => p.x), ...md.xMarks];
  let x0, x1, y0, y1;
  if (view) [x0, x1] = [view.x0, view.x1];
  else if (pts.length) {
    x0 = Math.min(...pts);
    x1 = Math.max(...pts);
    const pad = Math.max(1, (x1 - x0) * 0.25);
    x0 -= pad;
    x1 += pad;
  } else {
    x0 = -5;
    x1 = 5;
  }
  if (!view && x1 - x0 < 4) {
    const mid = (x0 + x1) / 2;
    x0 = mid - 2;
    x1 = mid + 2;
  }
  if (!view && md.win) {
    x0 = Math.max(x0, md.win[0]);
    x1 = Math.min(x1, md.win[1]);
  }
  const N = 400;
  let xs, vals;
  const sample = () => {
    xs = Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N);
    vals = fs.map(f => xs.map(x => f(x)));
    /* Ränder eines eigenen Definitionsbereichs genau treffen, damit der Graph bis an sie heran reicht;
       am offenen Rand gilt der Wert knapp innerhalb von D */
    if (md.D)
      for (const [p, dir] of [
        [md.D.lo, 1],
        [md.D.hi, -1]
      ])
        if (p > x0 && p < x1) {
          const i = Math.round(((p - x0) / (x1 - x0)) * N),
            q = p + dir * 1e-9 * Math.max(1, Math.abs(p));
          xs[i] = p;
          vals.forEach((v, j) => (v[i] = isFinite(fs[j](p)) ? fs[j](p) : fs[j](q)));
        }
  };
  sample();
  /* y-Bereich: Werte an allen markanten Punkten; nur bei lauter Geraden der Verlauf im ganzen x-Bereich.
     Freie Funktionen zusätzlich mit den Werten am Rand des Ausschnitts (sonst wäre z. B. e^x nur ein Strich),
     aber höchstens um die doppelte Spanne der markanten Punkte darüber hinaus, damit diese erkennbar bleiben. */
  if (view) [y0, y1] = [view.y0, view.y1];
  else {
    let ys = (curved ? keyPts.filter(p => p.x >= x0 && p.x <= x1).map(p => p.y) : vals.flat()).filter(
      isFinite
    );
    if (curved && md.win) {
      const k0 = Math.min(0, ...ys),
        k1 = Math.max(0, ...ys),
        S = 2 * Math.max(k1 - k0, 1);
      const ends = vals.flatMap(v => [v[0], v[N]]).filter(isFinite);
      ys = [...ys, ...ends.map(y => Math.max(k0 - S, Math.min(k1 + S, y)))];
    }
    y0 = Math.min(0, ...ys);
    y1 = Math.max(0, ...ys);
    if (y1 - y0 < 1e-9) {
      y0 -= 1;
      y1 += 1;
    }
    const yp = (y1 - y0) * (curved ? 0.15 : 0.06);
    y0 -= yp;
    y1 += yp;
  }
  /* Vollbild (chartState.pFull: 'sq' | 'land' | 'port'): festes Seitenverhältnis, so groß wie das Fenster erlaubt;
     pFullPad = Höhe von Werkzeugleiste und Download-Zeile, nach dem Zeichnen gemessen */
  const full = chartState.pFull,
    ratio = { sq: 1, land: 4 / 3, port: 3 / 4 }[full];
  let W = chartW(el),
    H = Math.round(Math.min(420, Math.max(280, W * 0.55)));
  const wrap = $('#pwrap');
  wrap.classList.toggle('full', !!full);
  if (full) {
    W = chartW(el); // im Vollbild verfügbare Breite
    const ah = innerHeight - (chartState.pFullPad || 240);
    W = Math.round(Math.max(240, Math.min(W, ah * ratio)));
    H = Math.round(W / ratio);
  }
  document.body.classList.toggle('pfull', !!full);
  const m = { l: 50, r: 14, t: 12, b: 34 },
    LEG_W = 70;
  /* Automatischer Ausschnitt: beide Achsen gleich skaliert (1 Einheit = gleich viele Pixel). Die Achse mit dem
     größeren Maßstab wird um ihre Mitte aufgeweitet; true, wenn sich der x-Bereich geändert hat. */
  const fit = () => {
    const kx = (W - m.l - m.r) / (x1 - x0),
      ky = (H - m.t - m.b) / (y1 - y0);
    if (kx > ky * 1.0001) {
      const c = (x0 + x1) / 2,
        h = (W - m.l - m.r) / ky / 2;
      [x0, x1] = [c - h, c + h];
      return true;
    }
    if (ky > kx * 1.0001) {
      const c = (y0 + y1) / 2,
        h = (H - m.t - m.b) / kx / 2;
      [y0, y1] = [c - h, c + h];
    }
    return false;
  };
  if (!view && fit()) sample();
  const Y = y => m.t + ((y1 - y) / (y1 - y0)) * (H - m.t - m.b);
  // Beschriftung am Kurvenende, wenn sie eindeutig ist; sonst Legende rechts neben dem Koordinatensystem
  const pw0 = W - m.l - m.r,
    lab = endLabels(ks, vals, xs, x => m.l + ((x - x0) / (x1 - x0)) * pw0, Y, y0, y1, m.t);
  /* Haken „Legende“: von Hand an/aus. Ist die Beschriftung nicht eindeutig, geht er von selbst an, außer er wurde
     in dieser Lage abgewählt (chartState.legOff, gilt bis die Beschriftung wieder eindeutig ist) */
  const legBox = $('#plegend');
  if (lab.clear) chartState.legOff = false;
  else if (!chartState.legOff) legBox.checked = true;
  const showLeg = legBox.checked;
  if (showLeg) {
    m.r += LEG_W;
    if (!view) fit(); // schmalere Zeichenfläche: nur der y-Bereich wächst, die Kurven bleiben
  }
  const pw = W - m.l - m.r,
    ph = H - m.t - m.b;
  /* Quadratische Kästchen: x-Kästchen (xC) und y-Kästchen (yC) aus ihren Listen, beide gleich viele Pixel (cs)
     breit; dafür wird der y-Bereich um seine Mitte gestreckt. Gewählt wird das Paar, das ihn am wenigsten ändert,
     beim automatischen Ausschnitt nur größer (sonst fielen markante Punkte heraus). */
  const unit = md.unit || 'rad',
    xList = kdSteps(unit),
    yList = kdSteps('rad'),
    pxu = (pw / (x1 - x0)) * KD_U[unit],
    ky = ph / (y1 - y0);
  let cand = xList.filter(c => c * pxu >= KD_CM / 2 - 1e-6 && c * pxu <= KD_CM + 1e-6);
  if (!cand.length) cand = [xList.find(c => c * pxu >= KD_CM / 2) || xList[xList.length - 1]];
  const near = w => yList.reduce((a, b) => (Math.abs(Math.log(b / w)) < Math.abs(Math.log(a / w)) ? b : a)),
    [xC, yC, cs] = cand
      .map(c => {
        const w = (c * pxu) / ky,
          yc = view ? near(w) : yList.find(v => v >= w * (1 - 1e-9)) || yList[yList.length - 1];
        return [c, yc, c * pxu];
      })
      .reduce((a, b) =>
        Math.abs(Math.log(b[2] / b[1] / ky)) < Math.abs(Math.log(a[2] / a[1] / ky)) ? b : a
      );
  {
    const c = (y0 + y1) / 2,
      h = (ph * yC) / cs / 2;
    [y0, y1] = [c - h, c + h];
  }
  if (view) chartState.pView = { x0, x1, y0, y1 }; // Gesten rechnen vom tatsächlich gezeigten Ausschnitt aus
  chartState.pCur = { x0, x1, y0, y1 }; // zum Festhalten, wenn ein Schieberegler gezogen wird
  const X = x => m.l + ((x - x0) / (x1 - x0)) * pw;
  const fmt = v =>
    String(Number(v.toPrecision(10)))
      .replace('.', ',')
      .replace('-', '−');
  /* So viele Zahlen wie möglich: x-Zahlen brauchen ihre Breite plus 12 px Luft, y-Zahlen (untereinander) 17 px.
     Gleich skalierte Achsen: auf beiden dieselben beschrifteten Werte (der x-Abstand braucht mehr Platz) */
  const xL = kdLabelStep(
      xList,
      xC,
      cs / xC,
      L => 12 + Math.max(0, ...kdTicks(unit, x0, x1, L, L, fmt).map(t => kdTextW(t.label)))
    ),
    yL = unit === 'rad' && xC === yC ? xL : kdLabelStep(yList, yC, cs / yC, () => 17);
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
  // Haken „Karos“: Gitterlinien; ohne sie nur kurze Striche an den beschrifteten Stellen der Achsen
  const karo = $('#pgrid').checked;
  let sc = ''; // Skala (Achsen, Striche, Zahlen): wird nach den Graphen gezeichnet, liegt also obenauf
  // x-Achse bei Winkelfunktionen wahlweise in Grad oder Vielfachen von π beschriftet (md.unit)
  for (const t of kdTicks(unit, x0, x1, xC, xL, fmt)) {
    if (karo)
      g +=
        '<line class="grid" x1="' +
        X(t.x) +
        '" x2="' +
        X(t.x) +
        '" y1="' +
        m.t +
        '" y2="' +
        (m.t + ph) +
        '"/>';
    else if (t.label)
      sc +=
        '<line class="axis0" x1="' +
        X(t.x) +
        '" x2="' +
        X(t.x) +
        '" y1="' +
        (xAxisY - 4) +
        '" y2="' +
        (xAxisY + 4) +
        '"/>';
    if (t.label)
      sc +=
        '<text class="tick" x="' +
        X(t.x) +
        '" y="' +
        Math.min(m.t + ph + 16, xAxisY + 16) +
        '" text-anchor="middle">' +
        t.label +
        '</text>';
  }
  for (let i = Math.ceil(y0 / yC - 1e-9); i * yC <= y1 + 1e-9; i++) {
    const v = i * yC;
    const onL = Math.abs(v) > yC / 1e6 && Math.abs(v / yL - Math.round(v / yL)) < 1e-6;
    if (karo)
      g +=
        '<line class="grid" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>';
    else if (onL)
      sc +=
        '<line class="axis0" x1="' +
        (yAxisX - 4) +
        '" x2="' +
        (yAxisX + 4) +
        '" y1="' +
        Y(v) +
        '" y2="' +
        Y(v) +
        '"/>';
    if (onL)
      sc +=
        '<text class="tick" x="' +
        Math.max(m.l - 6, yAxisX - 6) +
        '" y="' +
        (Y(v) + 4) +
        '" text-anchor="end">' +
        fmt(v) +
        '</text>';
  }
  sc +=
    '<line class="axis0" x1="' + m.l + '" x2="' + (m.l + pw) + '" y1="' + xAxisY + '" y2="' + xAxisY + '"/>';
  sc +=
    '<line class="axis0" x1="' + yAxisX + '" x2="' + yAxisX + '" y1="' + m.t + '" y2="' + (m.t + ph) + '"/>';
  // Achsennamen (Felder #pxname, #pyname): x rechts über der x-Achse, y oben rechts neben der y-Achse
  sc +=
    '<text class="tick axn" x="' +
    (m.l + pw - 2) +
    '" y="' +
    (xAxisY - 6) +
    '" text-anchor="end">' +
    esc($('#pxname').value) +
    '</text>' +
    '<text class="tick axn" x="' +
    (yAxisX + 6) +
    '" y="' +
    (m.t + 12) +
    '">' +
    esc($('#pyname').value) +
    '</text>';
  g += '<g clip-path="url(#pclip)">';
  // f zuletzt zeichnen, damit der Graph von f obenauf liegt
  for (let j = fs.length - 1; j >= 0; j--) if (ks[j] !== 0) g += fnPath(ks[j], vals[j]);
  const j0 = ks.indexOf(0);
  if (j0 >= 0) g += fnPath(0, vals[j0]);
  // Ränder des eigenen Definitionsbereichs auf f: ausgefüllt = gehört zu D, hohl = gehört nicht dazu
  if (md.D && j0 >= 0)
    for (const [p, closed] of [
      [md.D.lo, md.D.cl],
      [md.D.hi, md.D.cr]
    ]) {
      const y = md.raw(p);
      if (p >= x0 && p <= x1 && isFinite(y) && y >= y0 && y <= y1)
        g +=
          '<circle class="dend' +
          (closed ? '' : ' open') +
          '" cx="' +
          X(p).toFixed(1) +
          '" cy="' +
          Y(y).toFixed(1) +
          '" r="4"/>';
    }
  g += '</g>';
  g += sc;
  /* Beschriftung am rechten Ende jedes Graphen, damit die Zuordnung nicht nur an der Farbe hängt;
     ist sie nicht eindeutig, eine Legende wie bei GeoGebra rechts daneben (landet so auch im Download) */
  if (showLeg)
    ks.forEach((k, n) => {
      const lx = m.l + pw + 12,
        ly = m.t + 12 + 22 * n;
      g +=
        '<line class="fn fn' +
        k +
        '" x1="' +
        lx +
        '" x2="' +
        (lx + 22) +
        '" y1="' +
        ly +
        '" y2="' +
        ly +
        '"/>';
      g += '<text class="leglab" x="' + (lx + 28) + '" y="' + (ly + 5) + '">' + P_SHORT[k] + '(x)</text>';
    });
  for (const l of showLeg ? [] : lab.labs)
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
  /** Pfad mit Lücken: neu ansetzen, wo f nicht definiert ist oder über den Ausschnitt springt (Polstelle). */
  function fnPath(k, v) {
    let d = '',
      pen = false;
    v.forEach((y, i) => {
      if (!isFinite(y)) return (pen = false);
      const p = v[i - 1];
      if (pen && ((p > y1 && y < y0) || (p < y0 && y > y1))) pen = false;
      const py = Math.max(m.t - ph, Math.min(m.t + 2 * ph, Y(y)));
      d += (pen ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + py.toFixed(1);
      pen = true;
    });
    return '<path class="fn fn' + k + '" d="' + d + '"/>';
  }
  // Legende nur neu setzen, wenn sich ihr Inhalt ändert: beim Verschieben und Zoomen bleibt sie gleich
  const legKey = ks.map(k => k + ':' + md.tex(k)).join('|'),
    legNew = legKey !== chartState.legKey;
  const leg = !legNew
    ? ''
    : ks
        .map(
          k =>
            '<span><svg class="lnsw" width="28" height="10" aria-hidden="true"><line class="fn fn' +
            k +
            '" x1="1" y1="5" x2="27" y2="5"/></svg>' +
            tex(md.tex(k) === null ? P_NAMES[k] : P_NAMES[k] + ' = ' + md.tex(k)) +
            '</span>'
        )
        .join('');
  el.innerHTML =
    '<div class="ptools" role="group" aria-label="Ausschnitt">' +
    '<button type="button" data-z="in" aria-label="Hineinzoomen">+</button>' +
    '<button type="button" data-z="out" aria-label="Herauszoomen">−</button>' +
    '<button type="button" data-z="origin">Ursprung zentrieren</button>' +
    '<button type="button" data-z="auto"' +
    (view ? '' : ' disabled') +
    '>Automatisch</button>' +
    '<button type="button" data-z="full">' +
    (full ? 'Vollbild beenden' : 'Vollbild') +
    '</button>' +
    (full
      ? '<div class="seg" role="group" aria-label="Seitenverhältnis">' +
        [
          ['sq', 'quadratisch'],
          ['land', 'quer (4 : 3)'],
          ['port', 'hochkant (3 : 4)']
        ]
          .map(
            ([v, t]) =>
              '<button type="button" data-asp="' +
              v +
              '" aria-pressed="' +
              (v === full) +
              '">' +
              t +
              '</button>'
          )
          .join('') +
        '</div>'
      : '') +
    '<span class="note">' +
    (matchMedia('(pointer: coarse)').matches
      ? 'Zwei Finger: verschieben und zoomen, Tippen: Werte'
      : 'Mausrad: zoomen (auf einer Achse nur diese), Ziehen: verschieben') +
    '</span></div>' +
    noF +
    '<svg viewBox="0 0 ' +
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
  // Funktionsgleichungen über den Schiebereglern, nicht im Diagramm (das Bild enthält nur die Graphen)
  if (legNew || !$('#pleg').firstChild) {
    $('#pleg').innerHTML = '<div class="legend fnleg">' + leg + '</div>';
    chartState.legKey = legKey;
  }
  chartDownloads(
    el,
    () => polyFileName(ks),
    () => {
      const u = { rad: 1, deg: Math.PI / 180, pi: Math.PI }[unit],
        head = { rad: 'x', deg: 'x (Grad)', pi: 'x (Vielfache von π)' }[unit];
      return [[head, ...ks.map(k => P_NAMES[k])], ...xs.map((x, i) => [x / u, ...vals.map(v => v[i])])];
    }
  );
  const svg = el.querySelector('svg:not(.katex svg)');
  if (full) {
    // Platz für Haken, Legende, Regler und Knöpfe messen; hängt nur von der Breite ab, ein zweiter Durchlauf genügt
    const top = wrap.getBoundingClientRect().top - wrap.scrollTop,
      pad = Math.ceil(
        el.querySelector('.dl').getBoundingClientRect().bottom - top - svg.getBoundingClientRect().height + 24
      );
    if (Math.abs(pad - (chartState.pFullPad || 240)) > 2) {
      chartState.pFullPad = pad;
      return drawPoly(chartState.p);
    }
  }
  const hit = el.querySelector('.hit'),
    xh = el.querySelector('.xh'),
    dots = ks.map(k => el.querySelector('.fd' + k));
  /* Ausschnitt ändern: Knöpfe, Mausrad (um den Mauszeiger), Ziehen mit Maus oder Stift */
  const setView = v => {
    chartState.pView = v;
    drawPoly(chartState.p);
  };
  // fx, fy: Faktor je Achse (1 = Achse bleibt), um den Punkt (cx | cy)
  const zoomAt = (fx, fy, cx, cy) =>
    setView({
      x0: cx + (x0 - cx) * fx,
      x1: cx + (x1 - cx) * fx,
      y0: cy + (y0 - cy) * fy,
      y1: cy + (y1 - cy) * fy
    });
  /* Mauszeiger auf einer Achse (Linie oder ihre Zahlen): 'x' bzw. 'y', dann zoomt das Mausrad nur diese Achse */
  const axisAt = e => {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width,
      py = ((e.clientY - r.top) * H) / r.height,
      onX = py >= xAxisY - 8 && py <= xAxisY + 20 && px >= m.l && px <= m.l + pw,
      onY = px >= yAxisX - 40 && px <= yAxisX + 8 && py >= m.t && py <= m.t + ph;
    return onX === onY ? null : onX ? 'x' : 'y';
  };
  const toData = e => {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width,
      py = ((e.clientY - r.top) * H) / r.height;
    return { x: x0 + ((px - m.l) / pw) * (x1 - x0), y: y1 - ((py - m.t) / ph) * (y1 - y0) };
  };
  el.querySelector('.ptools').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const z = b.dataset.z,
      w = (x1 - x0) / 2,
      h = (y1 - y0) / 2;
    const f = z === 'in' ? 1 / 1.5 : 1.5;
    if (z === 'in' || z === 'out') zoomAt(f, f, x0 + w, y0 + h);
    if (z === 'origin') setView({ x0: -w, x1: w, y0: -h, y1: h });
    if (z === 'auto') setView(null);
    if (z === 'full' || b.dataset.asp) {
      chartState.pFull = z === 'full' ? (full ? null : 'land') : b.dataset.asp;
      drawPoly(chartState.p);
    }
  });
  svg.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const p = toData(e),
        f = e.deltaY < 0 ? 1 / 1.2 : 1.2,
        ax = axisAt(e);
      if (!ax) return zoomAt(f, f, p.x, p.y);
      // eine Achse: ihr Kästchen zählt eine Stufe mehr oder weniger (1, 2, 2,5, 5 …), die Kästchen bleiben quadratisch
      const list = ax === 'x' ? xList : yList,
        cur = ax === 'x' ? xC : yC,
        nb = list[list.indexOf(cur) + (e.deltaY < 0 ? -1 : 1)];
      if (nb) zoomAt(ax === 'x' ? nb / cur : 1, ax === 'y' ? nb / cur : 1, p.x, p.y);
    },
    { passive: false }
  );
  // Ziehen (Maus, Stift, ein Finger) verschiebt, zwei Finger zoomen; Tippen zeigt die Werte an der Stelle
  const geo = () => ({ r: svg.getBoundingClientRect(), g: { W, H, pw, ph, ml: m.l, mt: m.t } });
  svg.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button) return; // Touch: siehe touchstart und Tippen unten
    e.preventDefault();
    kdGestDown(e, geo(), axisAt);
  });
  svg.addEventListener('touchstart', e => kdTouchStart(e, geo()), { passive: false });
  svg.addEventListener('gesturestart', e => e.preventDefault()); // iPad: kein Seitenzoom über dem Graphen
  // Tippen (Finger hebt ab, ohne dass gescrollt wurde – sonst bricht der Browser mit pointercancel ab)
  hit.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch' && e.isPrimary && !kdGest) tipAt(e);
  });
  // Zeiger zeigt, wenn das Mausrad nur eine Achse zoomt
  svg.addEventListener('pointermove', e => {
    const ax = axisAt(e);
    svg.style.cursor = ax === 'x' ? 'ew-resize' : ax === 'y' ? 'ns-resize' : '';
    hit.style.cursor = svg.style.cursor;
  });
  hit.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') tipAt(e); // Touch: Werte beim Tippen, beim Ziehen stören sie
  });
  /** Fadenkreuz und Werte aller Graphen an der Stelle unter dem Zeiger. */
  function tipAt(e) {
    const r = svg.getBoundingClientRect(),
      px = ((e.clientX - r.left) * W) / r.width;
    // Stelle auf 3 gültige Ziffern in der gewählten Einheit runden
    const u = { rad: 1, deg: Math.PI / 180, pi: Math.PI }[unit],
      xu = Number(((x0 + ((px - m.l) / pw) * (x1 - x0)) / u).toPrecision(3)),
      x = xu * u,
      xT = dT(xu) + { rad: '', deg: '^{\\circ}', pi: '\\pi' }[unit];
    xh.setAttribute('x1', X(x));
    xh.setAttribute('x2', X(x));
    xh.setAttribute('visibility', 'visible');
    const ys = fs.map(f => f(x));
    ys.forEach((y, j) => {
      const vis = y >= y0 && y <= y1;
      dots[j].setAttribute('cx', X(x));
      dots[j].setAttribute('cy', Y(y));
      dots[j].setAttribute('visibility', vis ? 'visible' : 'hidden');
    });
    const txt =
      tex('x = ' + xT) +
      ys
        .map(
          (y, j) =>
            '<span class="note"><i class="ln ln' +
            ks[j] +
            '"></i>' +
            tex(
              P_NAMES[ks[j]].replace('(x)', '') +
                '(' +
                xT +
                ')' +
                (isFinite(y) ? ' \\approx ' + dT(Number(y.toPrecision(6))) : '\\text{ nicht definiert}')
            ) +
            '</span>'
        )
        .join('');
    // Einblendung über dem Zeiger, waagerecht an der gerundeten Stelle (Lage relativ zu el, svg kann eingerückt sein)
    const er = el.getBoundingClientRect();
    showTip(
      el,
      r.left - er.left - el.clientLeft + (X(x) * r.width) / W,
      e.clientY - er.top - el.clientTop - 14,
      txt
    );
  }
  hit.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch') return; // nach dem Tippen stehen lassen
    xh.setAttribute('visibility', 'hidden');
    dots.forEach(d => d.setAttribute('visibility', 'hidden'));
    hideTip(el);
  });
}

/**
 * Dateiname der Downloads aus den gezeichneten Graphen, z. B. „F(x); f(x)=x³−2x²; f´(x)“.
 * Ist f nicht gezeichnet, steht f(x)=… in eckigen Klammern. Zeichen, die Windows im Namen verbietet,
 * werden durch ähnlich aussehende ersetzt. Der Term steht so wie eingegeben (mit Parametern, ohne „f(x) =“).
 */
function polyFileName(ks) {
  const src = polyVals[0].replace(/^\s*[a-zA-Z]\s*(?:\\m?left)?\(\s*x\s*(?:\\m?right)?\)\s*=/, '');
  let term = src;
  if (HAS_MF) {
    const box = document.createElement('div');
    box.innerHTML = tex(src);
    term = plainText(box);
  }
  term = term.replace(/\s+/g, '');
  if (term.length > 120) term = term.slice(0, 119) + '…';
  const fx = 'f(x)=' + term;
  const name = P_ORDER.filter(k => k === 0 || ks.includes(k))
    .map(k =>
      k === 0 ? (ks.includes(0) ? fx : '[' + fx + ']') : ['', 'f´(x)', 'f´´(x)', 'f´´´(x)', 'F(x)'][k]
    )
    .join('; ');
  const SAFE = { '/': '∕', '\\': '∖', ':': '꞉', '*': '·', '?': '', '"': '″', '<': '‹', '>': '›', '|': '∣' };
  return name.replace(/[\/\\:*?"<>|]/g, c => SAFE[c]);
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

/* ---------------- Freie Funktionen (z. B. e^x, ln(x), sin(x)/x, 1/(x-1)) ----------------
   Ableitungen symbolisch mit math.js, alles andere numerisch im Bereich a ≤ x ≤ b.
   Winkelfunktionen hier immer im Bogenmaß, unabhängig vom Winkelmodus des Rechners. */
const KD_FN = { Dsin: 'sin', Dcos: 'cos', Dtan: 'tan', Dasin: 'asin', Dacos: 'acos', Datan: 'atan' };
/** Ersetzt die Rechner-Funktionen (Winkelmodus, Lg, root) durch math.js-Funktionen, die ableitbar sind. */
function kdStd(node) {
  return node.transform(n => {
    if (!M.isFunctionNode(n)) return n;
    const a = n.args.map(kdStd),
      name = n.fn.name;
    if (KD_FN[name]) return new M.FunctionNode(KD_FN[name], a);
    if (name === 'Lg') return new M.FunctionNode(a.length === 1 ? 'log10' : 'log', a);
    if (name === 'root') return new M.FunctionNode('nthRoot', [a[1], a[0]]);
    return new M.FunctionNode(n.fn, a);
  });
}
const hasX = n => n.filter(m => M.isSymbolNode(m) && m.name === 'x').length > 0;
const KD_SAFE = new Set(['sin', 'cos', 'atan', 'exp', 'abs', 'sinh', 'cosh', 'tanh', 'sign', 'cbrt']);
/** Teilterme, deren Nullstellen Definitionslücken sind (Nenner, Basis negativer Potenzen, tan → cos …). */
function kdGaps(node, extra) {
  const out = [];
  node.traverse(n => {
    if (M.isOperatorNode(n) && n.op === '/' && hasX(n.args[1])) out.push(n.args[1]);
    if (M.isOperatorNode(n) && n.op === '^' && hasX(n.args[0]) && !hasX(n.args[1])) {
      try {
        if (num(n.args[1].evaluate(copyScope(extra))) < 0) out.push(n.args[0]);
      } catch (e) {}
    }
    if (M.isFunctionNode(n) && hasX(n)) {
      const nm = n.fn.name;
      if (nm === 'tan' || nm === 'sec') out.push(new M.FunctionNode('cos', n.args));
      if (nm === 'cot' || nm === 'csc') out.push(new M.FunctionNode('sin', n.args));
    }
  });
  return out;
}
/** Ist D sicher ganz ℝ? Nur bei Termen ohne x im Nenner, ohne Logarithmus, Wurzel, gebrochene Exponenten … */
function kdAllReal(node, extra) {
  return !node.filter(n => {
    if (M.isOperatorNode(n) && n.op === '/') return hasX(n.args[1]);
    if (M.isOperatorNode(n) && n.op === '^') {
      if (!hasX(n.args[0])) return false;
      if (hasX(n.args[1])) return true;
      try {
        const e = num(n.args[1].evaluate(copyScope(extra)));
        return !(Number.isInteger(e) && e >= 0);
      } catch (e) {
        return true;
      }
    }
    return M.isFunctionNode(n) && hasX(n) && !KD_SAFE.has(n.fn.name);
  }).length;
}
/** Funktion aus math.js-Knoten; liefert NaN statt Fehler, wenn f an der Stelle nicht definiert ist
 *  (±Infinity bleibt für Grenzwerte erhalten und gilt sonst wie NaN als nicht definiert). */
function kdCompile(node, extra) {
  const code = node.compile(),
    m = copyScope(extra);
  return x => {
    m.set('x', x);
    try {
      return num(code.evaluate(m));
    } catch (e) {
      return NaN;
    }
  };
}
/** Rundet eine numerisch gefundene Stelle auf einen „glatten“ Wert (Bruch, π-Vielfaches), wenn g dort nicht schlechter ist. */
function kdSnap(g, r) {
  const s = Math.max(1, Math.abs(r)),
    e0 = Math.abs(g(r)),
    q = rat(r, 999, 1e-7 * s),
    qp = rat(r / Math.PI, 99, 1e-7 * s);
  for (const c of [q && q.p / q.q, qp && (qp.p * Math.PI) / qp.q, Number(r.toPrecision(9))])
    if (c !== null && Math.abs(c - r) <= 1e-6 * s && Math.abs(g(c)) <= e0 + 1e-12) return c;
  return r;
}
/** Grenzwert für x → p (p = ±Infinity oder p von der Seite side = ±1): { v }, { inf: ±1 }, { osc, big } oder null. */
function kdLimit(f, p, side) {
  const s = Math.max(1, Math.abs(p));
  const xs = [1, 2, 3, 4, 5, 6, 7, 8].map(k =>
    p === Infinity ? 10 ** k : p === -Infinity ? -(10 ** k) : p + side * s * 10 ** -k
  );
  const vs = xs.map(f);
  if (vs.slice(-3).some(Number.isNaN)) return null;
  const n = vs.length,
    last = vs[n - 1];
  if (Math.abs(last) === Infinity) return { inf: Math.sign(last) };
  const sc = Math.max(1, Math.abs(last)),
    d1 = Math.abs(last - vs[n - 2]),
    d2 = Math.abs(vs[n - 2] - vs[n - 3]);
  if (d1 <= 1e-5 * sc && d2 <= 1e-3 * sc && d1 <= d2) {
    // glatter Wert (0, Bruch, π-Vielfaches), wenn er zur Konvergenz passt
    const tol = Math.max(10 * d1, 1e-12 * sc),
      q = rat(last, 99, tol),
      qp = rat(last / Math.PI, 12, tol);
    for (const c of [0, Math.round(last), qp && (qp.p * Math.PI) / qp.q, q && q.p / q.q])
      if (c !== null && Math.abs(c - last) <= tol) return { v: c };
    return { v: last };
  }
  const v = vs.filter(isFinite);
  const inc = v.every((y, i) => !i || y > v[i - 1]),
    dec = v.every((y, i) => !i || y < v[i - 1]);
  if ((inc && last > 0) || (dec && last < 0)) return { inf: inc ? 1 : -1 };
  return { osc: true, big: Math.max(...v.map(Math.abs)) > 1e6 };
}
/** Definitionsbereich: Stücke {l, r, cl, cr} (Grenzen ±Infinity, cl/cr = Grenze gehört dazu), Lücken, Hinweis. */
function kdDomain(f, node, a, b, extra) {
  if (!polyD && kdAllReal(node, extra))
    return { all: true, runs: [{ l: -Infinity, r: Infinity, cl: false, cr: false }], pts: [] };
  const N = 2000,
    xs = Array.from({ length: N + 1 }, (_, i) => a + ((b - a) * i) / N),
    // nur NaN ist „nicht definiert“; ±∞ ist Überlauf (e^(1/x)) oder ein Pol, Pole kommen aus kdGaps
    def = x => !Number.isNaN(f(x)),
    ok = xs.map(def);
  // Grenze zwischen definiert (lo) und nicht definiert (hi) per Bisektion
  const edge = (lo, hi) => {
    for (let k = 0; k < 80; k++) {
      const mid = (lo + hi) / 2;
      if (mid === lo || mid === hi) break;
      if (def(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  let runs = [];
  for (let i = 0; i <= N; i++) {
    if (!ok[i]) continue;
    let j = i;
    while (j < N && ok[j + 1]) j++;
    runs.push({
      l: i ? edge(xs[i], xs[i - 1]) : a,
      r: j < N ? edge(xs[j], xs[j + 1]) : b,
      cutL: !i,
      cutR: j === N
    });
    i = j;
  }
  const pts = [];
  // einzelne nicht definierte Rasterpunkte (z. B. genau x = 1 bei 1/(x-1)) sind Lücken, keine Grenzen
  for (let i = runs.length - 1; i > 0; i--) {
    const L = runs[i - 1],
      R = runs[i];
    if (R.l - L.r < 1e-9 * Math.max(1, Math.abs(R.l))) {
      const p = (L.r + R.l) / 2,
        q = rat(p, 999, 1e-9 * Math.max(1, Math.abs(p)));
      pts.push(q ? q.p / q.q : p);
      runs.splice(i - 1, 2, { l: L.l, r: R.r, cutL: L.cutL, cutR: R.cutR });
    }
  }
  // Nullstellen der Nenner usw. im Inneren der Stücke
  for (const g of kdGaps(node, extra)) {
    const gf = kdCompile(g, extra);
    for (const r of findRoots(gf, a, b)) {
      const p = kdSnap(gf, r);
      if (
        runs.some(u => p > u.l && p < u.r) &&
        !pts.some(q => Math.abs(q - p) < 1e-7 * Math.max(1, Math.abs(p)))
      )
        pts.push(p);
    }
  }
  pts.sort((p, q) => p - q);
  // Ränder des Bereichs: weiter außen noch definiert? Dann bis ±∞
  const far = (x0, dir) => [1, 10, 100, 1e3, 1e4, 1e6].every(t => def(x0 + dir * t));
  let cut = false;
  // Grenze auf glatten Wert (Bruch, π-Vielfaches) runden; sonst bleibt sie, wie die Bisektion sie liefert
  const smooth = x => {
    const s = 1e-9 * Math.max(1, Math.abs(x)),
      q = rat(x, 999, s),
      qp = rat(x / Math.PI, 99, s);
    return q ? q.p / q.q : qp ? (qp.p * Math.PI) / qp.q : null;
  };
  // Grenze gehört dazu: bei glattem Wert, wenn f dort definiert ist; sonst, wenn f dort beschränkt bleibt
  const closed = (p, side) => {
    if (smooth(p) !== null) return isFinite(f(p));
    const lm = kdLimit(f, p, side);
    return !!(lm && 'v' in lm);
  };
  for (const u of runs) {
    const snapL = smooth(u.l) ?? u.l,
      snapR = smooth(u.r) ?? u.r;
    if (u.cutL && far(a, -1)) [u.l, u.cl] = [-Infinity, false];
    else if (u.cutL) [u.cl, cut] = [true, true];
    else [u.l, u.cl] = [snapL, closed(snapL, 1)];
    if (u.cutR && far(b, 1)) [u.r, u.cr] = [Infinity, false];
    else if (u.cutR) [u.cr, cut] = [true, true];
    else [u.r, u.cr] = [snapR, closed(snapR, -1)];
  }
  return { all: false, runs, pts, cut };
}
/* Exakte Form gemerkt (exactTex sucht bei „unschönen“ Zahlen lange nach a + b√n);
   full = false: nur Bruch, Wurzel, π-Vielfaches – für y-Werte und Grenzen reicht das */
const kdExMemo = new Map();
function kdEx(v, full) {
  const key = v + (full ? 'f' : '');
  if (!kdExMemo.has(key)) {
    if (kdExMemo.size > 2000) kdExMemo.clear();
    const cheap = rat(v, 9999, 1e-12) || rat(v * v, 9999, 1e-11) || rat(v / Math.PI, 100, 1e-12);
    kdExMemo.set(key, cheap || full ? exactTex(v) : null);
  }
  return kdExMemo.get(key);
}
const kdNum = (v, full) => {
  const w = Math.abs(v) < 1e-12 ? 0 : v;
  return kdEx(w, full) || decFmt(w).tex;
};
function kdInterval(l, r, cl, cr, fx = kdNum) {
  return (
    (l === -Infinity ? '\\left]-\\infty' : (cl ? '\\left[' : '\\left]') + fx(l)) +
    ';\\, ' +
    (r === Infinity ? '\\infty\\right[' : fx(r) + (cr ? '\\right]' : '\\right['))
  );
}
/** D bzw. W als LaTeX: ℝ, ℝ \ {…} oder Vereinigung von Intervallen (mit herausgenommenen Punkten).
 *  fx: Zahlformat (für D im Gradmaß z. B. 90°). */
function kdSetTex(runs, pts, fx = kdNum) {
  const kdSet = ps => '\\left\\{' + ps.map(v => fx(v)).join(';\\, ') + '\\right\\}';
  if (runs.length === 1 && runs[0].l === -Infinity && runs[0].r === Infinity)
    return '\\mathbb{R}' + (pts.length ? ' \\setminus ' + kdSet(pts) : '');
  if (
    runs.length === 2 &&
    runs[0].l === -Infinity &&
    runs[1].r === Infinity &&
    runs[0].r === runs[1].l &&
    !runs[0].cr &&
    !runs[1].cl
  )
    return '\\mathbb{R} \\setminus ' + kdSet([runs[0].r, ...pts]);
  return runs
    .map(u => {
      if (u.l === u.r) return kdSet([u.l]);
      const inner = pts.filter(p => p > u.l && p < u.r);
      return kdInterval(u.l, u.r, u.cl, u.cr, fx) + (inner.length ? ' \\setminus ' + kdSet(inner) : '');
    })
    .join(' \\cup ');
}

// Einzelbuchstaben (Parameter) kursiv: math.js setzt z. B. b sonst als Einheit (Bit) aufrecht
const KD_TEXOPT = {
  ...TEXOPT,
  handler: n =>
    // Leerzeichen davor wie bei math.js, sonst entsteht z. B. \cdotx
    M.isSymbolNode(n) && /^[a-zA-Z](_\w+)?$/.test(n.name)
      ? ' ' + n.name.replace(/_(\w+)/, '_{$1}')
      : undefined
};
/* Term und Ableitungen hängen nur vom Term ab, nicht von den Parameterwerten: für den letzten Term gemerkt,
   damit der Graph beim Ziehen eines Schiebereglers flüssig folgt */
const kdTermCache = { str: null };
function kdTerm(str) {
  const c = kdTermCache;
  if (c.str === str) return c;
  const node = kdStd(M.parse(closeParens(preprocess(str))));
  if (!hasX(node)) throw new Error('Der Term enthält kein x');
  const nodes = [node],
    texs = [];
  c.der = k => {
    while (nodes.length <= k) {
      try {
        nodes.push(M.derivative(nodes[nodes.length - 1], 'x'));
      } catch (e) {
        throw new Error('Ableitung nicht bestimmbar: ' + germanError(e));
      }
    }
    return nodes[k];
  };
  // sehr lange Ableitungsterme (math.js vereinfacht nur wenig) nicht in die Legende;
  // \dfrac: Brüche in der Legende sonst zu klein zum Lesen
  c.tex = k => {
    if (texs[k] === undefined) {
      const t = c
        .der(k)
        .toTex(KD_TEXOPT)
        .replace(/\\frac/g, '\\dfrac');
      texs[k] = k && t.length > 160 ? null : t;
    }
    return texs[k];
  };
  c.node = node;
  c.trig =
    node.filter(n => M.isFunctionNode(n) && /^(sin|cos|tan|sec|csc|cot)$/.test(n.fn.name) && hasX(n)).length >
    0;
  c.str = str; // erst am Ende: bei einem Fehler oben bleibt der Speicher ungültig
  return c;
}
/** Liegt x im selbst festgelegten Definitionsbereich polyD? (ohne polyD: immer) */
const kdInU = x =>
  !polyD ||
  ((x > polyD.lo || (polyD.cl && x === polyD.lo)) && (x < polyD.hi || (polyD.cr && x === polyD.hi)));
/** Funktion auf polyD beschränken: außerhalb „nicht definiert“ (NaN). So passen sich D, Nullstellen, Extrema,
 *  Wertebereich, Ränder, Symmetrie und Graph von selbst an. */
const kdRestrict = g => (polyD ? x => (kdInU(x) ? g(x) : NaN) : g);
/** Nur der Graph einer freien Funktion (f bis f'''), ohne Analyse – für das Ziehen eines Schiebereglers. */
function fnGraph(str, extra) {
  const t = kdTerm(str),
    raw = [0, 1, 2, 3].map(k => kdCompile(t.der(k), extra)),
    evs = raw.map(kdRestrict);
  return {
    D: polyD,
    raw: raw[0],
    fn: k => evs[k] || null,
    tex: t.tex,
    curved: () => true,
    xMarks: [],
    keys: () => [],
    unit: t.trig ? polyUnit : 'rad'
  };
}
/** Modell einer frei eingegebenen Funktion für drawPoly und kdFree. */
function fnModel(str, a, b, extra) {
  compileFn(str, 'f(x)', 'x', extra); // gleiche Fehlermeldungen wie überall (unbekannte Namen, Syntax)
  const t = kdTerm(str),
    node = t.node,
    der = t.der,
    evs = [];
  // f bis f''' symbolisch; 4. und 5. Ableitung (nur für den Ausschnitt von f''') per Differenzenquotient,
  // symbolisch wären sie oft riesig und langsam
  const ev = k => {
    if (evs[k]) return evs[k];
    if (k < 4) return (evs[k] = kdRestrict(kdCompile(der(k), extra)));
    const g = ev(k - 1);
    return (evs[k] = x => {
      const h = (k === 4 ? 1e-4 : 1e-3) * Math.max(1, Math.abs(x));
      return (g(x + h) - g(x - h)) / (2 * h);
    });
  };
  const f = ev(0);
  const dom = kdDomain(f, node, a, b, extra),
    D = polyD,
    raw = kdCompile(der(0), extra);
  // eigener Definitionsbereich: Grenzen genau übernehmen; zum Rand gehört x nur, wenn f dort definiert ist
  if (D) {
    const near = (p, q) => Math.abs(p - q) < 1e-7 * Math.max(1, Math.abs(q));
    for (const u of dom.runs) {
      if (isFinite(D.lo) && near(u.l, D.lo)) [u.l, u.cl, u.cutL] = [D.lo, D.cl && isFinite(raw(D.lo)), false];
      if (isFinite(D.hi) && near(u.r, D.hi)) [u.r, u.cr, u.cutR] = [D.hi, D.cr && isFinite(raw(D.hi)), false];
    }
    dom.cut = dom.runs.some(u => (u.cutL && isFinite(u.l)) || (u.cutR && isFinite(u.r)));
    dom.all = false;
  }
  if (!dom.runs.length)
    throw new Error(
      'f ist im Bereich von ' + decFmt(a).plain + ' bis ' + decFmt(b).plain + ' nirgends definiert'
    );
  const inD = x => isFinite(f(x)) && !dom.pts.some(p => Math.abs(p - x) < 1e-9 * Math.max(1, Math.abs(p)));
  // Nullstellen der k-ten Ableitung in [a; b], nur wo f definiert ist
  const rc = [];
  // überall ≈ 0 (z. B. f'' einer Geraden oder Rundungsrauschen): keine einzelnen Nullstellen
  const zc = [];
  const zero = k =>
    zc[k] ??
    (zc[k] =
      (k > 3 && zero(k - 1)) ||
      Array.from({ length: 41 }, (_, i) => ev(k)(a + ((b - a) * (i + 0.5)) / 41)).every(
        v => !(Math.abs(v) > 1e-9)
      ));
  const roots = k =>
    rc[k] ||
    (rc[k] = zero(k)
      ? []
      : findRoots(ev(k), a, b)
          .map(r => kdSnap(ev(k), r))
          .filter(inD));
  const xMarks = [...dom.pts];
  for (const u of dom.runs) for (const x of [u.l, u.r]) if (isFinite(x) && x > a && x < b) xMarks.push(x);
  if (D) for (const x of [D.lo, D.hi]) if (isFinite(x)) xMarks.push(x); // Ränder von D sichtbar
  der(3); // f''' für die Legende vorab, damit Fehler beim Ableiten sofort auffallen
  return {
    D,
    raw,
    fn: k => (k < 4 ? ev(k) : null),
    tex: t.tex,
    unit: t.trig ? polyUnit : 'rad',
    curved: () => true,
    xMarks,
    // eigener Definitionsbereich: etwas Rand um D, damit die Randpunkte nicht am Bildrand kleben
    win: D ? [a - 0.05 * (b - a), b + 0.05 * (b - a)] : [a, b],
    keys: k => {
      const pts = [0, 1, 2].flatMap(j => roots(k + j)).map(x => ({ x, y: ev(k)(x) }));
      if (k === 0 && inD(0)) pts.push({ x: 0, y: f(0) });
      // dicht an Lücken und Rändern von D sind die (numerischen) höheren Ableitungen unzuverlässig
      const near = x => xMarks.some(q => Math.abs(x - q) < 1e-2 * Math.max(1, Math.abs(q)));
      const ends = k === 0 && D ? [D.lo, D.hi].filter(isFinite).map(x => ({ x, y: raw(x) })) : [];
      // Randpunkte von f auf einem eigenen D gehören immer in den Ausschnitt
      return [...pts.filter(p => !near(p.x)), ...ends].filter(p => isFinite(p.y));
    },
    f,
    ev,
    roots,
    dom,
    inD,
    a,
    b
  };
}

/** Kurvendiskussion einer frei eingegebenen Funktion (numerisch im Bereich a ≤ x ≤ b). */
function kdFree(md) {
  const { f, ev, roots, dom, inD, a, b } = md;
  const yT = y => kdNum(Math.abs(y) < 1e-11 ? 0 : y);
  // Suche nach a + b√n kostet je Zahl einige ms: nur für die ersten Stellen
  let budget = 12;
  // Gradmaß gewählt (nur bei Winkelfunktionen): alle x-Werte in Grad, z. B. N(180°|0)
  const deg = md.unit === 'deg',
    toDeg = x => (x * 180) / Math.PI,
    xFmt = x => (deg ? kdNum(toDeg(x)) + '^{\\circ}' : kdNum(x)),
    xDec = x => {
      const d = decFmt(Math.abs(x) < 1e-12 ? 0 : deg ? Number(toDeg(x).toPrecision(10)) : x);
      return deg ? { tex: d.tex + '^{\\circ}', plain: d.plain + '°' } : d;
    };
  const xTex = x => (deg ? xFmt(x) : kdNum(x, budget-- > 0));
  const pt = (name, x, y) => {
    const xt = xTex(x),
      yt = yT(y);
    let h = tex(name + '\\left(' + xt + '\\;\\middle|\\;{' + yt + '}\\right)', true);
    const xd = xDec(x),
      yd = decFmt(Math.abs(y) < 1e-11 ? 0 : y);
    if (xt !== xd.tex || yt !== yd.tex)
      h += ' <span class="approx">≈ (' + esc(xd.plain) + ' | ' + esc(yd.plain) + ')</span>';
    return h;
  };
  const MAX = 30;
  const tooMany = n =>
    n > MAX ? '<p class="lede tight">Weitere Stellen ausgeblendet. Bereich verkleinern.</p>' : '';
  const sgn = (g, x, h) => [Math.sign(g(x - h)), Math.sign(g(x + h))];
  const hOf = x => 1e-5 * Math.max(1, Math.abs(x));
  const tiny = v => Math.abs(v) < 1e-8;
  // Suchbereich wird im Bogenmaß eingegeben; im Gradmaß auf Zehntelgrad gerundet angezeigt
  const rFmt = x => (deg ? decFmt(Math.round(toDeg(x) * 10) / 10).tex + '^{\\circ}' : TX(x));
  const range = 'im Bereich ' + tex(rFmt(a) + ' \\le x \\le ' + rFmt(b));
  let html =
    '<p class="lede tight">Nullstellen, Extrema und Wendepunkte werden numerisch ' +
    range +
    ' gesucht; Winkelfunktionen im Bogenmaß' +
    (deg ? ', x-Werte umgerechnet ins Gradmaß' : '') +
    '.</p>';

  // Definitionsbereich
  html +=
    '<h3 class="sub">Definitionsbereich</h3><div class="kd-line">' +
    tex('D = ' + kdSetTex(dom.runs, dom.pts, xFmt), true) +
    (md.D
      ? '<span class="note">selbst festgelegt (nur, wo f definiert ist)</span>'
      : dom.all
        ? ''
        : '<span class="note">numerisch ermittelt ' + range + '</span>') +
    '</div>';

  // Extrema (für den Wertebereich schon hier)
  const ext = [];
  for (const x of roots(1)) {
    const h = hOf(x),
      [l, r] = sgn(ev(1), x, h),
      f2 = ev(2)(x);
    const kind = l > 0 && r < 0 ? 'H' : l < 0 && r > 0 ? 'T' : 'S';
    ext.push({ x, y: f(x), kind, f2 });
  }

  // Wertebereich: je zusammenhängendem Stück von D Infimum/Supremum aus Extrema, Randwerten und Grenzwerten
  const cuts = [];
  for (const u of dom.runs) {
    const ps = dom.pts.filter(p => p > u.l && p < u.r),
      bs = [u.l, ...ps, u.r];
    for (let i = 0; i + 1 < bs.length; i++)
      cuts.push({ l: bs[i], r: bs[i + 1], cl: i === 0 && u.cl, cr: i + 2 === bs.length && u.cr });
  }
  const lims = {};
  const lim = (p, side) => lims[p + '|' + side] || (lims[p + '|' + side] = kdLimit(f, p, side));
  const ranges = [];
  let wSure = true;
  for (const c of cuts) {
    const cand = [];
    const edge = (p, closed, side) => {
      if (closed && isFinite(p)) return cand.push({ v: f(p), att: true });
      const L = lim(p, side);
      if (!L) return (wSure = false);
      if ('v' in L) cand.push({ v: L.v, att: false });
      else if (L.inf) cand.push({ v: L.inf * Infinity, att: false });
      else if (L.big) cand.push({ v: -Infinity, att: false }, { v: Infinity, att: false });
    };
    edge(c.l, c.cl, 1);
    edge(c.r, c.cr, -1);
    for (const e of ext) if (e.x > c.l && e.x < c.r) cand.push({ v: e.y, att: true });
    // Stichproben im Bereich als Sicherung (z. B. Knick bei |x|)
    const lo = Math.max(c.l, a),
      hi = Math.min(c.r, b);
    for (let i = 1; i < 200; i++) {
      const y = f(lo + ((hi - lo) * i) / 200);
      if (isFinite(y)) cand.push({ v: y, att: true });
    }
    if (!cand.length) continue;
    // kleinster bzw. größter Kandidat; erreicht, wenn f diesen Wert an einer Stelle annimmt
    const ext2 = better => {
      let best = null;
      for (const q of cand) if (!best || better(q.v, best.v)) best = q;
      const tol = 1e-9 * Math.max(1, Math.abs(best.v));
      return { v: best.v, att: isFinite(best.v) && cand.some(q => q.att && Math.abs(q.v - best.v) <= tol) };
    };
    const mn = ext2((p, q) => p < q),
      mx = ext2((p, q) => p > q);
    ranges.push({ l: mn.v, r: mx.v, cl: mn.att, cr: mx.att });
  }
  ranges.sort((p, q) => p.l - q.l || q.cl - p.cl);
  const W = [];
  for (const r of ranges) {
    const t = W[W.length - 1];
    if (t && (r.l < t.r || (r.l === t.r && (r.cl || t.cr)))) {
      if (r.r > t.r || (r.r === t.r && r.cr)) [t.r, t.cr] = [r.r, r.cr];
    } else W.push({ ...r });
  }
  html +=
    '<h3 class="sub">Wertebereich</h3><div class="kd-line">' +
    (W.length ? tex('W = ' + kdSetTex(W, []), true) : 'nicht bestimmbar') +
    '<span class="note">numerisch aus Extrema, Randwerten und Grenzwerten' +
    (wSure ? '' : '; ein Grenzwert war nicht bestimmbar') +
    '</span></div>';

  // Verhalten im Unendlichen und an den Rändern von D
  const limTex = L =>
    !L
      ? '\\text{nicht bestimmbar}'
      : 'v' in L
        ? kdNum(L.v)
        : L.inf
          ? (L.inf > 0 ? '' : '-') + '\\infty'
          : null;
  const sp = '<span class="sp10"></span>';
  html += '<h3 class="sub">Verhalten im Unendlichen</h3>';
  const last = dom.runs[dom.runs.length - 1],
    first = dom.runs[0];
  for (const [p, run, lab] of [
    [Infinity, last.r === Infinity, '\\infty'],
    [-Infinity, first.l === -Infinity, '-\\infty']
  ]) {
    if (!run) {
      html +=
        '<div class="kd-line">für ' +
        tex('x \\rightarrow ' + lab) +
        ':' +
        sp +
        (dom.cut ? 'außerhalb des untersuchten Bereichs' : 'nicht möglich, f ist dort nicht definiert') +
        '</div>';
      continue;
    }
    const L = lim(p, 0),
      t = limTex(L);
    html +=
      '<div class="kd-line">für ' +
      tex('x \\rightarrow ' + lab) +
      ':' +
      sp +
      (t === null ? 'kein Grenzwert, ' + tex('f(x)') + ' schwankt' : tex('f(x) \\rightarrow ' + t)) +
      (L && 'v' in L
        ? '<span class="note">waagerechte Asymptote ' + tex('y = ' + kdNum(L.v)) + '</span>'
        : '') +
      '</div>';
  }
  // Definitionslücken und offene Ränder
  const gaps = [];
  for (const u of dom.runs) {
    if (isFinite(u.l) && !u.cl) gaps.push([u.l, [1]]);
    if (isFinite(u.r) && !u.cr) gaps.push([u.r, [-1]]);
  }
  for (const p of dom.pts) gaps.push([p, [-1, 1]]);
  const merged = new Map();
  for (const [p, sides] of gaps) merged.set(p, [...(merged.get(p) || []), ...sides]);
  if (merged.size) {
    html +=
      '<h3 class="sub">Verhalten an den Definitionslücken' + (md.D ? ' und Rändern von D' : '') + '</h3>';
    for (const [p, sides] of [...merged].sort((q, r) => q[0] - r[0])) {
      const Ls = sides.sort().map(s => [s, lim(p, s)]);
      for (const [s, L] of Ls) {
        const t = limTex(L);
        html +=
          '<div class="kd-line">für ' +
          tex('x \\rightarrow ' + xFmt(p) + ',\\ x ' + (s > 0 ? '>' : '<') + ' ' + xFmt(p)) +
          ':' +
          sp +
          (t === null ? 'kein Grenzwert' : tex('f(x) \\rightarrow ' + t)) +
          '</div>';
      }
      const infs = Ls.filter(([, L]) => L && L.inf).length;
      const vals = Ls.filter(([, L]) => L && 'v' in L).map(([, L]) => L.v);
      if (infs)
        html +=
          '<div class="kd-line"><span class="note">senkrechte Asymptote ' +
          tex('x = ' + xFmt(p)) +
          (infs === 2 && sides.length === 2 ? ' (Polstelle)' : '') +
          '</span></div>';
      else if (
        sides.length === 2 &&
        vals.length === 2 &&
        Math.abs(vals[0] - vals[1]) < 1e-6 * Math.max(1, Math.abs(vals[0]))
      )
        html +=
          '<div class="kd-line"><span class="note">hebbare Definitionslücke, Grenzwert ' +
          tex(kdNum(vals[0])) +
          '</span></div>';
    }
  }

  // Schnittpunkte mit den Achsen
  const ax = [];
  const nul = roots(0);
  if (nul.length)
    nul.slice(0, MAX).forEach((x, i) => ax.push(['Nullstelle', pt('N_{' + (i + 1) + '}', x, 0)]));
  else ax.push(['x-Achse', 'keine Schnittpunkte ' + range]);
  ax.push(['y-Achsenabschnitt', inD(0) ? pt('S_y', 0, f(0)) : 'keiner, ' + tex('0 \\notin D')]);
  html += '<h3 class="sub">Schnittpunkte mit den Achsen</h3>' + resList(ax) + tooMany(nul.length);

  // Lokale Extrema
  const ex = [];
  let nH = 0,
    nT = 0,
    nS = 0;
  for (const e of ext.slice(0, MAX)) {
    const at = "f''(" + xTex(e.x) + ')';
    if (e.kind === 'S') {
      ex.push([
        'Sattelpunkt',
        pt('S_{' + ++nS + '}', e.x, e.y) +
          '<span class="note">' +
          tex("f'") +
          ' ohne Vorzeichenwechsel: kein Extremum</span>'
      ]);
      continue;
    }
    const hoch = e.kind === 'H';
    ex.push([
      hoch ? 'Hochpunkt' : 'Tiefpunkt',
      pt(hoch ? 'H_{' + ++nH + '}' : 'T_{' + ++nT + '}', e.x, e.y) +
        '<span class="note">' +
        (tiny(e.f2)
          ? tex(at + ' = 0') +
            ', aber ' +
            tex("f'") +
            ' wechselt das Vorzeichen von ' +
            (hoch ? '+ nach −' : '− nach +')
          : tex(at + ' \\approx ' + decFmt(Number(e.f2.toPrecision(6))).tex + (hoch ? ' < 0' : ' > 0'))) +
        '</span>'
    ]);
  }
  html +=
    '<h3 class="sub">Lokale Extrema</h3>' +
    (ex.length ? resList(ex) : '<p class="lede tight">keine lokalen Extrema ' + range + '</p>') +
    tooMany(ext.length);

  // Wendepunkte
  const wp = [];
  let nW = 0;
  const wps = roots(2).filter(x => {
    const h = hOf(x),
      l = ev(2)(x - h),
      r = ev(2)(x + h);
    return l * r < 0 && Math.max(Math.abs(l), Math.abs(r)) > 1e-12; // echter Vorzeichenwechsel, kein Rauschen
  });
  for (const x of wps.slice(0, MAX)) {
    const f3 = ev(3)(x),
      sattel = tiny(ev(1)(x));
    wp.push([
      sattel ? 'Wendepunkt (Sattelpunkt)' : 'Wendepunkt',
      pt('W_{' + ++nW + '}', x, f(x)) +
        '<span class="note">' +
        (tiny(f3) || !isFinite(f3)
          ? tex("f''") + ' wechselt das Vorzeichen'
          : tex("f'''(" + xTex(x) + ') \\approx ' + decFmt(Number(f3.toPrecision(6))).tex + ' \\ne 0')) +
        (sattel ? ', zusätzlich ' + tex("f'(x) = 0") : '') +
        '</span>'
    ]);
  }
  html +=
    '<h3 class="sub">Wendepunkte</h3>' +
    (wp.length ? resList(wp) : '<p class="lede tight">keine Wendepunkte ' + range + '</p>') +
    tooMany(wps.length);

  // Symmetrie: Stichproben f(-t) gegen f(t)
  const ts = [0.37, 1.3, 2.9, 4.4, 7.1, 0.81, 11.3];
  let ax0 = true,
    pt0 = true,
    cntA = null,
    cntP = null,
    pairs = 0;
  for (const t of ts) {
    const p = f(t),
      q = f(-t);
    if (isFinite(p) !== isFinite(q)) {
      ax0 = pt0 = false;
      cntA = cntP = cntA || { t, p, q };
      continue;
    }
    if (!isFinite(p)) continue;
    pairs++;
    const tol = 1e-9 * (1 + Math.abs(p));
    if (Math.abs(p - q) > tol && ax0) [ax0, cntA] = [false, { t, p, q }];
    if (Math.abs(p + q) > tol && pt0) [pt0, cntP] = [false, { t, p, q }];
  }
  if (!pairs) ax0 = pt0 = false;
  const why = c =>
    !c
      ? ''
      : !isFinite(c.p) || !isFinite(c.q)
        ? ', denn D ist nicht symmetrisch zu 0'
        : ', z. B. ' +
          tex('f(' + xDec(-c.t).tex + ') \\approx ' + decFmt(Number(c.q.toPrecision(6))).tex) +
          ' und ' +
          tex('f(' + xDec(c.t).tex + ') \\approx ' + decFmt(Number(c.p.toPrecision(6))).tex);
  const sy = [
    [
      'zur y-Achse',
      ax0
        ? '<span class="yes">achsensymmetrisch</span><span class="note">' + tex('f(-x) = f(x)') + '</span>'
        : 'nicht achsensymmetrisch<span class="note">' + tex('f(-x) \\ne f(x)') + why(cntA) + '</span>'
    ],
    [
      'zum Ursprung',
      pt0
        ? '<span class="yes">punktsymmetrisch</span><span class="note">' + tex('f(-x) = -f(x)') + '</span>'
        : 'nicht punktsymmetrisch<span class="note">' + tex('f(-x) \\ne -f(x)') + why(cntP) + '</span>'
    ]
  ];
  html += '<h3 class="sub">Symmetrie</h3>' + resList(sy);
  return html;
}

// Esc beendet das Vollbild des Graphen
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && chartState.pFull) {
    chartState.pFull = null;
    drawPoly(chartState.p);
  }
});
