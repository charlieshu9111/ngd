# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md)

**Live Demo** · [Try online](https://charlieshu9111.github.io/ngd/) · [About / 介绍](https://charlieshu9111.github.io/ngd/intro.html)

![NGD demo](assets/NGD-demo.gif)

A single-page visual designer for neural networks: build the architecture on a canvas, then export runnable PyTorch code.
This repository ships **two builds of the same application** — a single-file distribution and a multi-file project — generated from one source tree, so they never drift apart.

## Features

- **Canvas modelling** — drag nodes, wire ports, marquee-select nodes *and* edges, pan/zoom, infinite canvas, undo/redo, copy/paste, groups, annotation boxes.
- **Every tensor dimension is yours** — shapes are free-form (`1×3×32×32`, `B×T×128`, `?`, symbolic dims); any node type can override its input/output shape by hand.
- **Reusable neural functions** — layer-table functions, canvas-packed sub-networks, nesting with cycle detection, expand back to the canvas, import a whole `.ngd` project as a nestable sub-network.
- **Real control flow** — condition branches (`torch.where` / if-else) and a genuine `for`-loop module, plus a custom-code node for anything else.
- **PyTorch export in three modes** — A prototype (with labels & notes), B documentation (architecture overview, per-node notes, learning-rate table), C minimal production code; plus per-node `lr_w` / `lr_b` exported as `param_groups()`.
- **Round-trip** — export weights/biases to `.ngdw` and load them back; import simple PyTorch source and get a canvas graph back.
- **Global validation report** — shape mismatches, isolated nodes, dead ends, illegal parameters, dependency cycles, with one click to jump to the offending object.
- **No install, no server** — open `index.html` and it runs; works fully offline.

## Quick start

Open `index.html` in any modern browser — that's it. Drag a node type from the shelf, connect ports, then use **导出代码 / Export code** to get PyTorch source.

```
ngd/
├─ index.html          ← single-file build (double-click to run; zero dependencies, offline friendly)
├─ app/                ← multi-file build (clear structure, easy to extend)
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← the one place to edit
│  ├─ template.html        page shell + all CSS (inlined in <style>)
│  ├─ js/*.js              logic modules (numbered in load order)
│  ├─ build.js             build script
│  ├─ test-*.js            automated tests (Playwright + local Edge)
│  └─ test_out/            test artifacts and generated Python samples
└─ .backup/index.original.html   the very first version (v1), kept locally
```

## Build

```bash
node .build/build.js            # generate both index.html and app/
node .build/build.js --single   # only the single-file index.html
node .build/build.js --multi    # only the multi-file project app/
```

The build runs a `node --check` syntax pass first and aborts on failure, so a broken bundle is never produced.

## Logic modules (`.build/js/`)

| Module | Responsibility |
| --- | --- |
| `01-core.js` | Constants, node reference docs, state, shape & port math, undo/redo, state serialisation |
| `01b-view-act.js` | Screen↔canvas coordinate transforms, activation-expression compiler |
| `02-render.js` | Rendering, selection, attribute panel, align & distribute, annotation links & tidy-up |
| `03-files.js` | `.ngd` project I/O, copy/paste, canvas marquee picking, weights/biases |
| `04-dialogs.js` | Function editor, packaging, batch connect, output fan-out, help dialogs |
| `05-codegen.js` | PyTorch code generation (mode A prototype / B documentation / C minimal) |
| `06-validate-import.js` | Global architecture validation report, PyTorch reverse parsing |
| `07-bindings.js` | View camera, gestures (drag / marquee / wire / two-finger), menus, shortcuts, bootstrap |
| `08-subnet.js` | Sub-networks: import another project as a nestable function, export a selected subgraph |

Modules load as plain `<script>` tags and share one global scope, so the same top-level `const` / `let` name must not appear in two modules; reference later modules through function calls (resolved at call time), not by naming them inside a top-level object literal.

## Why keep the single-file build

- Double-click and it runs — no local server, no install; easy to mail, to drop on a drive, and safe to archive for years without breaking paths.
- The multi-file build is for working on the code: change one module instead of hunting through a 5000-line inline script, and it fits naturally into version control.

Both artifacts are generated from the same sources, so their behaviour is identical.

## License · License

This project is licensed under the **[Apache License 2.0](LICENSE)**.

- `LICENSE` — the **official, unmodified** Apache License 2.0 text
- `NOTICE.md` — the standard notice format used in the license's appendix, with the copyright and license reference
- All licensing terms are those of the official `LICENSE` text

Highlights of Apache-2.0:

- ✅ Commercial use, study, modification and redistribution are permitted (including closed-source derivatives)
- ⚠️ Redistributions must keep `LICENSE`, `NOTICE.md` and the copyright notices, and must state the changes you made (§4)
- ⚠️ No trademark grant; includes the §3 patent grant and patent-termination clause
- ⚠️ Provided "as is", without warranties of any kind

```
SPDX-License-Identifier: Apache-2.0
```

## File formats

| Extension | Contents |
| --- | --- |
| `.ngd` | Project file: nodes, edges, annotations, groups, neural-function library, activation library, weights/biases with learning rates, view state |
| `.ngdw` | Weights & biases file: per-node `weight` / `bias` plus `lr_w` / `lr_b` |
| `.json` | Exported scene data |
| `.py` | Generated model code (mode A prototype / B documentation / C minimal) |

> Backwards compatible: legacy `.nwr` projects and `.nwrw` weight files still open; everything is saved as `.ngd` / `.ngdw` now.

## Node shapes · Shape Override

Every node type can declare its **input shape and output shape** by hand:

- Where: attribute panel → **「自定义形状 · Shape Override」**, with two fields: *input shape* and *output shape*;
- Leave blank = inferred from the parameters (previous behaviour); fill it in = **your declaration wins**: the shape shown on the node, the shape check against downstream nodes and the generated code all follow the declaration;
- I/O nodes use the existing *tensor shape* field instead;
- Any number of dimensions; separators `×` `x` `,` `*` are all accepted and normalised; `?` and symbolic dims (`B` / `T` / `C`) are allowed and treated as "possibly compatible" during validation;
- **Clear override** restores automatic inference in one click;
- An illegal declaration (e.g. `0×3`) is reported by the global validation report;
- A `Reshape` node with a custom output shape exports that target shape straight into the PyTorch code.

## Interaction conventions (v2.2)

- **Wheel behaviour "auto"**: trackpad two-finger scroll = pan the canvas; trackpad pinch (Ctrl/⌘ + wheel) = zoom; a mouse wheel notch = zoom. The *View* menu can switch to fixed *zoom* / *pan*.
- **Annotation links**: drag a handle from any of the four corners of an annotation onto a node to connect them (many links per annotation); the attribute panel lists the linked nodes and can unlink them.
- **Tidying annotations**: select several annotations to align & distribute them with the *Align & Distribute* panel, or hit *Tidy up* in the annotation panel; nodes and annotations can be aligned together.
- **Report panel**: drag its header to move it anywhere, the left edge to resize the width, the bottom-right corner for both.

## Tests

```bash
node .build/test-ui.js        # canvas interaction: select, marquee, zoom, wiring, drag, undo
node .build/test-features.js  # features & codegen: three modes, branch/loop, packaging, weights, validation, reverse import
node .build/test-modals.js    # every dialog
node .build/test-new.js       # packaging button, two-finger gestures, sub-network import, report-panel dragging
node .build/test-mobile.js    # mobile viewport & touch
node .build/test-brand.js     # branding, .ngd / .ngdw formats (incl. legacy .nwr compatibility)
node .build/test-shape.js     # custom input / output shapes
node .build/test-v22.js       # trackpad two-finger pan, annotation corner links, free-moving report panel
```

The tests drive your local Edge (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`) and syntax-check every generated Python file with `python -m py_compile`.

---

> Source repository (Gitee): https://gitee.com/charlieshu/ngd — Originally published on Gitee; this repository is a synced mirror on GitHub.
