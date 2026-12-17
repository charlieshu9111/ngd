/* ============================================================
 * NGD · Neural Graph Designer
 * Copyright (c) 2026 charlieshu
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * SPDX-License-Identifier: Apache-2.0
 * Original project: https://gitee.com/charlieshu/ngd
 * ============================================================ */
const DIALOGS={
  fn:`<div class="modal-mask" id="fnModal"><div class="modal mid"><div class="modal-title"><span id="fnModalTitle">新建神经函数</span><button class="x" data-close="fnModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full">定义可复用的图层函数：输入 → 若干隐藏层 → 输出。隐藏层类型选择 <b>fn</b> 时可以引用函数库中的其他神经函数（文件），实现层级化子网络嵌套；引用形成循环时会被拦截并提示。</div>
      <div class="form-row"><label>函数名称</label><input class="inp" id="fnName" placeholder="例如 FeatureEncoder"></div>
      <div class="form-row"><label>标识颜色</label><input type="color" id="fnColor" value="#43c4c4" style="width:60px;height:26px;background:#2a2a2a;border:1px solid var(--line2);padding:0"></div>
      <div class="form-row"><label>函数说明</label><input class="inp" id="fnNote" placeholder="这个模块的职责（可选，写入文档模式导出）"></div>
      <div class="group-label">输入 · Inputs</div>
      <table class="layer-table"><thead><tr><th style="width:42%">名称</th><th>张量形状</th><th class="del-cell"></th></tr></thead><tbody id="fnInputs"></tbody></table>
      <button class="add-row" data-add-row="inputs" type="button">+ 添加输入</button>
      <div class="group-label">中间隐藏层 · Hidden Layers</div>
      <table class="layer-table"><thead><tr><th style="width:19%">类型</th><th style="width:30%">参数 / 引用函数</th><th style="width:19%">激活</th><th>输出形状</th><th class="del-cell"></th></tr></thead><tbody id="fnHidden"></tbody></table>
      <button class="add-row" data-add-row="hidden" type="button">+ 添加隐藏层</button>
      <button class="add-row" data-add-ref="1" type="button" style="border-color:var(--fn);color:#7fd4d4;margin-top:4px">＋ 引用神经函数（把别的子网络嵌进来）</button>
      <div class="group-label">输出 · Outputs</div>
      <table class="layer-table"><thead><tr><th style="width:42%">名称</th><th>张量形状</th><th class="del-cell"></th></tr></thead><tbody id="fnOutputs"></tbody></table>
      <button class="add-row" data-add-row="outputs" type="button">+ 添加输出</button>
      <div class="err-box" id="fnErr"></div>
    </div>
    <div class="modal-foot"><button class="mbtn" data-close="fnModal">取消</button><button class="mbtn primary" id="fnSave">保存函数</button></div></div></div>`,
  fnGraph:`<div class="modal-mask" id="fnGraphModal"><div class="modal mid"><div class="modal-title"><span id="fnGraphTitle">子网函数</span><button class="x" data-close="fnGraphModal">×</button></div>
    <div class="modal-body" id="fnGraphBody"></div>
    <div class="modal-foot"><button class="mbtn danger" id="fnGraphDelete">删除函数</button><span style="flex:1"></span><button class="mbtn ghost" id="fnGraphExpand">展开到画布</button><button class="mbtn" data-close="fnGraphModal">关闭</button><button class="mbtn primary" id="fnGraphSave">保存名称 / 备注</button></div></div></div>`,
  package:`<div class="modal-mask" id="packageModal"><div class="modal"><div class="modal-title"><span>打包为神经函数 · Package Subgraph</span><button class="x" data-close="packageModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full">把当前选中的画布构造保存为一个<b>子网函数</b>，并在原位置替换成单个函数节点：进入所选子图的连线成为函数输入端口，离开所选子图的连线成为输出端口。子网内部可以继续嵌套已有神经函数；原构造自动收入函数库，可反复实例化。</div>
      <div class="form-row"><label>函数名称</label><input class="inp" id="pkgName" placeholder="例如 ResidualBlock"></div>
      <div class="form-row"><label>标识颜色</label><input type="color" id="pkgColor" value="#43c4c4" style="width:60px;height:26px;background:#2a2a2a;border:1px solid var(--line2);padding:0"></div>
      <div class="form-row"><label>设计备注</label><input class="inp" id="pkgNote" placeholder="子网职责 / 设计意图（可选）"></div>
      <div class="pkg-cols">
        <div><div class="group-label">自动识别的输入端口</div><div class="pkg-list" id="pkgInputs"></div></div>
        <div><div class="group-label">自动识别的输出端口</div><div class="pkg-list" id="pkgOutputs"></div></div>
      </div>
      <div class="err-box" id="pkgErr"></div>
    </div>
    <div class="modal-foot"><button class="mbtn" data-close="packageModal">取消</button><button class="mbtn primary" id="pkgConfirm">打包并替换为节点</button></div></div></div>`,
  fanout:`<div class="modal-mask" id="fanModal"><div class="modal"><div class="modal-title"><span>节点输出分配 · Fan-out</span><button class="x" data-close="fanModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full">把一个节点的输出分给多个下游节点。两种模式：<b>按比例拆分</b>把 N 个输出通道按比例切成多份分别送出；<b>广播</b>把完整 N 个输出同时送给每个下游节点。源节点与目标节点都可以在画布上直接<b>框选</b>。</div>
      <div class="form-row"><label>源节点</label><div class="ctrl" style="display:flex;gap:6px"><select class="inp" id="foSource"></select><button class="mbtn" id="foPickSource" type="button" style="min-height:24px;padding:0 9px;font-size:10.5px;flex:none">⌖ 画布框选</button></div></div>
      <div class="form-row"><label>输出总数 N</label><div class="ctrl"><input class="inp num-inp" id="foTotal" type="number" min="1" value="3"></div></div>
      <div class="group-label">目标节点（勾选，或框选自动勾选）</div>
      <button class="add-row" id="foPickTargets" type="button" style="margin:4px 0 6px">⌖ 在画布上框选目标节点（自动勾选）</button>
      <div id="foTargets" style="max-height:150px;overflow:auto;border:1px solid var(--line2);background:#2a2a2a;padding:4px"></div>
      <div class="group-label">分配模式</div>
      <div class="form-row"><label>模式</label><div class="ctrl"><select class="inp" id="foMode"><option value="split">按比例拆分 (split)</option><option value="broadcast">广播 (broadcast)</option></select></div></div>
      <div class="form-row" id="foRatioRow"><label>分配比例</label><div class="ctrl"><input class="inp" id="foRatio" value="1,2" placeholder="逗号分隔，如 1,2 或 1,1,1"></div></div>
      <div class="doc-box full" id="foPreview" style="margin-top:4px"></div>
    </div>
    <div class="modal-foot"><button class="mbtn" data-close="fanModal">取消</button><button class="mbtn primary" id="foApply">生成分配</button></div>
  </div></div>`,
  act:`<div class="modal-mask" id="actModal"><div class="modal" style="width:600px"><div class="modal-title"><span id="actModalTitle">手写激活函数</span><button class="x" data-close="actModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full">用数学表达式手写激活函数，变量用 <b>x</b>。支持 abs exp log sqrt sin cos tanh sigmoid relu min max pow 与常数 e、pi，运算符 + - * / ^ (^ 表示乘方)。表达式会实时校验并转换为 PyTorch 代码。</div>
      <div class="form-row"><label>名称</label><input class="inp" id="actName" placeholder="例如 MySwish"></div>
      <div class="form-row"><label>表达式</label><input class="inp" id="actExpr" value="x * sigmoid(x)" placeholder="例如 x * sigmoid(x)"></div>
      <div class="doc-box full" id="actCheck" style="margin-top:2px">等待输入…</div>
      <div class="form-row"><label>试算 x=</label><div class="ctrl"><input class="inp" id="actX" type="number" value="1" style="width:80px"><input class="inp" id="actResult" value="" disabled style="flex:1"></div></div>
    </div>
    <div class="modal-foot"><button class="mbtn" data-close="actModal">取消</button><button class="mbtn primary" id="actSave">保存函数</button></div>
  </div></div>`,
  actlib:`<div class="modal-mask" id="actlibModal"><div class="modal" style="width:680px"><div class="modal-title"><span>激活函数库</span><button class="x" data-close="actlibModal">×</button></div>
    <div class="modal-body"><div class="doc-box full">预设函数可直接使用。手写函数保存在此库中，可被任意节点选择与复用。</div>
      <table class="layer-table"><thead><tr><th style="width:24%">名称</th><th>表达式</th><th style="width:34%">PyTorch 代码</th><th class="del-cell"></th></tr></thead><tbody id="actlibRows"></tbody></table>
    </div>
    <div class="modal-foot"><button class="mbtn" id="actlibNew">+ 新建手写函数</button><button class="mbtn primary" data-close="actlibModal">完成</button></div>
  </div></div>`,
  batch:`<div class="modal-mask" id="batchModal"><div class="modal mid"><div class="modal-title"><span>批量全连接</span><button class="x" data-close="batchModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full">把<b>源组</b>中每个节点连接到<b>目标组</b>中每个节点（两两相连，笛卡尔积，不打包成单个节点）。默认按选中节点的横坐标分为左右两组，可手动调整；两组都可以直接在画布上<b>框选</b>。当前选中 <b id="batchSelCount">0</b> 个节点。</div>
      <div class="two-col" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div><div class="group-label">源节点（多选）</div><div id="batchSrc" style="height:180px;overflow:auto;background:#2a2a2a;border:1px solid var(--line2);padding:4px"></div><button class="add-row" id="batchPickSrc" type="button">⌖ 在画布上框选源节点组</button></div>
        <div><div class="group-label">目标节点（多选）</div><div id="batchDst" style="height:180px;overflow:auto;background:#2a2a2a;border:1px solid var(--line2);padding:4px"></div><button class="add-row" id="batchPickDst" type="button">⌖ 在画布上框选目标节点组</button></div>
      </div>
      <div class="doc-box full" id="batchPreview" style="margin-top:8px"></div>
    </div>
    <div class="modal-foot"><button class="mbtn" id="batchSwap">⇄ 交换两组</button><button class="mbtn" data-close="batchModal">取消</button><button class="mbtn primary" id="batchApply">生成连接</button></div>
  </div></div>`,
  code:`<div class="modal-mask" id="codeModal"><div class="modal wide"><div class="modal-title"><span>导出程序代码 · PyTorch</span><button class="x" data-close="codeModal">×</button></div>
    <div class="modal-body">
      <div class="code-toolbar">
        <div class="seg" id="codeModes">
          <button data-code-mode="A" type="button">模式 A · 原型代码</button>
          <button data-code-mode="B" type="button">模式 B · 文档模式</button>
          <button data-code-mode="C" type="button">模式 C · 极简生产</button>
        </div>
        <span class="grow"></span>
        <span style="color:var(--text3);font-family:var(--mono);font-size:10px" id="codeStats"></span>
      </div>
      <div class="code-note" id="codeNote"></div>
      <pre class="code" id="codeOut"></pre>
    </div>
    <div class="modal-foot"><button class="mbtn" id="codeDownload">下载 .py</button><button class="mbtn" data-close="codeModal">关闭</button><button class="mbtn primary" id="codeCopy">复制代码</button></div>
  </div></div>`,
  doc:`<div class="modal-mask" id="docModal"><div class="modal wide"><div class="modal-title"><span>节点手册 · 参数与构造表达力</span><button class="x" data-close="docModal">×</button></div>
    <div class="modal-body">
      <div class="pf-tabs" id="docTabs"></div>
      <div id="docDetail"></div>
      <div class="group-label" style="margin-top:16px">构造表达力 · 这个编辑器能搭出哪些网络</div>
      <div class="doc-box full" style="border-left-color:var(--fn)">
        这里讨论的是<b style="color:#7fd4d4">建模工具本身能构造出哪些神经网络结构</b>，而不是某个网络能拟合什么函数（那是通用逼近 / 图灵计算能力，属另一话题）。<br><br>
        <b style="color:var(--orange2)">内置可直接搭建</b>：任意深度的前馈 MLP（隐藏层用 4-3-7-6 写法）、卷积网络（VGG / ResNet 类）、归一化（BatchNorm / LayerNorm / GroupNorm / InstanceNorm）、池化与全局池化、Dropout、Embedding、上采样 / 转置卷积（U-Net / 解码器）、矩阵乘与 einsum（注意力核心）、张量变形、循环单元（LSTM / GRU / RNN）、残差与拼接旁路、单神经元、条件分支（torch.where / if-else）、真正的循环模块（for 时间循环）、自定义激活函数、图层函数，以及把画布构造打包成的可嵌套子网函数。<br><br>
        <b style="color:var(--orange2)">构造完备的逃生舱口</b>：本工具提供<b style="color:#e0b040">自定义代码节点</b>：在“模块定义”写任意 nn.Module 子模块，在“前向代码”用 Python 写出任意计算（可用 x / x1…、self、torch、F、nn）。理论上任何现有或将来的神经网络层、控制流、损失都能被表达。<br><br>
        <b style="color:var(--orange2)">层级化与多输出</b>：画布上选中的任意子图可通过“打包函数”收进函数库，子网内部可继续引用其他函数，并阻止循环依赖；多个输出端口自动导出为 tuple，循环模块导出真正的 for 循环。<br><br><b style="color:var(--orange2)">跨工程复用</b>：文件菜单里的“导入子网络（.ngd → 神经函数）”可以把另一个工程文件导入为一个可嵌套的子网络函数（内部引用的函数会一并带入）；“把选中子图导出为子网络”则把当前选中的构造另存为独立工程文件。
      </div>
      <div class="doc-box full" style="border-left-color:var(--fn);margin-top:9px">
        <b style="color:#7fd4d4">维度完全自定义</b>：形状字段用 × 分隔任意数量的维度，没有任何硬编码的维度上限：一维向量（128）、二维 [B, C]、三维序列 [B, T, D]、四维图像 [B, C, H, W] 乃至更高维都可以直接填写。支持 ? 或符号维度（如 B×T×C）参与宽松校验；实际张量元素数量只受浏览器内存与模型本身规模约束。
      </div>
      <div class="doc-box full" style="border-left-color:var(--danger);margin-top:9px">
        <b style="color:var(--orange2)">边界提示</b>：自定义代码节点原样内联你的 Python，不做事前安全审查，仅运行你信任的代码；PyTorch 逆向解析聚焦常见简单前馈网络，遇到不支持的语法会在导入对话框中明确报错。
      </div>
    </div>
    <div class="modal-foot"><button class="mbtn primary" data-close="docModal">知道了</button></div>
  </div></div>`,
  help:`<div class="modal-mask" id="helpModal"><div class="modal" style="width:620px"><div class="modal-title"><span>快捷键与操作提示</span><button class="x" data-close="helpModal">×</button></div>
    <div class="modal-body">
      <table class="doc-table"><thead><tr><th style="width:150px">操作</th><th>快捷键 / 方式</th></tr></thead><tbody>
        <tr><td>撤销 / 重做</td><td>Ctrl+Z / Ctrl+Y（或 Ctrl+Shift+Z）</td></tr>
        <tr><td>复制 / 粘贴 / 剪切</td><td>Ctrl+C / Ctrl+V / Ctrl+X（先选中节点；只选边时会连同两端节点一起复制）</td></tr>
        <tr><td>删除所选</td><td>Delete / Backspace（节点、边、分组、注释均可）</td></tr>
        <tr><td>全选 / 取消选择</td><td>Ctrl+A / Esc</td></tr>
        <tr><td>多选 / 框选</td><td>Ctrl 或 Shift 点击；空白处拖拽框选；顶部可勾选“框选节点 / 框选边”过滤</td></tr>
        <tr><td>平移画布</td><td>空格 + 拖拽 / 鼠标中键拖拽 / 平移工具 / Alt + 拖拽（任意位置）</td></tr>
        <tr><td>双指手势（触屏）</td><td>两指同时拖动 = 平移画布；两指捏合 = 缩放（选择模式下同样可用）</td></tr>
        <tr><td>缩放画布</td><td>滚轮（以指针为中心）、双指捏合、右下角 − / +、Ctrl+0 重置、Ctrl+± 缩放、F 框显全部</td></tr>
        <tr><td>滚轮行为</td><td>默认「自动」：触控板双指滚动 = 平移画布、触控板捏合（Ctrl/⌘+滚轮）= 缩放、鼠标滚轮 = 缩放；可在视图菜单切换为固定缩放 / 固定平移</td></tr>
        <tr><td>注释文本框</td><td>拖动注释框<b>四角的手柄</b>到节点即可连线（可连多个）；▾/▸ 折叠成一行标题；选中多个注释可用右侧「对齐与分布」或「整理排布」</td></tr>
        <tr><td>神经函数嵌套</td><td>函数编辑器里点「＋ 引用神经函数」，把子网函数嵌进另一个函数（循环引用会被拦截）</td></tr>
        <tr><td>导入 / 导出子网络</td><td>文件菜单 →「导入子网络 (.ngd → 神经函数)」「把选中子图导出为子网络」</td></tr>
        <tr><td>报告侧栏</td><td>拖动标题栏可自由移动（任意方向），拖动左边缘改宽度、右下角改大小</td></tr>
        <tr><td>连线</td><td>从节点右侧输出端口拖到目标节点输入端口（或节点主体）</td></tr>
        <tr><td>打包函数</td><td>选中节点 → “打包函数”；函数库中双击子网可查看 / 展开</td></tr>
        <tr><td>保存 / 打开 / 新建工程</td><td>Ctrl+S / Ctrl+O / Ctrl+N（.ngd 本地工程文件）</td></tr>
        <tr><td>编辑函数</td><td>双击函数库条目；图层函数在表格中编辑；子网函数可展开回画布修改后重新打包</td></tr>
        <tr><td>全连接 / 输出分配</td><td>对话框内点击“⌖ 在画布上框选…”按钮，拖拽框选后松手自动返回对话框并填入</td></tr>
      </tbody></table>
      <div class="hint">iPad / 移动端：单指拖空白处框选（移动超过阈值才显示选框，轻点不会闪烁）；<b>两指同时拖动即可平移画布</b>，两指捏合缩放；右下角同样有缩放按钮。</div>
    </div>
    <div class="modal-foot"><button class="mbtn primary" data-close="helpModal">知道了</button></div>
  </div></div>`,
  exportModal:`<div class="modal-mask" id="exportModal"><div class="modal mid"><div class="modal-title"><span>场景数据 · 导出 JSON</span><button class="x" data-close="exportModal">×</button></div><div class="modal-body"><pre class="code" id="exportJson"></pre></div><div class="modal-foot"><button class="mbtn" id="exportCopy">复制到剪贴板</button><button class="mbtn primary" data-close="exportModal">完成</button></div></div></div>`,
  saveModal:`<div class="modal-mask" id="saveModal"><div class="modal narrow"><div class="modal-title"><span>保存工程 · .ngd</span><button class="x" data-close="saveModal">×</button></div>
    <div class="modal-body"><div class="doc-box full">工程文件包含全部节点、连线、注释、分组、神经函数定义、激活库、权重 / 偏置与学习率。</div><div class="form-row"><label>文件名</label><input class="inp" id="saveName" value="未命名.ngd"></div></div>
    <div class="modal-foot"><button class="mbtn" data-close="saveModal">取消</button><button class="mbtn primary" id="saveConfirm">保存到本地</button></div></div></div>`,
  weight:`<div class="modal-mask" id="weightModal"><div class="modal mid"><div class="modal-title"><span id="wTitle">权重与偏置</span><button class="x" data-close="weightModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full" id="wMeta"></div>
      <div class="two-col">
        <div><div class="group-label">权重学习率 lr_w</div><input class="inp" id="wLrW" type="number" step="any" min="0"></div>
        <div><div class="group-label">偏置学习率 lr_b</div><input class="inp" id="wLrB" type="number" step="any" min="0"></div>
      </div>
      <div class="hint" style="margin-bottom:8px">学习率设为 0 表示冻结对应参数；小学习率（如 1e-5）可保护已训练好的子网络不被过度修改。</div>
      <div class="group-label">权重 weight（JSON 数组 / 嵌套数组；null 表示不显式指定）</div>
      <textarea class="json-area" id="wJson" spellcheck="false"></textarea>
      <div class="group-label">偏置 bias（JSON 数组 / 嵌套数组；null 表示不显式指定）</div>
      <textarea class="json-area" id="bJson" spellcheck="false"></textarea>
      <div class="err-box" id="wErr"></div>
      <div class="hint">显式权重会随工程保存，也会包含在“导出权重 / 偏置 (.ngdw)”文件中；留空或 null 时按节点参数自动生成确定性默认值用于导出。</div>
    </div>
    <div class="modal-foot"><button class="mbtn" id="wReset">恢复自动权重</button><span style="flex:1"></span><button class="mbtn" data-close="weightModal">取消</button><button class="mbtn primary" id="wApply">应用权重与学习率</button></div></div></div>`,
  pt:`<div class="modal-mask" id="ptModal"><div class="modal wide"><div class="modal-title"><span>导入 PyTorch 代码 · 逆向生成画布</span><button class="x" data-close="ptModal">×</button></div>
    <div class="modal-body">
      <div class="doc-box full">粘贴一个简单的 PyTorch 模型（nn.Module 子类：<code>__init__</code> 里定义 Conv2d / Linear / BatchNorm / LayerNorm / Pool / Dropout / LSTM / Embedding / Sequential 等，<code>forward</code> 里串联调用、F.relu 等激活、x.view/flatten、torch.cat / add / where 等），解析器会反向生成画布节点、连线与参数。</div>
      <div class="inline-tools" style="margin-bottom:8px">
        <button class="mbtn" id="ptFileBtn" type="button">读取 .py 文件</button>
        <button class="mbtn" id="ptSampleCnn" type="button">填入示例：小型 CNN</button>
        <button class="mbtn" id="ptSampleMlp" type="button">填入示例：残差 MLP</button>
        <span class="grow"></span>
        <label style="color:var(--text2);font-size:11px">导入方式：</label>
        <select class="inp" id="ptMode" style="width:160px"><option value="replace">替换当前画布</option><option value="append">追加到画布右侧</option></select>
      </div>
      <textarea class="paste-area" id="ptCode" spellcheck="false" placeholder="class Net(nn.Module):&#10;    def __init__(self):&#10;        super().__init__()&#10;        self.conv1 = nn.Conv2d(3, 16, 3, padding=1)&#10;        self.fc = nn.Linear(16 * 16 * 16, 10)&#10;    def forward(self, x):&#10;        x = F.relu(self.conv1(x))&#10;        x = x.view(x.size(0), -1)&#10;        return self.fc(x)"></textarea>
      <div class="err-box" id="ptErr"></div>
    </div>
    <div class="modal-foot"><button class="mbtn" data-close="ptModal">取消</button><button class="mbtn primary" id="ptParse">解析并生成画布</button></div></div></div>`
};
Object.values(DIALOGS).forEach(h=>document.body.insertAdjacentHTML('beforeend',h));

