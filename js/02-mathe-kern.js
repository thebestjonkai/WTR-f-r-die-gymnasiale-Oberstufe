/*
 * Rechenkontrolle – 02-mathe-kern.js
 * Mathe-Kern: math.js-Instanz, eigene Funktionen (Winkelmodus, log, Wurzel, nCr, Ableitung,
 * Integral, Summe, Verteilungen) und die Aufbereitung der Eingabe (√, π, ², ᴇ, sin⁻¹ …).
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* ---------------- Mathe-Kern ---------------- */
const M = MATH_OK ? math.create(math.all) : null;
if (MATH_OK) M.config({ predictable: true });

/** math.js-Ergebnis → JS-Zahl (komplex mit Imaginärteil ≈ 0 wird reell). */
function num(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (M.isFraction(v) || M.isBigNumber(v)) return M.number(v);
  if (M.isComplex(v)) return Math.abs(v.im) <= 1e-12 * Math.max(1, Math.abs(v.re)) ? v.re : NaN;
  if (M.isMatrix(v) || Array.isArray(v)) throw new Error('Hier wird eine Zahl erwartet, kein Vektor');
  throw new Error('Hier wird eine Zahl erwartet');
}
const toRad = x => (state.angle === 'DEG' ? (x * Math.PI) / 180 : x);
const fromRad = x => (state.angle === 'DEG' ? (x * 180) / Math.PI : x);
const tfix = y => (Math.abs(y) < 1e-15 ? 0 : y);
const argsTex = (node, opt) => node.args.map(a => a.toTex(opt));

const imp = {};
const trig = {
  Dsin: [x => tfix(Math.sin(toRad(x))), '\\sin'],
  Dcos: [x => tfix(Math.cos(toRad(x))), '\\cos'],
  Dtan: [
    x => {
      const r = toRad(x);
      if (Math.abs(Math.cos(r)) < 1e-15) throw new Error('tan ist an dieser Stelle nicht definiert');
      return tfix(Math.tan(r));
    },
    '\\tan'
  ],
  Dasin: [
    x => {
      if (x < -1 || x > 1) throw new Error('sin⁻¹ ist nur für −1 ≤ x ≤ 1 definiert');
      return fromRad(Math.asin(x));
    },
    '\\sin^{-1}'
  ],
  Dacos: [
    x => {
      if (x < -1 || x > 1) throw new Error('cos⁻¹ ist nur für −1 ≤ x ≤ 1 definiert');
      return fromRad(Math.acos(x));
    },
    '\\cos^{-1}'
  ],
  Datan: [x => fromRad(Math.atan(x)), '\\tan^{-1}']
};
for (const [name, [f, t]] of Object.entries(trig)) {
  const g = function (x) {
    if (arguments.length !== 1) throw new Error('Winkelfunktionen erwarten genau ein Argument');
    return f(num(x));
  };
  g.toTex = (node, opt) => t + '\\left(' + argsTex(node, opt)[0] + '\\right)';
  imp[name] = g;
}
imp.Lg = function (x, b) {
  x = num(x);
  if (x <= 0) throw new Error('Logarithmus nur für positive Zahlen definiert');
  if (b === undefined) return Math.log10(x);
  b = num(b);
  if (b <= 0 || b === 1) throw new Error('Basis des Logarithmus muss positiv und ungleich 1 sein');
  return Math.log(x) / Math.log(b);
};
imp.Lg.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  return a.length === 2
    ? '\\log_{' + a[1] + '}\\left(' + a[0] + '\\right)'
    : '\\log\\left(' + a[0] + '\\right)';
};
imp.root = function (n, x) {
  n = num(n);
  x = num(x);
  if (n === 0) throw new Error('Wurzelexponent darf nicht 0 sein');
  if (x < 0) {
    if (Number.isInteger(n) && Math.abs(n) % 2 === 1) return -Math.pow(-x, 1 / n);
    throw new Error('Gerade Wurzel aus negativer Zahl ist nicht reell');
  }
  const r = Math.pow(x, 1 / n),
    rr = Math.round(r);
  return Math.abs(Math.pow(rr, n) - x) < 1e-12 * Math.max(1, x) ? rr : r;
};
imp.root.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  return '\\sqrt[' + a[0] + ']{' + a[1] + '}';
};
function intArg(v, name) {
  v = num(v);
  if (!Number.isInteger(v) || v < 0) throw new Error(name + ' muss eine natürliche Zahl sein');
  return v;
}
imp.nCr = function (n, k) {
  n = intArg(n, 'n');
  k = intArg(k, 'k');
  return k > n ? 0 : M.combinations(n, k);
};
imp.nCr.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  return '\\binom{' + a[0] + '}{' + a[1] + '}';
};
imp.nPr = function (n, k) {
  n = intArg(n, 'n');
  k = intArg(k, 'k');
  return k > n ? 0 : M.permutations(n, k);
};
imp.nPr.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  return a[0] + '\\,\\mathrm{nPr}\\,' + a[1];
};

