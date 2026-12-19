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
/** Kompiliert einen Funktionsterm in x zu einer JS-Funktion (extra: Map mit Parameterwerten). */
function compileFn(str, label, v = 'x', extra) {
  const s = str.trim();
  if (!s) throw new Error(label + ': Term fehlt');
  let code;
  try {
    code = M.parse(closeParens(preprocess(s))).compile();
  } catch (e) {
    throw new Error(label + ': ' + germanError(e));
  }
  const m = copyScope(extra);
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

/* ---------------- Formelfeld (MathLive) ---------------- */
const KD_FNS = {
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  ln: 'ln',
  log: 'log',
  exp: 'exp',
  lg: 'log',
  arcsin: 'sin⁻¹',
  arccos: 'cos⁻¹',
  arctan: 'tan⁻¹',
  sinh: 'sinh',
  cosh: 'cosh',
  tanh: 'tanh'
};
/**
 * LaTeX aus dem Formelfeld → Termschreibweise für preprocess/math.js,
 * z. B. 2x^{2}\cdot\frac{1}{x-1} → 2*x^(2)*((1)/(x-1)). Malpunkte werden wo nötig ergänzt.
 */
function latexToTerm(src) {
  const s = String(src)
    .replace(/\\(?:mleft|mright|left|right|bigl|bigr|Bigl|Bigr)(?![a-zA-Z])/g, '')
    .replace(/\\(?:[,;:! ]|q?quad(?![a-zA-Z]))|~/g, ' ');
  let i = 0;
  // Stück: Text t, Art am Anfang a und am Ende b (id, num, open, close, fn, op)
  const P = (t, a, b = a, x = {}) => ({ t, a, b, ...x });
  const join = ps => {
    let t = '';
    ps.forEach((p, k) => {
      const q = ps[k - 1];
      if (q && /^(id|num|close)$/.test(q.b) && /^(id|num|open|fn)$/.test(p.a)) t += '*';
      t += p.t;
    });
    return ps.length ? P(t, ps[0].a, ps[ps.length - 1].b) : P('', 'op');
  };
  const ws = () => {
    while (s[i] === ' ') i++;
  };
  const cmd = () => {
    const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i));
    i += m[0].length;
    return m[1];
  };
  // Argument: {…} oder ein einzelnes Zeichen
  const arg = () => {
    ws();
    if (s[i] === '{') {
      i++;
      const r = seq('}');
      i++;
      return join(r);
    }
    if (s[i] === '\\') return atom([]) || P('', 'op');
    return /[0-9]/.test(s[i]) ? P(s[i++], 'num') : P(s[i++], 'id');
  };
  const call = (f, a) => (a.paren ? f + a.t : f + '(' + a.t + ')');
  function atom(ps) {
    ws();
    const c = s[i];
    if (c === undefined) return null;
    if (/[0-9.]/.test(c) || (s.startsWith('{,}', i) && /[0-9]/.test(s[i + 3] || ''))) {
      let t = '';
      while (i < s.length) {
        if (/[0-9.]/.test(s[i])) t += s[i++];
        else if (s.startsWith('{,}', i)) (t += '.'), (i += 3);
        else break;
      }
      return P(t, 'num');
    }
    if (/[a-zA-Z]/.test(c)) return P(s[i++], 'id');
    if (c === '(' || c === '[') {
      i++;
      const r = join(seq(c === '(' ? ')' : ']'));
      i++;
      return P('(' + r.t + ')', 'open', 'close', { paren: true });
    }
    if (c === '|') {
      i++;
      const r = join(seq('|'));
      i++;
      return P('abs(' + r.t + ')', 'fn', 'close');
    }
    if (c === '{') {
      i++;
      const r = join(seq('}'));
      i++;
      return r;
    }
    if (c !== '\\') {
      i++;
      return P(c === '·' || c === '×' ? '*' : c, 'op');
    }
    const n = cmd();
    if (n === 'frac' || n === 'dfrac' || n === 'tfrac') {
      const a = arg(),
        b = arg();
      if (a.t === 'd' && /^d\*?x$/.test(b.t)) throw new Error('d/dx ist im Funktionsterm nicht möglich');
      return P('((' + a.t + ')/(' + b.t + '))', 'open', 'close');
    }
    if (n === 'sqrt') {
      ws();
      let k = null;
      if (s[i] === '[') {
        i++;
        k = join(seq(']'));
        i++;
      }
      const a = arg();
      return P(k ? 'root(' + k.t + ', ' + a.t + ')' : 'sqrt(' + a.t + ')', 'fn', 'close');
    }
    if (KD_FNS[n]) return P(KD_FNS[n], 'fn', 'fn', { fn: true });
    if (n === 'operatorname') return P(arg().t, 'fn', 'fn', { fn: true });
    if (n === 'cdot' || n === 'times' || n === 'ast') return P('*', 'op');
    if (n === 'div') return P('/', 'op');
    if (n === 'pi') return P('pi', 'id');
    if (n === 'infty') return P('Infinity', 'id');
    if (n === 'exponentialE') return P('e', 'id');
    if (n === 'mathrm' || n === 'mathit' || n === 'text') return P(arg().t, 'id');
    if (n === 'placeholder') throw new Error('Der Term ist unvollständig');
    if (n === 'lbrace' || n === 'rbrace' || n === '{' || n === '}') return null;
    throw new Error('„\\' + n + '“ ist im Funktionsterm nicht möglich');
  }
  function seq(end) {
    const ps = [];
    for (;;) {
      ws();
      if (i >= s.length || s[i] === end) return ps;
      const last = ps[ps.length - 1];
      if (s[i] === '^' || s[i] === '_') {
        const sub = s[i++] === '_',
          e = arg();
        if (!last) throw new Error('Hochzahl ohne Basis');
        if (last.fn && !sub && e.t === '-1' && /^(sin|cos|tan)$/.test(last.t)) last.t += '⁻¹';
        else if (last.fn && sub) last.base = e.t;
        else if (last.fn) last.pow = e.t;
        else if (sub) last.t += '_' + e.t.replace(/\W/g, '');
        else ps[ps.length - 1] = P(last.t + '^(' + e.t + ')', last.a, 'close');
        continue;
      }
      if (s[i] === '!' && last) {
        i++;
        last.t += '!';
        last.b = 'close';
        continue;
      }
      const p = atom(ps);
      if (!p) continue;
      if (last && last.fn && !last.applied) {
        // Funktion auf das folgende Stück anwenden: \sin x → sin(x), \log_{2}(x) → log(x, 2), \sin^2 x → (sin(x))^(2)
        let t = call(last.t, p);
        if (last.base) t = last.t + '(' + (p.paren ? p.t.slice(1, -1) : p.t) + ', ' + last.base + ')';
        if (last.pow) t = '(' + t + ')^(' + last.pow + ')';
        ps[ps.length - 1] = P(t, 'fn', 'close', { applied: true });
        continue;
      }
      ps.push(p);
    }
  }
  const r = join(seq(null));
  if (r.a === 'fn' && /^[a-z⁻¹]+$/.test(r.t)) throw new Error('Der Term ist unvollständig');
  return r.t;
}
