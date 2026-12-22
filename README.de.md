# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md)

**Demo** · [Online ausprobieren](https://charlieshu9111.github.io/ngd/) · [Über das Projekt](https://charlieshu9111.github.io/ngd/intro.html)

![NGD Demo](assets/NGD-demo.gif)

Neuronaler Graph-Designer: eine Single-Page-Anwendung. Bauen Sie ein neuronales Netz auf einer Zeichenfläche und exportieren Sie ausführbaren PyTorch-Code.
Dieses Verzeichnis enthält **zwei Varianten derselben Anwendung** — eine Einzeldatei-Distribution und ein Mehrdatei-Projekt — die aus einer gemeinsamen Quelle erzeugt werden und sich daher nie unterscheiden.

## Funktionen

- **Modellieren auf der Zeichenfläche** —— Knoten ziehen, Ports verbinden, Knoten *und* Kanten per Rahmen auswählen, verschieben/zoomen, unendliche Zeichenfläche, Rückgängig/Wiederholen, Kopieren/Einfügen, Gruppen, Anmerkungsfelder.
- **Jede Tensor-Dimension gehört Ihnen** —— Formen als Freitext (`1×3×32×32`, `B×T×128`, `?`, symbolische Dimensionen); jeder Knotentyp kann seine Ein-/Ausgabeform manuell überschreiben.
- **Wiederverwendbare neuronale Funktionen** —— Layer-Tabellenfunktionen, auf der Zeichenfläche gepackte Subnetze, Verschachtelung mit Zyklus-Erkennung, Zurückklappen auf die Zeichenfläche, Import eines gesamten `.ngd`-Projekts als verschachtelbares Subnetz.
- **Echte Kontrollflüsse** —— Bedingungsverzweigungen (`torch.where` / if-else) und ein echtes `for`-Schleifenmodul, plus ein Code-Knoten für alles andere.
- **PyTorch-Export in drei Modi** —— A Prototyp (mit Beschriftungen und Notizen), B Dokumentation (Architekturübersicht, Notizen pro Knoten, Tabelle der Lernraten), C minimaler Produktionscode; `lr_w` / `lr_b` pro Knoten werden als `param_groups()` exportiert.
- **Rundlauf-Workflow** —— Gewichte/Biases nach `.ngdw` exportieren und wieder laden; einfachen PyTorch-Code einfügen und daraus einen Graphen auf der Zeichenfläche erhalten.
- **Globaler Validierungsbericht** —— Formabweichungen, isolierte Knoten, nicht verbundene Ausgänge, ungültige Parameter, Abhängigkeitszyklen — mit einem Klick zum betroffenen Objekt springen.
- **Keine Installation, kein Server** —— `index.html` öffnen und loslegen; vollständig offline nutzbar.

## Schnellstart

Öffnen Sie `index.html` in einem beliebigen modernen Browser. Ziehen Sie einen Knotentyp aus der Palette, verbinden Sie die Ports und nutzen Sie **Code exportieren / Export code**, um den PyTorch-Quellcode zu erhalten.

```
ngd/
├─ index.html          ← Einzeldatei-Build (Doppelklick zum Start; null Abhängigkeiten, offline geeignet)
├─ app/                ← Mehrdatei-Build (klare Struktur, leicht erweiterbar)
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← der einzige Ort, der bearbeitet werden muss
│  ├─ template.html        Seitengrundgerüst + gesamtes CSS (inline in <style>)
│  ├─ js/*.js              Logikmodule (nach Lade Reihenfolge nummeriert)
│  ├─ build.js             Build-Skript
│  ├─ test-*.js            automatisierte Tests (Playwright + lokales Edge)
│  └─ test_out/            Testergebnisse und erzeugte Python-Beispiele
└─ .backup/index.original.html   die allererste Version (v1), lokal aufbewahrt
```

## Build

```bash
node .build/build.js            # erzeugt index.html und app/
node .build/build.js --single   # nur die Einzeldatei index.html
node .build/build.js --multi    # nur das Mehrdatei-Projekt app/
```

Das Build-Skript führt zuerst eine `node --check`-Syntaxprüfung durch und bricht bei Fehlern ab, sodass nie eine defekte Datei entsteht.

## Logikmodule (`.build/js/`)

| Modul | Aufgabe |
| --- | --- |
| `01-core.js` | Konstanten, Knoten-Referenzdokumentation, Zustand, Form- und Port-Berechnung, Rückgängig/Wiederholen, Zustandsserialisierung |
| `01b-view-act.js` | Bildschirm↔Zeichenflächen-Koordinatentransformation, Compiler für Aktivierungsfunktionsausdrücke |
| `02-render.js` | Rendern, Auswahl, Attributbereich, Ausrichten und Verteilen, Anmerkungsverbindungen und Aufräumen |
| `03-files.js` | `.ngd`-Projekt-E/A, Kopieren/Einfügen, Rahmenauswahl auf der Zeichenfläche, Gewichte/Biases |
| `04-dialogs.js` | Funktionseditor, Packen, Stapelverbindung, Ausgabeaufteilung, Hilfedialoge |
| `05-codegen.js` | PyTorch-Codeerzeugung (Modus A Prototyp / B Dokumentation / C minimal) |
| `06-validate-import.js` | Globale Architekturvalidierung, PyTorch-Rückwärtsanalyse |
| `07-bindings.js` | Ansichtskamera, Gesten (Ziehen / Rahmen / Verbindung / zwei Finger), Menüs, Kürzel, Initialisierung |
| `08-subnet.js` | Subnetze: anderes Projekt als verschachtelbare Funktion importieren, ausgewählten Teilgraphen exportieren |

Module werden als einfache `<script>`-Tags in Reihenfolge geladen und teilen einen globalen Gültigkeitsbereich. Daher darf derselbe Top-Level-`const` / `let`-Name nicht in zwei Modulen vorkommen. Verweisen Sie auf spätere Module über Funktionsaufrufe (zur Laufzeit aufgelöst), nicht direkt in einem Top-Level-Objektliteral.

## Warum die Einzeldatei-Version behalten

- Doppelklick und los — kein lokaler Server, keine Installation; per E-Mail oder Laufwerk leicht zu teilen und über Jahre archivierbar, ohne dass Pfade brechen.
- Die Mehrdatei-Version dient der Code-Arbeit: ändern Sie ein Modul, statt in einem 5000-Zeilen-Inline-Skript zu suchen, und sie fügt sich natürlich in die Versionsverwaltung ein.

Beide Artefakte werden aus denselben Quellen erzeugt, ihr Verhalten ist also identisch.

## Lizenz · License

Dieses Projekt steht unter der **[Apache License 2.0](LICENSE)**.

- `LICENSE` —— der **offizielle, unveränderte** Text der Apache License 2.0
- `NOTICE.md` —— das Standard-Hinweisformat aus dem Anhang der Lizenz, mit Urheberrecht und Lizenzverweis
- Alle Lizenzbedingungen entsprechen dem offiziellen `LICENSE`-Text

Kernpunkte von Apache-2.0:

- ✅ Kommerzielle Nutzung, Studium, Änderung und Weiterverbreitung erlaubt (einschließlich Closed-Source-Ableitungen)
- ⚠️ Bei Weiterverbreitung müssen `LICENSE`, `NOTICE.md` und die Urheberrechtshinweise erhalten bleiben und Änderungen genannt werden (§4)
- ⚠️ Keine Markenrechtsgewährung; enthält die Patentgewährung aus §3 und die Patent-Kündigungsklausel
- ⚠️ Bereitgestellt „wie besehen", ohne jegliche Gewährleistung

```
SPDX-License-Identifier: Apache-2.0
```

## Dateiformate

| Endung | Inhalt |
| --- | --- |
| `.ngd` | Projektdatei: Knoten, Kanten, Anmerkungen, Gruppen, Bibliothek neuronaler Funktionen, Aktivierungsbibliothek, Gewichte/Biases mit Lernraten, Ansichtszustand |
| `.ngdw` | Gewichte/Biases-Datei: `weight` / `bias` sowie `lr_w` / `lr_b` pro Knoten |
| `.json` | Exportierte Szenendaten |
| `.py` | Erzeugter Modellcode (Modus A Prototyp / B Dokumentation / C minimal) |

> Abwärtskompatibilität: alte `.nwr`-Projekte und `.nwrw`-Gewichtsdateien lassen sich weiterhin öffnen; neue Speicherungen verwenden immer `.ngd` / `.ngdw`.

## Knotenformen · Shape Override

Jeder Knotentyp kann seine **Eingabeform und Ausgabeform** manuell deklarieren:

- Wo: Attributbereich → 「自定义形状 · Shape Override」, zwei Felder: *Eingabeform* und *Ausgabeform*;
- leer = aus Parametern abgeleitet (bisheriges Verhalten); ausgefüllt = **Ihre Deklaration gilt**: die am Knoten angezeigte Form, die Formprüfung mit nachgelagerten Knoten und der erzeugte Code folgen der Deklaration;
- Ein-/Ausgabeknoten (I/O) nutzen das vorhandene Feld „Tensorform";
- beliebig viele Dimensionen und mehrere Trennzeichen (`×` `x` `,` `*`) werden akzeptiert und normalisiert; `?` und symbolische Dimensionen (`B` / `T` / `C`) sind erlaubt und werden bei der Validierung als „möglicherweise kompatibel" behandelt;
- **Löschen** stellt die automatische Ableitung mit einem Klick wieder her;
- eine ungültige Deklaration (z. B. `0×3`) wird im globalen Validierungsbericht gemeldet;
- ein `Reshape`-Knoten mit benutzerdefinierter Ausgabeform exportiert diese Zielform direkt in den PyTorch-Code.

## Interaktionskonventionen (v2.2)

- **Mausrad-Verhalten „auto"**: Trackpad-Zwei-Finger-Scrollen = Zeichenfläche verschieben; Trackpad-Pinch (Ctrl/⌘ + Rad) = Zoomen; eine Mausrad-Raste = Zoomen. Das Menü *Ansicht* kann auf festes *Zoomen* / *Verschieben* umgestellt werden.
- **Anmerkungsverbindungen**: ziehen Sie einen Griff aus einer der vier Ecken einer Anmerkung auf einen Knoten, um sie zu verbinden (mehrere Verbindungen pro Anmerkung möglich); die Liste „Verbundene Knoten" im Attributbereich allows das Trennen.
- **Anmerkungen aufräumen**: wählen Sie mehrere Anmerkungen und nutzen Sie das Panel „Ausrichten und Verteilen" oder „Aufräumen" im Anmerkungsbereich; Knoten und Anmerkungen können gemeinsam ausgerichtet werden.
- **Berichtsbereich**: ziehen Sie die Titelleiste zum freien Verschieben, den linken Rand zum Anpassen der Breite, die untere rechte Ecke für beides.

## Tests

```bash
node .build/test-ui.js        # Zeichenflächen-Interaktion: Auswahl, Rahmen, Zoom, Verbindung, Ziehen, Rückgängig
node .build/test-features.js  # Funktionen und Codeerzeugung: 3 Modi, Verzweigung/Schleife, Packen, Gewichte, Validierung, Rückwärtsanalyse
node .build/test-modals.js    # alle Dialoge
node .build/test-new.js       # Packen-Schaltfläche, Zwei-Finger-Gesten, Subnetz-Import, Verschieben des Berichtsbereichs
node .build/test-mobile.js    # mobile Ansicht und Touch
node .build/test-brand.js     # Namensgebung und .ngd / .ngdw-Formate (inkl. alter .nwr-Kompatibilität)
node .build/test-shape.js     # benutzerdefinierte Ein-/Ausgabeformen
node .build/test-v22.js       # Zwei-Finger-Verschieben, Anmerkungs-Eckenverbindungen, freier Berichtsbereich
```

Die Tests steuern Ihr lokales Edge (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`) und prüfen jede erzeugte Python-Datei mit `python -m py_compile` auf Syntaxfehler.

---

> Quellrepository (Gitee): https://gitee.com/charlieshu/ngd — Dieses Projekt wurde zuerst auf Gitee veröffentlicht; dieses Repository ist ein synchronisierter Spiegel auf GitHub.