function openModal(id){const m=$(id);if(!m)return;m.classList.add('open');closeMenus()}
function closeModal(id){const m=$(id);if(m)m.classList.remove('open')}
function closeAllModals(){document.querySelectorAll('.modal-mask.open').forEach(m=>m.classList.remove('open'))}
document.addEventListener('click',ev=>{
  const c=ev.target.closest('[data-close]');
  if(c){closeModal(c.dataset.close);return}
  if(ev.target.classList&&ev.target.classList.contains('modal-mask'))ev.target.classList.remove('open');
});

/* ============ 手写激活函数（保持原功能） ============ */
let actTarget=null,actAfter=null;
function openActEditor(node,after){
  actTarget=node||null;actAfter=after||null;
  const existing=node&&node.act&&actLib[node.act];
  $('actModalTitle').textContent=existing?`编辑激活函数 · ${node.act}`:'手写激活函数';
  $('actName').value=existing?node.act:'';
  $('actExpr').value=existing?actLib[node.act].expr:'x * sigmoid(x)';
  $('actX').value=1;$('actResult').value='';
  updateActCheck();openModal('actModal');
}
function updateActCheck(){
  const expr=$('actExpr').value,box=$('actCheck');
  const c=compileAct(expr);
  if(!c.ok){box.style.borderLeftColor='var(--danger)';box.innerHTML=`<span style="color:var(--danger)">✗ ${esc(c.err)}</span>`;return null}
  box.style.borderLeftColor='var(--conv)';
  box.innerHTML=`<span style="color:var(--conv)">✓ 校验通过</span>　表达式：<b style="color:#fff">${esc(c.expr)}</b><br><span style="color:var(--text3)">PyTorch：</span><code style="color:#9fd6a0">${esc(c.py)}</code>`;
  return c;
}
$('actExpr').addEventListener('input',()=>{updateActCheck();$('actResult').value=''});
$('actX').addEventListener('input',()=>{$('actResult').value=''});
$('actSave').onclick=()=>{
  const name=$('actName').value.trim(),expr=$('actExpr').value.trim();
  const c=compileAct(expr);
  if(!c.ok){toast('表达式有误：'+c.err);return}
  const fname=name||('Custom'+(Object.keys(actLib).length+1));
  actLib[fname]={expr:c.expr,py:c.py,js:c.js};
  if(actTarget){actTarget.act=fname}
  const after=actAfter;closeModal('actModal');refresh();commit('保存手写激活函数');
  toast(`已保存激活函数：${fname}`);
  if(after)after();
};
(function(){const b=document.createElement('button');b.className='mbtn';b.textContent='试算';b.id='actTry';b.type='button';
  $('actModal').querySelector('.modal-foot').insertBefore(b,$('actSave'));
  b.onclick=()=>{const x=+$('actX').value||0;const r=tryEval($('actExpr').value,x);$('actResult').value=r.ok?('f('+x+') = '+(Array.isArray(r.value)?'['+r.value.map(v=>(+v).toFixed(3)).join(', ')+']':(+r.value).toFixed(4))):r.err};
})();
function openActLib(){
  const rows=Object.keys(PRESET_ACT).map(name=>`<tr><td>${esc(name)}</td><td><code style="color:var(--text2)">${esc(PRESET_ACT[name].expr)}</code></td><td><code style="color:#9fd6a0">${esc(PRESET_ACT[name].py.replace('{v}','x'))}</code></td><td class="del-cell">预设</td></tr>`);
  Object.keys(actLib).forEach(name=>rows.push(`<tr><td style="color:#7fd4d4">${esc(name)}</td><td><code style="color:var(--text2)">${esc(actLib[name].expr)}</code></td><td><code style="color:#9fd6a0">${esc(actLib[name].py)}</code></td><td class="del-cell"><span class="del-row" data-delact="${escAttr(name)}">×</span></td></tr>`));
  $('actlibRows').innerHTML=rows.join('');openModal('actlibModal');
}
$('actlibRows').addEventListener('click',ev=>{const d=ev.target.closest('[data-delact]');if(!d)return;const name=d.dataset.delact;delete actLib[name];nodes.forEach(n=>{if(n.act===name)n.act='Linear'});openActLib();refresh();commit('删除手写激活函数');toast(`已删除 ${name}`)});
$('actlibNew').onclick=()=>{closeModal('actlibModal');openActEditor(null,null)};

