# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español** · [Português](README.pt-BR.md) · [Русский](README.ru.md)

**Demo** · [Probar en línea](https://charlieshu9111.github.io/ngd/) · [Acerca de](https://charlieshu9111.github.io/ngd/intro.html)

![Demo de NGD](assets/NGD-demo.gif)

Diseñador de grafos neuronales: una aplicación de una sola página. Construye una red neuronal en un lienzo y exporta código PyTorch ejecutable.
Este repositorio incluye **dos variantes de la misma aplicación** — una distribución de un solo archivo y un proyecto de varios archivos — generadas desde un único árbol de fuentes, por lo que nunca divergen.

## Funcionalidades

- **Modelado en lienzo** —— arrastrar nodos, conectar puertos, seleccionar nodos *y* aristas con un rectángulo, desplazar/zoom, lienzo infinito, deshacer/rehacer, copiar/pegar, grupos, cajas de anotación.
- **Cada dimensión del tensor es tuya** —— formas en texto libre (`1×3×32×32`, `B×T×128`, `?`, dimensiones simbólicas); cualquier tipo de nodo puede sobrescribir manualmente su forma de entrada/salida.
- **Funciones neuronales reutilizables** —— funciones de tabla de capas, subredes empaquetadas en el lienzo, anidamiento con detección de ciclos, expandir de nuevo al lienzo, importar un proyecto `.ngd` completo como subred anidable.
- **Flujo de control real** —— ramas condicionales (`torch.where` / if-else) y un módulo de bucle `for` auténtico, además de un nodo de código personalizado para cualquier otra operación.
- **Exportación PyTorch en tres modos** —— A prototipo (con etiquetas y notas), B documentación (resumen de arquitectura, notas por nodo, tabla de tasas de aprendizaje), C código mínimo de producción; los `lr_w` / `lr_b` por nodo se exportan como `param_groups()`.
- **Flujo de ida y vuelta** —— exporta pesos/sesgos a `.ngdw` y cárgalos de nuevo; pega código PyTorch simple y recupera un grafo en el lienzo.
- **Informe de validación global** —— discrepancias de forma, nodos aislados, salidas sin conectar, parámetros ilegales, ciclos de dependencia, con un clic para saltar al objeto problemático.
- **Sin instalación, sin servidor** —— abre `index.html` y funciona;totalmente sin conexión.

## Inicio rápido

Abre `index.html` en cualquier navegador moderno. Arrastra un tipo de nodo desde la paleta, conecta los puertos y usa **Exportar código / Export code** para obtener el código fuente PyTorch.

```
ngd/
├─ index.html          ← compilación de un solo archivo (doble clic para ejecutar; cero dependencias, ideal sin conexión)
├─ app/                ← compilación de varios archivos (estructura clara, fácil de ampliar)
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← el único lugar que hay que mantener
│  ├─ template.html        esqueleto de página + todo el CSS (en línea en <style>)
│  ├─ js/*.js              módulos de lógica (numerados según el orden de carga)
│  ├─ build.js             script de compilación
│  ├─ test-*.js            pruebas automatizadas (Playwright + Edge local)
│  └─ test_out/            artefactos de prueba y ejemplos Python generados
└─ .backup/index.original.html   la primera versión (v1), conservada localmente
```

## Compilación

```bash
node .build/build.js            # genera index.html y app/
node .build/build.js --single   # solo el index.html de un solo archivo
node .build/build.js --multi    # solo el proyecto de varios archivos app/
```

El script de compilación ejecuta primero una comprobación de sintaxis `node --check` y se detiene si falla, así que nunca se produce un archivo roto.

## Módulos de lógica (`.build/js/`)

| Módulo | Responsabilidad |
| --- | --- |
| `01-core.js` | Constantes, documentación de nodos, estado, cálculo de formas y puertos, deshacer/rehacer, serialización del estado |
| `01b-view-act.js` | Transformaciones pantalla↔lienzo, compilador de expresiones de funciones de activación |
| `02-render.js` | Renderizado, selección, panel de atributos, alineación y distribución, enlaces de anotación y ordenación |
| `03-files.js` | E/S de proyectos `.ngd`, copiar/pegar, selección por rectángulo en el lienzo, pesos/sesgos |
| `04-dialogs.js` | Editor de funciones, empaquetado, conexión por lotes, distribución de salidas, diálogos de ayuda |
| `05-codegen.js` | Generación de código PyTorch (modo A prototipo / B documentación / C mínimo) |
| `06-validate-import.js` | Informe de validación global de la arquitectura, análisis inverso de PyTorch |
| `07-bindings.js` | Cámara de vista, gestos (arrastrar / rectángulo / conexión / dos dedos), menús, atajos, arranque |
| `08-subnet.js` | Subredes: importar otro proyecto como función anidable, exportar un subgrafo seleccionado |

Los módulos se cargan como etiquetas `<script>` normales en orden y comparten un único ámbito global, por lo que el mismo nombre `const` / `let` de nivel superior no debe aparecer en dos módulos. Referencia los módulos posteriores mediante llamadas a funciones (resueltas en tiempo de ejecución), no directamente en un literal de objeto de nivel superior.

## Por qué conservar la versión de un solo archivo

- Doble clic y funciona — sin servidor local, sin instalación; fácil de enviar por correo o guardar en una unidad, y archivable durante años sin que las rutas se rompan.
- La versión de varios archivos es para trabajar en el código: cambia un módulo en lugar de buscar en un script en línea de 5000 líneas, y encaja naturalmente en el control de versiones.

Ambos artefactos se generan desde las mismas fuentes, así que su comportamiento es idéntico.

## Licencia · License

Este proyecto está bajo la **[Apache License 2.0](LICENSE)**.

- `LICENSE` —— el texto **oficial y sin modificar** de la Apache License 2.0
- `NOTICE.md` —— el formato de aviso estándar del apéndice de la licencia, con copyright y referencia de licencia
- Todos los términos de licencia son los del texto oficial `LICENSE`

Puntos clave de Apache-2.0:

- ✅ Se permiten el uso comercial, el estudio, la modificación y la redistribución (incluidos derivados de código cerrado)
- ⚠️ Las redistribuciones deben conservar `LICENSE`, `NOTICE.md` y los avisos de copyright, e indicar los cambios realizados (§4)
- ⚠️ No se concede licencia de marca; incluye la concesión de patentes del §3 y la cláusula de terminación de patente
- ⚠️ Se proporciona «tal cual», sin garantía de ningún tipo

```
SPDX-License-Identifier: Apache-2.0
```

## Formatos de archivo

| Extensión | Contenido |
| --- | --- |
| `.ngd` | Archivo de proyecto: nodos, aristas, anotaciones, grupos, biblioteca de funciones neuronales, biblioteca de activaciones, pesos/sesgos con tasas de aprendizaje, estado de la vista |
| `.ngdw` | Archivo de pesos/sesgos: `weight` / `bias` y `lr_w` / `lr_b` por nodo |
| `.json` | Datos de escena exportados |
| `.py` | Código de modelo generado (modo A prototipo / B documentación / C mínimo) |

> Compatibilidad: los proyectos antiguos `.nwr` y los archivos de pesos `.nwrw` siguen abriéndose; los guardados nuevos usan siempre `.ngd` / `.ngdw`.

## Formas de nodo · Shape Override

Todos los tipos de nodo pueden declarar manualmente su **forma de entrada y su forma de salida**:

- Dónde: panel de atributos → 「自定义形状 · Shape Override」, dos campos: *forma de entrada* y *forma de salida*;
- Vacío = se deduce de los parámetros (comportamiento anterior); relleno = **tu declaración prevalece**: la forma mostrada en el nodo, la comprobación con los nodos posteriores y el código generado siguen la declaración;
- Los nodos de entrada/salida (I/O) usan el campo existente «forma del tensor»;
- Se aceptan cualquier número de dimensiones y varios separadores (`×` `x` `,` `*`) y se normalizan; se permiten `?` y dimensiones simbólicas (`B` / `T` / `C`), tratadas como «posiblemente compatibles» en la validación;
- **Limpiar** restaura la inferencia automática con un clic;
- Una declaración ilegal (p. ej. `0×3`) se señala en el informe de validación global;
- Un nodo `Reshape` con una forma de salida personalizada exporta directamente esa forma objetivo al código PyTorch.

## Convenciones de interacción (v2.2)

- **Comportamiento de la rueda «auto»**: desplazamiento con dos dedos en trackpad = mover el lienzo; pellizco (Ctrl/⌘ + rueda) = zoom; un paso de rueda de ratón = zoom. El menú *Ver* puede cambiar a *zoom* / *desplazamiento* fijo.
- **Enlaces de anotación**: arrastra un tirador de una de las cuatro esquinas de una anotación a un nodo para conectarlos (varios enlaces por anotación); la lista «nodos conectados» del panel de atributos permite desconectarlos.
- **Ordenar anotaciones**: selecciona varias anotaciones y usa el panel «Alinear y distribuir» o «Ordenar» en el panel de anotaciones; nodos y anotaciones pueden alinearse juntos.
- **Panel de informe**: arrastra su título para moverlo libremente, el borde izquierdo para ajustar el ancho y la esquina inferior derecha para ambos.

## Pruebas

```bash
node .build/test-ui.js        # interacción del lienzo: selección, rectángulo, zoom, conexión, arrastre, deshacer
node .build/test-features.js  # funcionalidades y generación: 3 modos, rama/bucle, empaquetado, pesos, validación, análisis inverso
node .build/test-modals.js    # todos los diálogos
node .build/test-new.js       # botón de empaquetado, gestos de dos dedos, importación de subred, arrastre del panel de informe
node .build/test-mobile.js    # vista móvil y táctil
node .build/test-brand.js     # denominación y formatos .ngd / .ngdw (incl. compatibilidad con .nwr)
node .build/test-shape.js     # formas de entrada / salida personalizadas
node .build/test-v22.js       # desplazamiento a dos dedos, enlaces en esquinas de anotación, panel de informe móvil
```

Las pruebas controlan tu Edge local (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`) y comprueban la sintaxis de cada archivo Python generado con `python -m py_compile`.

---

> Repositorio de origen (Gitee): https://gitee.com/charlieshu/ngd — Este proyecto se publicó originalmente en Gitee; este repositorio es un espejo sincronizado en GitHub.
