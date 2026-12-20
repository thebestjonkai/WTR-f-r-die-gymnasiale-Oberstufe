/*
 * Rechenkontrolle – main.js
 * Verdrahtung und Start: Reiter, Segmentschalter, Eingabe-Ereignisse, erster Durchlauf.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* ---------------- Werkzeuge: Verdrahtung ---------------- */
const tabs = $$('.tab'),
  panels = $$('.panel');
function selectTab(id) {
  if (!document.getElementById(id)) id = 'tab-table';
  tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
  panels.forEach(p => (p.hidden = p.id !== id));
  store.set('tab', id);
}
tabs.forEach(t => t.addEventListener('click', () => selectTab(t.dataset.tab)));

/** Segmentschalter: aria-pressed umschalten und Callback mit data-val aufrufen. */
function segInit(group, cb) {
  const el = $('.seg[data-group="' + group + '"]');
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('button', el).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    cb(b.dataset.val);
  });
}
segInit('eqmode', v => {
  ['poly', 'lgs', 'num'].forEach(k => ($('#eq-' + k).hidden = k !== v));
});
/* Kurvendiskussion mit Winkelfunktionen: Beschriftung der x-Achse */
segInit('punit', v => {
  polyUnit = v;
  calcPoly();
});
segInit('lgsn', v => {
  lgsN = +v;
  resizeLgs();
  buildLgs();
  calcLgs();
});
segInit('lgsm', v => {
  lgsM = +v;
  resizeLgs();
  buildLgs();
  calcLgs();
});