/* ============ 图层神经函数编辑器 ============ */
function showFnErr(msg){const e=$('fnErr');if(!e)return;if(msg){e.textContent=msg;e.classList.add('on')}else{e.textContent='';e.classList.remove('on')}}
function openFnEditor(id){
  fnEditing=id||null;
  const f=fnEditing?fnDef(id):null;
  if(f&&fnKind(f)==='graph'){openFnInspector(id,null);return}
  $('fnModalTitle').textContent=f?`编辑函数 · ${f.name}`:'新建神经函数';
  $('fnName').value=f?.name||'';
  $('fnColor').value=f?.color||'#43c4c4';
  $('fnNote').value=f?.note||'';
  fnDraft={
    inputs:f?deepCopy(f.inputs):[{name:'x',shape:'1×3×32×32'}],
    hidden:f?deepCopy(f.hidden):[{kind:'conv',params:'64',act:'ReLU',shape:'1×64×32×32'}],
    outputs:f?deepCopy(f.outputs):[{name:'y',shape:'1×128'}]
  };
  fnDraft.hidden.forEach(h=>{if(h.kind==='fn'&&!h.fnRef)h.fnRef='';if(h.fnRef==null)h.fnRef=''});
  showFnErr('');drawDraftRows();openModal('fnModal');
}
function drawDraftRows(){
  $('fnInputs').innerHTML=fnDraft.inputs.map((r,i)=>ioRow('inputs',r,i)).join('');
  $('fnHidden').innerHTML=fnDraft.hidden.map((r,i)=>hiddenRow(r,i)).join('');
  $('fnOutputs').innerHTML=fnDraft.outputs.map((r,i)=>ioRow('outputs',r,i)).join('');
}
function ioRow(g,r,i){return `<tr><td><input value="${escAttr(r.name)}" data-g="${g}" data-i="${i}" data-k="name"></td><td><input value="${escAttr(r.shape)}" data-g="${g}" data-i="${i}" data-k="shape"></td><td class="del-cell"><span class="del-row" data-del="${g}" data-i="${i}">×</span></td></tr>`}
function hiddenRow(r,i){
  const kinds=['conv','dense','lstm','neuron','pool','fn'];
  const acts=[...Object.keys(PRESET_ACT),...Object.keys(actLib)];
  let cell;
  if(r.kind==='fn'){
    const opts=fnLib.map(f=>{
      const cyc=fnEditing?createsFnCycle(fnEditing,f.id):null;
      return `<option value="${escAttr(f.id)}" ${r.fnRef===f.id?'selected':''} ${cyc?'disabled':''}>${esc(f.name)}${cyc?' ↺ 循环':''}</option>`;
    }).join('');
    cell=`<select data-g="hidden" data-i="${i}" data-k="fnRef"><option value="">选择函数…</option>${opts}</select>`;
  }else{
    cell=`<input value="${escAttr(r.params)}" data-g="hidden" data-i="${i}" data-k="params" placeholder="如 64 或 128">`;
  }
  return `<tr><td><select data-g="hidden" data-i="${i}" data-k="kind">${opt(kinds,r.kind)}</select></td><td>${cell}</td><td><select data-g="hidden" data-i="${i}" data-k="act">${opt(acts,r.act||'ReLU')}</select></td><td><input value="${escAttr(r.shape)}" data-g="hidden" data-i="${i}" data-k="shape"></td><td class="del-cell"><span class="del-row" data-del="hidden" data-i="${i}">×</span></td></tr>`;
}
function saveFn(){
  const name=$('fnName').value.trim()||'未命名函数',color=$('fnColor').value,note=$('fnNote').value.trim();
  for(const h of fnDraft.hidden){
    if(h.kind==='fn'){
      if(!h.fnRef){showFnErr('隐藏层类型为 fn 时必须选择一个引用函数（或把类型改回 conv/dense/lstm…）。');return}
      if(!fnDef(h.fnRef)){showFnErr('引用的神经函数不存在，请重新选择。');return}
      const cyc=createsFnCycle(fnEditing,h.fnRef);
      if(cyc){const msg=`检测到循环依赖：${fnCycleNames(cyc)}。函数不能直接或间接引用自身，请改用其他函数。`;showFnErr(msg);toast('循环依赖已拦截');return}
    }
  }
  fnDraft.hidden.forEach(h=>{if(h.kind!=='fn')h.fnRef=''});
  if(fnEditing){
    const f=fnDef(fnEditing);
    Object.assign(f,{name,color,note,inputs:deepCopy(fnDraft.inputs),hidden:deepCopy(fnDraft.hidden),outputs:deepCopy(fnDraft.outputs)});
    nodes.filter(n=>n.type==='fn'&&n.fnId===f.id).forEach(n=>syncParams(n));
    toast('函数已更新，全部实例已同步');
  }else{
    fnLib.push({id:uid('fn'),kind:'layers',name,color,note,inputs:deepCopy(fnDraft.inputs),hidden:deepCopy(fnDraft.hidden),outputs:deepCopy(fnDraft.outputs)});
    toast('函数已创建，可点击函数库条目实例化');
  }
  closeModal('fnModal');refresh();commit('保存神经函数');
}
$('fnModal').addEventListener('click',ev=>{
  const del=ev.target.closest('[data-del]');if(del){fnDraft[del.dataset.del].splice(+del.dataset.i,1);drawDraftRows();return}
  const ref=ev.target.closest('[data-add-ref]');
  if(ref){
    fnDraft.hidden.push({kind:'fn',fnRef:'',params:'',act:'ReLU',shape:'1×1'});
    drawDraftRows();
    const rows=document.querySelectorAll('#fnHidden tr');const last=rows[rows.length-1];
    if(last){const sel=last.querySelector('select[data-k="fnRef"]');if(sel)sel.focus()}
    showFnErr('已插入一行“引用函数”：请在下拉框中选择要嵌入的神经函数（子网络）。');
    return;
  }
  const add=ev.target.closest('[data-add-row]');
  if(add){const g=add.dataset.addRow;
    if(g==='inputs')fnDraft.inputs.push({name:'x'+(fnDraft.inputs.length+1),shape:'1×1'});
    else if(g==='outputs')fnDraft.outputs.push({name:'y'+(fnDraft.outputs.length+1),shape:'1×1'});
    else fnDraft.hidden.push({kind:'dense',params:'128',act:'ReLU',shape:'1×128',fnRef:''});
    drawDraftRows();}
});
$('fnModal').addEventListener('input',ev=>{const t=ev.target,g=t.dataset.g,i=t.dataset.i,k=t.dataset.k;if(g&&i!==undefined&&k)fnDraft[g][+i][k]=t.value});
$('fnModal').addEventListener('change',ev=>{
  const t=ev.target,g=t.dataset.g,i=t.dataset.i,k=t.dataset.k;if(!g||i===undefined||!k)return;
  fnDraft[g][+i][k]=t.value;
  if(g==='hidden'&&k==='kind'){if(t.value==='fn'&&!fnDraft[g][+i].fnRef)fnDraft[g][+i].fnRef='';drawDraftRows()}
});
$('fnSave').onclick=saveFn;

