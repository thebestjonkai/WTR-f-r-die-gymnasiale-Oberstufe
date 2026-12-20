# Rechenkontrolle – Hinweise für die Arbeit am Projekt

Statische Website zur Kontrolle von Rechnungen im Mathe-Leistungsfach (gymnasiale Oberstufe).
Schreibweise und Verfahren orientieren sich am TI-30X Pro. Keine Build-Schritte, kein Server:
`index.html` im Browser öffnen oder über GitHub Pages ausliefern.

## Aufbau

```
index.html      Nur Markup: Reiter, Eingabefelder, leere Ausgabe-Container
style.css       Alle Styles, gegliedert in 7 Abschnitte (Tokens, Layout, Werkzeugpult, Tabellen, Diagramme, Kurvendiskussion/Gauß/Test, Feinschliff)
js/             Eigene Skripte, klassisch (keine ES-Module), in fester Reihenfolge geladen
favicon.svg     Tab-Symbol (Wurzelzeichen mit Haken auf #1c64a6); favicon-32.png und apple-touch-icon.png
                sind daraus gerastert – bei Änderungen alle drei anpassen
.prettierrc     Formatierung (printWidth 110, einfache Anführungszeichen)
```

### Skripte und Ladereihenfolge

Die Dateien teilen sich den globalen Gültigkeitsbereich. Die Reihenfolge in `index.html` ist wichtig,
weil beim Laden Konstanten angelegt werden (z. B. `M`, `Q0`, `Q1`):

