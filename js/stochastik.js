/*
 * Rechenkontrolle – stochastik.js
 * Reiter „Stochastik“: Binomialverteilung (P^n_p, σ), Hypothesentest im Heft-Layout
 * und Normalverteilung. Notation: X ~ B_{n;p}, Signifikanzniveau \widehat{\alpha}.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Binomialverteilung und Hypothesentest */
const dP = x => (Math.round(x * 1e4) / 1e4).toFixed(4).replace('.', '{,}');
const dT = x => decFmt(x).tex;
const m = t => tex(String(t));
const AH = '\\widehat{\\alpha}';
const setTex = (a, b) =>
  a === b
    ? '\\{' + a + '\\}'
    : b === a + 1
      ? '\\{' + a + ', ' + b + '\\}'
      : '\\{' + a + ', \\dots, ' + b + '\\}';
/** Binomialverteilung und Hypothesentest (links-, rechts-, beidseitig). */
function calcBinom() {
  const out = $('#bout'),
    hout = $('#hout');
  let nn,
    p,
    pmf,
    cum,
    suf,
    PP,
    kSel = null,
    rej = null,
    alt = null;
  try {
    nn = evalNum($('#bn').value, 'n');
    p = evalNum($('#bp').value, 'p');
    checkBinom(nn, p);
    PP = 'P^{' + nn + '}_{' + dT(p) + '}';
    pmf = new Float64Array(nn + 1);
    for (let i = 0; i <= nn; i++) pmf[i] = binomPmf(nn, p, i);
    cum = new Float64Array(nn + 1);
    suf = new Float64Array(nn + 2);
    let s = 0;
    for (let i = 0; i <= nn; i++) {
      s += pmf[i];
      cum[i] = Math.min(1, s);
    }
    s = 0;
    for (let i = nn; i >= 0; i--) {
      s += pmf[i];
      suf[i] = Math.min(1, s);
    }
    const k = evalNum($('#bk').value, 'k', true);
    const items = [];
    if (k !== null) {
      if (!Number.isInteger(k)) throw new Error('k muss eine ganze Zahl sein');
      kSel = k;
      items.push([m(PP + '(X = ' + k + ')'), D(k >= 0 && k <= nn ? pmf[k] : 0)]);
      items.push([m(PP + '(X \\le ' + k + ')'), D(k < 0 ? 0 : cum[Math.min(nn, k)])]);
    }
    items.push([m('\\mu = n \\cdot p'), V(nn * p)]);
    items.push([m('\\sigma = \\sqrt{n \\cdot p \\cdot (1-p)}'), V(Math.sqrt(nn * p * (1 - p)))]);
    out.innerHTML = resList(items);
  } catch (e) {
    out.innerHTML = errBox(e);
    hout.innerHTML = '';
    $('#beout').innerHTML = '';
    drawBinom(null);
    return;
  }

  try {
    const al = evalNum($('#balpha').value, 'Signifikanzniveau');
    if (!(al > 0 && al < 1)) throw new Error('Das Signifikanzniveau muss zwischen 0 und 1 liegen');
    const type = $('#btest').value;
    const pT = dT(p);
    const pEx = exactTex(p);
    const pH = /\//.test($('#bp').value) && pEx ? pEx.replace('\\frac', '\\tfrac') : pT;
    const pct = (x, d) => String(Math.round(x * 100 * 10 ** d) / 10 ** d).replace('.', '{,}') + '\\,\\%';
    const r3 = x => {
      if (x > 0 && x < 1e-4) return dT(Number(x.toPrecision(2)));
      let s = x < 0.01 ? x.toPrecision(2) : x.toFixed(3);
      if (s.includes('.')) s = s.replace(/\.?0+$/, '');
      return s.replace('.', '{,}');
    };
    const cumAt = i => (i < 0 ? 0 : cum[Math.min(i, nn)]);
    const H0 = { left: 'p \\ge ', right: 'p \\le ', both: 'p = ' }[type] + pH;
    const H1 = { left: 'p < ', right: 'p > ', both: 'p \\ne ' }[type] + pH;
    const aL = type === 'both' ? al / 2 : al;
    let kL = -1,
      kR = nn + 1;
    if (type !== 'right')
      for (let i = 0; i <= nn; i++) {
        if (cum[i] <= aL) kL = i;
        else break;
      }
    if (type !== 'left')
      for (let i = nn; i >= 0; i--) {
        if (suf[i] <= aL) kR = i;
        else break;
      }
    const hasL = kL >= 0,
      hasR = kR <= nn;
    rej = { kL: hasL ? kL : -1, kR: hasR ? kR : nn + 1 };
    const accLo = hasL ? kL + 1 : 0,
      accHi = hasR ? kR - 1 : nn;
    alt = renderBeta({ nn, p, type, accLo, accHi, pct });

    const title = { left: 'Linksseitiger Test', right: 'Rechtsseitiger Test', both: 'Beidseitiger Test' }[
      type
    ];
    let html = '<h3 class="sub">' + title + '</h3>';
    html +=
      '<div class="ht-head"><div>' +
      m('n = ' + nn) +
      '</div><div>' +
      m('H_0\\colon\\ ' + H0) +
      '</div><div>' +
      m('X') +
      ' … Anzahl der Treffer</div><div>' +
      m(AH + ' = ' + pct(al, 2)) +
      '</div></div>';
    html +=
      '<p class="pen-r ht-line">Gilt ' +
      m('H_0') +
      ', dann ist ' +
      m('X') +
      ' ' +
      m('B_{' + nn + ';\\,' + pT + '}') +
      '-verteilt.</p>';

    const G = t => '\\htmlClass{pen-g}{' + t + '}';
    const bound = dT(aL),
      bound2 = dT(Number((1 - aL).toPrecision(12)));
    const gL = type === 'both' ? 'g_1' : 'g',
      gR = type === 'both' ? 'g_2' : 'g';
    const col = (rows, result) =>
      '<div class="ht-col">' +
      tex('\\begin{aligned}' + rows + '\\end{aligned}', true) +
      '<div class="ht-g">' +
      tex(result, true) +
      '</div></div>';
    const cols = [];
    if (type !== 'right') {
      let r = PP + '(X \\le ' + gL + ') &\\le ' + bound + ' \\\\[6pt] ';
      let res;
      if (hasL) {
        r += G(PP + '(X \\le ' + kL + ')') + ' &' + G('{}\\approx ' + r3(cum[kL]));
        if (kL + 1 <= nn)
          r += ' \\\\ ' + G(PP + '(X \\le ' + (kL + 1) + ')') + ' &' + G('{}\\approx ' + r3(cum[kL + 1]));
        res = gL + ' = ' + kL;
      } else {
        r += G(PP + '(X \\le 0)') + ' &' + G('{}\\approx ' + r3(cum[0]));
        res = '\\text{Es gibt kein } ' + gL + '.';
      }
      cols.push(col(r, res));
    }
    if (type !== 'left') {
      let r =
        '& ' +
        PP +
        '(X \\ge ' +
        gR +
        ') \\le ' +
        bound +
        ' \\\\ \\Leftrightarrow\\ & ' +
        PP +
        '(X \\le ' +
        gR +
        ' - 1) \\ge ' +
        bound2 +
        ' \\\\[6pt] ';
      let res;
      if (hasR) {
        const lines = [];
        if (kR - 2 >= 0) lines.push('& ' + G(PP + '(X \\le ' + (kR - 2) + ') \\approx ' + r3(cumAt(kR - 2))));
        lines.push('& ' + G(PP + '(X \\le ' + (kR - 1) + ') \\approx ' + r3(cumAt(kR - 1))));
        r += lines.join(' \\\\ ');
        res = gR + ' - 1 = ' + (kR - 1) + ' \\;\\Leftrightarrow\\; ' + gR + ' = ' + kR;
      } else {
        r += '& ' + G(PP + '(X \\le ' + (nn - 1) + ') \\approx ' + r3(cumAt(nn - 1)));
        res = '\\text{Es gibt kein } ' + gR + '.';
      }
      cols.push(col(r, res));
    }
    html +=
      '<div class="ht-cols' +
      (cols.length > 1 ? '' : ' single') +
      '">' +
      cols.join('<div class="vr" aria-hidden="true"></div>') +
      '</div>';

    if (!hasL && !hasR) {
      html +=
        '<p class="lede tight">Es gibt keinen Ablehnungsbereich: Schon der äußerste Wert hat eine Wahrscheinlichkeit größer als ' +
        m(bound) +
        '. Ein größerer Stichprobenumfang ' +
        m('n') +
        ' ist nötig.</p>';
      hout.innerHTML = html;
      return;
    }
    const parts = [];
    if (hasL) parts.push(setTex(0, kL));
    if (hasR) parts.push(setTex(kR, nn));
    html += '<div class="ht-A">' + tex('A = ' + parts.join(' \\cup '), true) + '</div>';

    const h0 = m('H_0\\colon ' + H0),
      h1 = m('H_1\\colon ' + H1);
    const nV = 'Erhält man bei ' + m('n = ' + nn) + ' Versuchen ';
    let regel;
    if (type === 'left') {
      regel =
        nV +
        'höchstens ' +
        m(kL) +
        ' Treffer, wird die Nullhypothese ' +
        h0 +
        ' verworfen und die Gegenhypothese ' +
        h1 +
        ' angenommen. Bei mindestens ' +
        m(kL + 1) +
        ' Treffern wird ' +
        m('H_0') +
        ' nicht verworfen.';
    } else if (type === 'right') {
      regel =
        nV +
        'mindestens ' +
        m(kR) +
        ' Treffer, wird die Nullhypothese ' +
        h0 +
        ' verworfen und die Gegenhypothese ' +
        h1 +
        ' angenommen. Bei höchstens ' +
        m(kR - 1) +
        ' Treffern wird ' +
        m('H_0') +
        ' nicht verworfen.';
    } else {
      const cond = [hasL ? 'höchstens ' + m(kL) : null, hasR ? 'mindestens ' + m(kR) : null]
        .filter(Boolean)
        .join(' oder ');
      regel =
        nV +
        cond +
        ' Treffer, wird die Nullhypothese ' +
        h0 +
        ' verworfen und die Gegenhypothese ' +
        h1 +
        ' angenommen. Liegt die Trefferzahl zwischen ' +
        m(accLo) +
        ' und ' +
        m(accHi) +
        ' (jeweils einschließlich), wird ' +
        m('H_0') +
        ' nicht verworfen.';
    }
    html += '<div class="formul"><p><b>Entscheidungsregel:</b> ' + regel + '</p></div>';

    const err = (hasL ? cum[kL] : 0) + (hasR ? suf[kR] : 0);
    const terms = [hasL ? PP + '(X \\le ' + kL + ')' : null, hasR ? PP + '(X \\ge ' + kR + ')' : null]
      .filter(Boolean)
      .join(' + ');
    html +=
      '<p class="ht-line ht-errhead"><b>Irrtumswahrscheinlichkeit / Fehler 1. Art (Rest-Risiko):</b> ' +
      m('H_0') +
      ' wird verworfen, obwohl ' +
      m('H_0') +
      ' wahr ist.</p>' +
      '<div class="ht-alpha">' +
      tex('\\alpha = ' + terms + ' \\approx ' + pct(err, 1), true) +
      '</div>';
    hout.innerHTML = html;
  } catch (e) {
    hout.innerHTML = errBox(e);
    $('#beout').innerHTML = '';
  } finally {
    drawBinom({ nn, pmf, k: kSel, rej, PP, pT: dT(p), alt });
  }
}