/* ============ 子网函数（画布打包）与嵌套 ============ */
let pkgDraft=null;
function uniqPortName(base,used){
  let s=String(base||'io').replace(/[^\w\u4e00-\u9fa5]+/g,'_').replace(/^_+|_+$/g,'')||'io';
  let name=s,k=2;while(used.has(name))name=s+'_'+(k++);used.add(name);return name;
}
function computePackageDraft(){
  const selNodes=nodes.filter(n=>selection.has(n.id));
  if(!selNodes.length){toast('请先选择要打包的节点（可框选）');return {error:'请先选择要打包的节点'}}
  const selSet=new Set(selNodes.map(n=>n.id));
  const ins=[],outs=[],usedIn=new Set(),usedOut=new Set();
  // 选中的输入 io 节点 → 输入端口
  selNodes.filter(isInputNode).forEach(n=>{ins.push({name:uniqPortName(n.label||'x',usedIn),shape:n.shape,target:n.id,targetPort:0,io:true,display:`${n.label}（输入节点）`})});
  // 从外部进入所选子图的边 → 输入端口
  edges.filter(e=>!selSet.has(e.from)&&selSet.has(e.to)).forEach(e=>{
    const src=findNode(e.from),dst=findNode(e.to);if(!src||!dst)return;
    ins.push({name:uniqPortName('in'+(ins.length+1),usedIn),shape:nodeShapeOut(src,e.fromPort||0),target:e.to,targetPort:+e.toPort||0,extEdgeId:e.id,display:`${src.label} → ${dst.label}${dst.type==='branch'?[' · cond',' · a',' · b'][+e.toPort||0]||'':''}`});
  });
  // 选中的输出 io 节点 → 输出端口
  selNodes.filter(isOutputNode).forEach(n=>{outs.push({name:uniqPortName(n.label||'y',usedOut),shape:n.shape,source:n.id,sourcePort:0,io:true,display:`${n.label}（输出节点）`,edges:[]})});
  // 离开所选子图的边 → 输出端口（按源节点 + 源端口聚合）
  const outMap=new Map();
  edges.filter(e=>selSet.has(e.from)&&!selSet.has(e.to)).forEach(e=>{
    const src=findNode(e.from),dst=findNode(e.to);if(!src||!dst)return;
    const key=e.from+':'+(+e.fromPort||0);let o=outMap.get(key);
    if(!o){o={name:uniqPortName('out'+(outMap.size+1),usedOut),shape:nodeShapeOut(src,e.fromPort||0),source:e.from,sourcePort:+e.fromPort||0,edges:[],display:`${src.label} → ${dst.label}${dst.type==='branch'?' · '+['cond','a','b'][+e.toPort||0]:''}`};outMap.set(key,o);outs.push(o)}
    o.edges.push(e.id);
  });
  if(!ins.length&&selNodes.length===1&&selNodes[0].type==='fn'){
    // 只选中了一个函数实例：直接把它作为新子网的输入边界
    const inst=selNodes[0];const def=fnDef(inst.fnId);
    const shape=(def&&def.inputs&&def.inputs[0]&&def.inputs[0].shape)||nodeShapeIn(inst,0)||'1×1';
    ins.push({name:uniqPortName('x',usedIn),shape,target:inst.id,targetPort:0,display:`${inst.label} 的第 1 个输入`});
  }
  if(!outs.length&&selNodes.length===1&&selNodes[0].type==='fn'){
    const inst=selNodes[0];const def=fnDef(inst.fnId);
    const shape=(def&&def.outputs&&def.outputs[0]&&def.outputs[0].shape)||inst.shape||'1×1';
    outs.push({name:uniqPortName('y',usedOut),shape,source:inst.id,sourcePort:0,display:`${inst.label} 的第 1 个输出`,edges:[]});
  }
  if(!ins.length)return {error:'所选子图没有输入边界：请把输入节点一并选入，或让外部连线从所选节点进入。'};
  if(!outs.length)return {error:'所选子图没有输出边界：请把输出节点一并选入，或让所选节点连接到外部节点。'};
  return {selIds:[...selSet],ins,outs};
}
function openPackageDialog(){
  const d=computePackageDraft();
  if(d.error){toast(d.error);status(d.error);return}
  pkgDraft=d;
  const n=fnLib.length+1;
  $('pkgName').value='SubNet'+n;$('pkgColor').value='#43c4c4';$('pkgNote').value='';
  $('pkgInputs').innerHTML=d.ins.map((p,i)=>`<div class="pi"><b>${esc(p.name)}</b> · ${esc(p.shape||'未声明形状')} <span style="color:var(--text3)">← ${esc(p.display||'')}</span></div>`).join('')||'<span style="color:var(--text3)">无</span>';
  $('pkgOutputs').innerHTML=d.outs.map((p,i)=>`<div class="pi"><b>${esc(p.name)}</b> · ${esc(p.shape||'未声明形状')} <span style="color:var(--text3)">→ ${esc(p.display||'')}</span></div>`).join('')||'<span style="color:var(--text3)">无</span>';
  $('pkgErr').classList.remove('on');$('pkgErr').textContent='';
  openModal('packageModal');setTimeout(()=>{const el=$('pkgName');if(el){el.focus();el.select()}},30);
}
function confirmPackage(){
  if(!pkgDraft)return;
  const name=$('pkgName').value.trim();const err=$('pkgErr');
  if(!name){err.textContent='请填写函数名称';err.classList.add('on');return}
  if(fnLib.some(f=>f.name===name)){err.textContent='函数库中已存在同名函数，请换一个名称';err.classList.add('on');return}
  const color=$('pkgColor').value||'#43c4c4',note=$('pkgNote').value.trim();
  const selIds=new Set(pkgDraft.selIds);
  const selNodes=nodes.filter(n=>selIds.has(n.id));if(!selNodes.length){closeModal('packageModal');toast('所选节点已不存在');return}
  const cloneNodes=selNodes.map(deepCopy);
  const inEdges=edges.filter(e=>selIds.has(e.from)&&selIds.has(e.to)).map(deepCopy);
  const usedFg=new Set(inEdges.filter(e=>e.fo&&e.fo.group).map(e=>e.fo.group));
  const cloneFgs=fanoutGroups.filter(fg=>usedFg.has(fg.id)).map(deepCopy);
  const defId=uid('fn');
  const def={id:defId,kind:'graph',name,color,note,inputs:pkgDraft.ins.map(p=>({name:p.name,shape:p.shape,target:p.target,targetPort:+p.targetPort||0})),outputs:pkgDraft.outs.map(p=>({name:p.name,shape:p.shape,source:p.source,sourcePort:+p.sourcePort||0})),nodes:cloneNodes,edges:inEdges,fanoutGroups:cloneFgs};
  // 记录边界外部连线（在删除前）
  const inExt=pkgDraft.ins.filter(p=>p.extEdgeId).map((p,i)=>({edge:deepCopy(findEdge(p.extEdgeId)),toPort:pkgDraft.ins.indexOf(p)})).filter(x=>x.edge);
  const outExt=[];
  pkgDraft.outs.forEach((p,j)=>{(p.edges||[]).forEach(id=>{const e=findEdge(id);if(e)outExt.push({edge:deepCopy(e),fromPort:j})})});
  // 函数节点放在所选子图中心
  const minX=Math.min(...selNodes.map(n=>n.x)),maxX=Math.max(...selNodes.map(n=>n.x+n.w)),minY=Math.min(...selNodes.map(n=>n.y)),maxY=Math.max(...selNodes.map(n=>n.y+n.h));
  const fnNode={id:uid('n'),type:'fn',fnId:defId,x:Math.round((minX+maxX)/2-82),y:Math.round((minY+maxY)/2-35),w:164,h:70,label:name,desc:'',shape:def.outputs[0]?.shape||'1×1',act:'Linear',note:'',tags:'',lrW:DEFAULT_LR_W,lrB:DEFAULT_LR_B,weights:null};
  syncParams(fnNode);
  // 删除旧节点/内部边/边界边，清理分组
  nodes=nodes.filter(n=>!selIds.has(n.id));
  edges=edges.filter(e=>!selIds.has(e.from)&&!selIds.has(e.to));
  groups.forEach(g=>{g.members=g.members.filter(id=>!selIds.has(id))});
  groups=groups.filter(g=>g.members.length>0);
  // 加入函数库、函数节点、重连边界
  fnLib.push(def);nodes.push(fnNode);
  inExt.forEach(({edge,toPort})=>{const e=edge;e.id=uid('e');e.to=fnNode.id;e.toPort=toPort;e.fo=null;edges.push(e)});
  outExt.forEach(({edge,fromPort})=>{const e=edge;e.id=uid('e');e.from=fnNode.id;e.fromPort=fromPort;e.fo=null;edges.push(e)});
  fanoutGroups=fanoutGroups.filter(fg=>edges.some(e=>e.fo&&e.fo.group===fg.id));
  selection=new Set([fnNode.id]);primary=fnNode.id;
  pkgDraft=null;closeModal('packageModal');firstPaint=false;refresh();commit('打包为神经函数');
  status(`已打包为神经函数：${name}（${cloneNodes.length} 节点 / ${def.inputs.length} 入 / ${def.outputs.length} 出）`);toast(`已打包为函数节点：${name}`);
}
// 「打包并替换为节点」按钮
$('pkgConfirm').onclick=()=>{try{confirmPackage()}catch(err){const e=$('pkgErr');if(e){e.textContent='打包失败：'+err.message;e.classList.add('on')}toast('打包失败：'+err.message)}};

