/*
 * Rechenkontrolle – gauss.js
 * Rechenweg zum LGS: Tabelle der Gauß-Schritte mit Zeilenoperationen und Rückwärtseinsetzen.
 *
 * Klassisches Skript (kein Modul): Alle Dateien teilen sich den globalen Gültigkeitsbereich
 * und werden von index.html in fester Reihenfolge geladen.
 */
'use strict';

/* Gauß-Verfahren: Rechenweg bis zur Stufenform und Rückwärtseinsetzen */
const ROM = ['I', 'II', 'III', 'IV', 'V'];
const rom = i => '\\mathrm{' + ROM[i] + '}';
const oneLike = x => (x instanceof Q ? Q1 : x instanceof Fl ? new Fl(1) : RF.q(Q1));
const isConst = x => !(x instanceof RF) || (x.n.deg() <= 0 && x.d.deg() === 0);
function rowEqTex(r, n) {
  let s = '';
  for (let j = 0; j < n; j++) {
    const a = r[j];
    if (a.isZero()) continue;
    const neg = a.isNeg(),
      ab = neg ? a.neg() : a,
      ct = ab.isOne() ? '' : ab.coefTex();
    s += s === '' ? (neg ? '-' : '') + ct + xv(j) : (neg ? ' - ' : ' + ') + ct + xv(j);
  }
  return (s || '0') + ' = ' + r[n].tex();
}
// möglichst kleine Faktoren wie im Heft: 2·III − 3·I statt 4·III − 6·I
/** Kleinstmögliche Faktoren für pv·Zeile_i − a·Zeile_r (wie im Heft). */
function multipliers(pv, a) {
  if (pv instanceof Q && a instanceof Q) {
    if (pv.d === 1n && a.d === 1n) {
      const g = bgcd(pv.n, a.n) || 1n;
      let p2 = pv.n / g,
        a2 = a.n / g;
      if (p2 < 0n) {
        p2 = -p2;
        a2 = -a2;
      }
      return [new Q(p2), new Q(a2)];
    }
    return [Q1, a.div(pv)];
  }
  if (pv instanceof Fl) return [new Fl(1), a.div(pv)];
  if (pv instanceof RF && a instanceof RF && isConst(pv) && isConst(a)) {
    const [m1, m2] = multipliers(pv.n.isZero() ? Q0 : pv.n.c[0], a.n.isZero() ? Q0 : a.n.c[0]);
    return [RF.q(m1), RF.q(m2)];
  }
  if (pv instanceof RF && a instanceof RF && pv.d.deg() === 0 && a.d.deg() === 0) {
    let pn = pv.n,
      an = a.n;
    const g = Poly.gcd(pn, an);
    if (g.deg() > 0) {
      pn = pn.divmod(g).q;
      an = an.divmod(g).q;
    }
    let P = new RF(pn),
      Aa = new RF(an);
    if (isConst(P) && P.isNeg()) {
      P = P.neg();
      Aa = Aa.neg();
    }
    return [P, Aa];
  }
  return [pv, a];
}
function opLabel(pv, i, a, r) {
  const neg = a.isNeg(),
    ab = neg ? a.neg() : a;
  return (
    (pv.isOne() ? '' : pv.coefTex() + '\\cdot ') +
    rom(i) +
    (neg ? ' + ' : ' - ') +
    (ab.isOne() ? '' : ab.coefTex() + '\\cdot ') +
    rom(r)
  );
}
// Zeile durch gemeinsamen ganzzahligen Faktor teilen (nur exakte Zahlen)
function scaleOps(A) {
  const ops = A.map(() => '');
  let any = false;
  A.forEach((row, i) => {
    if (!row.every(x => x instanceof Q && x.d === 1n)) return;
    let g = 0n;
    for (const x of row) g = bgcd(g, x.n);
    if (g > 1n) {
      ops[i] = rom(i) + ' : ' + g;
      A[i] = row.map(x => x.div(new Q(g)));
      any = true;
    }
  });
  return any ? ops : null;
}
/** Gauß-Rechenweg als Tabelle + Rückwärtseinsetzen. skip wie bei solveSystem. */
function gaussSteps(A0, n, skip) {
  let A = A0.map(r => r.slice());
  const rows = A.length,
    stages = [],
    piv = [];
  const pushScale = () => {
    const before = A.map(r => r.slice()),
      ops = scaleOps(A);
    if (ops) stages.push({ M: before, ops });
  };
  pushScale();
  let r = 0;
  for (let c = 0; c < n && r < rows; c++) {
    if (skip && skip.includes(c)) continue;
    let p = -1;
    const cand = [];
    for (let i = r; i < rows; i++) if (!A[i][c].isZero()) cand.push(i);
    if (!cand.length) continue;
    p = cand.find(i => A[i][c].isOne() || A[i][c].neg().isOne());
    if (p === undefined) p = cand.find(i => isConst(A[i][c]));
    if (p === undefined) p = cand[0];
    if (p !== r) {
      const ops = A.map(() => '');
      ops[r] = rom(r) + ' \\leftrightarrow ' + rom(p);
      stages.push({ M: A.map(x => x.slice()), ops });
      [A[r], A[p]] = [A[p], A[r]];
    }
    const ops = A.map(() => ''),
      B = A.map(x => x.slice());
    let any = false;
    for (let i = r + 1; i < rows; i++) {
      if (A[i][c].isZero()) continue;
      const [pm, am] = multipliers(A[r][c], A[i][c]);
      B[i] = A[i].map((x, j) => pm.mul(x).sub(am.mul(A[r][j])));
      ops[i] = opLabel(pm, i, am, r);
      any = true;
    }
    if (any) {
      stages.push({ M: A.map(x => x.slice()), ops });
      A = B;
      pushScale();
    }
    piv.push(c);
    r++;
  }
  stages.push({ M: A.map(x => x.slice()), ops: null });
  let html =
    '<div class="gt-wrap"><table class="gt"><thead><tr>' +
    Array.from({ length: n }, (_, j) => '<th>' + tex(xv(j)) + '</th>').join('') +
    '<th class="rhs"></th><th class="op"></th></tr></thead><tbody>' +
    stages
      .map((st, k) =>
        st.M.map(
          (row, i) =>
            '<tr' +
            (i === 0 && k > 0 ? ' class="gt-new"' : '') +
            '>' +
            row
              .slice(0, n)
              .map(x => '<td>' + tex(x.tex()) + '</td>')
              .join('') +
            '<td class="rhs">' +
            tex(row[n].tex()) +
            '</td>' +
            '<td class="op">' +
            (st.ops && st.ops[i] ? tex(st.ops[i]) : '') +
            '</td></tr>'
        ).join('')
      )
      .join('') +
    '</tbody></table></div>';
  html += '<p class="lede tight">Stufenform erreicht' + (r < rows ? ' (Rang ' + r + ')' : '') + '.</p>';

  // Rückwärtseinsetzen
  for (let i = r; i < rows; i++)
    if (!A[i][n].isZero()) {
      const v = A[i][n];
      const msg = isConst(v)
        ? 'Widerspruch, also keine Lösung.'
        : 'Widerspruch, solange ' +
          tex(v.tex() + ' \\ne 0') +
          ' ist. Die Parameterwerte mit ' +
          tex(v.tex() + ' = 0') +
          ' werden unten einzeln untersucht.';
      return (
        html +
        '<div class="gs-back">' +
        tex(rom(i) + ':\\; ' + rowEqTex(A[i], n), true) +
        ' <span class="pen-r">' +
        msg +
        '</span></div>'
      );
    }
  const any0 = A.flat().find(x => !x.isZero()) || A[0][0];
  const Z = any0.sub(any0),
    O = oneLike(any0);
  const free = [];
  for (let j = 0; j < n; j++) if (!piv.includes(j)) free.push(j);
  const letters = ['t', 's', 'r', 'u', 'v'].filter(x => x !== PNAME);
  const val = {};
  const lines = [];
  for (let i = r; i < rows; i++)
    lines.push(tex(rom(i) + ':\\; 0 = 0', true) + ' <span class="approx">wahre Aussage</span>');
  free.forEach((j, k) => {
    const v = Array(free.length + 1).fill(Z);
    v[k + 1] = O;
    val[j] = v;
    lines.push(tex(xv(j) + ' = ' + letters[k] + '\\quad(' + letters[k] + ' \\in \\mathbb{R})', true));
  });
  const vecTex = v => {
    let t = v[0].isZero() ? '' : v[0].tex();
    free.forEach((_, k) => {
      const co = v[k + 1];
      if (co.isZero()) return;
      const neg = co.isNeg(),
        ab = neg ? co.neg() : co;
      t +=
        (t === '' ? (neg ? '-' : '') : neg ? ' - ' : ' + ') + (ab.isOne() ? '' : ab.coefTex()) + letters[k];
    });
    return t || '0';
  };
  for (let k = r - 1; k >= 0; k--) {
    const c = piv[k],
      row = A[k];
    let acc = Array(free.length + 1).fill(Z);
    acc[0] = row[n];
    for (let j = 0; j < n; j++)
      if (j !== c && !row[j].isZero() && val[j]) acc = acc.map((x, q) => x.sub(row[j].mul(val[j][q])));
    val[c] = acc.map(x => x.div(row[c]));
    lines.push(
      tex(
        rom(k) + ':\\; ' + rowEqTex(row, n) + '\\quad\\Rightarrow\\quad ' + xv(c) + ' = ' + vecTex(val[c]),
        true
      )
    );
  }
  const parPiv = piv.some((c, k) => !isConst(A[k][c]));
  return (
    html +
    '<p class="lede tight">Rückwärtseinsetzen:</p><div class="gs-back">' +
    lines.map(l => '<div>' + l + '</div>').join('') +
    '</div>' +
    (parPiv
      ? '<p class="lede tight">Das gilt für alle Parameterwerte, für die kein Pivotelement 0 wird. Die Sonderfälle werden unten einzeln untersucht.</p>'
      : '')
  );
}
function gaussBox(A, n, title, open, skip) {
  return (
    '<details class="gauss"' +
    (open ? ' open' : '') +
    '><summary>' +
    title +
    '</summary>' +
    gaussSteps(A, n, skip) +
    '</details>'
  );
}
/** Reiter LGS: Einträge parsen, ggf. Parameter erkennen, lösen, Fälle unterscheiden. */
function calcLgs() {
  const out = $('#lout'),
    prev = $('#lprev');
  try {
    const nodes = lgsCells.map((row, i) =>
      row.map(s => {
        const t = String(s).trim();
        if (!t) throw new Error('Zeile ' + (i + 1) + ': Wert fehlt');
        try {
          return M.parse(closeParens(preprocess(t)));
        } catch (e) {
          throw new Error('Zeile ' + (i + 1) + ': ' + germanError(e));
        }
      })
    );
    const ps = new Set();
    nodes.flat().forEach(nd => paramsIn(nd).forEach(x => ps.add(x)));
    if (ps.size > 1)
      throw new Error('Bitte nur einen Parameter verwenden (gefunden: ' + [...ps].join(', ') + ')');
    const sysTex = A =>
      '\\begin{array}{r' +
      'cr'.repeat(lgsN - 1) +
      'cl}' +
      A.map(r => {
        const op = [],
          tm = [];
        let first = true;
        for (let j = 0; j < lgsN; j++) {
          const a = r[j];
          if (a.isZero()) {
            op.push('');
            tm.push('');
            continue;
          }
          const neg = a.isNeg(),
            ab = neg ? a.neg() : a,
            t = (ab.isOne() ? '' : ab.coefTex()) + xv(j);
          if (first) {
            op.push('');
            tm.push((neg ? '-' : '') + t);
            first = false;
          } else {
            op.push(neg ? '{}-{}' : '{}+{}');
            tm.push(t);
          }
        }
        if (first) tm[lgsN - 1] = '0';
        const cells = [tm[0]];
        for (let j = 1; j < lgsN; j++) cells.push(op[j], tm[j]);
        cells.push('{}={}', r[lgsN].tex());
        return cells.join(' & ');
      }).join(' \\\\[2pt] ') +
      '\\end{array}';
    const m = lgsCells.length;
    const kindNote =
      m > lgsN
        ? '<p class="lede tight">Überbestimmtes System: ' +
          m +
          ' Gleichungen für ' +
          lgsN +
          ' Unbekannte.</p>'
        : m < lgsN
          ? '<p class="lede tight">Unterbestimmtes System: ' +
            m +
            (m === 1 ? ' Gleichung' : ' Gleichungen') +
            ' für ' +
            lgsN +
            ' Unbekannte, es bleibt mindestens ein Parameter frei.</p>'
          : '';
    if (ps.size === 0) {
      PNAME = null;
      const nums = nodes.map((row, i) =>
        row.map(nd => {
          let x;
          try {
            x = num(nd.compile().evaluate(copyScope()));
          } catch (e) {
            throw new Error('Zeile ' + (i + 1) + ': ' + germanError(e));
          }
          if (!isFinite(x)) throw new Error('Zeile ' + (i + 1) + ': kein gültiger Zahlenwert');
          return x;
        })
      );
      const qs = nums.map(r =>
        r.map(x => {
          const q = rat(x, 1e6, 1e-13);
          return q ? new Q(q.p, q.q) : null;
        })
      );
      const A = qs.every(r => r.every(Boolean)) ? qs : nums.map(r => r.map(x => new Fl(x)));
      prev.innerHTML = tex(sysTex(A), true) + kindNote;
      const fr = chooseFree(A, lgsN);
      out.innerHTML =
        gaussBox(A, lgsN, 'Rechenweg (Gauß-Verfahren)', true, fr) +
        '<h3 class="case">Ergebnis</h3>' +
        renderSolution(solveSystem(A, lgsN, fr));
      return;
    }
    PNAME = [...ps][0];
    const A = nodes.map((row, i) =>
      row.map(nd => {
        try {
          return toRF(nd, PNAME);
        } catch (e) {
          throw new Error('Zeile ' + (i + 1) + ': ' + germanError(e));
        }
      })
    );
    prev.innerHTML = tex(sysTex(A), true) + kindNote;
    const frG = chooseFree(A, lgsN);
    const gen = solveSystem(A, lgsN, frG);
    // kritische Parameterwerte: Nullstellen der Pivotelemente und der Nenner
    const polys = gen.pivVals.map(x => x.n);
    gen.restVals.forEach(x => polys.push(x.n));
    A.flat().forEach(x => {
      if (x.d.deg() > 0) polys.push(x.d);
    });
    const crit = [];
    for (const P of polys)
      for (const r of polyRoots(P)) {
        const v = r.q ? r.q.val() : r.x;
        if (!crit.some(c => Math.abs((c.q ? c.q.val() : c.x) - v) < 1e-9)) crit.push(r);
      }
    crit.sort((a, b) => (a.q ? a.q.val() : a.x) - (b.q ? b.q.val() : b.x));
    const ctex = r => (r.q ? r.q.tex() : r.tex);
    let html = gaussBox(A, lgsN, 'Rechenweg (Gauß-Verfahren, allgemein)', true, frG);
    if (gen.rank === lgsN && lgsN === A.length) {
      let det = gen.pivVals.reduce((a, b) => a.mul(b));
      if (gen.swaps % 2) det = det.neg();
      html += resList([['Determinante', tex('\\det A = ' + det.tex(), true)]], true);
    }
    const head = crit.length
      ? crit.map(r => PNAME + ' \\neq ' + ctex(r)).join(',\\; ')
      : PNAME + ' \\in \\mathbb{R}';
    html += '<h3 class="case">Für ' + tex(head) + '</h3>' + renderSolution(gen);
    for (const r of crit) {
      html +=
        '<h3 class="case">Für ' +
        tex(PNAME + ' = ' + ctex(r)) +
        (r.q ? '' : ' <span class="approx">≈ ' + esc(decFmt(r.x).plain) + '</span>') +
        '</h3>';
      const Av = A.map(row => row.map(x => x.at(r)));
      if (Av.some(row => row.some(x => x === null))) {
        html +=
          '<p class="lede tight">Für diesen Wert ist das System nicht definiert (Division durch 0).</p>';
        continue;
      }
      const saved = PNAME,
        label = tex(saved + ' = ' + ctex(r));
      PNAME = null;
      const frV = chooseFree(Av, lgsN);
      html +=
        renderSolution(solveSystem(Av, lgsN, frV)) + gaussBox(Av, lgsN, 'Rechenweg für ' + label, false, frV);
      PNAME = saved;
    }
    out.innerHTML = html;
  } catch (e) {
    prev.innerHTML = '';
    out.innerHTML = errBox(e);
  }
}
