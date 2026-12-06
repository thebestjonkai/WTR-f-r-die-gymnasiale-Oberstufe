# Rechenkontrolle – WTR für die gymnasiale Oberstufe

Eine Website zur Kontrolle von Rechnungen im Mathe-Leistungsfach.
Schreibweise und Verfahren sind dem TI-30X Pro nachempfunden.

## Werkzeuge

- **Wertetabelle** – f(x) und g(x) mit Startwert und Schrittweite
- **Gleichungen**
  - Polynome bis Grad 4: exakte Nullstellen, Graphen von f bis f''', vollständige Kurvendiskussion
  - Lineare Gleichungssysteme (1–5 Gleichungen, 2–4 Unbekannte) mit exakten Brüchen, auch mit einem Parameter
    (Fallunterscheidung), Rechenweg im Gauß-Verfahren, geschickte Wahl der freien Variablen
  - Numerischer Löser für beliebige Gleichungen
- **Vektoren** – Skalar- und Kreuzprodukt, Beträge, Winkel, Flächen, Spatprodukt und Volumen
- **Stochastik** – Binomialverteilung ($P^n_p$, σ, Histogramm), Hypothesentest mit Signifikanzniveau $\widehat{\alpha}$,
  Entscheidungsregel, Irrtumswahrscheinlichkeit und (zuschaltbar) Fehler 2. Art β; Normalverteilung mit Dichtekurve
- **Statistik** – Mittelwert, Standardabweichung, Quartile, lineare Regression

## Benutzung

`index.html` im Browser öffnen. Eine Internetverbindung wird benötigt (math.js, KaTeX und Schriften werden per CDN geladen).
Über GitHub Pages lässt sich die Seite direkt veröffentlichen.

## Aufbau

```
index.html   Markup
style.css    Styles
js/          ein Skript pro Werkzeug (Ladereihenfolge siehe CLAUDE.md)
CLAUDE.md    Aufbau, Konventionen und Notationsvorgaben
```

Kein Produkt von Texas Instruments.