function renderFnInspector(){
  const info=fnInspecting;if(!info)return;const d=fnDef(info.fnId);if(!d){closeModal('fnGraphModal');return}
  $('fnGraphTitle').textContent=`子网函数 · ${d.name}`;
  const inputs=(d.inputs||[]).map(p=>{const t=d.nodes.find(n=>n.id===p.target);return `<tr><td>${esc(p.name)}</td><td><code>${esc(p.shape||'-')}</code></td><td>${esc(t?.label||p.target||'-')}</td></tr>`}).join('');
  const outputs=(d.outputs||[]).map(p=>{const s=d.nodes.find(n=>n.id===p.source);return `<tr><td>${esc(p.name)}</td><td><code>${esc(p.shape||'-')}</code></td><td>${esc(s?.label||p.source||'-')}</td></tr>`}).join('');
  const nodeRows=(d.nodes||[]).map(n=>`<tr><td>${esc(n.label)}</td><td>${esc(TYPE_NAME[n.type]||n.type)}</td><td><code>${esc(n.shape||'-')}</code></td><td>${esc(n.note||'')}</td></tr>`).join('');
  const nested=fnRefsOf(d);
  const nestedHtml=nested.length?nested.map(id=>{
    const f=fnDef(id);const path=fnDependencyPath(id,d.id);const cyc=path?`<span style="color:var(--danger)"> · ⚠ 循环：${esc(fnCycleNames([d.id,...path]))}</span>`:'';
    return `<div class="pi">↳ <b>${esc(f?.name||id)}</b> <span style="color:var(--text3)">(${f?(fnKind(f)==='graph'?'子网':'图层'):'缺失'})</span>${cyc}</div>`;
  }).join(''):'<div class="pi" style="color:var(--text3)">（无 · 这个子网只包含基础节点）</div>';
  const refs=fnReferrers(d.id);
  const refText=refs.all.length?`当前被 ${refs.top.length} 个画布实例、${refs.defs.length} 个函数引用。`:'当前没有被任何实例或其他函数引用，可安全删除。';
  $('fnGraphBody').innerHTML=`<div class="doc-box full">这是通过“打包函数”从画布构造保存下来的<b>子网函数</b>。所有实例共享这份定义；你可以修改名称、颜色、设计备注，或把某个实例展开回画布继续编辑后重新打包。子网内部可以继续嵌套其他神经函数（文件）。</div>
    <div class="form-row"><label>函数名称</label><input class="inp" id="fgName" value="${escAttr(d.name)}"></div>
    <div class="form-row"><label>标识颜色</label><input type="color" id="fgColor" value="${escAttr(d.color||'#43c4c4')}" style="width:60px;height:26px;background:#2a2a2a;border:1px solid var(--line2);padding:0"></div>
    <div class="form-row"><label>设计备注</label><input class="inp" id="fgNote" value="${escAttr(d.note||'')}" placeholder="模块职责 / 设计说明（写入文档模式导出）"></div>
    <div class="two-col">
      <div><div class="group-label">输入端口 · ${d.inputs.length}</div><table class="layer-table"><thead><tr><th>端口</th><th>形状</th><th>内部目标</th></tr></thead><tbody>${inputs||'<tr><td colspan="3" style="color:var(--text3)">无</td></tr>'}</tbody></table></div>
      <div><div class="group-label">输出端口 · ${d.outputs.length}</div><table class="layer-table"><thead><tr><th>端口</th><th>形状</th><th>内部来源</th></tr></thead><tbody>${outputs||'<tr><td colspan="3" style="color:var(--text3)">无</td></tr>'}</tbody></table></div>
    </div>
    <div class="group-label">内部节点 · ${d.nodes.length} 个 / 内部连接 ${d.edges.length} 条</div>
    <table class="layer-table"><thead><tr><th>名称</th><th>类型</th><th>输出形状</th><th>备注</th></tr></thead><tbody>${nodeRows||'<tr><td colspan="4" style="color:var(--text3)">无</td></tr>'}</tbody></table>
    <div class="group-label">嵌套引用的函数（层级依赖）</div><div class="pkg-list">${nestedHtml}</div>
    <div class="hint">${esc(refText)}${nested.length?' 嵌套依赖：'+esc(nested.map(id=>fnDef(id)?.name||id).join('、')):' 无嵌套依赖'}</div>`;
  const btnExpand=$('fnGraphExpand');btnExpand.disabled=!info.nodeId;btnExpand.textContent=info.nodeId?'⇲ 展开此实例到画布':'需先创建实例再展开';btnExpand.title=info.nodeId?'把该实例替换为内部节点，继续编辑后可以重新打包':'请点击左侧函数库条目创建实例，再从属性面板进入这里';
  $('fnGraphDelete').disabled=refs.all.length>0;$('fnGraphDelete').title=refs.all.length?'仍被引用，无法删除（先删除实例/解除引用）':'删除函数定义';
}
function openFnInspector(fnId,nodeId){
  const d=fnDef(fnId);if(!d){toast('函数定义不存在');return}
  if(fnKind(d)!=='graph'){openFnEditor(fnId);return}
  fnInspecting={fnId,nodeId:nodeId||null};renderFnInspector();openModal('fnGraphModal');
}
function saveFnInspector(){
  if(!fnInspecting)return;const d=fnDef(fnInspecting.fnId);if(!d)return;
  const name=($('fgName').value||'').trim()||d.name;const color=$('fgColor').value||d.color;const note=($('fgNote').value||'').trim();
  if(fnLib.some(f=>f.id!==d.id&&f.name===name)){toast('已存在同名函数，请换一个名称');return}
  Object.assign(d,{name,color,note});
  nodes.filter(n=>n.type==='fn'&&n.fnId===d.id).forEach(n=>syncParams(n));
  closeModal('fnGraphModal');refresh();commit('修改子网函数信息');toast('子网函数信息已更新');
}
function deleteFnDef(fnId){
  const d=fnDef(fnId);if(!d)return false;
  const refs=fnReferrers(fnId);
  if(refs.all.length){
    const msg=`无法删除“${d.name}”：仍被 ${refs.top.length} 个画布实例、${refs.defs.length} 个函数引用。请先删除实例或解除嵌套引用。`;
    toast(msg);status(msg);renderFnInspector();return false;
  }
  fnLib=fnLib.filter(f=>f.id!==fnId);
  closeModal('fnGraphModal');refresh();commit('删除神经函数');toast(`已删除函数：${d.name}`);return true;
}
function expandFnInstance(nodeId){
  const n=findNode(nodeId);if(!n||n.type!=='fn'){toast('找不到函数实例');return}
  const d=fnDef(n.fnId);if(!d||fnKind(d)!=='graph'){toast('只有子网函数实例可以展开');return}
  const srcNodes=d.nodes||[];if(!srcNodes.length){toast('子网为空');return}
  const minX=Math.min(...srcNodes.map(x=>+x.x||0)),minY=Math.min(...srcNodes.map(x=>+x.y||0));
  const dx=n.x-minX,dy=n.y-minY;const map=new Map();
  const newNodes=srcNodes.map(src=>{const c=deepCopy(src);const id=uid('n');map.set(src.id,id);c.id=id;c.x=(+c.x||0)+dx;c.y=(+c.y||0)+dy;if(c.note==null)c.note='';if(c.tags==null)c.tags='';return c});
  const newEdges=(d.edges||[]).map(e=>{if(!map.has(e.from)||!map.has(e.to))return null;const c=deepCopy(e);c.id=uid('e');c.from=map.get(e.from);c.to=map.get(e.to);c.fromPort=+c.fromPort||0;c.toPort=+c.toPort||0;return c}).filter(Boolean);
  edges.forEach(e=>{
    if(e.to===n.id){const p=d.inputs?.[+e.toPort||0]||d.inputs?.[0];if(p&&map.has(p.target)){e.to=map.get(p.target);e.toPort=+p.targetPort||0}}
    if(e.from===n.id){const p=d.outputs?.[+e.fromPort||0]||d.outputs?.[0];if(p&&map.has(p.source)){e.from=map.get(p.source);e.fromPort=+p.sourcePort||0}}
  });
  nodes=nodes.filter(x=>x.id!==n.id);
  edges=edges.filter(e=>e.from!==n.id&&e.to!==n.id);
  nodes.push(...newNodes);edges.push(...newEdges);
  selection=new Set(newNodes.map(x=>x.id));primary=newNodes[0]?.id||null;
  closeModal('fnGraphModal');firstPaint=false;refresh();commit('展开子网函数');
  status(`已展开子网函数 ${d.name}：${newNodes.length} 个节点`);toast(`已展开 ${d.name} 为 ${newNodes.length} 个节点`);
}
$('fnGraphSave').onclick=saveFnInspector;
$('fnGraphDelete').onclick=()=>{if(fnInspecting)deleteFnDef(fnInspecting.fnId)};
$('fnGraphExpand').onclick=()=>{if(fnInspecting&&fnInspecting.nodeId)expandFnInstance(fnInspecting.nodeId)};

