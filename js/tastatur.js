/*
 * Rechenkontrolle – tastatur.js
 * Bildschirmtastatur nach Art des GeoGebra-Rechners für alle Term-Felder (Attribut data-kb).
 * Reiter 123 | f(x) | ABC, rechts fest: Löschen, Pfeile, Eingabe.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Taste: [Beschriftung, Text vor dem Cursor, Text nach dem Cursor, Klasse]; markierter Text landet dazwischen */
// prettier-ignore
const KB_PAGES = {
  '123': [
    ['x', 'x'], ['x²', '^2'], ['xⁿ', '^'], ['√', '√(', ')'],
    ['7', '7', '', 'n'], ['8', '8', '', 'n'], ['9', '9', '', 'n'], ['÷', '/', '', 'op'],
    ['(', '('], [')', ')'], ['π', 'π'], ['e', 'e'],
    ['4', '4', '', 'n'], ['5', '5', '', 'n'], ['6', '6', '', 'n'], ['×', '*', '', 'op'],
    ['=', '='], [',', ', '], ['eˣ', 'e^(', ')'], ['ln', 'ln(', ')'],
    ['1', '1', '', 'n'], ['2', '2', '', 'n'], ['3', '3', '', 'n'], ['−', '-', '', 'op'],
    ['ⁿ√', 'ˣ√(', ', )'], ['x⁻¹', '^(-1)'], ['log', 'log(', ')'], ['|x|', 'abs(', ')'],
    ['0', '0', '', 'n'], ['.', '.', '', 'n'], ['n!', '!'], ['+', '+', '', 'op']
  ],
  'f(x)': [
    ['sin', 'sin(', ')'], ['cos', 'cos(', ')'], ['tan', 'tan(', ')'], ['d/dx', 'd/dx(', ', x)'],
    ['sin⁻¹', 'sin⁻¹(', ')'], ['cos⁻¹', 'cos⁻¹(', ')'], ['tan⁻¹', 'tan⁻¹(', ')'], ['∫', '∫(', ', , )'],
    ['ln', 'ln(', ')'], ['log', 'log(', ')'], ['logₐ', 'log(', ', )'], ['Σ', 'Σ(', ', k, , )'],
    ['eˣ', 'e^(', ')'], ['10ˣ', '10^(', ')'], ['nCr', 'nCr(', ', )'], ['|x|', 'abs(', ')']
  ],
  ABC: [...'qwertzuiopasdfghjklyxcvbnm'].map(c => [c, c])
};
const kb = document.createElement('div');
kb.className = 'kb';
kb.hidden = true;
kb.setAttribute('role', 'group');
kb.setAttribute('aria-label', 'Bildschirmtastatur');
let kbInput = null,
  kbPage = '123';
function kbBuild() {
  const keys = KB_PAGES[kbPage]
    .map(
      ([l, a, b = '', c = ''], i) =>
        '<button type="button" class="' + c + '" data-k="' + i + '">' + esc(l) + '</button>'
    )
    .join('');
  kb.innerHTML =
    '<div class="kb-head">' +
    Object.keys(KB_PAGES)
      .map(
        p =>
          '<button type="button" data-p="' + p + '" aria-pressed="' + (p === kbPage) + '">' + p + '</button>'
      )
      .join('') +
    '<button type="button" class="kb-close" data-a="close" aria-label="Tastatur schließen">▾</button></div>' +
    '<div class="kb-body"><div class="kb-keys kb-' +
    (kbPage === 'ABC' ? 'abc' : kbPage === '123' ? 'num' : 'fn') +
    '">' +
    keys +
    '</div><div class="kb-ctl">' +
    '<button type="button" data-a="back" aria-label="Löschen">⌫</button>' +
    '<button type="button" data-a="left" aria-label="Cursor nach links">←</button>' +
    '<button type="button" data-a="right" aria-label="Cursor nach rechts">→</button>' +
    '<button type="button" data-a="enter" class="kb-enter" aria-label="Fertig">↵</button></div></div>';
}
function kbShow(inp) {
  kbInput = inp;
  kb.hidden = false;
  document.body.style.paddingBottom = kb.offsetHeight + 'px';
  const over = inp.getBoundingClientRect().bottom + 12 - (innerHeight - kb.offsetHeight);
  if (over > 0) scrollBy(0, over);
}
function kbHide() {
  kb.hidden = true;
  kbInput = null;
  document.body.style.paddingBottom = '';
}
function kbEdit(pre, post = '', wrap = true) {
  const t = kbInput,
    a = t.selectionStart,
    b = t.selectionEnd,
    mid = wrap ? t.value.slice(a, b) : '';
  t.setRangeText(pre + mid + post, a, b, 'end');
  const c = a + pre.length + mid.length;
  t.setSelectionRange(c, c);
  t.dispatchEvent(new Event('input', { bubbles: true }));
}
// Fokus bleibt im Feld: Tastendruck darf ihn nicht wegnehmen
kb.addEventListener('pointerdown', e => e.preventDefault());
kb.addEventListener('mousedown', e => e.preventDefault());
kb.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn || !kbInput) return;
  const t = kbInput,
    a = t.selectionStart,
    b = t.selectionEnd;
  if (btn.dataset.p) {
    kbPage = btn.dataset.p;
    kbBuild();
  } else if (btn.dataset.k) {
    const [, pre, post] = KB_PAGES[kbPage][+btn.dataset.k];
    kbEdit(pre, post);
  } else if (btn.dataset.a === 'back') {
    if (a === b && a > 0) t.setSelectionRange(a - 1, a);
    kbEdit('', '', false);
  } else if (btn.dataset.a === 'left')
    t.setSelectionRange(Math.max(0, a - (a === b)), Math.max(0, a - (a === b)));
  else if (btn.dataset.a === 'right') t.setSelectionRange(b + (a === b), b + (a === b));
  else {
    t.blur();
    kbHide();
  }
});
document.addEventListener('focusin', e => {
  if (e.target.matches && e.target.matches('[data-kb]')) kbShow(e.target);
});
document.addEventListener('focusout', e => {
  if (e.target === kbInput) kbHide();
});
// Auf Touch-Geräten ersetzt die Bildschirmtastatur die des Systems (neue Felder per MutationObserver)
if (matchMedia('(pointer: coarse)').matches) {
  const quiet = () => $$('[data-kb]').forEach(i => (i.inputMode = 'none'));
  quiet();
  new MutationObserver(quiet).observe(document.body, { childList: true, subtree: true });
}
kbBuild();
document.body.appendChild(kb);