/**
 * Fehler 2. Art (nur bei gesetztem Haken): H_0 wird nicht verworfen, obwohl in Wahrheit p = p_1 gilt.
 * β = P^n_{p1}(accLo ≤ X ≤ accHi), wobei accLo … accHi die Trefferzahlen außerhalb von A sind.
 * Gibt die Verteilung unter p1 für das zweite Histogramm zurück (oder null).
 */
function renderBeta({ nn, p, type, accLo, accHi, pct }) {
  const box = $('#beout');
  if (!$('#bbeta').checked) {
    box.innerHTML = '';
    return null;
  }
  try {
    const p1 = evalNum($('#bp1').value, 'p₁');
    if (!(p1 >= 0 && p1 <= 1)) throw new Error('p₁ muss zwischen 0 und 1 liegen');
    const inH1 = { left: p1 < p, right: p1 > p, both: p1 !== p }[type];
    if (!inH1)
      throw new Error(
        'p₁ muss zur Gegenhypothese passen (' +
          { left: 'p₁ < p', right: 'p₁ > p', both: 'p₁ ≠ p' }[type] +
          '), sonst gibt es keinen Fehler 2. Art'
      );
    const P1 = 'P^{' + nn + '}_{' + dT(p1) + '}';
    const pmf1 = new Float64Array(nn + 1);
    for (let i = 0; i <= nn; i++) pmf1[i] = binomPmf(nn, p1, i);
    let beta = 0;
    for (let i = accLo; i <= accHi; i++) beta += pmf1[i];
    beta = Math.min(1, Math.max(0, beta));
    let f;
    if (accLo === 0 && accHi === nn) f = P1 + '(0 \\le X \\le ' + nn + ') = 1';
    else if (accLo === 0) f = P1 + '(X \\le ' + accHi + ')';
    else if (accHi === nn) f = P1 + '(X \\ge ' + accLo + ') = 1 - ' + P1 + '(X \\le ' + (accLo - 1) + ')';
    else
      f =
        P1 +
        '(' +
        accLo +
        ' \\le X \\le ' +
        accHi +
        ') = ' +
        P1 +
        '(X \\le ' +
        accHi +
        ') - ' +
        P1 +
        '(X \\le ' +
        (accLo - 1) +
        ')';
    const val = beta === 1 ? ' = 100\\,\\%' : ' \\approx ' + pct(beta, beta < 0.01 ? 2 : 1);
    box.innerHTML =
      '<p class="ht-line">' +
      '<b>Fehler 2. Art:</b> ' +
      m('H_0') +
      ' wird nicht verworfen, obwohl ' +
      m('H_0') +
      ' falsch ist.</p>' +
      '<p class="pen-r ht-line">Gilt ' +
      m('p = ' + dT(p1)) +
      ', dann ist ' +
      m('X') +
      ' ' +
      m('B_{' + nn + ';\\,' + dT(p1) + '}') +
      '-verteilt.</p>' +
      '<div class="ht-alpha">' +
      tex('\\beta = ' + f + val, true) +
      '</div>';
    return { pmf: pmf1, PP: P1, pT: dT(p1) };
  } catch (e) {
    box.innerHTML = errBox(e);
    return null;
  }
}