/* ============ 批量全连接 ============ */
function openBatchConnect(){
  if(nodes.length<2){toast('至少需要两个节点才能批量全连接');return}
  const selNodes=nodes.filter(n=>selection.has(n.id));
  const base=selNodes.length>=2?selNodes:nodes;
  const sorted=[...base].sort((a,b)=>a.x-b.x);
  const mid=Math.floor(sorted.length/2);
  const sources=sorted.slice(0,mid).map(n=>n.id),targets=sorted.slice(mid).map(n=>n.id);
  const row=(n,cls)=>`<label class="pick-row"><input type="checkbox" value="${n.id}" class="${cls}"><span class="glyph" style="width:9px;height:9px;background:${COLORS[n.type]};display:inline-block"></span>${esc(n.label)} <span style="color:var(--text3);font-family:var(--mono);font-size:9px">${n.id}</span></label>`;
  $('batchSrc').innerHTML=sorted.map(n=>row(n,'bc-src')).join('');
  $('batchDst').innerHTML=sorted.map(n=>row(n,'bc-dst')).join('');
  $('batchSrc').querySelectorAll('input').forEach(i=>{i.checked=sources.includes(i.value)});
  $('batchDst').querySelectorAll('input').forEach(i=>{i.checked=targets.includes(i.value)});
  $('batchSelCount').textContent=selNodes.length;
  updateBatchPreview();openModal('batchModal');
}
function batchSets(){
  const s=[...$('batchSrc').querySelectorAll('input:checked')].map(i=>i.value);
  const t=[...$('batchDst').querySelectorAll('input:checked')].map(i=>i.value);
  return {s,t};
}
function updateBatchPreview(){
  const {s,t}=batchSets();
  const bad=[];s.forEach(a=>{const n=findNode(a);if(isOutputNode(n))bad.push(n.label+' 是输出节点')});t.forEach(b=>{const n=findNode(b);if(isInputNode(n))bad.push(n.label+' 是输入节点')});
  $('batchPreview').innerHTML=`将生成 <b style="color:var(--orange2)">${s.length} × ${t.length} = ${s.length*t.length}</b> 条连接（源组 ${s.length} 个 → 目标组 ${t.length} 个）。${bad.length?`<br><span style="color:var(--res)">⚠ ${esc([...new Set(bad)].join('；'))}，这些节点会被自动跳过（输入节点没有入端口，输出节点没有出端口）。</span>`:''}`;
}
$('batchModal').addEventListener('change',updateBatchPreview);
$('batchSwap').onclick=()=>{
  const s=[...$('batchSrc').querySelectorAll('input')].map(i=>i.checked);
  const t=[...$('batchDst').querySelectorAll('input')].map(i=>i.checked);
  $('batchSrc').querySelectorAll('input').forEach((i,k)=>i.checked=t[k]);
  $('batchDst').querySelectorAll('input').forEach((i,k)=>i.checked=s[k]);
  updateBatchPreview();
};
$('batchApply').onclick=()=>{
  const {s,t}=batchSets();
  if(!s.length||!t.length){toast('两组都至少要选一个节点');return}
  let n=0,skip=0;s.forEach(a=>t.forEach(b=>{if(a===b){skip++;return}const e=addEdge(a,b,{silent:true});if(e)n++;else skip++}));
  closeModal('batchModal');refresh();commit('批量全连接');status(`批量全连接完成：新增 ${n} 条连接`);toast(`已生成 ${n} 条连接${skip?'（跳过 '+skip+' 对无效/重复连接）':''}`);
};
$('batchPickSrc').onclick=()=>startPick('batchSrc','batchModal');
$('batchPickDst').onclick=()=>startPick('batchDst','batchModal');

