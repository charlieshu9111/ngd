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
const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const svg=$('canvas');
const nodesG=$('nodes'),edgesG=$('edges'),groupsG=$('groupsG'),annG=$('annG'),overlayG=$('overlayG'),wrap=$('canvasWrap');
const marquee=elem('rect',{id:'marquee',class:'marquee',x:0,y:0,width:0,height:0});
marquee.style.display='none';overlayG.appendChild(marquee);
const COLORS={io:'#4fa8d8',conv:'#57b57f',rnn:'#a988d4',res:'#d8a83c',fc:'#dd8059',op:'#9aa4ad',neuron:'#e0648f',fn:'#43c4c4',
  norm:'#5fa8d3',pool:'#7b9cc4',reshape:'#b08fd0',drop:'#8f9aa3',up:'#5bbfa0',embed:'#c99a5b',matmul:'#d07a7a',code:'#e0b040',branch:'#e07b53',loop:'#b48ce8'};
const TYPE_NAME={io:'输入 / 输出',conv:'卷积层',rnn:'循环单元',res:'残差旁路',fc:'全连接',op:'张量算子',neuron:'单神经元',fn:'神经函数实例',
  norm:'归一化层',pool:'池化层',reshape:'张量变形',drop:'Dropout',up:'上采样 / 转置卷积',embed:'词嵌入',matmul:'矩阵乘法',code:'自定义代码',branch:'条件分支',loop:'循环模块'};