/** Reiter „Histogramm“: nur das Histogramm von B_{n;p}, ohne Hypothesentest. */
function calcHist() {
  const out = $('#hiout');
  try {
    const nn = evalNum($('#hn').value, 'n'),
      p = evalNum($('#hp').value, 'p');
    checkBinom(nn, p);
    const k = evalNum($('#hk').value, 'k', true);
    if (k !== null && !Number.isInteger(k)) throw new Error('k muss eine ganze Zahl sein');
    const pmf = new Float64Array(nn + 1);
    for (let i = 0; i <= nn; i++) pmf[i] = binomPmf(nn, p, i);
    const PP = 'P^{' + nn + '}_{' + dT(p) + '}',
      mu = nn * p,
      sd = Math.sqrt(nn * p * (1 - p));
    /* σ-Umgebungen: untere Grenze aufrunden, obere abrunden (nur ganze k innerhalb des Intervalls) */
    const sig = [...document.querySelectorAll('#hopts .hsig:checked')].map(c => {
      const z = +c.value,
        lo = mu - z * sd,
        hi = mu + z * sd,
        a = Math.max(0, Math.ceil(lo - 1e-9)),
        b = Math.min(nn, Math.floor(hi + 1e-9));
      let P = 0;
      for (let i = a; i <= b; i++) P += pmf[i];
      return { z, lo, hi, a, b, P: Math.min(1, P) };
    });
    let html = '';
    if (sig.length) {
      const d2 = x => (Math.round(x * 100) / 100).toFixed(2).replace('.', '{,}');
      const pct = x => String(Math.round(x * 1000) / 10).replace('.', '{,}') + '\\,\\%';
      const items = [
        [m('\\mu = n \\cdot p'), V(mu)],
        [m('\\sigma = \\sqrt{n \\cdot p \\cdot (1-p)}'), V(sd)]
      ];
      for (const s of sig) {
        const zs = s.z > 1 ? s.z : '';
        items.push([
          m('\\mu \\pm ' + zs + '\\sigma'),
          tex(
            '\\left[\\mu - ' +
              zs +
              '\\sigma;\\, \\mu + ' +
              zs +
              '\\sigma\\right] \\approx \\left[' +
              d2(s.lo) +
              ';\\, ' +
              d2(s.hi) +
              '\\right]'
          ) +
            '<br>' +
            tex(
              PP +
                '(' +
                s.a +
                ' \\le X \\le ' +
                s.b +
                ') \\approx ' +
                decFmt(s.P).tex +
                ' \\approx ' +
                pct(s.P)
            )
        ]);
      }
      html = resList(items);
      html +=
        '<p class="chart-note">Gerundet wird nach innen: untere Grenze aufrunden, obere Grenze abrunden.' +
        (sd > 3
          ? ''
          : ' Die Laplace-Bedingung ' +
            tex('\\sigma > 3') +
            ' ist nicht erfüllt, die σ-Regeln gelten nur grob.') +
        '</p>';
    }
    /* Achsen: automatisch oder fest auf die eingestellten Grenzen */
    let xFix = null,
      yFix = 0;
    if (!$('#hxauto').checked && $('#hxall').checked) {
      /* alle k: Achse folgt n */
      xFix = { a: 0, b: Math.max(1, nn) };
      $('#hxa').value = 0;
      $('#hxb').value = xFix.b;
    } else if (!$('#hxauto').checked) {
      const xa = evalNum($('#hxa').value, 'k-Achse von'),
        xb = evalNum($('#hxb').value, 'k-Achse bis');
      if (!Number.isInteger(xa) || !Number.isInteger(xb) || xa < 0 || xb <= xa)
        throw new Error('k-Achse: ganze Zahlen mit 0 ≤ von < bis eingeben');
      if (xb - xa > 5000) throw new Error('k-Achse: höchstens 5000 Werte gleichzeitig');
      xFix = { a: xa, b: xb };
    }
    if (!$('#hyauto').checked) {
      yFix = evalNum($('#hym').value, 'y-Achse bis');
      if (!(yFix > 0 && yFix <= 1)) throw new Error('y-Achse: obere Grenze zwischen 0 und 1 eingeben');
    }
    out.innerHTML = html;
    drawHist({ nn, pmf, k, PP, mu: $('#hmu').checked ? mu : null, sig, xFix, yFix });
  } catch (e) {
    out.innerHTML = errBox(e);
    drawHist(null);
  }
}