/* ============ 输出分配（Fan-out） ============ */
function defaultFanoutTotal(n){
  const parts=parseShape(nodeShapeOut(n));
  if(parts.length>=3)return Math.max(1,parseInt(parts[1])||2);
  if(parts.length>=1)return Math.max(1,parseInt(parts[parts.length-1])||2);
  return 2;
}
function openFanout(){
  if(nodes.length<2){toast('至少需要两个节点');return}
  const selArr=nodes.filter(n=>selection.has(n.id));
  const srcNode=(primary&&findNode(primary))||selArr[0]||nodes[0];
  const srcId=srcNode.id;
  $('foSource').innerHTML=nodes.map(n=>`<option value="${n.id}" ${n.id===srcId?'selected':''}>${esc(n.label)} (${n.id})</option>`).join('');
  const others=nodes.filter(n=>n.id!==srcId);
  const selOthers=selArr.map(n=>n.id).filter(id=>id!==srcId);
  const checked=selOthers.length?selOthers:others.slice(0,Math.min(2,others.length)).map(n=>n.id);
  $('foTotal').value=defaultFanoutTotal(srcNode)||3;
  $('foTotal').min=1;
  $('foTargets').innerHTML=others.map(n=>`<label class="pick-row"><input type="checkbox" value="${n.id}" ${checked.includes(n.id)?'checked':''}>${esc(n.label)} (${n.id})</label>`).join('');
  $('foMode').value='split';$('foRatio').value=checked.map((_,i)=>i===0?'1':'1').join(',');
  updateFanPreview();openModal('fanModal');
}
function updateFanPreview(){
  const mode=$('foMode').value,total=Math.max(1,+$('foTotal').value||1);
  const tg=[...$('foTargets').querySelectorAll('input:checked')];
  if(mode==='broadcast'){$('foRatioRow').style.display='none';$('foPreview').innerHTML=`广播模式：完整的 <b>${total}</b> 个输出会同时送入 ${tg.length} 个目标节点，生成 ${tg.length} 条连接（每条标注 ×${total}）。`}
  else{
    $('foRatioRow').style.display='';
    const ratio=parseRatio($('foRatio').value,tg.length);
    if(!ratio){$('foPreview').innerHTML='<span style="color:var(--danger)">比例项数需与目标节点数一致，且均为正数。例如 3 个目标可填 1,2,1。</span>';return}
    const parts=splitCount(total,ratio);
    const desc=tg.map((t,i)=>`${esc(t.closest('label').textContent.trim())} ← ${parts[i]}/${total}`).join('；');
    $('foPreview').innerHTML=`拆分模式：按 ${ratio.join(':')} 分配，得到通道数 <b>[${parts.join(', ')}]</b>（合计 ${parts.reduce((a,b)=>a+b,0)}）。<br>${desc}`;
  }
}
function parseRatio(str,n){
  const a=String(str).split(/[，,\s]+/).map(s=>parseFloat(s.trim())).filter(v=>!isNaN(v)&&v>0);
  return a.length===n?a:null;
}
function splitCount(total,ratio){
  const sum=ratio.reduce((a,b)=>a+b,0);if(!sum||total<=0)return ratio.map(()=>0);
  const exact=ratio.map(r=>total*r/sum);const raw=exact.map(Math.floor);
  let diff=total-raw.reduce((a,b)=>a+b,0);
  const order=exact.map((v,i)=>({i,frac:v-raw[i]})).sort((a,b)=>b.frac-a.frac);
  for(let k=0;k<diff;k++)raw[order[k%order.length].i]++;
  let guard=0;
  while(raw.some(v=>v<1)&&guard++<1000){
    const z=raw.indexOf(Math.min(...raw)),mx=raw.indexOf(Math.max(...raw));
    if(raw[mx]<=1)break;raw[mx]--;raw[z]++;
  }
  return raw;
}
$('foMode').addEventListener('change',updateFanPreview);
$('foTotal').addEventListener('input',updateFanPreview);
$('foRatio').addEventListener('input',updateFanPreview);
$('foTargets').addEventListener('change',()=>{
  const tg=[...$('foTargets').querySelectorAll('input:checked')];
  const cur=String($('foRatio').value).split(/[，,\s]+/).filter(Boolean);
  // 让比例项数与目标数同步，保留已有项，不足补 1
  const next=Array.from({length:tg.length},(_,i)=>cur[i]||'1');
  if(next.length)$('foRatio').value=next.join(',');updateFanPreview();
});
$('foSource').addEventListener('change',()=>{
  const n=findNode($('foSource').value);if(!n)return;
  $('foTotal').value=defaultFanoutTotal(n)||3;updateFanPreview();
});
$('foApply').onclick=()=>{
  const src=$('foSource').value,total=Math.max(1,+$('foTotal').value||1),mode=$('foMode').value;
  const srcNode=findNode(src);if(!srcNode){toast('源节点不存在');return}
  if(isOutputNode(srcNode)&&false){toast('输出节点没有输出端口');return}
  const tg=[...$('foTargets').querySelectorAll('input:checked')].map(i=>i.value).filter(id=>findNode(id)&&id!==src);
  if(!tg.length){toast('请至少勾选一个目标节点');return}
  let parts=null,ratio=null;
  if(mode==='split'){
    ratio=parseRatio($('foRatio').value,tg.length);
    if(!ratio){toast('比例项数需与目标数一致且均为正数');return}
    parts=splitCount(total,ratio);
  }
  const gid=uid('fo');
  fanoutGroups.push({id:gid,source:src,mode,total,ratio,targets:tg});
  let n=0,skip=0;
  tg.forEach((t,k)=>{const e=addEdge(src,t,{silent:true,fo:{group:gid,mode,channels:mode==='split'?parts[k]:total,total,share:mode==='split'?(parts[k]+'/'+total):'all'}});if(e)n++;else skip++});
  closeModal('fanModal');refresh();commit('输出分配');status(`输出分配完成：${mode==='split'?'拆分':'广播'} → ${n} 条连接`);toast(`已生成 ${n} 条分配连接${skip?'，跳过 '+skip+' 条无效/重复连接':''}`);
};
$('foPickSource').onclick=()=>startPick('foSource','fanModal');
$('foPickTargets').onclick=()=>startPick('foTargets','fanModal');

