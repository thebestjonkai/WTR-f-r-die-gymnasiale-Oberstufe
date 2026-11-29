/*
 * Rechenkontrolle – 03-werkzeug-hilfen.js
 * Gemeinsame Helfer der Werkzeuge: Zahlen/Terme aus Eingabefeldern auswerten,
 * Fehlermeldungen, Ergebnislisten, Entprellen von Eingaben.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* ---------------- Werkzeuge: Hilfen ---------------- */
/** Wertet ein Eingabefeld als Zahl aus (Terme erlaubt). */
function evalNum(str, label, allowEmpty) {
  const s = String(str).trim();
  if (!s) {
    if (allowEmpty) return null;
    throw new Error(label + ': Wert fehlt');
  }
  let v;
  try {
    v = num(M.evaluate(closeParens(preprocess(s)), copyScope()));
  } catch (e) {
    throw new Error(label + ': ' + germanError(e));
  }
  if (!isFinite(v) && !(allowEmpty === 'inf' && Math.abs(v) === Infinity))
    throw new Error(label + ': kein gültiger Zahlenwert');
  return v;
}
/** Kompiliert einen Funktionsterm in x zu einer JS-Funktion. */
function compileFn(str, label, v = 'x') {
  const s = str.trim();
  if (!s) throw new Error(label + ': Term fehlt');
  let code;
  try {
    code = M.parse(closeParens(preprocess(s))).compile();
  } catch (e) {
    throw new Error(label + ': ' + germanError(e));
  }
  const m = copyScope();
  const f = t => {
    m.set(v, t);
    return num(code.evaluate(m));
  };
  try {
    f(0.123456);
  } catch (e) {
    const g = germanError(e);
    if (/Unbekannt|Syntax|Argument/.test(g)) throw new Error(label + ': ' + g);
  }
  return f;
}
const errBox = e => '<p class="err">' + esc(germanError(e)) + '</p>';
const resList = (items, single) =>
  '<dl class="res' +
  (single ? ' single' : '') +
  '">' +
  items.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') +
  '</dl>';
const T = t => tex(t);
const debounce = (fn, ms) => {
  let id;
  return () => {
    clearTimeout(id);
    id = setTimeout(fn, ms);
  };
};
const subIdx = i =>
  String(i)
    .split('')
    .map(c => '₀₁₂₃₄₅₆₇₈₉'[+c])
    .join('');