function copyScope(sc) {
  const m = new Map(scope);
  if (sc && sc !== scope && typeof sc.keys === 'function') {
    try {
      for (const k of sc.keys()) m.set(k, sc.get(k));
    } catch (e) {}
  }
  return m;
}
/** Gemeinsamer Teil von d/dx, ∫, Σ, Π: Variable bestimmen, Grenzen auswerten, f(t) bauen. */
function rawSetup(args, sc, full, label) {
  let name = 'x',
    rest;
  if (args.length === full) {
    if (!M.isSymbolNode(args[1])) throw new Error(label + ': Das zweite Argument muss die Variable sein');
    name = args[1].name;
    rest = args.slice(2);
  } else if (args.length === full - 1) rest = args.slice(1);
  else throw new Error(label + ': falsche Anzahl an Argumenten');
  const m = copyScope(sc);
  const vals = rest.map(a => num(a.compile().evaluate(m)));
  vals.forEach(v => {
    if (!isFinite(v)) throw new Error(label + ': Grenze/Stelle ist keine endliche Zahl');
  });
  const code = args[0].compile();
  const f = t => {
    m.set(name, t);
    return num(code.evaluate(m));
  };
  return { f, vals, name };
}
function nDeriv(args, _m, sc) {
  const {
    f,
    vals: [a]
  } = rawSetup(args, sc, 3, 'd/dx');
  const h = 1e-3 * Math.max(1, Math.abs(a));
  const r = (-f(a + 2 * h) + 8 * f(a + h) - 8 * f(a - h) + f(a - 2 * h)) / (12 * h);
  if (!isFinite(r)) throw new Error('d/dx: an dieser Stelle nicht berechenbar');
  return r;
}
nDeriv.rawArgs = true;
nDeriv.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  const v = a.length === 3 ? a[1] : 'x';
  return (
    '\\left.\\frac{d}{d' + v + '}\\left(' + a[0] + '\\right)\\right|_{' + v + '=' + a[a.length - 1] + '}'
  );
};
imp.nDeriv = nDeriv;