/* ============ 节点手册 ============ */
let docCur='fc';
function renderDocDetail(t){
  const d=NODE_DOC[t]||NODE_DOC.io;
  const rows=(d.params||[]).map(p=>`<tr><td class="k">${esc(p.k)}</td><td>${p.m}</td><td><code style="color:var(--orange2)">${esc(p.ex)}</code></td></tr>`).join('');
  $('docDetail').innerHTML=`<div class="doc-box full"><b style="color:${COLORS[t]||'#fff'}">${TYPE_NAME[t]||t}</b>：${d.d}<br><span style="color:var(--text3)">用途：${d.use}　·　接口：${d.io}</span></div>
    <table class="doc-table"><thead><tr><th style="width:130px">参数</th><th>含义 / 怎么填</th><th style="width:130px">示例</th></tr></thead><tbody>${rows}</tbody></table>
    ${d.note?`<div class="doc-box full" style="border-left-color:var(--fn);margin-top:9px"><b style="color:#7fd4d4">要点</b>：${d.note}</div>`:''}`;
}
function openDoc(){
  const types=Object.keys(TYPE_NAME).filter(t=>NODE_DOC[t]);
  if(!types.includes(docCur))docCur=types[0];
  $('docTabs').innerHTML=types.map(t=>`<button data-doctype="${t}" class="${t===docCur?'on':''}" type="button">${TYPE_NAME[t] || t}</button>`).join('');
  renderDocDetail(docCur);openModal('docModal');
}
$('docTabs').addEventListener('click',ev=>{
  const b=ev.target.closest('[data-doctype]');if(!b)return;
  docCur=b.dataset.doctype;[...$('docTabs').children].forEach(x=>x.classList.toggle('on',x===b));renderDocDetail(docCur);
});
function openShortcuts(){openModal('helpModal')}
document.querySelectorAll('[data-cmd="packageFn"]').forEach(b=>b.addEventListener('click',()=>openPackageDialog()));