| Datei | Inhalt |
|---|---|
| `01-grundlagen.js` | `$`, `esc`, `tex()` (KaTeX), `store` (localStorage), `state`, Zahlenhilfen: `rat`, `exactTex`, `decFmt`, `V`, `D`, `TX` |
| `02-mathe-kern.js` | math.js-Instanz `M`, eigene Funktionen (Winkelmodus, `log`, `root`, `nCr`, `d/dx`, `∫`, `Σ`, Verteilungen), `preprocess()`, `germanError()` |
| `03-werkzeug-hilfen.js` | `evalNum`, `compileFn` (optional Parameter-Map), `resList`, `errBox`, `debounce`, `latexToTerm` (LaTeX des Formelfelds → Term) |
| `tabelle.js` | Wertetabelle |
| `polynom.js` | `polySolve` (exakte Nullstellen), `polyFromTerm` (freie Eingabe per Interpolation), `calcPoly`, `calcFree` (Term ist kein Polynom bis Grad 4) |
| `lgs.js` | Zahlklassen `Q`, `Fl`, `Poly`, `RF`; `solveSystem`, `chooseFree`, `calcLgs` |
| `gauss.js` | Gauß-Rechenweg als Tabelle (`gaussSteps`, `gaussBox`) |
| `gleichung.js` | Numerischer Löser für beliebige Gleichungen |
| `vektoren.js` | Vektorrechnung im Raum |
| `diagramme.js` | SVG-Helfer, Histogramme (`binomFrame` für Ausschnitt/Maßstab; `drawBinom` → `binomHisto` bzw. `binomOverlay`; `drawHist`), Dichte (`drawNorm`), Herunterladen (`chartDownloads`: CSV/SVG/PNG), ResizeObserver |
| `kurvendiskussion.js` | Graphen von f bis f''' und Stammfunktion F (`drawPoly` mit Modell aus `polyModel` bzw. `fnModel`, Auswahl per Haken `#pshow`), `kurvendiskussion()` für Polynome, `kdFree()` für freie Funktionen |
| `stochastik.js` | Binomialverteilung, Hypothesentest, Histogramm (`calcHist`), Normalverteilung |
| `statistik.js` | Kennwerte, Quartile, Regression |
| `tastatur.js` | Bildschirmtastatur (GeoGebra-artig) für Felder mit Attribut `data-kb` |
| `main.js` | Verdrahtung der Reiter/Schalter und erster Durchlauf (`recalcTools`) |

Neue Funktionen kommen in die Datei des passenden Werkzeugs. Helfer, die mehrere Werkzeuge brauchen,
gehören nach `01-` bis `03-`. Eine neue Datei muss in `index.html` vor `main.js` eingetragen werden.

### Externe Bibliotheken (CDN, feste Versionen)

- math.js 12.4.2 (`predictable: true`, Wurzel aus negativen Zahlen ergibt `NaN` statt komplex)
- KaTeX 0.16.9 mit Stylesheet; `trust` nur für `\htmlClass` (Stiftfarben im Hypothesentest)
- MathLive 0.111.4 (klassisches Skript, global `MathLive`): Formelfeld `<math-field>` für den Funktionsterm.
  Fehlt es, bleibt ein Textfeld (`HAS_MF` in `polynom.js`). Eigenes Menü und eigene Tastatur sind aus.
- Google Fonts: IBM Plex Mono (nur Eingabefelder). Der übrige Text nutzt `KaTeX_Main` aus dem KaTeX-Stylesheet.

## Konventionen

### Anzeige

- Alles außerhalb der Eingabefelder ist im LaTeX-Schriftbild gesetzt, Formeln über `tex()`.
- Erscheinungsbild (`style.css`, Abschnitt 7 „Feinschliff“): Seite mittig, großer Titel, Werkzeugpult mit weichen
  Ecken und leichtem Schatten, Unterreiter als Pillen, Blocküberschriften (`h3.sub`) mit Akzentbalken links,
  Diagramme als Karten. Ein Karoheft/Tafel-Design wurde ausprobiert und verworfen.
- Ausgaben mit **Dezimalkomma** (`0{,}25` in LaTeX, `0,25` im Text); Eingaben mit Punkt.
- Exakte Werte zuerst, Näherung dahinter: `V(x)` liefert „exakt ≈ dezimal“, `D(x)` nur dezimal (für Wahrscheinlichkeiten).
- Punkte als `\left(x\;\middle|\;{y}\right)`. Die y-Koordinate steht in `{}`, damit ein Minus nicht als Rechenzeichen gesetzt wird.
- Intervalle in deutscher Schreibweise: `\left[-3;\, \infty\right[`.
- Farben nur über die CSS-Tokens in `style.css` (helles und dunkles Theme). Diagrammfarben `--c1` bis `--c4` sind mit dem
  Farbsehschwäche-Validator geprüft.
- Alle Diagrammflächen (`.chart`: Histogramme, Normalverteilung, Kurvendiskussion) sind in beiden Themes **immer weiß**;
  dort sind die Tokens auf feste helle Werte gesetzt (`style.css`, Abschnitt 5).
- Jedes Diagramm bekommt am Ende der Zeichenfunktion `chartDownloads(el, name, rows)`: Knöpfe CSV (Semikolon,
  Dezimalkomma, für deutsches Excel), SVG (Stile eingebettet, Legende als Unicode-Text) und PNG (doppelte Auflösung).
- Kurvendiskussion: Haken für F (Stammfunktion mit `C = 0`), f, f', f'', f'''; Vorgabe: nur f an.
  Ohne Haken wird das leere Koordinatensystem gezeichnet (mit Knöpfen und Downloads).
  Alle Graphen **durchgezogen**, nur verschiedene Farben (in `#pchart` eigene Tokens): f blau, f' rot, f'' grün,
  f''' gelb, F türkis – mit dem Farbsehschwäche-Validator als Fünfergruppe geprüft (alle Paare ΔE ≥ 8,3). Weil Gelb
  und Türkis auf Weiß wenig Kontrast haben, trägt jeder Graph am rechten Ende seine Beschriftung (f, f′, …).
  Ist sie nicht eindeutig (`endLabels`: verschoben, Kurvenenden dicht beieinander, fremde Kurve zu nah), entfallen
  die Beschriftungen und rechts neben dem Koordinatensystem steht eine Legende (im SVG, also auch im Download).
  Haken „Legende“ (`#plegend`): von Hand an/aus; bei mehrdeutiger Beschriftung setzt `drawPoly` ihn selbst, außer er
  wurde in dieser Lage abgewählt (`chartState.legOff`, gilt bis die Beschriftung wieder eindeutig ist).
  Haken „farbig“ (`#pcolor`, Vorgabe an); ohne ihn alle Graphen schwarz mit Linienart (Klasse `.bw`):
  f durchgezogen, f′ gestrichelt, f″ gepunktet, f‴ Strich-Punkt, F lang gestrichelt.
  Ausschnitt: Nullstellen, Extrema und Wendepunkte **aller** gewählten Graphen (bei f auch der y-Achsenabschnitt)
  müssen sichtbar sein; x- und y-Bereich ergeben sich aus diesen Punkten plus Rand, steile Äste schneidet der Rand ab.
  Nur wenn alle gewählten Graphen Geraden sind, zählt ihr Verlauf im ganzen x-Bereich.
- Eingabe nur als Term im Formelfeld (`#pc0`, LaTeX in `polyVals[0]`, `polyTerm()` wandelt um); Polynome bis
  Grad 4 erkennt `polyFromTerm` und rechnet exakt. Jeder Einzelbuchstabe außer x, e, i ist ein Parameter
  (`termParams`): Feld plus Schieberegler −10 … 10 (Schritt 0,1, Vorgabe 1) in `#pparams` direkt über dem Graphen, gekoppelt in `main.js`.
  Beim Ziehen nur `drawPolyFast` (einmal je Bild, Ableitungen aus `kdTerm`-Speicher, Ausschnitt festgehalten),
  die volle Rechnung `calcPoly` erst 300 ms nach der letzten Bewegung.
- Enthält der Term sin, cos oder tan (`kdTerm(...).trig`), erscheint „x-Achse: Bogenmaß | Gradmaß | Vielfache von π“
  (`#punit-row`, `polyUnit`, Vorgabe Bogenmaß). Gerechnet wird immer im Bogenmaß; nur die Beschriftung der x-Achse
  (`kdTicks`), Tooltip und CSV-Spalte ändern sich, im Gradmaß zusätzlich alle x-Werte der Kurvendiskussion (N(180°|0)).
- Automatischer Ausschnitt mit gleich skalierten Achsen (`fit` in `drawPoly`: die Achse mit dem größeren Maßstab
  wird aufgeweitet). Mausrad über einer Achse (Linie oder ihre Zahlen) zoomt nur diese Achse, in Stufen ihrer
  Kästchenweite (1, 2, 2,5, 5 …).
- Gitter wie Karopapier: Kästchen **immer quadratisch**, Kantenlänge 0,5 cm bis 1 cm bei 96 px/Zoll (`KD_CM`,
  `kdSteps`); jede Achse hat ihre eigene Kästchenweite, der y-Bereich wird dafür um seine Mitte angepasst (automatisch
  nur vergrößert). Haken „Karos“ (`#pgrid`, Vorgabe an); ohne ihn nur kurze Striche an den beschrifteten Stellen.
  Die Skala (Achsen, Striche, Zahlen mit weißem Rand, alles schwarz) liegt über den Graphen, nur das Gitter darunter.
  Achsennamen frei wählbar (Felder `#pxname`, `#pyname` in der Hakenzeile, Vorgabe x und y; im SVG kursiv).
  Beschriftet wird so dicht wie möglich: jedes, jedes zweite oder ein weiter entferntes Kästchen (`kdLabelStep`;
  x-Zahlen nach gemessener Breite `kdTextW` plus 12 px Luft, y-Zahlen 17 px), bei gleich skalierten
  Achsen auf beiden dieselben Werte.
  PNG-Downloads tragen 192 dpi (`pngDpi`), damit sie in Word in Originalgröße erscheinen.
- Graph der Kurvendiskussion: Knöpfe +, −, „Ursprung zentrieren“, „Automatisch“, „Vollbild“; Mausrad zoomt um den Zeiger,
  Ziehen verschiebt. Touch (Tablet) wie bei Karten-Apps: ein Finger scrollt die Seite (auch über dem Graphen,
  `touch-action: pan-y`), zwei Finger verschieben und zoomen beide Achsen (`kdTouchStart`, Touch-Events mit
  `preventDefault` nur bei zwei Fingern, `gesturestart` gegen den iPad-Seitenzoom), Tippen zeigt die Werte.
  Gesten laufen über window (`kdGestApply`), weil `drawPoly` das SVG bei jeder Bewegung neu aufbaut; die Legende
  über den Reglern wird nur neu gesetzt, wenn sich ihr Inhalt ändert (`chartState.legKey`). Eigener Ausschnitt in
  `chartState.pView` (`null` = automatisch), er bleibt bei Termänderungen erhalten.
  Vollbild (`chartState.pFull`, Klasse `.full` an `#pwrap` = Haken, Einheit, Legende, Regler und Graph; Esc beendet): Seitenverhältnis quadratisch | quer 4 : 3 | hochkant 3 : 4
  (Vorgabe quer), so groß wie das Fenster erlaubt; der Download hat dasselbe Format. Nur hier, nicht bei
  Histogramm und Normalverteilung.
- Funktionsgleichungen (Legende) stehen in `#pleg` über den Parameter-Schiebereglern, nicht im Diagramm; das
  heruntergeladene Bild enthält nur die Graphen mit Beschriftung am Kurvenende. Dateiname (`polyFileName`) aus
  den gezeichneten Graphen in der Reihenfolge F, f, f′ …: `F(x); f(x)=Term; f´(x); f´´(x); f´´´(x)`, Term wie
  eingegeben; ist f nicht gezeichnet, steht `[f(x)=Term]` in eckigen Klammern.
- KaTeX zeichnet Wurzeln als SVG: Diagramm-Regeln und -Abfragen deshalb mit `svg:not(.katex svg)`.
- Freie Funktionen (kein Polynom bis Grad 4, z. B. `x^2·e^x`, `ln(x)`, `sin(x)/x`): f bis f'''
  symbolisch mit `M.derivative` (Winkelfunktionen immer im Bogenmaß), alles andere numerisch im Suchbereich
  „x von / bis“ (Vorgabe −10 bis 10). D aus dem Term (Nenner, `tan` …) und Rasterproben, W je zusammenhängendem
  Stück von D aus Extrema, Randwerten und Grenzwerten; zusätzlich „Verhalten an den Definitionslücken“
  (Polstelle, hebbare Lücke, Asymptoten). Die Stammfunktion F gibt es dort nicht.