$('#tab-table').addEventListener('input', debounce(calcTable, 220));
$('#pfields').addEventListener('input', e => {
  const m = e.target.id.match(/^pc(\d)$/);
  if (m) polyVals[+m[1]] = e.target.value;
  debouncedPoly();
});
const debouncedPoly = debounce(calcPoly, 220);
/* Parameter im Funktionsterm: Feld und Schieberegler gekoppelt (getippte Werte dürfen über −10 … 10 hinaus) */
/* Ziehen: Graph einmal je Bild neu (drawPolyFast), die volle Rechnung erst, wenn der Regler kurz ruht */
let polyFrame = 0;
const debouncedPolySettle = debounce(calcPoly, 300);
$('#pparams').addEventListener('input', e => {
  const t = e.target,
    n = t.dataset.p;
  if (!n) return;
  const lab = t.closest('label'),
    txt = lab.querySelector('input:not(.slide)'),
    sl = lab.querySelector('.slide');
  if (t === sl) {
    txt.value = sl.value;
    polyParams.set(n, sl.value);
    polyFrame =
      polyFrame ||
      requestAnimationFrame(() => {
        polyFrame = 0;
        drawPolyFast();
      });
    debouncedPolySettle();
    return;
  }
  polyParams.set(n, txt.value);
  try {
    sl.value = evalNum(txt.value, n);
  } catch (err) {}
  debouncedPoly();
});
$('#lgrid').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.i !== undefined) lgsCells[+t.dataset.i][+t.dataset.j] = t.value;
  debouncedLgs();
});
const debouncedLgs = debounce(calcLgs, 220);
$('#eq-num').addEventListener('input', debounce(calcNum, 300));
$('#vgrid').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.v) vecVals[t.dataset.v][+t.dataset.j] = t.value;
  debouncedVec();
});
const debouncedVec = debounce(calcVec, 220);
segInit('dist', v => {
  $('#dist-binom').hidden = v !== 'binom';
  $('#dist-norm').hidden = v !== 'norm';
  $('#dist-hist').hidden = v !== 'hist';
});
$('#dist-hist').addEventListener('input', debounce(calcHist, 250));
$('#hopts').addEventListener('change', calcHist); // μ und σ-Umgebungen ein-/ausblenden
/* Histogramm-Reiter: Schieberegler und Felder n, p, k gekoppelt */
const histSlide = [
  ['hn', 'hn-r'],
  ['hp', 'hp-r'],
  ['hk', 'hk-r']
];
const syncHistSliders = () => {
  $('#hk-r').classList.toggle('unset', !$('#hk').value.trim()); // k leer: Regler abgeschwächt
  for (const [f, r] of histSlide) {
    try {
      const v = evalNum($('#' + f).value, f, true);
      if (v !== null && isFinite(v)) $('#' + r).value = v;
    } catch (e) {
      /* ungültige Eingabe: Regler bleibt stehen, die Fehlermeldung kommt von calcHist */
    }
  }
  try {
    const n = evalNum($('#hn').value, 'n');
    if (Number.isInteger(n) && n > 0) $('#hk-r').max = n;
  } catch (e) {
    /* wie oben */
  }
};
for (const [f, r] of histSlide) {
  $('#' + r).addEventListener('input', e => {
    e.stopPropagation(); // beim Schieben sofort zeichnen, nicht erst nach der Verzögerung
    $('#' + f).value = $('#' + r).value;
    if (f === 'hn') $('#hk-r').max = $('#hn-r').value;
    if (f === 'hk') $('#hk-r').classList.remove('unset');
    calcHist();
  });
  $('#' + f).addEventListener('input', syncHistSliders);
}
syncHistSliders();
/* Achsen automatisch oder fest: beim Abschalten die aktuellen Grenzen vorausfüllen */
const axisToggle = (chk, rng, fill) => {
  $(rng).hidden = $(chk).checked; // auch nach Wiederherstellen durch den Browser
  $(chk).addEventListener('change', () => {
    if (!$(chk).checked && chartState.hView) fill(chartState.hView);
    $(rng).hidden = $(chk).checked;
    calcHist();
  });
};
axisToggle('#hxauto', '#hxrng', v => {
  $('#hxa').value = v.a;
  $('#hxb').value = v.b;
});
/* „alle k (0 bis n)“: Felder von/bis zeigen 0 und n und sind gesperrt */
const syncXAll = () => {
  $('#hxa').disabled = $('#hxb').disabled = $('#hxall').checked;
};
syncXAll();
$('#hxall').addEventListener('change', () => {
  syncXAll();
  calcHist();
});
axisToggle('#hyauto', '#hyrng', v => {
  $('#hym').value = Number(v.yMax.toPrecision(3));
});
/* Kurvendiskussion: gewählte Graphen (f bis f''', Stammfunktion F) neu zeichnen */
// Achsennamen: beim Tippen neu zeichnen
$('#pshow').addEventListener('input', e => {
  if (e.target.classList.contains('axname')) drawPoly(chartState.p);
});
$('#pshow').addEventListener('change', e => {
  if (e.target.id === 'plegend' && !e.target.checked) chartState.legOff = true; // Legende bewusst abgewählt
  drawPoly(chartState.p);
});
$('#dist-binom').addEventListener('input', debounce(calcBinom, 250));
$('#dist-norm').addEventListener('input', debounce(calcNorm, 250));
$('#btest').addEventListener('change', calcBinom);
/* Fehler 2. Art: Eingabe p₁ nur bei gesetztem Haken zeigen (auch wenn der Browser den Haken wiederherstellt) */
const syncBeta = () => ($('#bbeta-in').hidden = !$('#bbeta').checked);
syncBeta();
segInit('bview', v => {
  binomView = v;
  drawBinom(chartState.b);
});
$('#bbeta').addEventListener('change', () => {
  syncBeta();
  calcBinom();
});
$('#tab-stat').addEventListener('input', debounce(calcStat, 250));
$('#smode').addEventListener('change', calcStat);

function recalcTools() {
  calcTable();
  calcPoly();
  calcLgs();
  calcNum();
  calcVec();
  calcBinom();
  calcHist();
  calcNorm();
  calcStat();
}

/* ---------------- Start ---------------- */
if (MATH_OK) {
  segInit('angle', v => {
    state.angle = v;
    store.set('angle', v);
    calcVec();
    calcTable();
    calcNum();
  });
  $$('.seg[data-group="angle"] button').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.val === state.angle))
  );
  $$('[data-tex]').forEach(el => {
    el.innerHTML = tex(el.dataset.tex);
  });
  buildPolyFields();
  buildLgs();
  buildVec();
  selectTab(store.get('tab', 'tab-table'));
  recalcTools();
}
