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
segInit('deg', v => {
  polyDeg = +v;
  buildPolyFields();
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
  if (m) polyVals[polyDeg][+m[1]] = e.target.value;
  debouncedPoly();
});
const debouncedPoly = debounce(calcPoly, 220);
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
/* Kurvendiskussion: gewählte Graphen (f bis f''', Stammfunktion F) neu zeichnen */
$('#pshow').addEventListener('change', () => drawPoly(chartState.p));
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