const BASIC_TYPES=['io','conv','rnn','res','fc','op','norm','pool','reshape','drop','up','embed','matmul','code'];
const NODE_DOC={
  io:{d:'数据入口与出口。输入节点提供张量、没有左侧输入连接点；输出节点标记网络终点、没有右侧输出连接点；具体形状由“张量形状”字段声明，支持任意多维。',io:'输入：上游无 / 下游任意；输出：上游任意 / 下游无',use:'标注数据与形状',
    params:[{k:'角色 role',m:'输入节点（Input）只有右侧输出端口；输出节点（Output）只有左侧输入端口。可在属性面板切换。',ex:'输入'},
      {k:'张量形状',m:'用 × 分隔任意数量的维度：批大小×通道×高×宽，也可以是一维向量（如 128）或更多维。维度数量没有硬限制。1×3×32×32 表示 1 张 3 通道 32×32 图像。',ex:'1×3×32×32'}],
    note:'只标注形状，不做计算；输出节点被导出为 forward 的返回值；输入节点映射到 forward 的入参 x。'},
  conv:{d:'二维卷积层。一组可学习的卷积核在输入特征图上逐窗口滑动、加权求和，提取边缘/纹理等空间特征；每个核产生一个输出通道。',io:'[C_in, H, W] → [C_out, H′, W′]',use:'图像与空间特征提取',
    params:[
      {k:'输入通道 C_in',m:'输入特征图的通道数。灰度图=1，RGB 图=3；中间层填上一层的输出通道数。',ex:'3'},
      {k:'输出通道 C_out',m:'卷积核的个数，即输出特征图的通道数。每个核学习一种特征，常用 32 / 64 / 128。',ex:'64'},
      {k:'卷积核 kernel',m:'滑动窗口边长。3 表示 3×3；1×1 只做通道变换，5 / 7 获得更大感受野。',ex:'3'},
      {k:'步长 stride',m:'窗口每次移动的像素数。1 保持分辨率；2 让高、宽约减半（下采样）。',ex:'1'},
      {k:'填充 padding',m:'四周补 0 的圈数。要保持尺寸可设 padding=(kernel−1)/2，例如核为 3 时填 1。',ex:'1'},
      {k:'膨胀 dilation',m:'核元素之间的间隔。大于 1 可在不增加参数的前提下扩大感受野。',ex:'1'},
      {k:'分组 groups',m:'1 为普通卷积；设为 C_in 时每个输入通道独立卷积（深度卷积），配合 1×1 卷积即深度可分离卷积。',ex:'1'},
      {k:'偏置 bias',m:'是否为每个输出通道加一个可学习偏置项，一般开启。',ex:'true'}
    ],note:'输出尺寸 = ⌊(H + 2×padding − dilation×(kernel−1) − 1) / stride⌋ + 1。改参数后节点上的形状会自动重算。'},
  rnn:{d:'循环单元（LSTM / GRU / 原生 RNN）。沿时间步传递隐藏状态，用 loop 回环边表示 h 的递推。',io:'序列 [T, input] → [T, hidden×方向数]',use:'时序建模',
    params:[
      {k:'类型',m:'LSTM 用门控记忆长序列；GRU 参数更少、速度更快；RNN 为最简单的循环单元。',ex:'LSTM'},
      {k:'输入维度 input',m:'每个时间步输入向量的长度，例如词嵌入维度 128。',ex:'128'},
      {k:'隐藏维度 hidden',m:'隐藏状态 h 的长度，决定单元记忆容量，常用 64 / 128 / 256。',ex:'128'},
      {k:'层数 layers',m:'垂直堆叠的循环层数，层数越多表达力越强但更慢。',ex:'1'},
      {k:'双向 bidir',m:'开启后同时正向、反向扫描序列，输出维度变为 hidden×2。',ex:'关闭'}
    ],note:'此节点是内置循环单元模块；要自定义时间步循环体，请使用“循环模块（Loop）”节点，它导出为真正的 for 循环。'},
  res:{d:'残差 / 旁路。把输入绕过若干层直接送到后方相加，缓解深层网络退化并利于梯度回传。',io:'旁路输入 → 汇合算子',use:'跳跃连接',
    params:[
      {k:'模式',m:'identity：恒等映射，通道数不变直接相加；projection：用 1×1 卷积变换通道数后再相加。',ex:'identity'},
      {k:'输出通道',m:'仅 projection 模式使用，指定变换后的目标通道数，需与主路一致。',ex:'64'}
    ],note:'旁路边在画布上标为黄色 skip；形状校验要求旁路输出与汇点输入一致。'},
  fc:{d:'全连接多层感知机（MLP）。把输入向量依次经过若干隐藏层映射到输出维度，是分类 / 回归头。',io:'[in] → [out]',use:'分类与回归头',
    params:[
      {k:'输入维度 in',m:'输入向量长度。图像进 MLP 前需展平：1×3×32×32 → 3072；也可接上游特征向量。',ex:'784'},
      {k:'隐藏层 hidden',m:'用连字符列出每层神经元数：4-3-7-6 表示 4 个隐藏层，依次为 4、3、7、6 个神经元。留空则无隐藏层，输入直连输出。',ex:'4-3-7-6'},
      {k:'输出维度 out',m:'最终输出向量长度。10 类分类填 10，二分类 / 回归填 1。',ex:'10'}
    ],note:'完整结构为 in → 各隐藏层 → out，相邻层两两全连接；每层后接激活函数，最后一层通常保持 Linear。'},
  op:{d:'张量算子。逐元素相加 / 相乘，或沿通道拼接，用于汇合主干与旁路。',io:'多路输入 → 一路输出',use:'汇合张量',
    params:[
      {k:'算子',m:'add 逐元素相加（各输入形状须一致）；concat 沿指定维拼接（通道数相加）；mul 逐元素相乘（常用作门控）。',ex:'add'},
      {k:'拼接维 dim',m:'仅 concat 生效。默认 -1，通常对应通道维。',ex:'-1'}
    ],note:'多条输入边会自动汇总到此节点的表达式中。'},
  neuron:{d:'单个神经元。计算 y = f(w·x + b)：对输入求和后加权、加偏置、过激活函数。最小计算单元。',io:'N 个输入 → 1 个标量',use:'最小计算单元 / 教学演示',
    params:[
      {k:'输入数 nin',m:'参与求和的输入个数，例如 3。',ex:'3'},
      {k:'权重 w',m:'各输入求和后统一乘以的权重，可为负。',ex:'0.8'},
      {k:'偏置 b',m:'加到加权和上的常数项，用于平移激活阈值。',ex:'0.1'}
    ],note:'导出为 nn.Linear(nin, 1)，其权重 / 偏置可在“编辑权重”中逐项覆盖，并分别设置学习率。'},
  fn:{d:'神经函数实例。引用函数库中的可复用子网络：可以是由画布构造“打包”出的子图（图函数），也可以是图层表格定义的函数；图函数内部还可以继续引用其他神经函数，形成层级化架构。',io:'按定义的输入 / 输出',use:'复用子网络 / 层级化架构',
    params:[
      {k:'引用函数',m:'指向左侧“神经函数库”中的某个定义，双击可查看；图函数还可展开回画布继续编辑。',ex:'FeatureEncoder'},
      {k:'结构',m:'自动显示输入 / 输出 / 内嵌节点数量，随定义同步。',ex:'1入 · 2隐藏 · 1出'}
    ],note:'实例本身不存储结构，只保存引用；编辑函数会立即影响所有实例。系统禁止函数之间的循环引用。'},
  norm:{d:'归一化层。把激活值重新标定到稳定分布，让深层网络训练更稳、更快，是现代网络的标配组件。',io:'[..., C, ...] → 同形状',use:'稳定训练 / 内部协变量平移',
    params:[
      {k:'类型 kind',m:'BatchNorm1d 用于向量 / 序列（按通道 C）；BatchNorm2d 用于图像特征图；LayerNorm 对最后一维归一化（Transformer 常用）；GroupNorm 不依赖批大小；InstanceNorm2d 用于风格迁移。',ex:'BatchNorm2d'},
      {k:'特征数 num',m:'需归一化的通道数 / 特征维。BatchNorm/LayerNorm/InstanceNorm 填通道数；对应输入张量的 C 维。',ex:'64'},
      {k:'分组数 groups',m:'仅 GroupNorm 使用，把通道分成几组分别归一化，需能整除特征数。',ex:'8'},
      {k:'eps',m:'加到方差上的极小值，防止除以 0，一般保持默认 1e-5。',ex:'1e-5'},
      {k:'可学习 affine',m:'是否让缩放 γ、平移 β 可学习，一般开启。',ex:'true'}
    ],note:'选 BatchNorm 时注意批大小不要太小；Transformer / 小批量场景用 LayerNorm；不依赖 batch 的尺寸用 GroupNorm。'},
  pool:{d:'池化层。对局部区域做下采样（取最大或平均），压缩空间尺寸、扩大感受野并获得一定平移不变性。',io:'[C, H, W] → [C, H′, W′]',use:'下采样 / 特征压缩',
    params:[
      {k:'类型 kind',m:'MaxPool2d 取窗口最大值（保留显著特征）；AvgPool2d 取平均（平滑）；AdaptiveAvgPool2d 无论输入多大都输出固定尺寸，常接在 backbone 后做全局池化。',ex:'MaxPool2d'},
      {k:'窗口 kernel',m:'池化窗口边长。2 表示 2×2，通常配合 stride=2 让高宽减半。Adaptive 模式填目标输出尺寸（如 1 表示全局池化）。',ex:'2'},
      {k:'步长 stride',m:'窗口移动步长，留空则由 kernel 决定。填 2 实现减半下采样。',ex:'2'},
      {k:'padding',m:'四周补 0 的圈数，默认 0。',ex:'0'}
    ],note:'输出尺寸公式与卷积类似（无膨胀项）：⌊(H+2p−k)/s⌋+1。AdaptiveAvgPool2d 直接输出 kernel×kernel，与输入尺寸无关。'},
  reshape:{d:'张量变形。改变张量的形状或维度顺序而不改动数据，是连接卷积（4D）与全连接（2D）、实现多头注意力转置的关键桥梁。',io:'任意张量 → 指定形状',use:'展平 / 转置 / 重排',
    params:[
      {k:'操作 op',m:'Flatten 把指定维之后的所有维展平成一维（conv→fc 必备）；Reshape 按目标形状重排（元素总数须不变）；Permute 按给定顺序置换维度（注意力里的 transpose）；Squeeze 去掉长度为 1 的维；Unsqueeze 插入长度为 1 的维。',ex:'Flatten'},
      {k:'起始维 start_dim',m:'Flatten 从哪一维开始展平。卷积输出 [B,C,H,W] 填 1 得到 [B, C×H×W]。',ex:'1'},
      {k:'目标形状 shape',m:'Reshape 用逗号分隔目标各维，-1 表示自动推断；例如 4,-1,8。',ex:'-1, 128'},
      {k:'维顺序 dims',m:'Permute 的维度顺序，逗号分隔；例如注意力把 [B,T,H,D] 变成 [B,H,T,D] 填 0,2,1,3。',ex:'0,2,1,3'},
      {k:'指定维 dim',m:'Squeeze / Unsqueeze 操作的维度序号。',ex:'1'}
    ],note:'Flatten 后元素总数不变，只是视角变化；Permute 会改变内存步长，必要时导出代码里会 .contiguous()。'},
  drop:{d:'Dropout 正则化。训练时随机把一部分激活置零，迫使网络不依赖个别神经元，缓解过拟合。推理时自动关闭。',io:'[任意形状] → 同形状',use:'防止过拟合',
    params:[
      {k:'类型 kind',m:'Dropout 逐元素置零（用在全连接之间）；Dropout2d 按通道整体置零（用在卷积特征图）；AlphaDropout 保持自归一化特性，配 SELU 使用。',ex:'Dropout'},
      {k:'丢弃率 p',m:'每个元素被置零的概率，0~1。常用 0.2~0.5；卷积层可用更小的 0.1~0.2。',ex:'0.5'}
    ],note:'只在训练阶段生效，模型 .eval() 后自动关闭。Dropout 不产生新形状。'},
  up:{d:'上采样 / 转置卷积。放大特征图的空间尺寸，用于 U-Net 解码器、语义分割、GAN 生成器等需要逐步恢复分辨率的网络。',io:'[C_in, H, W] → [C_out, H′, W′]，H′>H',use:'上采样 / 解码器',
    params:[
      {k:'类型 kind',m:'ConvTranspose2d 是可学习的转置卷积（反卷积），能放大并变换通道；Upsample 是无参数的插值放大；PixelShuffle 把通道重排为空间（超分常用）。',ex:'ConvTranspose2d'},
      {k:'输入通道 inC',m:'输入特征图的通道数。',ex:'64'},
      {k:'输出通道 outC',m:'输出特征图的通道数。',ex:'32'},
      {k:'卷积核 kernel',m:'转置卷积的窗口边长，常用 2 或 4。',ex:'2'},
      {k:'步长 stride',m:'放大倍数，2 表示高宽约放大 2 倍。',ex:'2'},
      {k:'倍数 scale',m:'Upsample / PixelShuffle 的放大倍数。',ex:'2'}
    ],note:'转置卷积尺寸约为 (H−1)×stride − 2×padding + kernel；Upsample 输出约为 H×scale。'},
  embed:{d:'词嵌入层。把离散的整数编号（如词表索引）映射为稠密向量，是自然语言处理与推荐系统的入口层。',io:'[B, T] 整数 → [B, T, embeddingDim]',use:'NLP / 推荐 输入编码',
    params:[
      {k:'词表大小 num',m:'不同编号的总数，即词表长度。编号需在 0 ~ num−1 之间。',ex:'10000'},
      {k:'嵌入维度 dim',m:'每个编号映射成的向量长度，常用 128 / 256 / 768。',ex:'128'},
      {k:'填充索引 padding_idx',m:'指定一个作为填充的编号，其向量固定为零且不参与训练；没有则填 −1。',ex:'-1'}
    ],note:'输入必须是整数类型的编号张量。Embedding 常在之后接 LayerNorm + 位置编码 + Transformer 块。'},
  matmul:{d:'矩阵乘法。计算两组张量的乘积，是注意力机制（QKᵀ、注意力×V）与很多线性代数算子的核心。',io:'[..., M, K] × [..., K, N] → [..., M, N]',use:'注意力 / 线性代数',
    params:[
      {k:'操作 op',m:'matmul 按广播规则做矩阵乘；bmm 对一批矩阵逐一相乘（两侧都是 3D）；einsum 用表达式描述更一般的收缩，表达式写在“einsum 表达式”框里如 “bqkd,bkd->bqk”。',ex:'matmul'},
      {k:'转置 B transpose_b',m:'乘法前是否把第二个输入的最后两维转置。注意力里 K 通常需要转置。',ex:'false'},
      {k:'缩放 scale',m:'乘法结果乘以的系数。缩放点积注意力用 1/√d，可填 “1/sqrt(64)” 或小数。',ex:'1'},
      {k:'einsum 表达式',m:'仅 einsum 模式使用，例如 “bqkd,bkd->bqk”。',ex:'bqkd,bkd->bqk'}
    ],note:'两侧矩阵的内维必须一致：A 的列数 = B 的行数。多头注意力常配合 reshape 节点改造维度。'},
  code:{d:'自定义代码节点 · 构造完备的逃生舱口。允许直接写 PyTorch：在“模块定义”里声明任意子模块或常量，在“前向代码”里用 Python 写出这段计算，输入是 x（第一个上游）与 x1、x2…（其余上游）。任何现有或将来的算子、控制流、损失都能在这里实现。',io:'任意输入 → 前向代码返回的张量',use:'表达任意算子 / 保证构造完备',
    params:[
      {k:'输入个数 nin',m:'有几个上游张量输入。多个输入时在前向代码里用 x、x1、x2… 引用（x 等于第 1 个）。',ex:'2'},
      {k:'模块定义 init',m:'在模块初始化时执行的多行 Python，可定义 self 上的子模块或常量，例如 self.q = nn.Linear(128,128)。留空则无。',ex:'self.q = nn.Linear(128,128)'},
      {k:'前向代码 forward',m:'一行或多行 Python 表达式/语句，最后一行用 return 返回输出张量。可用 x、x1…、self、torch、F、nn、math。例如 return self.q(x) @ x1.transpose(-1,-2)。',ex:'return torch.relu(x)'},
      {k:'输出形状 shape',m:'手动标注该节点输出的张量形状，供下游形状校验与文档使用；不参与计算。',ex:'1×128'}
    ],note:'这是达到“构造完备”的关键：算子集无穷无尽，只要能写任意代码，任何神经网络都能搭出。导入导出时会原样内联你的代码，请确保代码安全可信。'},
  branch:{d:'条件分支节点。根据条件张量在两条数据流 a / b 之间选择：where 模式导出 torch.where(cond, a, b)；if_else 模式导出 Python 条件选择（按 cond 的首元素是否大于 0 选路），适合处理分支网络。',io:'cond（条件/掩码）, a（真分支）, b（假分支）→ 选择后的张量',use:'条件数据流 / 门控 / 分支网络',
    params:[
      {k:'模式 mode',m:'where：torch.where(cond, a, b)，逐元素条件选择（cond 可为布尔掩码或 0/1 张量，需与 a/b 可广播）；if_else：整体走一条分支，导出为 a if cond.reshape(-1)[0] > 0 else b。',ex:'where'}
    ],note:'左侧三个端口分别为 cond、a、b。分支 a 与 b 的输出形状应一致（或可广播）。'},
  loop:{d:'循环模块 · 真正的 RNN 时间循环图元。对输入序列按时间步执行 for 循环，维护隐藏状态 h；循环体可以是内置 RNNCell（Linear+Tanh 门控循环），也可以引用神经函数库中的子网络作为循环单元。',io:'x（序列 [B,T,D]）, h0（可选初始隐状态）→ 最后一步隐状态或完整序列',use:'真正的时间递推 / RNN 时间循环 / 权重共享',
    params:[
      {k:'循环次数 steps',m:'时间步循环次数。fixed 模式导出 range(steps)；auto 模式按输入序列长度 x.size(1) 循环。',ex:'4'},
      {k:'步数模式 stepMode',m:'fixed 使用固定循环次数；auto 跟随输入时间步。',ex:'fixed'},
      {k:'隐藏维度 hidden',m:'隐状态 h 的维度；内置 RNNCell 的输出维度，或自定义循环函数的隐状态维度。',ex:'64'},
      {k:'循环体函数 cellFn',m:'留空使用内置 nn.RNNCell；选择函数库中的神经函数后，每步调用该子网络 (x_t, h) → h（需要 2 个输入端口）。可用于层级化的 RNN 单元。',ex:'（无）'},
      {k:'输出模式 outMode',m:'last 只返回最后一步隐状态；sequence 返回所有时间步堆叠的序列 [B,T,hidden]。',ex:'last'}
    ],note:'导出代码包含真正的 Python for 循环。auto 模式按 x.size(1) 迭代；若循环体是自定义函数，其输入应为 2 个（x_t 与 h）。'}
};
const DEFAULTS={
  io:{w:118,h:54,label:'Input',desc:'张量入口',shape:'1×3×32×32',act:'Linear',params:null,role:'in'},
  conv:{w:136,h:60,label:'Conv2D',desc:'3→64 · 3×3 s1 p1',shape:'1×64×32×32',act:'ReLU',
    params:{inC:3,outC:64,kernel:3,stride:1,padding:1,dilation:1,groups:1,bias:true}},
  rnn:{w:128,h:60,label:'LSTM',desc:'LSTM · hidden=128',shape:'1×128',act:'Tanh',
    params:{kind:'LSTM',input:128,hidden:128,layers:1,bidir:false}},
  res:{w:118,h:52,label:'Residual',desc:'恒等旁路',shape:'1×64×32×32',act:'Linear',
    params:{mode:'identity',outC:64}},
  fc:{w:132,h:58,label:'MLP',desc:'784→128→10',shape:'1×10',act:'ReLU',
    params:{in:784,hidden:'128',out:10}},
  op:{w:92,h:46,label:'Add',desc:'逐元素相加',shape:'1×64×32×32',act:'Linear',
    params:{op:'add',dim:-1}},
  neuron:{w:104,h:58,label:'Neuron',desc:'w=0.8 · b=0.1 · 3入',shape:'1×1',act:'ReLU',
    params:{nin:3,wt:0.8,bs:0.1}},
  norm:{w:132,h:58,label:'LayerNorm',desc:'LayerNorm · 64',shape:'1×64',act:'Linear',
    params:{kind:'LayerNorm',num:64,groups:8,eps:'1e-5',affine:true}},
  pool:{w:120,h:56,label:'MaxPool2d',desc:'MaxPool 2×2 s2',shape:'1×64×16×16',act:'Linear',
    params:{kind:'MaxPool2d',kernel:2,stride:2,padding:0}},
  reshape:{w:124,h:58,label:'Flatten',desc:'Flatten 从第1维',shape:'1×1024',act:'Linear',
    params:{op:'Flatten',start_dim:1,shape:'-1, 128',dims:'0,2,1,3',dim:1}},
  drop:{w:104,h:52,label:'Dropout',desc:'Dropout p=0.5',shape:'1×128',act:'Linear',
    params:{kind:'Dropout',p:0.5}},
  up:{w:150,h:60,label:'ConvT2d',desc:'ConvT 2×2 s2',shape:'1×32×64×64',act:'Linear',
    params:{kind:'ConvTranspose2d',inC:64,outC:32,kernel:2,stride:2,scale:2}},
  embed:{w:130,h:58,label:'Embedding',desc:'10000×128',shape:'1×128',act:'Linear',
    params:{num:10000,dim:128,padding_idx:-1}},
  matmul:{w:124,h:56,label:'MatMul',desc:'A @ B',shape:'1×64',act:'Linear',
    params:{op:'matmul',transpose_b:false,scale:'1',einsum:'bqkd,bkd->bqk'}},
  code:{w:172,h:66,label:'Custom',desc:'return torch.relu(x)',shape:'1×128',act:'Linear',
    params:{nin:1,init:'',forward:'return torch.relu(x)',shape:'1×128'}},
  branch:{w:170,h:108,label:'Branch',desc:'torch.where(cond, a, b)',shape:'1×64',act:'Linear',
    params:{mode:'where'}},
  loop:{w:166,h:84,label:'Loop',desc:'4 步循环 · h=64',shape:'1×64',act:'Linear',
    params:{steps:4,stepMode:'fixed',hidden:64,inputDim:32,outMode:'last',cellFn:''}}
};
// 预设激活函数：expr 为数学表达，py/js 为代码模板
const PRESET_ACT={
  'ReLU':{expr:'max(0, x)',py:'F.relu({v})',js:'Math.max(0,{v})'},
  'LeakyReLU':{expr:'x if x>0 else 0.01*x',py:'F.leaky_relu({v}, 0.01)',js:'(x=>x>0?x:0.01*x)({v})'},
  'Sigmoid':{expr:'1/(1+exp(-x))',py:'torch.sigmoid({v})',js:'1/(1+Math.exp(-({v})))'},
  'Tanh':{expr:'tanh(x)',py:'torch.tanh({v})',js:'Math.tanh({v})'},
  'Linear':{expr:'x',py:'{v}',js:'({v})'},
  'GELU':{expr:'x*sigmoid(1.702*x)',py:'F.gelu({v})',js:'({v})/(1+Math.exp(-1.702*({v})))'},
  'Swish':{expr:'x*sigmoid(x)',py:'F.silu({v})',js:'({v})/(1+Math.exp(-({v})))'},
  'ELU':{expr:'x if x>0 else exp(x)-1',py:'F.elu({v})',js:'((y)=>y>0?y:Math.exp(y)-1)({v})'},
  'Softmax':{expr:'exp(x)/sum(exp(x))',py:'F.softmax({v}, dim=-1)',js:'softmax({v})'}
};
let actLib={}; // 自定义激活函数 {name:{expr,py,js}}

