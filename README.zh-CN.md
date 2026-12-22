# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md)

**在线演示** · [立即体验](https://charlieshu9111.github.io/ngd/) · [项目介绍](https://charlieshu9111.github.io/ngd/intro.html)

![NGD 演示](assets/NGD-demo.gif)

神经图设计器：单页应用。从画布搭建神经网络，导出可运行的 PyTorch 代码。
本目录同时提供**单文件分发版**与**多文件工程版**，两种形态功能完全一致。

## 功能概览

- **画布建模** —— 拖拽节点、连线、框选节点与边、平移缩放、无限画布、撤销重做、复制粘贴、分组容器、注释文本框。
- **张量维度完全自定义** —— 形状自由书写（`1×3×32×32`、`B×T×128`、`?`、符号维度）；任意节点类型都能手动覆盖输入 / 输出形状。
- **可复用的神经函数** —— 图层表格函数、画布打包的子网络、可嵌套并拦截循环依赖、展开回画布、导入整个 `.ngd` 工程作为可嵌套子网。
- **真正的控制流** —— 条件分支（`torch.where` / if-else）、真正的 `for` 循环模块，以及自定义代码节点兜底任意算子。
- **三种代码导出模式** —— A 原型（含标签与备注）、B 文档（架构总览、逐节点说明、学习率表）、C 极简生产；每节点 `lr_w` / `lr_b` 导出为 `param_groups()`。
- **闭环工作流** —— 权重 / 偏置导出为 `.ngdw` 并可回灌；粘贴简单 PyTorch 代码反向生成画布节点图。
- **全局校验报告** —— 形状不匹配、孤立节点、未连接输出、非法参数、循环依赖，点一下即可跳转到问题对象。
- **零安装零服务** —— 打开 `index.html` 即用，完全离线可用。

```
ngd/
├─ index.html          ← 单文件分发版（双击即可用，零依赖、可离线、便于传输/存档）
├─ app/                ← 多文件工程版（源码结构清晰，便于二次开发）
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← 构建源（唯一需要维护的地方）
│  ├─ template.html        页面骨架 + 全部 CSS（内联在 <style> 中）
│  ├─ js/*.js              逻辑模块（按加载顺序编号）
│  ├─ build.js             构建脚本
│  ├─ test-*.js            自动化测试（Playwright + 本机 Edge）
│  └─ test_out/            测试产物与生成的 Python 样例
└─ .backup/index.original.html   最初的版本备份（v1）
```

## 构建

```bash
node .build/build.js            # 同时生成 index.html 与 app/
node .build/build.js --single   # 只生成单文件 index.html
node .build/build.js --multi    # 只生成多文件工程 app/
```

构建脚本会先做一次 `node --check` 语法检查，失败即中止，不会产出坏文件。

## 逻辑模块（`.build/js/`）

| 模块 | 职责 |
| --- | --- |
| `01-core.js` | 常量、节点文档、状态、形状与端口计算、撤销/重做、状态序列化 |
| `01b-view-act.js` | 屏幕↔画布坐标换算、激活函数表达式编译 |
| `02-render.js` | 渲染、选择、属性面板、对齐与分布、注释连线与整理 |
| `03-files.js` | `.ngd` 工程存取、复制粘贴、画布框选拾取、权重/偏置 |
| `04-dialogs.js` | 函数、打包、批量连接、输出分配、帮助等对话框 |
| `05-codegen.js` | PyTorch 代码生成（模式 A 原型 / B 文档 / C 极简） |
| `06-validate-import.js` | 全局架构校验报告、PyTorch 代码逆向解析 |
| `07-bindings.js` | 视图相机、手势（拖拽/框选/连线/双指）、菜单与快捷键、初始化 |
| `08-subnet.js` | 子网络：导入其它工程为可嵌套函数、导出选中子图 |

模块以普通 `<script>` 顺序加载、共享全局作用域，因此不同模块中不能出现重复的顶层 `const` / `let` 声明；跨模块引用请用函数调用（运行时解析），不要在顶层对象字面量里直接引用后加载模块的函数。

## 为什么保留单文件版

- 单文件版双击即开、不需要本地服务器、可直接邮件/网盘传输、长期存档不会因路径失效而坏掉。
- 多文件版便于定位与二次开发（改一个模块不必翻 5000 行内联脚本），也便于接入版本管理。

两份产物由同一份源码生成，不会出现行为差异。

## 许可 · License

本项目采用 **[Apache License 2.0](LICENSE)** 授权。

- `LICENSE` —— Apache License 2.0 **官方全文**（未经任何修改）
- `NOTICE.md` —— 该许可证附录中的标准声明格式，含版权与许可引用
- 全部授权条款以 `LICENSE` 中的官方全文为准

Apache-2.0 的基本条款：

- ✅ 允许商业使用、学习研究、二次开发与再分发（含闭源衍生）
- ⚠️ 分发时须保留 `LICENSE`、`NOTICE.md` 与版权声明，并注明你对文件做过的改动（第 4 条）
- ⚠️ 不授予商标许可；包含第 3 条的专利授权与专利反制终止条款
- ⚠️ 按「现状」提供，不附带担保

```
SPDX-License-Identifier: Apache-2.0
```

## 文件格式

| 扩展名 | 内容 |
| --- | --- |
| `.ngd` | 工程文件：节点、连线、注释、分组、神经函数库、激活库、权重 / 偏置与学习率、视图状态 |
| `.ngdw` | 权重 / 偏置文件：各节点的 weight / bias 与 `lr_w` / `lr_b` |
| `.json` | 场景数据导出 |
| `.py` | 生成的模型代码（A 原型 / B 文档 / C 极简） |

> 兼容：仍可打开旧版 `.nwr` 工程与 `.nwrw` 权重文件；新保存一律使用 `.ngd` / `.ngdw`。

## 节点形状 · Shape Override

所有节点类型都可以在属性面板里**自定义输入形状与输出形状**：

- 位置：属性面板 → 「自定义形状 · Shape Override」，两个输入框：**输入形状**、**输出形状**；
- 留空 = 按参数自动推算（原有行为不变），填写后**以你的声明为准**：节点显示的形状、下游节点的形状校验、代码生成都按声明值走；
- 输入 / 输出节点（I/O）沿用「张量形状」字段直接指定；
- 支持任意多维与多种分隔符（`×` `x` `,` `*`），自动归一化；支持 `?` 与符号维度（`B` / `T` / `C`），符号维度在校验时按「可能兼容」处理；
- 「清除自定义（恢复自动推算）」一键还原；
- 非法声明（如 `0×3`）会在全局校验报告里被标出；
- `Reshape` 节点若声明了自定义输出形状，导出的 PyTorch 代码会直接采用该目标形状。

## v2.2 交互约定

- **滚轮行为「自动」**：触控板双指滚动 = 平移画布；触控板捏合（Ctrl/⌘ + 滚轮）= 缩放；鼠标滚轮一格 = 缩放。视图菜单可切换为固定「缩放」/「平移」。
- **注释连线**：拖动注释框四角的手柄到任意节点即可建立连接（可连多个）；属性面板「连接的节点」列表可断开。
- **注释排布**：选中多个注释可用右侧「对齐与分布」或注释面板里的「整理排布」；节点与注释可混合对齐。
- **报告面板**：拖动标题栏可自由移动（任意方向），左边缘调宽、右下角调大小。

## 测试

```bash
node .build/test-ui.js        # 画布交互：选择、框选、缩放、连线、拖拽、撤销
node .build/test-features.js  # 功能与代码生成：三种模式、分支/循环、打包、权重、校验、逆向解析
node .build/test-modals.js    # 各类对话框
node .build/test-new.js       # 打包按钮、双指手势、子网络导入、报告侧栏拖拽
node .build/test-mobile.js    # 移动端视口与触控
node .build/test-brand.js     # 品牌命名与 .ngd / .ngdw 文件格式（含旧 .nwr 兼容）
node .build/test-shape.js      # 节点自定义输入 / 输出形状
node .build/test-v22.js       # 触控板双指平移、注释四角连线、报告面板自由移动
```

测试会调用本机 Edge（`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`），生成的 Python 代码用 `python -m py_compile` 做语法校验。

---

> 项目源地址（Gitee）：https://gitee.com/charlieshu/ngd — 本项目首发于 Gitee，此仓库为 GitHub 同步镜像。