const XGK = [
  0.991455371120812639206854697526329, 0.949107912342758524526189684047851,
  0.864864423359769072789712788640926, 0.741531185599394439863864773280788,
  0.586087235467691130294144845693013, 0.405845151377397166906606412076961,
  0.207784955007898467600689403773245, 0
];
const WGK = [
  0.02293532201052922496373200805897, 0.063092092629978553290700663189204,
  0.104790010322250183839876322541518, 0.140653259715525918745189590510238,
  0.16900472663926790282658342659855, 0.190350578064785409913256402421014,
  0.204432940075298892414161999234649, 0.209482141084727828012999174891714
];
const WG = [
  0.129484966168869693270611432679082, 0.27970539148927666790146777142378,
  0.381830050505118944950369775488975, 0.417959183673469387755102040816327
];
function gk15(f, a, b) {
  const c = (a + b) / 2,
    h = (b - a) / 2,
    fc = f(c);
  let rk = WGK[7] * fc,
    rg = WG[3] * fc;
  for (let j = 0; j < 7; j++) {
    const dx = h * XGK[j],
      s = f(c - dx) + f(c + dx);
    rk += WGK[j] * s;
    if (j % 2 === 1) rg += WG[(j - 1) / 2] * s;
  }
  return { v: rk * h, e: Math.abs((rk - rg) * h) };
}
/** Adaptive Gauß-Kronrod-Quadratur (G7/K15). */
function integrate(f, a, b) {
  if (a === b) return 0;
  let sign = 1;
  if (a > b) {
    [a, b] = [b, a];
    sign = -1;
  }
  let evals = 0;
  const F = x => {
    if (++evals > 400000) throw new Error('∫: Integral konvergiert nicht (Polstelle im Intervall?)');
    const y = f(x);
    if (!isFinite(y)) throw new Error('∫: Funktion ist im Intervall nicht überall definiert');
    return y;
  };
  const first = gk15(F, a, b);
  const tol = Math.max(1e-14, 1e-12 * Math.abs(first.v));
  const rec = (a, b, r, t, depth) => {
    if (r.e <= t || depth >= 50 || b - a < 1e-13 * Math.max(1, Math.abs(a))) return r.v;
    const m = (a + b) / 2;
    return (
      rec(a, m, gk15(F, a, m), t / Math.SQRT2, depth + 1) +
      rec(m, b, gk15(F, m, b), t / Math.SQRT2, depth + 1)
    );
  };
  return sign * rec(a, b, first, tol, 0);
}
function nInt(args, _m, sc) {
  const {
    f,
    vals: [a, b]
  } = rawSetup(args, sc, 4, '∫');
  return integrate(f, a, b);
}
nInt.rawArgs = true;
nInt.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  const v = a.length === 4 ? a[1] : 'x';
  return '\\int_{' + a[a.length - 2] + '}^{' + a[a.length - 1] + '}' + a[0] + '\\,d' + v;
};
imp.nInt = nInt;
function iterRange(args, sc, label) {
  const {
    f,
    vals: [a, b]
  } = rawSetup(args, sc, 4, label);
  if (!Number.isInteger(a) || !Number.isInteger(b))
    throw new Error(label + ': Start und Ende müssen ganze Zahlen sein');
  if (b - a > 1e6) throw new Error(label + ': höchstens eine Million Summanden');
  return { f, a, b };
}
function sigma(args, _m, sc) {
  const { f, a, b } = iterRange(args, sc, 'Σ');
  let s = 0;
  for (let k = a; k <= b; k++) s += f(k);
  return s;
}
sigma.rawArgs = true;
sigma.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  const v = a.length === 4 ? a[1] : 'x';
  return '\\sum_{' + v + '=' + a[a.length - 2] + '}^{' + a[a.length - 1] + '}\\left(' + a[0] + '\\right)';
};
imp.sigma = sigma;
function prodf(args, _m, sc) {
  const { f, a, b } = iterRange(args, sc, 'Π');
  let s = 1;
  for (let k = a; k <= b; k++) s *= f(k);
  return s;
}
prodf.rawArgs = true;
prodf.toTex = (node, opt) => {
  const a = argsTex(node, opt);
  const v = a.length === 4 ? a[1] : 'x';
  return '\\prod_{' + v + '=' + a[a.length - 2] + '}^{' + a[a.length - 1] + '}\\left(' + a[0] + '\\right)';
};
imp.prodf = prodf;