/* Normalverteilung */
/** Normalverteilung: Wahrscheinlichkeit, Dichte, Quantil, σ-Regeln. */
function calcNorm() {
  const out = $('#normout');
  try {
    const mu = evalNum($('#nmu').value, 'μ'),
      sg = evalNum($('#nsig').value, 'σ');
    checkSig(sg);
    let lo = evalNum($('#nlo').value, 'untere Grenze', 'inf'),
      hi = evalNum($('#nhi').value, 'obere Grenze', 'inf');
    if (lo === null) lo = -Infinity;
    if (hi === null) hi = Infinity;
    const x = evalNum($('#nx').value, 'x', true),
      A = evalNum($('#nA').value, 'Fläche', true);
    const bt = v => (v === -Infinity ? '-\\infty' : v === Infinity ? '\\infty' : dT(v));
    const lab =
      lo === -Infinity && hi === Infinity
        ? 'P(-\\infty < X < \\infty)'
        : lo === -Infinity
          ? 'P(X \\le ' + bt(hi) + ')'
          : hi === Infinity
            ? 'P(X \\ge ' + bt(lo) + ')'
            : 'P(' + bt(lo) + ' \\le X \\le ' + bt(hi) + ')';
    const items = [
      ['Verteilung', m('X') + ' ist ' + m('N(' + dT(mu) + ';\\,' + dT(sg) + '^2)') + '-verteilt'],
      [m(lab), D(hi < lo ? 0 : imp.normalcdf(lo, hi, mu, sg))]
    ];
    if (x !== null) items.push([m('\\varphi_{\\mu;\\sigma}(' + dT(x) + ')'), D(imp.normalpdf(x, mu, sg))]);
    if (A !== null) items.push([m('x \\text{ mit } P(X \\le x) = ' + dT(A)), D(imp.invNorm(A, mu, sg))]);
    items.push([m('P(\\mu - \\sigma \\le X \\le \\mu + \\sigma)'), D(Phi(1) - Phi(-1))]);
    items.push([m('P(\\mu - 2\\sigma \\le X \\le \\mu + 2\\sigma)'), D(Phi(2) - Phi(-2))]);
    items.push([m('P(\\mu - 3\\sigma \\le X \\le \\mu + 3\\sigma)'), D(Phi(3) - Phi(-3))]);
    out.innerHTML = resList(items);
    drawNorm({ mu, sg, lo, hi, x });
  } catch (e) {
    out.innerHTML = errBox(e);
    drawNorm(null);
  }
}
