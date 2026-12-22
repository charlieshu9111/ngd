# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md)

**Démo** · [Essayer en ligne](https://charlieshu9111.github.io/ngd/) · [À propos](https://charlieshu9111.github.io/ngd/intro.html)

![Démo NGD](assets/NGD-demo.gif)

Concepteur de graphes neuronaux : une application monopage. Construisez un réseau de neurones sur un canevas, puis exportez du code PyTorch exécutable.
Ce dépôt fournit **deux variantes de la même application** — une distribution monofichier et un projet multifichier — générées depuis une seule arborescence source, donc toujours identiques.

## Fonctionnalités

- **Modélisation sur canevas** —— glisser des nœuds, relier les ports, sélectionner nœuds *et* arêtes par rectangle, déplacement/zoom, canevas infini, annuler/rétablir, copier/coller, groupes, boîtes d'annotation.
- **Chaque dimension de tenseur est à vous** —— formes en texte libre (`1×3×32×32`, `B×T×128`, `?`, dimensions symboliques) ; tout type de nœud peut redéfinir manuellement sa forme d'entrée/sortie.
- **Fonctions neuronales réutilisables** —— fonctions de table de couches, sous-réseaux empaquetés sur le canevas, imbrication avec détection de cycles, dépliage vers le canevas, import d'un projet `.ngd` entier comme sous-réseau imbricable.
- **Vrais flux de contrôle** —— branches conditionnelles (`torch.where` / if-else) et un vrai module de boucle `for`, plus un nœud de code personnalisé pour tout le reste.
- **Export PyTorch en trois modes** —— A prototype (avec libellés et notes), B documentation (vue d'ensemble de l'architecture, notes par nœud, tableau des taux d'apprentissage), C code minimal de production ; les `lr_w` / `lr_b` par nœud sont exportés en `param_groups()`.
- **Aller-retour** —— exportez poids/biais vers `.ngdw` et rechargez-les ; collez du code PyTorch simple et récupérez un graphe sur le canevas.
- **Rapport de validation global** —— incohérences de forme, nœuds isolés, sorties non connectées, paramètres illégaux, cycles de dépendance, avec un clic pour sauter à l'objet fautif.
- **Aucune installation, aucun serveur** —— ouvrez `index.html` et ça tourne ; fonctionne entièrement hors ligne.

## Démarrage rapide

Ouvrez `index.html` dans n'importe quel navigateur moderne. Glissez un type de nœud depuis la palette, reliez les ports, puis utilisez **Exporter le code / Export code** pour obtenir le code source PyTorch.

```
ngd/
├─ index.html          ← version monofichier (double-clic pour lancer ; zéro dépendance, adaptée au hors-ligne)
├─ app/                ← version multifichier (structure claire, facile à étendre)
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← le seul endroit à modifier
│  ├─ template.html        structure de page + tout le CSS (en ligne dans <style>)
│  ├─ js/*.js              modules logiques (numérotés selon l'ordre de chargement)
│  ├─ build.js             script de construction
│  ├─ test-*.js            tests automatisés (Playwright + Edge local)
│  └─ test_out/            artefacts de test et exemples Python générés
└─ .backup/index.original.html   la toute première version (v1), conservée localement
```

## Construction

```bash
node .build/build.js            # génère index.html et app/
node .build/build.js --single   # uniquement le index.html monofichier
node .build/build.js --multi    # uniquement le projet multifichier app/
```

Le script lance d'abord une vérification de syntaxe `node --check` et s'arrête en cas d'échec : aucun fichier cassé n'est jamais produit.

## Modules logiques (`.build/js/`)

| Module | Rôle |
| --- | --- |
| `01-core.js` | Constantes, documentation des nœuds, état, calcul des formes et ports, annuler/rétablir, sérialisation de l'état |
| `01b-view-act.js` | Transformations écran↔canevas, compilateur d'expressions de fonctions d'activation |
| `02-render.js` | Rendu, sélection, panneau d'attributs, alignement et répartition, liens d'annotation et rangement |
| `03-files.js` | E/S des projets `.ngd`, copier/coller, sélection par rectangle sur le canevas, poids/biais |
| `04-dialogs.js` | Éditeur de fonctions, empaquetage, connexion en lot, répartition des sorties, boîtes d'aide |
| `05-codegen.js` | Génération de code PyTorch (mode A prototype / B documentation / C minimal) |
| `06-validate-import.js` | Rapport de validation globale de l'architecture, analyse inverse de PyTorch |
| `07-bindings.js` | Caméra de vue, gestes (glisser / rectangle / liaison / deux doigts), menus, raccourcis, initialisation |
| `08-subnet.js` | Sous-réseaux : importer un autre projet comme fonction imbricable, exporter un sous-graphe sélectionné |

Les modules se chargent comme de simples balises `<script>` et partagent une portée globale unique : le même nom de `const` / `let` au niveau supérieur ne doit donc pas apparaître dans deux modules. Référencez les modules suivants via des appels de fonction (résolus à l'exécution), pas directement dans un littéral d'objet au niveau supérieur.

## Pourquoi conserver la version monofichier

- Double-clic et ça marche — aucun serveur local, aucune installation ; facile à envoyer par e-mail ou à déposer sur un disque, et archivable pendant des années sans casser les chemins.
- La version multifichier sert à travailler sur le code : modifiez un module au lieu de fouiller dans un script en ligne de 5000 lignes, et elle s'intègre naturellement au contrôle de version.

Les deux artefacts sont générés depuis les mêmes sources : leur comportement est donc identique.

## Licence · License

Ce projet est sous **[Apache License 2.0](LICENSE)**.

- `LICENSE` —— le texte **officiel et non modifié** de la Apache License 2.0
- `NOTICE.md` —— le format de notification standard de l'annexe de la licence, avec copyright et référence de licence
- Tous les termes de licence sont ceux du texte officiel `LICENSE`

Points clés d'Apache-2.0 :

- ✅ Utilisation commerciale, étude, modification et redistribution autorisées (y compris les dérivés propriétaires)
- ⚠️ Les redistributions doivent conserver `LICENSE`, `NOTICE.md` et les avis de copyright, et indiquer les modifications apportées (§4)
- ⚠️ Aucune concession de marque ; inclut la concession de brevet de l'article 3 et la clause de cessation de brevet
- ⚠️ Fourni « en l'état », sans aucune garantie

```
SPDX-License-Identifier: Apache-2.0
```

## Formats de fichiers

| Extension | Contenu |
| --- | --- |
| `.ngd` | Fichier de projet : nœuds, arêtes, annotations, groupes, bibliothèque de fonctions neuronales, bibliothèque d'activations, poids/biais avec taux d'apprentissage, état de la vue |
| `.ngdw` | Fichier de poids/biais : `weight` / `bias` et `lr_w` / `lr_b` par nœud |
| `.json` | Données de scène exportées |
| `.py` | Code de modèle généré (mode A prototype / B documentation / C minimal) |

> Rétrocompatibilité : les anciens projets `.nwr` et fichiers de poids `.nwrw` s'ouvrent toujours ; les nouvelles sauvegardes utilisent `.ngd` / `.ngdw`.

## Formes des nœuds · Shape Override

Chaque type de nœud peut déclarer manuellement sa **forme d'entrée et sa forme de sortie** :

- Où : panneau d'attributs → 「自定义形状 · Shape Override」, deux champs : *forme d'entrée* et *forme de sortie* ;
- Vide = déduit des paramètres (comportement habituel) ; rempli = **votre déclaration prévaut** : la forme affichée sur le nœud, la vérification avec les nœuds aval et le code généré suivent la déclaration ;
- Les nœuds d'entrée/sortie (I/O) utilisent le champ existant « forme du tenseur » ;
- Nombre quelconque de dimensions et plusieurs séparateurs (`×` `x` `,` `*`) acceptés et normalisés ; `?` et dimensions symboliques (`B` / `T` / `C`) autorisés et traités comme « potentiellement compatibles » lors de la validation ;
- **Effacer** restaure l'inférence automatique en un clic ;
- Une déclaration illégale (ex. `0×3`) est signalée par le rapport de validation global ;
- Un nœud `Reshape` avec une forme de sortie personnalisée exporte directement cette forme cible dans le code PyTorch.

## Conventions d'interaction (v2.2)

- **Comportement de la molette « auto »** : défilement à deux doigts sur trackpad = déplacer le canevas ; pincement (Ctrl/⌘ + molette) = zoom ; un cran de molette = zoom. Le menu *Affichage* peut passer en mode *zoom* / *déplacement* fixe.
- **Liens d'annotation** : faites glisser une poignée d'un des quatre coins d'une annotation vers un nœud pour les relier (plusieurs liens par annotation) ; la liste « nœuds connectés » du panneau d'attributs permet de défaire le lien.
- **Rangement des annotations** : sélectionnez plusieurs annotations et utilisez le panneau « Alignement et répartition » ou le bouton « Ranger » du panneau d'annotation ; nœuds et annotations peuvent être alignés ensemble.
- **Panneau de rapport** : faites glisser son en-tête pour le déplacer librement, son bord gauche pour ajuster la largeur, son coin inférieur droit pour les deux.

## Tests

```bash
node .build/test-ui.js        # interaction du canevas : sélection, rectangle, zoom, liaison, glisser, annuler
node .build/test-features.js  # fonctionnalités et génération : 3 modes, branche/boucle, empaquetage, poids, validation, analyse inverse
node .build/test-modals.js    # toutes les boîtes de dialogue
node .build/test-new.js       # bouton d'empaquetage, gestes à deux doigts, import de sous-réseau, déplacement du panneau de rapport
node .build/test-mobile.js    # affichage mobile et tactile
node .build/test-brand.js     # dénomination et formats .ngd / .ngdw (y compris compatibilité .nwr)
node .build/test-shape.js     # formes d'entrée / sortie personnalisées
node .build/test-v22.js       # défilement à deux doigts, liens aux coins d'annotation, panneau de rapport mobile
```

Les tests pilotent votre Edge local (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`) et vérifient la syntaxe de chaque fichier Python généré avec `python -m py_compile`.

---

> Dépôt source (Gitee) : https://gitee.com/charlieshu/ngd — Ce projet a été publié à l'origine sur Gitee ; ce dépôt est un miroir synchronisé sur GitHub.
