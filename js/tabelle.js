/*
 * Rechenkontrolle – tabelle.js
 * Reiter „Wertetabelle“: f(x) und g(x) mit Startwert, Schrittweite und Zeilenzahl.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Wertetabelle */
function calcTable() {
  const out = $('#tout');
  try {
    const f = compileFn($('#tf').value, 'f(x)');
    const gs = $('#tg').value.trim();
    const g = gs ? compileFn(gs, 'g(x)') : null;
    const x0 = evalNum($('#tstart').value, 'Start'),
      dx = evalNum($('#tstep').value, 'Schritt');
    const rows = Math.round(evalNum($('#trows').value, 'Zeilen'));
    if (dx === 0) throw new Error('Die Schrittweite darf nicht 0 sein');
    if (!(rows >= 1 && rows <= 500)) throw new Error('Zeilen: zwischen 1 und 500');
    const cell = (fn, x) => {
      try {
        const y = fn(x);
        if (!isFinite(y)) return null;
        const z = Math.abs(y) < 1e-11;
        return { s: decFmt(z ? 0 : y).plain, z };
      } catch (e) {
        return null;
      }
    };
    let html =
      '<div class="tablewrap"><table class="vt"><thead><tr><th>x</th><th>f(x)</th>' +
      (g ? '<th>g(x)</th>' : '') +
      '</tr></thead><tbody>';
    for (let i = 0; i < rows; i++) {
      const x = parseFloat((x0 + i * dx).toPrecision(12));
      const a = cell(f, x),
        b = g ? cell(g, x) : null;
      const td = c => (c ? '<td>' + esc(c.s.replace('-', '−')) + '</td>' : '<td class="na">nicht def.</td>');
      html +=
        '<tr' +
        (a && a.z ? ' class="zero"' : '') +
        '><td>' +
        esc(decFmt(x).plain.replace('-', '−')) +
        '</td>' +
        td(a) +
        (g ? td(b) : '') +
        '</tr>';
    }
    out.innerHTML = html + '</tbody></table></div>';
  } catch (e) {
    out.innerHTML = errBox(e);
  }
}
