# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd)

神经图设计器：单页应用。从画布搭建神经网络，导出可运行的 PyTorch 代码。
本目录同时提供**单文件分发版**与**多文件工程版**，两种形态功能完全一致。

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

## 许可与署名 · License

本项目采用 **[Apache License 2.0](LICENSE)** 授权，完整条款见 `LICENSE`，作者声明见 `NOTICE.md`。

- ✅ **允许商业使用**（含闭源集成、销售、SaaS 服务）
- ✅ **允许学习研究与二次开发**
- ✅ **允许修改、再分发、移植到其它平台**，含闭源衍生
- ⚠️ **必须保留声明与署名**（许可证第 4 条，强制）：分发时须保留 `LICENSE` 全文与 `NOTICE.md`，并保留原作者 **charlieshu** 与原项目出处 <https://gitee.com/charlieshu/ngd>
- ⚠️ **必须声明改动**（许可证第 4(b) 条，强制）：修改过的文件需注明改动内容
- 💡 **作者请求**（非许可证条款）：请在衍生作品显著位置署名「基于 NGD · Neural Graph Designer（charlieshu）修改」，并公开其完整源代码、同样附带 NOTICE 与署名信息；请勿使用本项目名称或标识误导用户认为衍生作品由原作者官方发布

```
SPDX-License-Identifier: Apache-2.0
```

> 说明：Apache-2.0 属宽松许可，**不强制**衍生作品开源（copyleft 是 GPL-3.0 的特性）。
> 若你希望以许可证强制他人开源，请改用 GPL-3.0；本项目默认采用 Apache-2.0，
> 署名与声明改动由许可证强制，公开源码与署名由上述作者请求倡导。

## 文件格式

| 扩展名 | 内容 |
| --- | --- |
| `.ngd` | 工程文件：节点、连线、注释、分组、神经函数库、激活库、权重 / 偏置与学习率、视图状态 |
| `.ngdw` | 权重 / 偏置文件：各节点的 weight / bias 与 `lr_w` / `lr_b` |
| `.json` | 场景数据导出 |
| `.py` | 生成的模型代码（A 原型 / B 文档 / C 极简） |

> 兼容：仍可打开旧版 `.nwr` 工程与 `.nwrw` 权重文件；新保存一律使用 `.ngd` / `.ngdw`。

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
node .build/test-v22.js       # 触控板双指平移、注释四角连线、报告面板自由移动
```

测试会调用本机 Edge（`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`），生成的 Python 代码用 `python -m py_compile` 做语法校验。