/* Verteilungen */
function lnGamma(z) {
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lnGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < 9; i++) x += c[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
function checkBinom(n, p) {
  if (!Number.isInteger(n) || n < 0) throw new Error('n muss eine natürliche Zahl sein');
  if (n > 200000) throw new Error('n ist zu groß (höchstens 200 000)');
  if (!(p >= 0 && p <= 1)) throw new Error('p muss zwischen 0 und 1 liegen');
}
/** P(X = k) für X ~ B(n; p), für große n über log-Gamma. */
function binomPmf(n, p, k) {
  if (!Number.isInteger(k) || k < 0 || k > n) return 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  if (n <= 1000) {
    const v = M.combinations(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
    if (Number.isFinite(v)) return v; // sonst Überlauf (∞ · 0): über den Logarithmus rechnen
  }
  return Math.exp(
    lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log1p(-p)
  );
}
function binomRange(n, p, a, b) {
  const lo = Math.max(0, Math.ceil(a - 1e-9)),
    hi = Math.min(n, Math.floor(b + 1e-9));
  let s = 0;
  for (let k = lo; k <= hi; k++) s += binomPmf(n, p, k);
  return Math.min(1, s);
}
imp.binompdf = function (n, p, k) {
  n = num(n);
  p = num(p);
  k = num(k);
  checkBinom(n, p);
  return binomPmf(n, p, k);
};
imp.binomcdf = function (n, p, a, b) {
  n = num(n);
  p = num(p);
  checkBinom(n, p);
  if (b === undefined) return binomRange(n, p, 0, num(a));
  return binomRange(n, p, num(a), num(b));
};
const Phi = z =>
  z === Infinity
    ? 1
    : z === -Infinity
      ? 0
      : z < 0
        ? 0.5 * (1 - M.erf(-z / Math.SQRT2))
        : 0.5 * (1 + M.erf(z / Math.SQRT2));
function checkSig(s) {
  if (!(s > 0)) throw new Error('σ muss größer als 0 sein');
}
imp.normalpdf = function (x, mu = 0, s = 1) {
  x = num(x);
  mu = num(mu);
  s = num(s);
  checkSig(s);
  const z = (x - mu) / s;
  return Math.exp((-z * z) / 2) / (s * Math.sqrt(2 * Math.PI));
};
imp.normalcdf = function (a, b, mu = 0, s = 1) {
  a = num(a);
  b = num(b);
  mu = num(mu);
  s = num(s);
  checkSig(s);
  return Phi((b - mu) / s) - Phi((a - mu) / s);
};
/** Quantil der Standardnormalverteilung (Acklam + Newton-Korrektur). */
function invPhi(p) {
  if (!(p > 0 && p < 1)) throw new Error('Fläche muss zwischen 0 und 1 liegen');
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1,
    2.506628277459239
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968,
    2.938163982698783
  ];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let x, q, r;
  if (p < pl) {
    q = Math.sqrt(-2 * Math.log(p));
    x =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= 1 - pl) {
    q = p - 0.5;
    r = q * q;
    x =
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    x =
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  for (let i = 0; i < 2; i++) {
    const e = Phi(x) - p,
      u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
    x = x - u / (1 + (x * u) / 2);
  }
  return x;
}
imp.invNorm = function (A, mu = 0, s = 1) {
  A = num(A);
  mu = num(mu);
  s = num(s);
  checkSig(s);
  return mu + s * invPhi(A);
};
imp.poissonpdf = function (l, k) {
  l = num(l);
  k = num(k);
  if (!(l > 0)) throw new Error('λ muss größer als 0 sein');
  if (!Number.isInteger(k) || k < 0) return 0;
  return Math.exp(-l + k * Math.log(l) - lnGamma(k + 1));
};
imp.poissoncdf = function (l, k) {
  l = num(l);
  k = Math.floor(num(k));
  let s = 0;
  for (let i = 0; i <= k; i++) s += imp.poissonpdf(l, i);
  return Math.min(1, s);
};
function toVec(v) {
  const arr = M.isMatrix(v) ? v.toArray() : v;
  if (!Array.isArray(arr)) throw new Error('Vektor erwartet, z. B. [1, 2, 3]');
  return M.flatten(arr).map(num);
}
imp.winkel = function (a, b) {
  const u = toVec(a),
    w = toVec(b);
  if (u.length !== w.length) throw new Error('Vektoren haben unterschiedliche Dimension');
  const dd = u.reduce((s, x, i) => s + x * w[i], 0),
    nu = Math.hypot(...u),
    nw = Math.hypot(...w);
  if (!nu || !nw) throw new Error('Winkel mit dem Nullvektor ist nicht definiert');
  return fromRad(Math.acos(Math.max(-1, Math.min(1, dd / (nu * nw)))));
};
if (MATH_OK) M.import(imp);

/* ---------------- Eingabe aufbereiten ---------------- */
/** Übersetzt die Taschenrechner-Schreibweise in math.js-Syntax. */
function preprocess(src) {
  let s = src;
  s = s
    .replace(/d\/dx\s*\(/g, 'nDeriv(')
    .replace(/∫\s*\(/g, 'nInt(')
    .replace(/Σ\s*\(/g, 'sigma(')
    .replace(/[Π∏]\s*\(/g, 'prodf(');
  s = s.replace(/\b(sin|cos|tan)⁻¹\s*\(/g, (m, f) => 'Da' + f + '(');
  s = s.replace(/\b(arc|a)?(sin|cos|tan)\s*\(/g, (m, pre, f) => 'D' + (pre ? 'a' : '') + f + '(');
  s = s.replace(/ˣ√\s*\(/g, 'root(');
  s = s.replace(/√\s*\(/g, 'sqrt(');
  s = s.replace(/√\s*([0-9.]+|[A-Za-z]\w*)/g, 'sqrt($1)');
  s = s.replace(/⁻¹/g, '^(-1)').replace(/²/g, '^2').replace(/³/g, '^3');
  s = s.replace(/ᴇ/g, '*10^');
  s = s
    .replace(/\blog\s*\(/g, 'Lg(')
    .replace(/\blg\s*\(/g, 'Lg(')
    .replace(/\bln\s*\(/g, 'log(');
  s = s.replace(/[×·⋅]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
  s = s.replace(/π/g, ' pi ').replace(/∞/g, 'Infinity');
  s = s.replace(/([\w.]+)\s*n([CP])r\s*([\w.]+)/g, 'n$2r($1,$3)');
  return s;
}
function closeParens(s) {
  let d = 0;
  for (const ch of s) {
    if (ch === '(') d++;
    else if (ch === ')') d = Math.max(0, d - 1);
  }
  return s + ')'.repeat(d);
}
const TEXOPT = { parenthesis: 'auto', implicit: 'hide' };

/** Übersetzt math.js-Fehlermeldungen ins Deutsche. */
function germanError(e) {
  const m = String((e && e.message) || e);
  let r;
  if ((r = m.match(/Undefined symbol (\S+)/))) {
    const n = r[1];
    return (
      'Unbekannter Name „' +
      n +
      '“' +
      (n.length > 1 && /^[a-z]+$/i.test(n)
        ? '. Für ein Produkt Malzeichen oder Leerzeichen setzen, z. B. ' + n.split('').join('*')
        : '')
    );
  }
  if ((r = m.match(/Undefined function (\S+)/))) return 'Unbekannte Funktion „' + r[1] + '“';
  if (/Unexpected end of expression/.test(m)) return 'Syntaxfehler: Der Ausdruck ist unvollständig';
  if (/Parenthesis \) expected/.test(m)) return 'Syntaxfehler: Es fehlt eine schließende Klammer';
  if (/Invalid left hand side/.test(m))
    return 'Ein „=“ ist hier nicht möglich. Gleichungen löst das Werkzeug „Gleichungen“';
  if (/Too many arguments|Too few arguments|Wrong number of arguments/.test(m))
    return 'Falsche Anzahl an Argumenten';
  if (/Dimension mismatch|dimension/i.test(m))
    return 'Dimensionsfehler: Vektoren bzw. Matrizen passen nicht zusammen';
  if (/Unexpected type of argument/.test(m)) return 'Falscher Argumenttyp (z. B. Vektor statt Zahl)';
  if (/Value expected|Unexpected operator|Syntax error|Unexpected|Char/.test(m)) return 'Syntaxfehler';
  return m;
}