- Feld „D =“ (`#pc3`, `polyVals[3]`, `polyDomain` → `polyD`): eigener Definitionsbereich als Intervall in deutscher
  Schreibweise (`[0; 5]`, `]0; inf[`, leer = maximal). Dann läuft auch ein Polynom über `fnModel`/`kdFree`:
  `kdRestrict` macht f bis f''' außerhalb von D zu NaN, so passen sich D (Schnitt mit dem maximalen D), W mit
  Randwerten, Nullstellen, Extrema, Ränder und Symmetrie von selbst an. Endliche Grenzen ersetzen den Suchbereich.
  Im Graphen Randpunkte auf f (`.dend`: ausgefüllt = gehört zu D, hohl = nicht).

### Notationsvorgaben aus dem Unterricht (verbindlich)

- Binomialverteilung: Wahrscheinlichkeiten als `P^{n}_{p}(X \le k)`, Verteilung immer in Worten „X ist B_{n;p}-verteilt“
  (ebenso „X ist N(μ;σ²)-verteilt“), **nie** mit `\sim`.
- Reiter Stochastik zeigt bei der Binomialverteilung nur `P(X = k)`, `P(X \le k)`, `\mu = n \cdot p` und `\sigma`.
- Reiter Stochastik hat die Unterreiter Binomialverteilung, Normalverteilung und Histogramm. „Histogramm“ zeigt nur das
  Histogramm von `B_{n;p}` (Eingaben n, p, k optional), ohne Hypothesentest.
- Hypothesentest in dieser Gliederung:
  1. Kopfzeile: `n`, `H_0`, „X … Anzahl der Treffer“, darunter `\widehat{\alpha}` in Prozent
  2. rot: „Gilt H_0, dann ist X B_{n;p}-verteilt.“
  3. Grenzbestimmung, die zwei Werte um die Grenze grün. Einseitig heißt die Grenze `g`, beidseitig `g_1` und `g_2`
     (rechts: `P(X \ge g) \le … \Leftrightarrow P(X \le g-1) \ge …`)
  4. Ablehnungsbereich `A = \{0, \dots, g_1\} \cup \{g_2, \dots, n\}`. Er heißt `A`, nicht `\overline{A}`; **kein** Annahmebereich
  5. Entscheidungsregel
  6. Überschrift „**Irrtumswahrscheinlichkeit / Fehler 1. Art (Rest-Risiko):** H_0 wird verworfen, obwohl H_0 wahr ist.“,
     darunter `\alpha = … \approx 7{,}4\,\%`
  7. optional per Haken „Fehler 2. Art berechnen“ mit Eingabe `p_1` (muss zu `H_1` passen):
     „Gilt p = p_1, dann ist X B_{n;p_1}-verteilt.“ (rot), dann `\beta = P^{n}_{p_1}(…) \approx …\,\%`
  8. Histogramm; bei aktivem Fehler 2. Art Umschalter „überlagert | untereinander“ (Vorgabe: überlagert):
     - Farben (verbindlich): Verteilung unter H_0 **orange** (`--h0`), deren Balken im Ablehnungsbereich (α) **rot**
       (`--ha`), Verteilung unter p_1 **grün** (`--h1`), Fehler 2. Art β **dunkelblau** (`--hb`),
       **keine** graue Hinterlegung des Ablehnungsbereichs, nur gestrichelte Grenzlinien (`--zone`)
     - überlagert (`binomOverlay`): beide Verteilungen halbtransparent mit Umriss in einem Diagramm,
       Grenzen von A gestrichelt; rot = α (H_0-Balken in A), dunkelblau = β (p_1-Balken außerhalb A)
     - untereinander (`binomHisto` zweimal): zweites Histogramm für `B_{n;p_1}` direkt darunter, beide mit gleicher
       k-Achse und gleichem Maßstab, Unterschrift „Gilt H_0: …“ bzw. „Gilt p = p_1: …“
  - Ohne Fehler 2. Art bleibt das Histogramm blau/orange/türkis.
  - Im Reiter Binomialverteilung wird μ nur berechnet, **nicht** ins Histogramm eingezeichnet. Die violette μ-Linie
    (`--mu`, weißer Rand, Wert in der Legende) gibt es nur im Unterreiter „Histogramm“, und dort nur per Haken
    „Erwartungswert μ einzeichnen“ (`#hmu`, Vorgabe aus).
  - Unterreiter „Histogramm“: Haken für 1σ-, 2σ-, 3σ-Umgebung (`.hsig`, Vorgabe aus). Grenzen **nach innen** runden
    (untere `\lceil \mu - z\sigma \rceil`, obere `\lfloor \mu + z\sigma \rfloor`, auf 0 … n begrenzt). Ausgabe: μ, σ, Intervall
    mit zwei Nachkommastellen und `P^{n}_{p}(a \le X \le b)` dezimal und in Prozent; Hinweis, wenn σ ≤ 3 (Laplace).
    Im Histogramm je Umgebung eine Klammer über den Balken mit gestrichelten Grenzen (`--s1` dunkel bis `--s3` hell).
  - Unterreiter „Histogramm“: unter n, p, k je ein Schieberegler, mit dem Feld gekoppelt (`main.js`, n bis 500,
    p in Schritten von 0,01, k bis n; getippte Werte dürfen darüber hinausgehen, leeres k = Regler abgeschwächt).
    Haken „k-Achse automatisch“ / „y-Achse automatisch“ (Vorgabe an). Abgeschaltet bleibt die Achse stehen und ihre
    Grenzen erscheinen vorausgefüllt in Feldern (`xFix`, `yFix` in `drawHist`); Balken über der y-Grenze werden
    oben abgeschnitten, k über n zählt mit P = 0. Bei fester k-Achse zusätzlich Haken „alle k (0 bis n)“ (`#hxall`):
    die Achse folgt dann n, die Felder von/bis zeigen 0 und n und sind gesperrt.
- Signifikanzniveau: `\widehat{\alpha}`, Irrtumswahrscheinlichkeit: `\alpha`.
- Kurvendiskussion in der Reihenfolge: Definitionsbereich, Wertebereich, Verhalten im Unendlichen
  („für `x \rightarrow \infty`: `f(x) \rightarrow \infty`“, darunter `x \rightarrow -\infty`), Schnittpunkte mit den Achsen,
  lokale Extrema, Wendepunkte, Symmetrie. Achsensymmetrie bedeutet `f(-x) = f(x)`, Punktsymmetrie `f(-x) = -f(x)`.
- LGS-Rechenweg als Tabelle: Kopfzeile `x_1 … x_n`, Strich, Zeilen je Schritt, Strich zwischen den Schritten,
  rechte Seite durch senkrechten Strich getrennt; Zeilenoperationen hell rechts daneben.
- Freie Variablen heißen `t`, `s`, `r` (ohne den Namen eines LGS-Parameters). Gewählt wird die Kombination mit den wenigsten Brüchen (`chooseFree`).

### Tablet

- Alles muss auch per Touch gehen: kein Bedienen nur über Hover oder Mausrad. Tooltips der Diagramme erscheinen
  beim Tippen (`tapToHover` in `diagramme.js`) und bleiben danach stehen.
- `@media (pointer: coarse)` am Ende von `style.css`: Knöpfe, Haken und Regler mindestens etwa 40 px hoch.
- Formelfeld: MathLive öffnet keine Systemtastatur (`inputmode=none`), dafür die eigene Bildschirmtastatur.

## Arbeitsweise

- Nach Änderungen alle Skripte prüfen: `for f in js/*.js; do node --check "$f"; done`
- Formatieren: `npx prettier@3.3.3 --write "js/*.js" style.css index.html`
- Rechenlogik mit bekannten Beispielen prüfen (z. B. `x^3 - 2x^2 - 5x + 6`, Test mit n = 50, p = 1/4, α̂ = 10 %:
  beidseitig g₁ = 7, g₂ = 19, α ≈ 7,4 %) und die Seite im Browser ansehen, auch in schmaler Breite.
- Commits auf Deutsch, Branch `main`, Remote `origin` (GitHub). Die Seite läuft über GitHub Pages aus dem Wurzelverzeichnis.