let nodes=[],edges=[],fnLib=[],fanoutGroups=[],groups=[],annotations=[];
let selection=new Set(), primary=null, nextId=1, firstPaint=true;
let fnEditing=null,fnDraft=null, fnInspecting=null;
let tool='select'; // select | pan | link
let spaceDown=false;
let pan=null, rubber=null, foOutline=null;
let clipboard=null, pasteCount=0;
let pickMode=null;
let flashNodeId=null, flashGroupId=null, flashAnnId=null;
let marqueeFilter={nodes:true,edges:true};
let reportState={open:false,issues:[],scanned:false,filter:'all'};
let projectName='未命名.ngd';
let gridVisible=true;
const DEFAULT_LR_W=0.001, DEFAULT_LR_B=0.001;

/* ============ 基础工具 ============ */
function uid(p){return p+(nextId++)}
function elem(name,attrs={}){const e=document.createElementNS(NS,name);for(const k in attrs){if(attrs[k]===false||attrs[k]==null)continue;e.setAttribute(k,attrs[k])}return e}
function esc(s){return String(s??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function escAttr(s){return esc(s).replace(/'/g,'&#39;')}
function opt(list,cur){return list.map(v=>`<option value="${escAttr(v)}" ${v===cur?'selected':''}>${esc(v)}</option>`).join('')}
function deepCopy(o){return o==null?o:JSON.parse(JSON.stringify(o))}
function status(m){const el=$('statusMsg');if(el)el.textContent=m}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),2200)}
function findNode(id){return nodes.find(n=>n.id===id)}
function findEdge(id){return edges.find(n=>n.id===id)}
function findGroup(id){return groups.find(g=>g.id===id)}
function findAnn(id){return annotations.find(a=>a.id===id)}
function finderGroup(id){return fanoutGroups.find(g=>g.id===id)}
function fnDef(id){return fnLib.find(f=>f.id===id)}
function fnKind(f){return f&&f.kind==='graph'?'graph':'layers'}
function parseTags(s){return String(s||'').split(/[,，;；\s#]+/).map(v=>v.trim()).filter(Boolean)}
function ioRole(n){return n&&n.role==='out'?'out':'in'}
function isInputNode(n){return n&&n.type==='io'&&ioRole(n)==='in'}
function isOutputNode(n){return n&&n.type==='io'&&ioRole(n)==='out'}
// 用户手填形状 → 规范化（统一用 × 分隔，保留 ? 与符号维度）
function normShapeText(s){
  const t=String(s??'').trim();
  if(!t)return '';
  const arr=parseShape(t);
  return arr.length?arr.join('×'):t;
}
function parseShape(s){
  let t=String(s??'').trim();if(!t)return [];
  t=t.replace(/\s+/g,'');
  if(!/[×*,]/.test(t)&&/^-?\d+[xX]-?\d+([xX]-?\d+)*$/.test(t))t=t.replace(/[xX]/g,'×');
  return t.split(/[×*,]+/).filter(Boolean);
}
function isIntDim(v){return /^\d+$/.test(String(v))}
function isNumericDim(v){return /^-?\d+$/.test(String(v))}
function dimsCompat(a,b){
  const x=String(a).trim(),y=String(b).trim();
  if(x===y)return true;
  if(x==='1'||y==='1'||x==='?'||y==='?')return true;
  if(isNumericDim(x)&&isNumericDim(y))return Number(x)===Number(y);
  return true; // 符号维度 / 未知维度：保守视为可能兼容
}
function parseHidden(s){return String(s||'').split(/[-–—,，\s]+/).map(v=>parseInt(v,10)).filter(v=>!isNaN(v)&&v>0)}
function hiddenTokensValid(s){const t=String(s??'').trim();if(!t)return true;const parts=t.split(/[-–—,，\s]+/).filter(Boolean);return parts.length>0&&parts.every(v=>/^\d+$/.test(v)&&+v>0)}
function convOutSize(inSize,kernel,stride,padding,dilation){
  return Math.floor(((+inSize||32)+2*(+padding||0)-(+dilation||1)*((+kernel||3)-1)-1)/(+stride||1)+1e-9)+1;
}
function shapeDimsValid(shape,opts={}){
  const arr=Array.isArray(shape)?shape:parseShape(shape);
  if(!arr.length)return {ok:false,reason:'形状为空'};
  for(const d of arr){
    if(d==='-1'&&opts.allowMinusOne)continue;
    if(isIntDim(d)){if(+d<1)return {ok:false,reason:`维度必须为正整数：${d}`};continue}
    if(/^[A-Za-z_?][A-Za-z0-9_?]*$/.test(d))continue;
    return {ok:false,reason:`非法维度：${d}`};
  }
  return {ok:true};
}

/* ============ 图与形状 ============ */
function inputPorts(n){
  if(isInputNode(n))return [];
  if(n.type==='branch'){
    return [{port:0,key:'cond',label:'cond',y:Math.round(n.h*0.52)},{port:1,key:'a',label:'a',y:Math.round(n.h*0.72)},{port:2,key:'b',label:'b',y:Math.round(n.h*0.92)}];
  }
  if(n.type==='loop'){
    return [{port:0,key:'x',label:'x',y:Math.round(n.h*0.62)},{port:1,key:'h0',label:'h0',y:Math.round(n.h*0.84)}];
  }
  return [{port:0,key:'in',label:'',y:n.h/2}];
}
function outputPorts(n){
  if(isOutputNode(n))return [];
  if(n.type==='branch')return [{port:0,key:'out',label:'',y:Math.round(n.h*0.52)}];
  return [{port:0,key:'out',label:'',y:n.h/2}];
}
function portOutPos(n,port=0){
  const ps=outputPorts(n);const p=ps.find(x=>x.port===(+port||0))||ps[0];
  return {x:n.x+n.w,y:n.y+(p?p.y:n.h/2)};
}
function portInPos(n,port=0){
  if(isInputNode(n))return {x:n.x,y:n.y+n.h/2};
  const ps=inputPorts(n);const p=ps.find(x=>x.port===(+port||0))||ps[0];
  return {x:n.x,y:n.y+(p?p.y:n.h/2)};
}
// 兼容旧接口
function portOut(n){return portOutPos(n,0)}
function portIn(n){return portInPos(n,0)}
function nodeShapeOut(n,port=0){
  if(!n)return '';
  if(n.shapeOut)return n.shapeOut;                      // 用户自定义输出形状优先
  if(n.type==='fn'){const d=fnDef(n.fnId);return d?.outputs?.[+port||0]?.shape||d?.outputs?.[0]?.shape||n.shape||''}
  return n.shape||'';
}
function nodeShapeIn(n,port=0){
  if(!n)return '';
  if(n.shapeIn)return n.shapeIn;                       // 用户自定义输入形状优先
  if(n.type==='fn'){const d=fnDef(n.fnId);return d?.inputs?.[+port||0]?.shape||d?.inputs?.[0]?.shape||n.shape||''}
  if(n.type==='branch'&&(+port===0))return '';
  return n.shape||'';
}
function getUpstreamEdge(n,port=0){
  return edges.find(e=>e.to===n.id&&(+e.toPort||0)===(+port||0))||null;
}
function upstreamShape(n,port=0){
  const e=getUpstreamEdge(n,port);if(!e)return null;
  const up=findNode(e.from);return up?nodeShapeOut(up,e.fromPort||0):null;
}
function nodeInputVars(n){
  // 返回按 toPort 分组的入边（原始顺序）
  const map={};
  edges.filter(e=>e.to===n.id&&e.kind!=='loop').forEach(e=>{const p=+e.toPort||0;(map[p]=map[p]||[]).push(e)});
  return map;
}
function shapesCompatible(a,b,op='forward',opts={}){
  const sa=parseShape(a),sb=parseShape(b);
  if(!sa.length||!sb.length)return {ok:null,reason:'形状未填写，跳过校验'};
  if(op==='concat'){
    if(sa.length!==sb.length)return {ok:false,reason:`拼接要求维度数一致：${sa.length}D 与 ${sb.length}D`};
    const raw=opts.dim==null?-1:+opts.dim;const d=raw<0?sa.length+raw:raw;
    if(d<0||d>=sa.length)return {ok:false,reason:`拼接维 ${raw} 超出范围`};
    for(let i=0;i<sa.length;i++){if(i===d)continue;if(!dimsCompat(sa[i],sb[i]))return {ok:false,reason:`拼接非拼接维不一致：[${sa.join('×')}] 与 [${sb.join('×')}]`}}
    return {ok:true,reason:`可沿第 ${d} 维拼接`};
  }
  if(sa.length!==sb.length)return {ok:false,reason:`维度数不一致：${sa.length}D 与 ${sb.length}D`};
  for(let i=0;i<sa.length;i++){if(!dimsCompat(sa[i],sb[i]))return {ok:false,reason:`形状不一致：[${sa.join('×')}] 与 [${sb.join('×')}]`}}
  return {ok:true,reason:`形状匹配：[${sa.join('×')}]`};
}
function edgeCheck(e){
  const a=findNode(e.from),b=findNode(e.to);
  if(!a||!b)return {ok:null,reason:'端点缺失'};
  const up=nodeShapeOut(a,e.fromPort||0);
  const p=b.params||{},port=+e.toPort||0;
  if(!String(up||'').trim())return {ok:null,reason:'上游形状未填写，跳过校验'};
  if(isOutputNode(a))return {ok:false,reason:'输出节点没有输出端口，不应有出边'};
  if(isInputNode(b))return {ok:false,reason:'输入节点没有输入端口，不应有入边'};
  switch(b.type){
    case 'io':return shapesCompatible(up,b.shape);
    case 'conv':{
      const s=parseShape(up);
      if(s.length<3)return {ok:false,reason:`Conv2d 需要 [B,C,H,W]（或 [C,H,W]）输入，当前 ${up}`};
      const ch=s.length>=4?s[1]:s[0];
      if(isFinite(+ch)&&isFinite(+p.inC)&&+ch!==+p.inC)return {ok:false,reason:`输入通道不匹配：上游 C=${ch}，inC=${p.inC}`};
      return {ok:true,reason:`卷积输入 [${s.join('×')}] → 输出 ${b.shape}`};
    }
    case 'pool':{
      const s=parseShape(up);
      if(p.kind!=='AdaptiveAvgPool2d'&&s.length<3)return {ok:false,reason:`${p.kind} 需要空间特征图输入，当前 ${up}`};
      return {ok:true,reason:`池化输入 [${s.join('×')}] → ${b.shape}`};
    }
    case 'up':{
      const s=parseShape(up);
      if(p.kind==='ConvTranspose2d'){
        if(s.length<3)return {ok:false,reason:'ConvTranspose2d 需要 [B,C,H,W] 输入'};
        const ch=s.length>=4?s[1]:s[0];
        if(isFinite(+ch)&&isFinite(+p.inC)&&+ch!==+p.inC)return {ok:false,reason:`输入通道不匹配：上游 C=${ch}，inC=${p.inC}`};
      }
      return {ok:true,reason:`上采样输入 [${s.join('×')}] → ${b.shape}`};
    }
    case 'norm':{
      const s=parseShape(up),num=+p.num;
      if(p.kind==='LayerNorm'){
        const last=s[s.length-1];
        if(isFinite(num)&&isNumericDim(last)&&+last!==num)return {ok:false,reason:`LayerNorm 最后一维 ${last} ≠ num ${num}`};
        return {ok:true,reason:'LayerNorm 输入形状匹配'};
      }
      if((p.kind==='BatchNorm2d'||p.kind==='InstanceNorm2d')&&s.length<4)return {ok:false,reason:`${p.kind} 需要 4D 输入 [B,C,H,W]，当前 ${s.length}D`};
      if(s.length>=2&&isNumericDim(s[1])&&isFinite(num)&&+s[1]!==num)return {ok:false,reason:`通道维 ${s[1]} ≠ num ${num}`};
      return {ok:true,reason:`${p.kind} 输入形状匹配`};
    }
    case 'fc':{
      const s=parseShape(up),exp=+p.in,last=s[s.length-1];
      if(isFinite(exp)&&isNumericDim(last)&&+last!==exp)return {ok:false,reason:`全连接输入维度不匹配：上游最后一维 ${last} ≠ in ${exp}（接 fc 前通常需要 Flatten）`};
      return {ok:true,reason:`全连接输入 [${s.join('×')}] → ${b.shape}`};
    }
    case 'rnn':{
      const s=parseShape(up),exp=+p.input;
      if(s.length<2)return {ok:false,reason:`循环单元需要序列输入 [B,T,input]，当前 ${up}`};
      const last=s[s.length-1];
      if(isNumericDim(last)&&isFinite(exp)&&+last!==exp)return {ok:false,reason:`RNN 输入特征维 ${last} ≠ input ${exp}`};
      return {ok:true,reason:`循环输入 [${s.join('×')}]`};
    }
    case 'neuron':{
      const s=parseShape(up),nin=+p.nin,last=s[s.length-1];
      if(isNumericDim(last)&&isFinite(nin)&&+last!==nin&&+last!==1)return {ok:false,reason:`神经元输入维度 ${last} ≠ nin ${nin}`};
      return {ok:true,reason:'神经元输入形状匹配'};
    }
    case 'res':return {ok:true,reason:'残差旁路（形状由主路决定）'};
    case 'branch':
      if(port===0)return {ok:true,reason:'条件张量（布尔 / 掩码）'};
      return shapesCompatible(up,b.shape);
    case 'loop':{
      const s=parseShape(up);
      if(port===1){
        const h=+p.hidden,last=s[s.length-1];
        if(isNumericDim(last)&&isFinite(h)&&+last!==h)return {ok:false,reason:`初始隐状态维度 ${last} ≠ hidden ${h}`};
        return {ok:true,reason:'初始隐状态形状匹配'};
      }
      if(s.length<2)return {ok:false,reason:`循环模块输入应为序列 [B,T,D]，当前 ${up}`};
      return {ok:true,reason:`循环输入 [${s.join('×')}]`};
    }
    case 'op':
      if(p.op==='concat')return shapesCompatible(up,b.shape,'concat',{dim:p.dim??-1});
      return shapesCompatible(up,b.shape);
    case 'matmul':return {ok:true,reason:'矩阵乘法在节点级校验内维'};
    case 'fn':{
      const d=fnDef(b.fnId);if(!d)return {ok:false,reason:'引用的神经函数不存在'};
      const exp=d.inputs?.[port]?.shape||d.inputs?.[0]?.shape;
      if(!exp)return {ok:true,reason:'函数输入形状未声明'};
      return shapesCompatible(up,exp);
    }
    case 'embed':return {ok:true,reason:'Embedding 接收整数编号张量'};
    case 'reshape':return {ok:true,reason:'张量变形在节点级校验输出形状'};
    case 'code':return {ok:true,reason:'自定义代码由用户保证输入形状'};
    case 'drop':return shapesCompatible(up,b.shape);
    default:return {ok:true,reason:'形状匹配'};
  }
}
// 参数变更后重算节点的标注与张量形状
function syncParams(n){
  const p=n.params||{};
  if(n.type==='io'){
    if(!n.desc)n.desc=ioRole(n)==='out'?'张量出口':'张量入口';
    // 输入节点：shapeOut 覆盖其输出张量；输出节点：shapeIn 覆盖其接收张量
    if(ioRole(n)==='in'&&n.shapeOut)n.shape=normShapeText(n.shapeOut);
    else if(ioRole(n)==='out'&&n.shapeIn)n.shape=normShapeText(n.shapeIn);
    return;
  }
  if(n.type==='fn'){
    const d=fnDef(n.fnId);
    if(!d){n.desc='⚠ 函数定义缺失';return}
    n.label=d.name;
    if(fnKind(d)==='graph')n.desc=`子网 · ${d.nodes.length} 节点 · ${d.inputs.length}入/${d.outputs.length}出`;
    else n.desc=`${d.inputs.length}入 · ${d.hidden.length}隐藏 · ${d.outputs.length}出`;
    n.shape=d.outputs?.[0]?.shape||d.inputs?.[0]?.shape||n.shape||'1×1';
    if(n.shapeOut)n.shape=normShapeText(n.shapeOut);
    return;
  }
  if(n.type==='fc'){
    const hs=parseHidden(p.hidden);
    n.desc=`${p.in}→${hs.length?hs.join('→'):'直连'}→${p.out}`;
    n.shape='1×'+p.out;
  }else if(n.type==='conv'){
    const src=parseShape(upstreamShape(n,0)||`1×${p.inC||3}×32×32`);
    const H=+src[src.length-2]||32,W=+src[src.length-1]||32;
    const oH=Math.max(1,convOutSize(H,p.kernel,p.stride,p.padding,p.dilation));
    const oW=Math.max(1,convOutSize(W,p.kernel,p.stride,p.padding,p.dilation));
    const lead=src.length>=3?src.slice(0,src.length-2):[src[0]||1];
    n.shape=[...lead,p.outC,oH,oW].join('×');
    n.desc=`${p.inC}→${p.outC} · ${p.kernel}×${p.kernel} s${p.stride} p${p.padding}`;
  }else if(n.type==='rnn'){
    n.shape='1×'+(p.bidir?(+p.hidden||128)*2:(+p.hidden||128));
    n.desc=`${p.kind} · hidden=${p.hidden||128}${p.bidir?' ×2':''}`;
  }else if(n.type==='res'){
    const src=parseShape(upstreamShape(n,0)||n.shape);
    if(p.mode==='projection'){
      if(src.length>=4){n.shape=[src[0],p.outC||src[1],src[src.length-2],src[src.length-1]].join('×')}
      else if(src.length===3){n.shape=[p.outC||src[0],src[1],src[2]].join('×')}
      n.desc=`投影 → ${p.outC}通道`;
    }else{n.desc='恒等旁路';if(src.length)n.shape=src.join('×');}
  }else if(n.type==='op'){
    n.desc=({add:'逐元素相加',concat:'通道拼接',mul:'逐元素相乘'})[p.op]||'张量算子';
  }else if(n.type==='neuron'){
    n.desc=`w=${p.wt} · b=${p.bs} · ${p.nin}入`;
    n.shape='1×1';
  }else if(n.type==='norm'){
    const up=upstreamShape(n,0);if(up)n.shape=parseShape(up).join('×');
    n.desc=`${p.kind} · ${p.num||64}${p.kind==='GroupNorm'?'/'+p.groups:''}`;
  }else if(n.type==='pool'){
    if(p.kind==='AdaptiveAvgPool2d')n.desc=`全局池 ${p.kernel||1}×${p.kernel||1}`;
    else n.desc=`${String(p.kind||'MaxPool2d').replace('2d','')} ${p.kernel||2}×${p.kernel||2} s${p.stride||2}`;
    const src=parseShape(upstreamShape(n,0)||'');
    if(src.length>=3){
      const C=src[1]||src[0],H=+src[src.length-2]||32,W=+src[src.length-1]||32,k=+p.kernel||2;
      if(p.kind==='AdaptiveAvgPool2d')n.shape=[src[0],C,k,k].join('×');
      else{const st=+p.stride||k,pad=+p.padding||0;const f=v=>Math.max(1,Math.floor((v+2*pad-k)/st)+1);n.shape=[src[0],C,f(H),f(W)].join('×')}
    }
  }else if(n.type==='drop'){
    n.desc=`${p.kind} p=${p.p??0.5}`;
  }else if(n.type==='up'){
    n.desc=p.kind==='ConvTranspose2d'?`ConvT ${p.kernel}×${p.kernel} s${p.stride}`:`${p.kind} ×${p.scale||2}`;
    const src=parseShape(upstreamShape(n,0)||'');
    if(src.length>=3){
      const C=src[1]||src[0],H=+src[src.length-2]||32,W=+src[src.length-1]||32;
      const mul=p.kind==='ConvTranspose2d'?(+p.stride||2):(+p.scale||2);
      const outC=p.kind==='ConvTranspose2d'?(p.outC||C):C;
      n.shape=[src[0],outC,H*mul,W*mul].join('×');
    }
  }else if(n.type==='embed'){
    n.desc=`${p.num||10000}×${p.dim||128}`;
    n.shape=`1×${p.dim||128}`;
  }else if(n.type==='reshape'){
    const src=parseShape(upstreamShape(n,0)||'');
    n.desc=({Flatten:'Flatten 展平',Reshape:'Reshape 重排',Permute:`Permute ${p.dims}`,Squeeze:'Squeeze',Unsqueeze:'Unsqueeze'})[p.op]||p.op;
    if(p.op==='Flatten'&&src.length){const sd=Math.max(0,+p.start_dim||1);let prod=1,ok=true;for(let i=sd;i<src.length;i++){if(!isIntDim(src[i])){ok=false;break}prod*=+src[i]}if(ok)n.shape=[...src.slice(0,sd),String(prod)].join('×')}
    else if(p.op==='Reshape'){const t=String(p.shape||'').replace(/\s+/g,'');if(t)n.shape=t}
    else if(p.op==='Permute'&&src.length){const ds=String(p.dims||'').split(/[,\s]+/).filter(Boolean).map(Number);if(ds.length===src.length&&ds.every(i=>i>=0&&i<src.length))n.shape=ds.map(i=>src[i]).join('×')}
    else if(p.op==='Squeeze'&&src.length){const d=+p.dim||0;if(d>0&&d<src.length&&src[d]==='1')n.shape=src.filter((_,i)=>i!==d).join('×')}
    else if(p.op==='Unsqueeze'&&src.length){const d=Math.max(0,Math.min(src.length,+p.dim||0));n.shape=[...src.slice(0,d),'1',...src.slice(d)].join('×')}
  }else if(n.type==='matmul'){
    n.desc=p.op==='einsum'?`einsum ${p.einsum}`:`${p.op}${p.transpose_b?' Bᵀ':''}${p.scale!=='1'?' ×'+p.scale:''}`;
    const ins=[0,1].map(port=>{const e=getUpstreamEdge(n,port);if(!e)return null;const a=findNode(e.from);return a?nodeShapeOut(a,e.fromPort||0):null});
    if(ins[0]&&ins[1]&&p.op!=='einsum'){
      const A=parseShape(ins[0]),B=parseShape(ins[1]);
      if(A.length>=2&&B.length>=2){
        const bRows=p.transpose_b?B[B.length-1]:B[B.length-2],bCols=p.transpose_b?B[B.length-2]:B[B.length-1];
        const ak=A[A.length-1],bk=bRows;
        if(dimsCompat(ak,bk))n.shape=[...A.slice(0,-1),bCols].join('×');
      }
    }
  }else if(n.type==='code'){
    const first=String(p.forward||'').trim().split('\n').pop().replace(/^return\s+/,'').trim();
    n.desc=(first||'custom').slice(0,26);
    const sh=String(p.shape||'').replace(/\s+/g,'');if(sh)n.shape=sh;
  }else if(n.type==='branch'){
    n.desc=p.mode==='if_else'?'if cond → a else b':'torch.where(cond, a, b)';
    const sa=upstreamShape(n,1)||upstreamShape(n,2);
    if(sa)n.shape=parseShape(sa).join('×');
  }else if(n.type==='loop'){
    const d=fnDef(p.cellFn);
    n.desc=`${p.stepMode==='auto'?'auto':p.steps} 步循环 · h=${p.hidden||64}${p.cellFn?' · '+(d?d.name:'⚠缺失'):''}`;
    const seq=parseShape(upstreamShape(n,0)||'');
    const h=+p.hidden||64;
    if(seq.length>=2){
      if(p.outMode==='sequence')n.shape=[...seq.slice(0,-1),String(h)].join('×');
      else n.shape=[seq[0]||'1',String(h)].join('×');
    }else{
      n.shape=p.outMode==='sequence'?`1×${p.stepMode==='auto'?'T':(+p.steps||4)}×${h}`:`1×${h}`;
    }
  }
  // 用户自定义输出形状（所有节点类型通用），优先于自动推算
  if(n.shapeOut)n.shape=normShapeText(n.shapeOut);
}
function topoOrder(scopeNodes,scopeEdges){
  const ns=scopeNodes||nodes, es=scopeEdges||edges;
  const ids=new Set(ns.map(n=>n.id));
  const indeg={},out={};ns.forEach(n=>{indeg[n.id]=0;out[n.id]=[]});
  es.forEach(e=>{if(e.kind==='loop'||!ids.has(e.from)||!ids.has(e.to)||e.from===e.to)return;indeg[e.to]++;out[e.from].push(e.to)});
  const q=ns.filter(n=>indeg[n.id]===0).map(n=>n.id),order=[],seen=new Set();
  while(q.length){const id=q.shift();if(seen.has(id))continue;seen.add(id);order.push(id);(out[id]||[]).forEach(t=>{if(--indeg[t]===0)q.push(t)})}
  ns.forEach(n=>{if(!seen.has(n.id))order.push(n.id)});
  return order;
}
function recomputeShapes(){
  const order=topoOrder();
  order.forEach(id=>{const n=findNode(id);if(n)syncParams(n)});
  nodes.forEach(n=>{if(!order.includes(n.id))syncParams(n)});
}

/* ============ 神经函数依赖与循环检测 ============ */
function fnRefsOf(f){
  if(!f)return [];
  if(fnKind(f)==='graph')return [...new Set((f.nodes||[]).filter(n=>n.type==='fn'&&n.fnId).map(n=>n.fnId))];
  return [...new Set((f.hidden||[]).filter(h=>h.kind==='fn'&&h.fnRef).map(h=>h.fnRef))];
}
// 从 fromId 出发能否到达 toId，返回路径数组或 null
function fnDependencyPath(fromId,toId){
  const seen=new Set();
  function dfs(id,path){
    if(id===toId)return [...path,id];
    if(seen.has(id))return null;seen.add(id);
    const f=fnDef(id);if(!f)return null;
    for(const r of fnRefsOf(f)){const p=dfs(r,[...path,id]);if(p)return p}
    return null;
  }
  return dfs(fromId,[]);
}
function createsFnCycle(ownerId,refId){
  if(!ownerId||!refId)return null;
  if(ownerId===refId)return [ownerId,refId];
  const p=fnDependencyPath(refId,ownerId);
  return p?[ownerId,...p]:null;
}
function fnCycleNames(path){return path.map(id=>fnDef(id)?.name||id).join(' → ')}
function fnReferrers(id){
  const top=nodes.filter(n=>n.type==='fn'&&n.fnId===id).map(n=>({kind:'instance',name:n.label,nodeId:n.id}));
  const defs=fnLib.filter(f=>f.id!==id&&fnRefsOf(f).includes(id)).map(f=>({kind:'function',name:f.name,fnId:f.id}));
  return {top,defs,all:[...top,...defs]};
}

/* ============ 状态序列化 / 撤销重做 ============ */
function coreState(){return {nodes:deepCopy(nodes),edges:deepCopy(edges),fnLib:deepCopy(fnLib),actLib:deepCopy(actLib),fanoutGroups:deepCopy(fanoutGroups),groups:deepCopy(groups),annotations:deepCopy(annotations)}}
function bumpNextId(){
  let mx=nextId-1;
  const scan=id=>{const m=String(id||'').match(/(\d+)$/);if(m)mx=Math.max(mx,+m[1])};
  (nodes||[]).forEach(n=>scan(n.id));(edges||[]).forEach(e=>scan(e.id));(fnLib||[]).forEach(f=>scan(f.id));(fanoutGroups||[]).forEach(g=>scan(g.id));(groups||[]).forEach(g=>scan(g.id));(annotations||[]).forEach(a=>scan(a.id));
  nextId=Math.max(nextId,mx+1);
}
function normalizeState(st){
  st=st||{};
  nodes=deepCopy(st.nodes||[]);
  edges=deepCopy(st.edges||[]);
  fnLib=deepCopy(st.fnLib||[]);
  actLib=deepCopy(st.actLib||{});
  fanoutGroups=deepCopy(st.fanoutGroups||[]);
  groups=deepCopy(st.groups||[]);
  annotations=deepCopy(st.annotations||[]);
  nodes.forEach(n=>{
    if(!n.id)n.id=uid('n');if(n.x==null)n.x=0;if(n.y==null)n.y=0;
    const d=DEFAULTS[n.type]||DEFAULTS.io;
    if(n.w==null)n.w=d.w;if(n.h==null)n.h=d.h;
    if(n.label==null)n.label=d.label;if(n.shape==null)n.shape=d.shape;if(n.act==null)n.act='Linear';
    if(n.note==null)n.note='';if(n.tags==null)n.tags='';
    if(n.shapeIn==null)n.shapeIn='';if(n.shapeOut==null)n.shapeOut='';
    n.shapeIn=normShapeText(n.shapeIn);n.shapeOut=normShapeText(n.shapeOut);
    n.lrW=n.lrW==null?DEFAULT_LR_W:+n.lrW;n.lrB=n.lrB==null?DEFAULT_LR_B:+n.lrB;
    if(n.weights==null)n.weights=null;
    if(d.params&&n.params==null)n.params=deepCopy(d.params);
    if(n.type==='io'&&n.role!=='out')n.role='in';
    if(n.type==='loop'&&n.params){if(n.params.stepMode==null)n.params.stepMode='fixed';if(n.params.inputDim==null)n.params.inputDim=32;if(n.params.outMode==null)n.params.outMode='last';if(n.params.cellFn==null)n.params.cellFn=''}
  });
  edges.forEach(e=>{
    if(!e.id)e.id=uid('e');if(!e.kind)e.kind='forward';if(e.color==null)e.color='#8f8f8f';if(e.fo==null)e.fo=null;
    e.toPort=+e.toPort||0;e.fromPort=+e.fromPort||0;
  });
  // 旧工程 io 角色推断
  nodes.filter(n=>n.type==='io'&&(n.role!=='in'&&n.role!=='out')).forEach(n=>{n.role='in'});
  nodes.filter(n=>n.type==='io'&&!st.__rolesFixed&&n.role==='in'&&(n.label&&/(out|输出|预测|^y\b)/i.test(n.label))).forEach(n=>{n.role='out'});
  fnLib.forEach(f=>{
    if(!f.id)f.id=uid('fn');if(!f.name)f.name='未命名函数';if(!f.color)f.color='#43c4c4';if(f.note==null)f.note='';
    if(f.kind==='graph'){
      f.nodes=f.nodes||[];f.edges=f.edges||[];f.fanoutGroups=f.fanoutGroups||[];f.inputs=f.inputs||[];f.outputs=f.outputs||[];
      f.nodes.forEach(n=>{n.note=n.note||'';n.tags=n.tags||'';n.lrW=n.lrW==null?DEFAULT_LR_W:+n.lrW;n.lrB=n.lrB==null?DEFAULT_LR_B:+n.lrB;n.toPort=+n.toPort||0});
      f.edges.forEach(e=>{e.toPort=+e.toPort||0;e.fromPort=+e.fromPort||0;if(!e.kind)e.kind='forward'});
    }else{
      f.kind='layers';f.inputs=f.inputs||[];f.hidden=f.hidden||[];f.outputs=f.outputs||[];
      f.hidden.forEach(h=>{if(h.kind==='fn'&&h.fnRef==null)h.fnRef='';if(h.act==null)h.act='ReLU';if(h.params==null)h.params=''});
    }
  });
  groups.forEach(g=>{if(!g.id)g.id=uid('g');if(!g.label)g.label='分组';if(!g.color)g.color='#d8a83c';if(!Array.isArray(g.members))g.members=[];if(g.note==null)g.note='';g.members=g.members.filter(id=>nodes.some(n=>n.id===id))});
  annotations.forEach(a=>{
    if(!a.id)a.id=uid('t');if(a.x==null)a.x=0;if(a.y==null)a.y=0;if(a.w==null)a.w=220;if(a.h==null)a.h=96;if(!a.color)a.color='#e0b040';if(a.text==null)a.text='注释';
    a.collapsed=!!a.collapsed;
    // 旧工程只有单个 target 字段 → 统一为 targets 数组
    if(!Array.isArray(a.targets))a.targets=[];
    if(a.target&&!a.targets.includes(a.target))a.targets.push(a.target);
    a.target='';
    a.targets=a.targets.filter(id=>nodes.some(n=>n.id===id));
  });
  bumpNextId();
}
function restoreCoreState(st){
  normalizeState(st);
  const valid=new Set([...nodes.map(n=>n.id),...edges.map(e=>e.id),...groups.map(g=>g.id),...annotations.map(a=>a.id)]);
  selection=new Set([...selection].filter(id=>valid.has(id)));
  if(!selection.has(primary))primary=null;
  firstPaint=false;
  refresh();
}
let history=[],hIndex=-1,historyLock=false;
function resetHistory(){
  history=[{snap:JSON.stringify(coreState()),label:'初始状态'}];hIndex=0;updateHistoryUI();
}
function commit(label='编辑'){
  if(historyLock)return;
  const s=JSON.stringify(coreState());
  if(hIndex>=0&&history[hIndex]&&history[hIndex].snap===s)return;
  history=history.slice(0,hIndex+1);
  history.push({snap:s,label:label||'编辑'});
  if(history.length>120)history.shift();
  hIndex=history.length-1;updateHistoryUI();
}
function updateHistoryUI(){
  const canU=hIndex>0,canR=hIndex<history.length-1;
  const bu=$('btnUndo'),br=$('btnRedo');if(bu)bu.disabled=!canU;if(br)br.disabled=!canR;
  document.querySelectorAll('[data-cmd="undo"]').forEach(b=>b.disabled=!canU);
  document.querySelectorAll('[data-cmd="redo"]').forEach(b=>b.disabled=!canR);
}
function undo(){
  if(hIndex<=0){toast('没有可撤销的操作');return}
  const cur=history[hIndex];hIndex--;
  historyLock=true;try{restoreCoreState(JSON.parse(history[hIndex].snap));}finally{historyLock=false}
  updateHistoryUI();status(`已撤销：${cur.label||'编辑'}`);toast('已撤销');
}
function redo(){
  if(hIndex>=history.length-1){toast('没有可重做的操作');return}
  hIndex++;
  historyLock=true;try{restoreCoreState(JSON.parse(history[hIndex].snap));}finally{historyLock=false}
  updateHistoryUI();status(`已重做：${history[hIndex].label||'编辑'}`);toast('已重做');
}
