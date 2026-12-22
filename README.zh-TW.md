# NGD · Neural Graph Designer

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Gitee](https://img.shields.io/badge/Gitee-charlieshu%2Fngd-red.svg)](https://gitee.com/charlieshu/ngd) [![Live Demo](https://img.shields.io/badge/Live%20Demo-online-brightgreen.svg)](https://charlieshu9111.github.io/ngd/)

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md)

**線上試用** · [立即體驗](https://charlieshu9111.github.io/ngd/) · [專案介紹](https://charlieshu9111.github.io/ngd/intro.html)

![NGD 示範](assets/NGD-demo.gif)

神經圖設計器：單頁應用程式。從畫布搭建神經網路，匯出可執行的 PyTorch 程式碼。
本目錄同時提供**單檔案散發版**與**多檔案工程版**，兩種形態功能完全一致。

## 功能概覽

- **畫布建模** —— 拖曳節點、連線、框選節點與邊、平移縮放、無限畫布、撤銷重做、複製貼上、分組容器、註釋文字方塊。
- **張量維度完全自訂** —— 形狀自由書寫（`1×3×32×32`、`B×T×128`、`?`、符號維度）；任何節點型別都能手動覆寫輸入 / 輸出形狀。
- **可重複使用的神經函式** —— 圖層表格函式、畫布打包的子網路、可巢狀並攔截循環依賴、展開回畫布、匯入整個 `.ngd` 工程作為可巢狀子網。
- **真正的控制流程** —— 條件分支（`torch.where` / if-else）、真正的 `for` 迴圈模組，以及自訂程式碼節點兜底任意運算子。
- **三種程式碼匯出模式** —— A 原型（含標籤與備註）、B 文件（架構總覽、逐節點說明、學習率表）、C 極簡生產；每節點 `lr_w` / `lr_b` 匯出為 `param_groups()`。
- **閉環工作流程** —— 權重 / 偏置匯出為 `.ngdw` 並可回灌；貼上簡單 PyTorch 程式碼反向生成畫布節點圖。
- **全域驗證報告** —— 形狀不符、孤立節點、未連接輸出、非法參數、循環依賴，點一下即可跳轉到問題物件。
- **零安裝零服務** —— 開啟 `index.html` 即可使用，完全離線可用。

## 快速開始

用任意現代瀏覽器開啟 `index.html` 即可。從左側節點欄拖曳一個節點型別，連接連線埠，然後使用 **匯出程式碼 / Export code** 取得 PyTorch 原始碼。

```
ngd/
├─ index.html          ← 單檔案散發版（雙擊即可執行；零依賴、適合離線）
├─ app/                ← 多檔案工程版（結構清晰，易於擴充）
│  ├─ index.html
│  └─ assets/
│     ├─ css/app.css
│     └─ js/01-core.js … 08-subnet.js
├─ .build/             ← 唯一需要維護的地方
│  ├─ template.html        頁面骨架 + 全部 CSS（內聯於 <style> 中）
│  ├─ js/*.js              邏輯模組（依載入順序編號）
│  ├─ build.js             建置指令碼
│  ├─ test-*.js            自動化測試（Playwright + 本機 Edge）
│  └─ test_out/            測試產物與生成的 Python 範例
└─ .backup/index.original.html   最初的版本（v1），僅保存在本機
```

## 建置

```bash
node .build/build.js            # 同時生成 index.html 與 app/
node .build/build.js --single   # 只生成單檔案 index.html
node .build/build.js --multi    # 只生成多檔案工程 app/
```

建置指令碼會先做 `node --check` 語法檢查，失敗即中止，不會產出壞掉的檔案。

## 邏輯模組（`.build/js/`）

| 模組 | 職責 |
| --- | --- |
| `01-core.js` | 常數、節點參考文件、狀態、形狀與連線埠計算、撤銷/重做、狀態序列化 |
| `01b-view-act.js` | 螢幕↔畫布座標轉換、激活函式運算式編譯 |
| `02-render.js` | 渲染、選擇、屬性面板、對齊與分佈、註釋連線與整理 |
| `03-files.js` | `.ngd` 工程讀寫、複製貼上、畫布框選拾取、權重/偏置 |
| `04-dialogs.js` | 函式編輯器、打包、批次連線、輸出分配、說明對話框 |
| `05-codegen.js` | PyTorch 程式碼生成（模式 A 原型 / B 文件 / C 極簡） |
| `06-validate-import.js` | 全域架構驗證報告、PyTorch 逆向解析 |
| `07-bindings.js` | 視圖相機、手勢（拖曳/框選/連線/雙指）、選單、快捷鍵、初始化 |
| `08-subnet.js` | 子網路：匯入其他工程為可巢狀函式、匯出選取子圖 |

模組以普通 `<script>` 順序載入並共用全域作用域，因此不同模組中不能出現重複的頂層 `const` / `let` 宣告；跨模組請透過函式呼叫參考（執行時解析），不要在頂層物件字面值中直接引用後載入模組的函式。

## 為什麼保留單檔案版

- 雙擊即開、不需要本機伺服器、不需安裝；方便郵件/網碟傳輸，長期封存也不会因路徑失效而損壞。
- 多檔案版便於處理程式碼：改一個模組不必翻遍 5000 行的內聯指令碼，也更容易納入版本控制。

兩份產物由同一份原始碼生成，因此行為完全一致。

## 授權 · License

本專案採用 **[Apache License 2.0](LICENSE)** 授權。

- `LICENSE` —— **官方、未經修改**的 Apache License 2.0 全文
- `NOTICE.md` —— 授權條款附錄中的標準聲明格式，含版權與授權引用
- 全部授權條款以 `LICENSE` 官方全文為準

Apache-2.0 要點：

- ✅ 允許商業使用、學習研究、修改與再散發（含閉源衍生）
- ⚠️ 散發時須保留 `LICENSE`、`NOTICE.md` 與版權聲明，並註明你所做的變更（第 4 條）
- ⚠️ 不授予商標許可；包含第 3 條專利授權與專利反制終止條款
- ⚠️ 按「現狀」提供，不附帶任何擔保

```
SPDX-License-Identifier: Apache-2.0
```

## 檔案格式

| 副檔名 | 內容 |
| --- | --- |
| `.ngd` | 工程檔案：節點、連線、註釋、分組、神經函式庫、激活庫、含學習率的權重/偏置、視圖狀態 |
| `.ngdw` | 權重/偏置檔案：各節點 `weight` / `bias` 與 `lr_w` / `lr_b` |
| `.json` | 匯出的場景資料 |
| `.py` | 生成的模型程式碼（模式 A 原型 / B 文件 / C 極簡） |

> 相容性：仍可開啟舊版 `.nwr` 工程與 `.nwrw` 權重檔案；新儲存一律使用 `.ngd` / `.ngdw`。

## 節點形狀 · Shape Override

所有節點型別都可以在屬性面板中**自訂輸入形狀與輸出形狀**：

- 位置：屬性面板 → 「自訂形狀 · Shape Override」，兩個輸入框：**輸入形狀**、**輸出形狀**；
- 留空 = 依參數自動推算（原有行為）；填寫後**以你的宣告為準**：節點顯示的形狀、下游節點的形狀檢查與生成的程式碼都依宣告值走；
- 輸入 / 輸出節點（I/O）沿用既有「張量形狀」欄位；
- 支援任意維度與多種分隔（`×` `x` `,` `*`），自動正規化；支援 `?` 與符號維度（`B` / `T` / `C`），驗證時視為「可能相容」；
- **清除自訂**可一鍵還原自動推算；
- 非法宣告（如 `0×3`）會在全域驗證報告中被標出；
- `Reshape` 節點若宣告了自訂輸出形狀，匯出的 PyTorch 程式碼會直接採用該目標形狀。

## 互動約定（v2.2）

- **滾輪行為「自動」**：觸控板雙指捲動 = 平移畫布；觸控板捏合（Ctrl/⌘ + 滾輪）= 縮放；滑鼠滾輪一格 = 縮放。視圖選單可切換為固定「縮放」/「平移」。
- **註釋連線**：拖曳註釋框四角的手柄到任意節點即可建立連線（可連多個）；屬性面板「連接的節點」清單可斷開。
- **註釋排布**：選取多個註釋可用「對齊與分佈」面板整理，或按註釋面板中的「整理排布」；節點與註釋可混合對齊。
- **報告面板**：拖曳標題列可自由移動，左邊緣調整寬度，右下角同時調整兩者。

## 測試

```bash
node .build/test-ui.js        # 畫布互動：選擇、框選、縮放、連線、拖曳、撤銷
node .build/test-features.js  # 功能與程式碼生成：三種模式、分支/迴圈、打包、權重、驗證、逆向解析
node .build/test-modals.js    # 各類對話框
node .build/test-new.js       # 打包按鈕、雙指手勢、子網路匯入、報告面板拖曳
node .build/test-mobile.js    # 行動版視圖與觸控
node .build/test-brand.js     # 品牌命名與 .ngd / .ngdw 格式（含舊 .nwr 相容）
node .build/test-shape.js     # 節點自訂輸入 / 輸出形狀
node .build/test-v22.js       # 觸控板雙指平移、註釋四角連線、報告面板自由移動
```

測試會呼叫本機 Edge（`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`），生成的 Python 程式碼用 `python -m py_compile` 做語法檢查。

---

> 專案原始碼位址（Gitee）：https://gitee.com/charlieshu/ngd — 本專案首發於 Gitee，此倉庫為 GitHub 同步鏡像。
