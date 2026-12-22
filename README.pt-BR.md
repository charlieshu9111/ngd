# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · **Português** · [Русский](README.ru.md)

**Demo** · [Testar online](https://charlieshu9111.github.io/ngd/) · [Sobre](https://charlieshu9111.github.io/ngd/intro.html)

![Demo do NGD](assets/NGD-demo.gif)

Designer de grafos neurais: uma aplicação de página única. Construa uma rede neural em uma tela e exporte código PyTorch executável.
Este repositório traz **duas variantes da mesma aplicação** — uma distribuição de arquivo único e um projeto de múltiplos arquivos — geradas a partir de uma única árvore de fontes, portanto nunca divergem.

## Funcionalidades

- **Modelagem na tela** —— arrastar nós, conectar portas, selecionar nós *e* arestas por retângulo, mover/zoom, tela infinita, desfazer/refazer, copiar/colar, grupos, caixas de anotação.
- **Cada dimensão do tensor é sua** —— formas em texto livre (`1×3×32×32`, `B×T×128`, `?`, dimensões simbólicas); qualquer tipo de nó pode sobrescrever manualmente sua forma de entrada/saída.
- **Funções neurais reutilizáveis** —— funções de tabela de camadas, sub-redes empacotadas na tela, aninhamento com detecção de ciclos, expandir de volta à tela, importar um projeto `.ngd` inteiro como sub-rede aninhável.
- **Fluxo de controle real** —— ramificações condicionais (`torch.where` / if-else) e um módulo de laço `for` de verdade, além de um nó de código personalizado para qualquer outra operação.
- **Exportação PyTorch em três modos** —— A protótipo (com rótulos e notas), B documentação (visão geral da arquitetura, notas por nó, tabela de taxas de aprendizado), C código mínimo de produção; `lr_w` / `lr_b` por nó são exportados como `param_groups()`.
- **Fluxo de ida e volta** —— exporte pesos/vieses para `.ngdw` e recarregue-os; cole código PyTorch simples e obtenha um grafo na tela.
- **Relatório de validação global** —— incompatibilidades de forma, nós isolados, saídas não conectadas, parâmetros inválidos, ciclos de dependência, com um clique para ir até o objeto problemático.
- **Sem instalação, sem servidor** —— abra `index.html` e funciona; totalmente offline.

## Início rápido

Abra `index.html` em qualquer navegador moderno. Arraste um tipo de nó da paleta, conecte as portas e use **Exportar código / Export code** para obter o código-fonte PyTorch.

```
ngd/
├─ index.html          ← build de arquivo único (duplo clique para executar; zero dependências, ótimo para offline)
├─ app/                ← build de múltiplos arquivos (estrutura clara, fácil de estender)
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← o único lugar a manter
│  ├─ template.html        estrutura da página + todo o CSS (embutido em <style>)
│  ├─ js/*.js              módulos de lógica (numerados pela ordem de carregamento)
│  ├─ build.js             script de build
│  ├─ test-*.js            testes automatizados (Playwright + Edge local)
│  └─ test_out/            artefatos de teste e exemplos Python gerados
└─ .backup/index.original.html   a primeira versão (v1), mantida localmente
```

## Build

```bash
node .build/build.js            # gera index.html e app/
node .build/build.js --single   # apenas o index.html de arquivo único
node .build/build.js --multi    # apenas o projeto de múltiplos arquivos app/
```

O script de build executa primeiro uma verificação de sintaxe `node --check` e aborta em caso de falha, então um arquivo quebrado nunca é produzido.

## Módulos de lógica (`.build/js/`)

| Módulo | Responsabilidade |
| --- | --- |
| `01-core.js` | Constantes, documentação de referência dos nós, estado, cálculo de formas e portas, desfazer/refazer, serialização do estado |
| `01b-view-act.js` | Transformações tela↔tela de desenho, compilador de expressões de função de ativação |
| `02-render.js` | Renderização, seleção, painel de atributos, alinhar e distribuir, links de anotação e organização |
| `03-files.js` | E/S de projetos `.ngd`, copiar/colar, seleção por retângulo na tela, pesos/vieses |
| `04-dialogs.js` | Editor de funções, empacotamento, conexão em lote, distribuição de saídas, caixas de ajuda |
| `05-codegen.js` | Geração de código PyTorch (modo A protótipo / B documentação / C mínimo) |
| `06-validate-import.js` | Relatório de validação global da arquitetura, análise reversa de PyTorch |
| `07-bindings.js` | Câmera de visualização, gestos (arrastar / retângulo / conexão / dois dedos), menus, atalhos, inicialização |
| `08-subnet.js` | Sub-redes: importar outro projeto como função aninhável, exportar um subgrafo selecionado |

Os módulos são carregados como tags `<script>` comuns em ordem e compartilham um único escopo global, então o mesmo nome `const` / `let` de nível superior não deve aparecer em dois módulos. Referencie módulos posteriores por chamadas de função (resolvidas em tempo de execução), não diretamente em um literal de objeto de nível superior.

## Por que manter a versão de arquivo único

- Duplo clique e pronto — sem servidor local, sem instalação; fácil de enviar por e-mail ou pendrive, e arquivável por anos sem quebrar caminhos.
- A versão de múltiplos arquivos serve para trabalhar no código: altere um módulo em vez de procurar em um script embutido de 5000 linhas, e ela se encaixa naturalmente no controle de versão.

Ambos os artefatos são gerados das mesmas fontes, então o comportamento é idêntico.

## Licença · License

Este projeto está sob a **[Apache License 2.0](LICENSE)**.

- `LICENSE` —— o texto **oficial e não modificado** da Apache License 2.0
- `NOTICE.md` —— o formato de aviso padrão do apêndice da licença, com copyright e referência de licença
- Todos os termos de licença são os do texto oficial `LICENSE`

Pontos-chave da Apache-2.0:

- ✅ Uso comercial, estudo, modificação e redistribuição permitidos (incluindo derivados fechados)
- ⚠️ Redistribuições devem manter `LICENSE`, `NOTICE.md` e os avisos de copyright, e indicar as alterações feitas (§4)
- ⚠️ Nenhuma concessão de marca; inclui a concessão de patente do §3 e a cláusula de terminação de patente
- ⚠️ Fornecido "no estado em que se encontra", sem nenhuma garantia

```
SPDX-License-Identifier: Apache-2.0
```

## Formatos de arquivo

| Extensão | Conteúdo |
| --- | --- |
| `.ngd` | Arquivo de projeto: nós, arestas, anotações, grupos, biblioteca de funções neurais, biblioteca de ativações, pesos/vieses com taxas de aprendizado, estado da visualização |
| `.ngdw` | Arquivo de pesos/vieses: `weight` / `bias` e `lr_w` / `lr_b` por nó |
| `.json` | Dados de cena exportados |
| `.py` | Código de modelo gerado (modo A protótipo / B documentação / C mínimo) |

> Compatibilidade: projetos antigos `.nwr` e arquivos de pesos `.nwrw` ainda abrem; novos salvamentos usam sempre `.ngd` / `.ngdw`.

## Formas dos nós · Shape Override

Todo tipo de nó pode declarar manualmente sua **forma de entrada e forma de saída**:

- Onde: painel de atributos → 「自定义形状 · Shape Override」, dois campos: *forma de entrada* e *forma de saída*;
- Vazio = inferido dos parâmetros (comportamento anterior); preenchido = **sua declaração prevalece**: a forma exibida no nó, a verificação com nós posteriores e o código gerado seguem a declaração;
- Nós de entrada/saída (I/O) usam o campo existente "forma do tensor";
- Qualquer número de dimensões e vários separadores (`×` `x` `,` `*`) são aceitos e normalizados; `?` e dimensões simbólicas (`B` / `T` / `C`) são permitidos e tratados como "possivelmente compatíveis" na validação;
- **Limpar** restaura a inferência automática com um clique;
- Uma declaração inválida (ex. `0×3`) é sinalizada no relatório de validação global;
- Um nó `Reshape` com forma de saída personalizada exporta essa forma alvo diretamente no código PyTorch.

## Convenções de interação (v2.2)

- **Comportamento da roda "auto"**: rolagem com dois dedos no trackpad = mover a tela; pinça (Ctrl/⌘ + roda) = zoom; um passo da roda do mouse = zoom. O menu *Exibir* pode mudar para *zoom* / *mover* fixo.
- **Links de anotação**: arraste uma alça de um dos quatro cantos de uma anotação até um nó para conectá-los (vários links por anotação); a lista "nós conectados" no painel de atributos permite desconectar.
- **Organizar anotações**: selecione várias anotações e use o painel "Alinhar e distribuir" ou "Organizar" no painel de anotações; nós e anotações podem ser alinhados juntos.
- **Painel de relatório**: arraste o título para mover livremente, a borda esquerda para ajustar a largura e o canto inferior direito para ambos.

## Testes

```bash
node .build/test-ui.js        # interação da tela: seleção, retângulo, zoom, conexão, arraste, desfazer
node .build/test-features.js  # funcionalidades e geração: 3 modos, ramificação/laço, empacotamento, pesos, validação, análise reversa
node .build/test-modals.js    # todas as caixas de diálogo
node .build/test-new.js       # botão de empacotamento, gestos de dois dedos, importação de sub-rede, arraste do painel de relatório
node .build/test-mobile.js    # viewport móvel e toque
node .build/test-brand.js     # nomenclatura e formatos .ngd / .ngdw (incl. compatibilidade com .nwr)
node .build/test-shape.js     # formas de entrada / saída personalizadas
node .build/test-v22.js       # rolagem de dois dedos, links nos cantos de anotação, painel de relatório móvel
```

Os testes controlam seu Edge local (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`) e verificam a sintaxe de cada arquivo Python gerado com `python -m py_compile`.

---

> Repositório de origem (Gitee): https://gitee.com/charlieshu/ngd — Este projeto foi publicado originalmente no Gitee; este repositório é um espelho sincronizado no GitHub.
