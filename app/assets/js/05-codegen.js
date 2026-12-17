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
let exportMode='A', lastGeneratedCode='';
const CODE_MODE_NOTE={
  A:'模式 A · 原型代码：包含节点名称、标签（tags）与备注（note），保留清晰缩进与空行，适合快速迭代和结构审阅。',
  B:'模式 B · 文档模式：附带架构总览、逐节点设计说明、分组 / 画布注释、参数与学习率表，适合作为架构文档。',
  C:'模式 C · 极简生产：去除全部注释与空行，紧凑导入与写法，只保留可运行结构、for 循环与 param_groups。'
};
function pySafe(s){return String(s??'').replace(/[^\w]/g,'_')}
function pyIdent(s,fallback='x'){
  let t=String(s??'').replace(/[^\w]/g,'_');if(!t)t=fallback;if(/^\d/.test(t))t='_'+t;
  const reserved=new Set(['False','None','True','and','as','assert','async','await','break','class','continue','def','del','elif','else','except','finally','for','from','global','if','import','in','is','lambda','nonlocal','not','or','pass','raise','return','try','while','with','yield','self']);
  if(reserved.has(t))t+='_';return t;
}
function pyBool(v){return v?'True':'False'}
function pyNum(v,def=0){const n=Number(v);return isFinite(n)?String(n):String(def)}
function pyClassBase(name){
  let t=String(name||'Fn').replace(/[^\w]/g,'_').split('_').filter(Boolean).map(w=>w[0].toUpperCase()+w.slice(1)).join('');
  if(!t)t='Fn';if(/^\d/.test(t))t='F'+t;if(t==='NGDNet')t='NGDBlock';return t;
}
function oneLine(s){return String(s??'').replace(/\r?\n/g,' / ').replace(/\s+/g,' ').trim()}
function actCode(name,varExpr){
  if(actLib[name])return `${pySafe(name)}(${varExpr})`;
  const d=PRESET_ACT[name];if(!d)return varExpr;
  return d.py.replace(/\{v\}/g,varExpr);
}
function pyScale(s){
  let t=String(s??'1').trim()||'1';
  t=t.replace(/sqrt\s*\(/g,'math.sqrt(').replace(/\^\s*([\d.]+)/g,'**$1');
  if(!/^[\d\.\s\+\-\*\/\(\)a-zA-Z_]+$/.test(t))return '1';
  return t;
}
function dedentCode(code){
  const raw=String(code??'').replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n');
  while(raw.length&&!raw[0].trim())raw.shift();while(raw.length&&!raw[raw.length-1].trim())raw.pop();
  let min=Infinity;raw.forEach(l=>{if(l.trim())min=Math.min(min,(l.match(/^\s*/)||[''])[0].length)});
  if(!isFinite(min))min=0;
  return raw.map(l=>l.trim()?l.slice(min):'');
}
function indentLines(code,spaces){
  const pad=' '.repeat(spaces);const lines=dedentCode(code);
  return lines.map(l=>l?pad+l:'').join('\n');
}
function nodeDigits(n){const d=String(n.id||'').replace(/\D/g,'');return d||pyIdent(n.id||'x')}
function layerPropFor(n){return 'L'+nodeDigits(n)}
function fnPropFor(n){return 'Fn'+nodeDigits(n)}
function loopCellPropFor(n){return 'LoopCell'+nodeDigits(n)}
function loopFnPropFor(n){return 'LoopFn'+nodeDigits(n)}

class PyBuilder{
  constructor(mode){this.mode=mode;this.A=mode==='A';this.B=mode==='B';this.C=mode==='C';this.lines=[]}
  raw(t){this.lines.push(t==null?'':String(t))}
  line(indent,text){this.lines.push('    '.repeat(indent)+(text==null?'':String(text)))}
  blank(){if(!this.C&&this.lines.length&&this.lines[this.lines.length-1]!=='')this.lines.push('')}
  comment(indent,text){if(this.C)return;this.line(indent,'# '+String(text??'').replace(/\r/g,''))}
  toString(){return this.lines.join('\n').replace(/\n{3,}/g,'\n\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n'}
}

function generateCode(mode='A'){
  mode=['A','B','C'].includes(mode)?mode:'A';
  const B=new PyBuilder(mode);
  const C=B.C,A=B.A,DOC=B.B;

  // ---- 函数类命名与依赖顺序（同时做循环检测） ----
  const fnClassNames=new Map(),usedClass=new Set(['NGDNet']);
  fnLib.forEach(d=>{
    let base=pyClassBase(d.name||'Fn');let name=base,k=2;while(usedClass.has(name))name=base+'_'+(k++);
    usedClass.add(name);fnClassNames.set(d.id,name);
  });
  const fnOrder=[],visitState={};
  function visit(id,stack){
    if(visitState[id]===2)return;
    if(visitState[id]===1){const i=stack.indexOf(id);const cyc=[...stack.slice(i),id];throw new Error('检测到神经函数循环依赖：'+cyc.map(x=>fnDef(x)?.name||x).join(' → ')+'。请先解除循环引用再导出。')}
    const d=fnDef(id);if(!d)return;visitState[id]=1;stack.push(id);
    for(const r of fnRefsOf(d)){if(!fnDef(r))throw new Error(`函数“${d.name}”引用了不存在的神经函数（${r}），请修复后再导出。`);visit(r,stack)}
    stack.pop();visitState[id]=2;fnOrder.push(id);
  }
  fnLib.forEach(f=>visit(f.id,[]));

  // ---- 扫描自定义激活函数 ----
  const usedActs=new Set();
  const scanAct=n=>{if(n&&n.act&&!PRESET_ACT[n.act]&&actLib[n.act])usedActs.add(n.act)};
  nodes.forEach(scanAct);
  fnLib.forEach(f=>{if(fnKind(f)==='graph')(f.nodes||[]).forEach(scanAct);else (f.hidden||[]).forEach(h=>{if(h.act&&!PRESET_ACT[h.act]&&actLib[h.act])usedActs.add(h.act)})});

  // ================= 文档头 / 导入 =================
  function docHeader(){
    const counts=`节点 ${nodes.length} · 连接 ${edges.length} · 分组 ${groups.length} · 画布注释 ${annotations.length} · 神经函数 ${fnLib.length}`;
    if(DOC){
      B.raw('"""');B.raw('NGD 架构文档（自动生成 · 模式 B）');B.raw('='.repeat(46));
      B.raw('基于 NGD · Neural Graph Designer 生成（作者 charlieshu · https://gitee.com/charlieshu/ngd）· Apache-2.0');
      B.raw(`概览: ${counts}`);B.raw('');
      B.raw('一、节点清单');
      if(!nodes.length)B.raw('- （空画布）');
      nodes.forEach(n=>{
        const bits=[`- [${TYPE_NAME[n.type]||n.type}] ${n.label} (${n.id})`, `形状 ${nodeShapeIn(n,0)||'?'} → ${n.shape||'?'}`];
        if(n.act&&n.act!=='Linear')bits.push(`激活 ${n.act}`);
        if(isLearnableNode(n))bits.push(`lr_w=${n.lrW}, lr_b=${n.lrB}`);
        if(n.tags)bits.push(`标签: ${n.tags}`);
        if(n.note)bits.push(`备注: ${oneLine(n.note)}`);
        B.raw(bits.join(' | ').replace(/"""/g,'\''));
      });
      B.raw('');B.raw('二、连线清单');
      if(!edges.length)B.raw('- （无连接）');
      edges.forEach(e=>{const a=findNode(e.from),b=findNode(e.to);if(a&&b)B.raw(`- ${a.label} → ${b.label}${e.kind&&e.kind!=='forward'?' ['+e.kind+']':''}${e.toPort?` (目标端口 ${e.toPort})`:''}${e.fromPort?` (源端口 ${e.fromPort})`:''}`.replace(/"""/g,'\''))});
      if(groups.length){
        B.raw('');B.raw('三、节点分组');
        groups.forEach(g=>{
          const names=(g.members||[]).map(findNode).filter(Boolean).map(n=>n.label).join('、');
          B.raw(`- ${g.label}: ${names||'（空）'}${g.note?' — '+oneLine(g.note):''}`.replace(/"""/g,'\''));
        });
      }
      if(annotations.length){
        B.raw('');B.raw('四、画布注释文本框');
        annotations.forEach(a=>{
          const tgts=(Array.isArray(a.targets)?a.targets:[]).map(id=>findNode(id)?.label||id);
          const tag=(a.collapsed?'[折叠] ':'')+(tgts.length?'→ '+tgts.join('、')+' · ':'');
          String(a.text||'').split(/\r?\n/).forEach((ln,i)=>B.raw((i===0?'- '+tag:'  ')+ln.replace(/"""/g,'\'')));
        });
      }
      if(fnLib.length){
        B.raw('');B.raw('五、神经函数库（层级模块）');
        fnLib.forEach(f=>{
          const refs=fnRefsOf(f).map(id=>fnDef(id)?.name||id).join('、');
          B.raw(`- ${f.name} [${fnKind(f)==='graph'?'子网函数':'图层函数'}] 输入 ${f.inputs.length} / 输出 ${f.outputs.length}${refs?' / 嵌套引用: '+refs:''}${f.note?' — '+oneLine(f.note):''}`.replace(/"""/g,'\''));
        });
      }
      B.raw('');B.raw('六、训练建议');
      B.raw('- 每个节点的权重 lr_w 与偏置 lr_b 独立配置；调用 model.param_groups() 获取按学习率分组的参数。');
      B.raw('- 学习率设为 0 的参数不会进入参数组，即被冻结；已训练好的子网络建议设为 0 或极小值（如 1e-5）以防被过度修改。');
      B.raw('- 示例: optimizer = torch.optim.AdamW(model.param_groups(), weight_decay=1e-4)');
      B.raw('"""');B.blank();
    }else if(A){
      B.raw('# NGD（Neural Graph Designer）生成的 PyTorch 网络（模式 A · 原型代码）');
      B.raw('# 基于 NGD · Neural Graph Designer 生成（作者 charlieshu · https://gitee.com/charlieshu/ngd）· Apache-2.0');
      B.raw('# 包含节点标签、标签 tags 与备注 note；结构由画布节点与连接确定；自定义节点原样内联');
      B.raw(`# ${counts}`);B.blank();
    }
    if(C)B.raw('import math, torch, torch.nn as nn, torch.nn.functional as F');
    else{B.raw('import math');B.raw('import torch');B.raw('import torch.nn as nn');B.raw('import torch.nn.functional as F');B.blank()}
    if(usedActs.size){
      if(!C)B.comment(0,'---- 手写激活函数 ----');
      B.line(0,'def sigmoid(v):');B.line(1,'return torch.sigmoid(v)');
      B.line(0,'def relu(v):');B.line(1,'return F.relu(v)');
      B.line(0,'def softmax(v):');B.line(1,'return F.softmax(v, dim=-1)');
      [...usedActs].sort().forEach(a=>{if(DOC)B.comment(0,`手写激活函数 ${a}: ${actLib[a].expr}`);B.line(0,`def ${pySafe(a)}(x):`);B.line(1,`return ${actLib[a].py.replace(/\{v\}/g,'x')}`)});
      B.blank();
    }
  }

  // ================= 模块初始化语句 =================
  function moduleInitFor(n,opts={}){
    const p=n.params||{};const out=[];
    if(n.type==='conv'){
      out.push({code:`self.${layerPropFor(n)} = nn.Conv2d(${+p.inC||3}, ${+p.outC||64}, kernel_size=${+p.kernel||3}, stride=${+p.stride||1}, padding=${+p.padding||0}, dilation=${+p.dilation||1}, groups=${+p.groups||1}, bias=${pyBool(p.bias!==false)})`,desc:`${n.label} · Conv2d`});
    }else if(n.type==='fc'){
      const dims=[+p.in||1,...parseHidden(p.hidden),+p.out||1],mods=[];for(let i=0;i<dims.length-1;i++)mods.push(`nn.Linear(${dims[i]}, ${dims[i+1]})`);
      out.push({code:`self.${layerPropFor(n)} = nn.Sequential(${mods.join(', ')})`,desc:`${n.label} · MLP ${dims.join('→')}`});
    }else if(n.type==='rnn'){
      const cls={LSTM:'nn.LSTM',GRU:'nn.GRU',RNN:'nn.RNN'}[p.kind]||'nn.LSTM';
      out.push({code:`self.${layerPropFor(n)} = ${cls}(input_size=${+p.input||128}, hidden_size=${+p.hidden||128}, num_layers=${+p.layers||1}, batch_first=True, bidirectional=${pyBool(p.bidir)})`,desc:`${n.label} · ${p.kind||'LSTM'}`});
    }else if(n.type==='neuron'){
      out.push({code:`self.${layerPropFor(n)} = nn.Linear(${+p.nin||3}, 1)`,desc:`${n.label} · 单神经元（默认 w=${p.wt}, b=${p.bs}；可在权重编辑器覆盖）`});
    }else if(n.type==='res'){
      if(p.mode==='projection')out.push({code:`self.${layerPropFor(n)} = nn.Conv2d(${+p.inC||64}, ${+p.outC||64}, kernel_size=1)`,desc:`${n.label} · 旁路投影`});
    }else if(n.type==='norm'){
      const num=+p.num||64,eps=String(p.eps||'1e-5'),af=pyBool(p.affine!==false);let code=null;
      if(p.kind==='BatchNorm1d')code=`nn.BatchNorm1d(${num}, eps=${eps}, affine=${af})`;
      else if(p.kind==='BatchNorm2d')code=`nn.BatchNorm2d(${num}, eps=${eps}, affine=${af})`;
      else if(p.kind==='GroupNorm')code=`nn.GroupNorm(${+p.groups||8}, ${num}, eps=${eps}, affine=${af})`;
      else if(p.kind==='InstanceNorm2d')code=`nn.InstanceNorm2d(${num}, eps=${eps}, affine=${af})`;
      else code=`nn.LayerNorm(${num}, eps=${eps}, elementwise_affine=${af})`;
      out.push({code:`self.${layerPropFor(n)} = ${code}`,desc:`${n.label} · ${p.kind||'Norm'}`});
    }else if(n.type==='pool'){
      const kk=+p.kernel||2,ss=(p.stride===''||p.stride==null)?kk:(+p.stride||kk),pp=+p.padding||0;
      if(p.kind==='AdaptiveAvgPool2d')out.push({code:`self.${layerPropFor(n)} = nn.AdaptiveAvgPool2d((${kk}, ${kk}))`,desc:`${n.label} · 全局池化`});
      else out.push({code:`self.${layerPropFor(n)} = ${p.kind==='AvgPool2d'?'nn.AvgPool2d':'nn.MaxPool2d'}(kernel_size=${kk}, stride=${ss}, padding=${pp})`,desc:`${n.label} · ${p.kind||'MaxPool2d'}`});
    }else if(n.type==='drop'){
      const cls=p.kind==='Dropout2d'?'nn.Dropout2d':p.kind==='AlphaDropout'?'nn.AlphaDropout':'nn.Dropout';
      out.push({code:`self.${layerPropFor(n)} = ${cls}(p=${+p.p||0.5})`,desc:`${n.label} · Dropout`});
    }else if(n.type==='up'){
      if(p.kind==='ConvTranspose2d')out.push({code:`self.${layerPropFor(n)} = nn.ConvTranspose2d(${+p.inC||64}, ${+p.outC||32}, kernel_size=${+p.kernel||2}, stride=${+p.stride||2})`,desc:`${n.label} · ConvTranspose2d`});
      else if(p.kind==='PixelShuffle')out.push({code:`self.${layerPropFor(n)} = nn.PixelShuffle(${+p.scale||2})`,desc:`${n.label} · PixelShuffle`});
      else out.push({code:`self.${layerPropFor(n)} = nn.Upsample(scale_factor=${+p.scale||2}, mode='nearest')`,desc:`${n.label} · Upsample`});
    }else if(n.type==='embed'){
      const pi=+p.padding_idx>=0?+p.padding_idx:-1;
      out.push({code:`self.${layerPropFor(n)} = nn.Embedding(${+p.num||10000}, ${+p.dim||128}${pi>=0?`, padding_idx=${pi}`:''})`,desc:`${n.label} · Embedding`});
    }else if(n.type==='fn'){
      const d=fnDef(n.fnId);if(!d)throw new Error(`函数实例“${n.label}”引用了不存在的神经函数，无法导出。`);
      const cls=fnClassNames.get(d.id)||pyClassBase(d.name);
      out.push({code:`self.${fnPropFor(n)} = ${cls}()`,desc:`${n.label} · 嵌套 ${fnKind(d)==='graph'?'子网':'图层'}函数 ${d.name}`});
    }else if(n.type==='loop'){
      if(p.cellFn){
        const d=fnDef(p.cellFn);if(!d)throw new Error(`循环模块“${n.label}”引用了不存在的循环体函数，无法导出。`);
        out.push({code:`self.${loopFnPropFor(n)} = ${fnClassNames.get(d.id)||pyClassBase(d.name)}()`,desc:`${n.label} · 循环体子网络 ${d.name}`});
      }else{
        const up=parseShape(upstreamShape(n,0)||'');const last=up[up.length-1];
        const inDim=isNumericDim(last)&&+last>0?+last:(+p.inputDim||32);const h=+p.hidden||64;
        out.push({code:`self.${loopCellPropFor(n)} = nn.RNNCell(${inDim}, ${h})`,desc:`${n.label} · RNNCell(${inDim}, ${h})`});
      }
    }
    return out;
  }
  function emitInitLine(indent,item,node){
    if(DOC&&node){
      B.line(indent,`# ${oneLine(item.desc)}${node.note?' — '+oneLine(node.note):''}${node.tags?' [tags: '+oneLine(node.tags)+']':''}`);
    }
    let ln=item.code;
    if(A&&node)ln+=`  # ${node.label} [${node.type}]${node.note?' · '+oneLine(node.note):''}${node.tags?' · #'+parseTags(node.tags).join(' #'):''}`;
    B.line(indent,ln);
  }
  function emitUserBlock(code,indent,label){
    const lines=dedentCode(code);
    if(!lines.length){B.line(indent,'pass');return}
    if(DOC&&label)B.comment(indent,label);
    lines.forEach(l=>{if(l===''){if(!C)B.raw('')}else B.raw(' '.repeat(indent*4)+l)});
  }

  // ================= 参数组（w / b 独立学习率） =================
  function paramEntriesForNodes(nodeList){
    const entries=[];
    nodeList.forEach(n=>{
      const lw=+n.lrW,lb=+n.lrB;const validLw=isFinite(lw)&&lw>=0,validLb=isFinite(lb)&&lb>=0;
      const add=(expr,lr,kind)=>{entries.push({expr,lr,label:`${n.label} (${n.id}) · ${kind}`,node:n})};
      const p=n.params||{};
      if(n.type==='conv'){if(validLw)add(`[self.${layerPropFor(n)}.weight]`,lw,'weight');if(validLb)add(`[self.${layerPropFor(n)}.bias]`,lb,'bias')}
      else if(n.type==='fc'){
        const layers=parseHidden(p.hidden).length+1;const ws=[],bs=[];
        for(let i=0;i<layers;i++){ws.push(`self.${layerPropFor(n)}[${i}].weight`);bs.push(`self.${layerPropFor(n)}[${i}].bias`)}
        if(validLw)add(`[${ws.join(', ')}]`,lw,'weight');if(validLb)add(`[${bs.join(', ')}]`,lb,'bias');
      }else if(n.type==='neuron'||(n.type==='res'&&p.mode==='projection')||(n.type==='up'&&p.kind==='ConvTranspose2d')){
        if(validLw)add(`[self.${layerPropFor(n)}.weight]`,lw,'weight');if(validLb)add(`[self.${layerPropFor(n)}.bias]`,lb,'bias');
      }else if(n.type==='norm'){
        if(p.affine!==false){if(validLw)add(`[self.${layerPropFor(n)}.weight]`,lw,'weight');if(validLb)add(`[self.${layerPropFor(n)}.bias]`,lb,'bias')}
      }else if(n.type==='embed'){
        if(validLw)add(`[self.${layerPropFor(n)}.weight]`,lw,'weight');
      }else if(n.type==='rnn'){
        if(validLw)add(`[p for name, p in self.${layerPropFor(n)}.named_parameters() if 'weight' in name]`,lw,'weight');
        if(validLb)add(`[p for name, p in self.${layerPropFor(n)}.named_parameters() if 'bias' in name]`,lb,'bias');
      }else if(n.type==='loop'){
        const prop=p.cellFn?loopFnPropFor(n):loopCellPropFor(n);
        if(validLw)add(`[p for name, p in self.${prop}.named_parameters() if 'weight' in name]`,lw,'weight');
        if(validLb)add(`[p for name, p in self.${prop}.named_parameters() if 'bias' in name]`,lb,'bias');
      }else if(n.type==='fn'){
        if(validLw)add(`[p for name, p in self.${fnPropFor(n)}.named_parameters() if name.endswith('weight')]`,lw,'weight');
        if(validLb)add(`[p for name, p in self.${fnPropFor(n)}.named_parameters() if name.endswith('bias')]`,lb,'bias');
      }
    });
    return entries;
  }
  function emitParamGroups(entries){
    B.blank();
    if(DOC)B.comment(1,'优化器参数组：每个节点的 weight / bias 分别使用自己的学习率；lr=0 的参数会被自动跳过（冻结）');
    B.line(1,'def param_groups(self):');
    B.line(2,'groups = []');
    B.line(2,'def _add(params, lr):');
    B.line(3,'params = list(params)');
    B.line(3,'if params and lr > 0:');
    B.line(4,'groups.append({"params": params, "lr": lr})');
    entries.forEach(e=>{
      if(DOC)B.comment(2,`${e.label} · lr=${e.lr}${e.lr===0?'（冻结）':''}`);
      B.line(2,`_add(${e.expr}, ${pyNum(e.lr,0)})${A?'  # '+e.label+' · lr='+e.lr:''}`);
    });
    B.line(2,'return groups');
  }

  // ================= 通用：语句构造辅助 =================
  function nodeHeaderComments(fpush,n,extra){
    if(DOC){
      fpush(0,`# ── ${n.label} · ${TYPE_NAME[n.type]||n.type} [${n.type}] · ${n.id} ${'─'.repeat(4)}`);
      fpush(0,`# 形状: ${nodeShapeIn(n,0)||'?'} → ${n.shape||'?'}${n.act&&n.act!=='Linear'?' · 激活: '+n.act:''}`);
      if(n.tags)fpush(0,`# 标签: ${n.tags}`);
      if(n.note){String(n.note).split(/\r?\n/).forEach((l,i)=>fpush(0,(i===0?'# 备注: ':'#       ')+l))}
      if(isLearnableNode(n))fpush(0,`# 学习率: lr_w=${n.lrW}, lr_b=${n.lrB}`);
      if(extra)fpush(0,'# '+extra);
    }
  }
  function inlineComment(n,extra){
    if(C)return '';
    const bits=[];
    if(A)bits.push(`${n.label} [${n.type} ${n.id}]`);
    if(n.note)bits.push('备注: '+oneLine(n.note));
    if(n.tags)bits.push('tags: '+n.tags);
    if(extra)bits.push(extra);
    return bits.length?'  # '+bits.join(' · '):'';
  }
  function assignText(indent,varName,expr,inline){
    return ' '.repeat(indent*4)+`${varName}${C?'=':' = '}${expr}${inline||''}`;
  }
  function foExpr(expr,e,fanList){
    if(!e.fo)return expr;
    if(e.fo.mode!=='split')return expr;
    const fg=(fanList||[]).find(g=>g.id===e.fo.group);
    let offset=0;
    if(fg&&Array.isArray(fg.targets)&&fg.ratio&&fg.targets.length===fg.ratio.length){
      const parts=splitCount(fg.total||e.fo.total||1,fg.ratio);const idx=fg.targets.indexOf(e.to);
      if(idx>=0)offset=parts.slice(0,idx).reduce((a,b)=>a+b,0);
    }
    const ch=Math.max(1,+e.fo.channels||1);
    return `${expr}[..., ${offset}:${offset+ch}]`;
  }

  // ================= 通用图类编译（顶层 / 子网函数） =================
  function buildGraphClass(opts){
    const {clsName,topLevel,def}=opts;
    const nodeList=topLevel?nodes:(def.nodes||[]);
    const edgeList=topLevel?edges:(def.edges||[]);
    const fanList=topLevel?fanoutGroups:(def.fanoutGroups||[]);
    const byId=new Map(nodeList.map(n=>[n.id,n]));
    const isLoop=list=>(list&&list.length)?true:false;void isLoop;
    const initItems=[];const codeInitNodes=[];
    nodeList.forEach(n=>{
      const items=moduleInitFor(n);items.forEach(it=>initItems.push({item:it,node:n}));
      if(n.type==='code'&&String(n.params?.init||'').trim())codeInitNodes.push(n);
    });
    const paramEntries=paramEntriesForNodes(nodeList);

    // 输入参数与注入绑定
    const inputArgs=[];
    let injects=[];
    if(topLevel){inputArgs.push('x')}
    else{
      const ins=def.inputs||[];
      ins.forEach((p,k)=>{inputArgs.push(k===0?'x':'x'+k)});
      if(!inputArgs.length)inputArgs.push('x');
      injects=ins.map((p,k)=>({expr:k===0?'x':'x'+k,target:p.target,targetPort:+p.targetPort||0}));
    }
    const alias=new Map(),injectedByNode=new Map();
    injects.forEach(inj=>{const t=byId.get(inj.target);if(t&&t.type==='io'&&isInputNode(t)){if(!alias.has(t.id))alias.set(t.id,inj.expr)}else if(t){(injectedByNode.get(inj.target)||injectedByNode.set(inj.target,[]).get(inj.target)).push(inj)}});

    const varOf=new Map();const fwd=[];let varIdx=0;
    // 图类 forward 内部：indent 0 表示方法体第一层（4 空格），indent 1 表示 for 循环内部（8 空格）
    const fpush=(indent,text)=>fwd.push(' '.repeat((indent+2)*4)+text);
    const order=topoOrder(nodeList,edgeList);
    const customMethods=[];
    const fnFor=id=>byId.get(id);

    order.forEach(id=>{
      const n=byId.get(id);if(!n)return;
      // 输入 io：别名
      if(n.type==='io'&&isInputNode(n)){
        let v=alias.get(n.id)||'x';
        if(n.act&&n.act!=='Linear'&&PRESET_ACT[n.act])v=actCode(n.act,v);
        else if(n.act&&actLib[n.act])v=actCode(n.act,v);
        varOf.set(n.id,v);return;
      }
      const internal=[]; // {expr,toPort,edge}
      edgeList.forEach(e=>{
        if(e.to!==n.id||e.kind==='loop')return;
        const src=fnFor(e.from);if(!src)return;
        let v=varOf.get(e.from);if(v==null)v='x';
        if(src.type==='fn'){const sd=fnDef(src.fnId);if(sd&&(sd.outputs||[]).length>1)v=`${v}[${+e.fromPort||0}]`}
        internal.push({expr:foExpr(v,e,fanList),toPort:+e.toPort||0});
      });
      const inj=(injectedByNode.get(n.id)||[]).map(x=>({expr:x.expr,toPort:x.targetPort||0}));
      const inputs=internal.concat(inj);
      const byPort={};inputs.forEach(it=>{if(byPort[it.toPort]==null)byPort[it.toPort]=it.expr});
      const exprs=inputs.map(it=>it.expr);
      const first=exprs[0]||'x';

      // 输出 io：作为返回值别名
      if(n.type==='io'&&isOutputNode(n)){
        let v=first;
        if(n.act&&n.act!=='Linear'&&(PRESET_ACT[n.act]||actLib[n.act]))v=actCode(n.act,v);
        varOf.set(n.id,v);return;
      }

      // 循环模块：直接生成 for 块
      if(n.type==='loop'){
        const p=n.params||{};const xSeq=byPort[0]||'x';const h0=byPort[1]||null;const hidden=+p.hidden||64;
        const kd=nodeDigits(n);const hv=`_h${kd}`,tv=`_t${kd}`,xv=`_xt${kd}`,ov=`_seq${kd}`;
        nodeHeaderComments(fpush,n,`真正的 for 时间循环：${p.stepMode==='auto'?'按输入序列长度 x.size(1)':'固定循环次数 range('+(+p.steps||0)+')'}，输出${p.outMode==='sequence'?'完整序列':'最后一步隐状态'}`);
        fpush(0,`${hv}${C?'=':' = '}${h0||`torch.zeros(${xSeq}.size(0), ${hidden}, device=${xSeq}.device, dtype=${xSeq}.dtype)`}${inlineComment(n,'循环初始隐状态')}`);
        if(p.outMode==='sequence')fpush(0,`${ov}${C?'=':' = '}[]`);
        const rangeExpr=p.stepMode==='auto'?`range(${xSeq}.size(1))`:`range(${+p.steps||0})`;
        if(DOC)fpush(0,`# 时间步循环（真正的 Python for 循环）`);
        fpush(0,`for ${tv} in ${rangeExpr}:`);
        fpush(1,`${xv}${C?'=':' = '}${xSeq}[:, ${tv}]`);
        const cellDef=p.cellFn?fnDef(p.cellFn):null;
        if(cellDef){
          const need=Math.max(1,(cellDef.inputs||[]).length);
          const callArgs=need>=2?`${xv}, ${hv}`:`${xv}`;
          fpush(1,`${hv}${C?'=':' = '}self.${loopFnPropFor(n)}(${callArgs})${DOC?'  # 调用循环体子网络 '+cellDef.name:''}`);
        }else{
          fpush(1,`${hv}${C?'=':' = '}self.${loopCellPropFor(n)}(${xv}, ${hv})${DOC?'  # RNNCell 时间步递推':''}`);
        }
        if(p.outMode==='sequence')fpush(1,`${ov}.append(${hv})`);
        let expr=p.outMode==='sequence'?`torch.stack(${ov}, dim=1)`:hv;
        if(n.act&&n.act!=='Linear'&&(PRESET_ACT[n.act]||actLib[n.act]))expr=actCode(n.act,expr);
        const v='h'+(++varIdx);
        fpush(0,`${v}${C?'=':' = '}${expr}${inlineComment(n,'')}`);
        varOf.set(n.id,v);return;
      }

      let expr;let extra='';
      if(n.type==='branch'){
        const p=n.params||{};const cond=byPort[0]||`torch.ones_like(${byPort[1]||first}, dtype=torch.bool)`;const a=byPort[1]||byPort[2]||first;const b=byPort[2]||a;
        if(p.mode==='if_else'){expr=`(${a} if (${cond}.reshape(-1)[0] > 0) else ${b})`;extra='if-else 条件选路'}
        else{expr=`torch.where(${cond}, ${a}, ${b})`;extra='torch.where 条件选择'}
      }else if(n.type==='op'){
        const p=n.params||{};const parts=exprs.length?exprs:['x'];
        if(p.op==='concat')expr=`torch.cat((${parts.join(', ')}), dim=${p.dim??-1})`;
        else if(p.op==='mul')expr=parts.length>1?parts.slice(1).reduce((a,b)=>`torch.mul(${a}, ${b})`,parts[0]):parts[0];
        else expr=parts.length>1?parts.slice(1).reduce((a,b)=>`torch.add(${a}, ${b})`,parts[0]):parts[0];
      }else if(n.type==='matmul'){
        const p=n.params||{};const a=byPort[0]||exprs[0]||'x';const b=byPort[1]||exprs[1]||a;
        if(p.op==='einsum')expr=`torch.einsum("${String(p.einsum||'').replace(/"/g,'')}", ${a}, ${b})`;
        else if(p.op==='bmm')expr=`torch.bmm(${a}, ${b}${p.transpose_b?'.transpose(1, 2)':''})`;
        else expr=`torch.matmul(${a}, ${b}${p.transpose_b?'.transpose(-1, -2)':''})`;
        const sc=pyScale(p.scale);if(sc!=='1')expr=`(${expr}) * (${sc})`;
      }else if(n.type==='code'){
        const p=n.params||{};const nm='_custom_'+nodeDigits(n);const nin=Math.max(1,+p.nin||1);
        const args=['x','x1','x2','x3','x4','x5','x6','x7'].slice(0,nin);
        const callArgs=args.map((_,i)=>exprs[i]||exprs[0]||'x');
        const fwdCode=String(p.forward||'return x').trim();
        if(!customMethods.some(m=>m.name===nm))customMethods.push({name:nm,args,code:fwdCode,node:n});
        expr=`self.${nm}(${callArgs.join(', ')})`;
      }else if(n.type==='reshape'){
        const p=n.params||{};let base=first;
        if(p.op==='Flatten')expr=`${base}.flatten(start_dim=${+p.start_dim||1})`;
        else if(p.op==='Reshape'){const tgt=n.shapeOut||p.shape;expr=`${base}.reshape(${String(tgt||'-1').split(',').map(s=>s.trim()).filter(Boolean).join(', ')})`}
        else if(p.op==='Permute')expr=`${base}.permute(${String(p.dims||'0,1,2').split(',').map(s=>+s||0).join(', ')}).contiguous()`;
        else if(p.op==='Squeeze')expr=`${base}.squeeze(${+p.dim||0})`;
        else if(p.op==='Unsqueeze')expr=`${base}.unsqueeze(${+p.dim||0})`;
        else expr=base;
      }else if(n.type==='fn'){
        const d=fnDef(n.fnId);if(!d)throw new Error(`函数实例“${n.label}”引用了不存在的神经函数，无法导出。`);
        const need=Math.max(0,(d.inputs||[]).length);let callArgs=exprs.slice(0,need);
        if(need>0&&!callArgs.length)callArgs=['x'];while(callArgs.length<need)callArgs.push(callArgs[0]);
        expr=`self.${fnPropFor(n)}(${callArgs.join(', ')})`;extra=`调用${fnKind(d)==='graph'?'子网':'图层'}函数 ${d.name}`;
      }else if(['conv','fc','neuron','norm','pool','drop','up','embed'].includes(n.type)){
        expr=`self.${layerPropFor(n)}(${exprs.length>1?exprs.slice(1).reduce((a,b)=>`torch.add(${a}, ${b})`,first):first})`;
      }else if(n.type==='rnn'){
        expr=`self.${layerPropFor(n)}(${first})[0]`;
      }else if(n.type==='res'){
        const p=n.params||{};expr=p.mode==='projection'?`self.${layerPropFor(n)}(${first})`:first;
      }else{
        expr=exprs.length>1?exprs.slice(1).reduce((a,b)=>`torch.add(${a}, ${b})`,first):first;
      }

      // 激活（多输出函数实例跳过，避免对 tuple 作用激活函数）
      let skipAct=false;
      if(n.type==='fn'){const d=fnDef(n.fnId);if(d&&(d.outputs||[]).length>1)skipAct=true}
      if(!skipAct&&n.act&&n.act!=='Linear'&&(PRESET_ACT[n.act]||actLib[n.act]))expr=actCode(n.act,expr);
      const v='h'+(++varIdx);
      nodeHeaderComments(fpush,n,extra);
      fpush(0,`${v}${C?'=':' = '}${expr}${inlineComment(n,extra)}`);
      varOf.set(n.id,v);
    });

    // 返回值
    let ret='x';
    if(topLevel){
      const outs=nodeList.filter(n=>isOutputNode(n)&&edgeList.some(e=>e.to===n.id&&e.kind!=='loop'));
      const vals=outs.map(n=>varOf.get(n.id)||'x').filter(Boolean);
      if(vals.length>1)ret='('+vals.join(', ')+',)';
      else if(vals.length===1)ret=vals[0];
      else{const lastVar=[...varOf.values()].filter(v=>/^h\d+$/.test(v)).pop();ret=lastVar||'x'}
    }else{
      const outs=def.outputs||[];const vals=outs.map(p=>{
        const src=byId.get(p.source);let v=varOf.get(p.source);if(v==null)v=alias.get(p.source)||'x';
        if(src&&src.type==='fn'){const sd=fnDef(src.fnId);if(sd&&(sd.outputs||[]).length>1)v=`${v}[${+p.sourcePort||0}]`}
        return v;
      });
      if(vals.length>1)ret='('+vals.join(', ')+',)';
      else if(vals.length===1)ret=vals[0];
      else ret='x';
    }

    // ---- 写入类 ----
    const docLine = DOC ? (()=>{
      if(topLevel)return `NGDNet：由 NGD（Neural Graph Designer）画布生成的完整网络（${nodes.length} 个节点、${edges.length} 条连接）。`;
      const refs=fnRefsOf(def).map(id=>fnDef(id)?.name||id);
      return `${def.name}：${fnKind(def)==='graph'?'画布打包子网函数':'图层定义神经函数'}，${(def.inputs||[]).length} 个输入、${(def.outputs||[]).length} 个输出${refs.length?'；嵌套引用 '+refs.join('、'):''}${def.note?'；'+oneLine(def.note):''}`;
    })() : null;

    if(DOC){B.comment(0,'─'.repeat(18)+` ${clsName} `+'─'.repeat(18))}
    B.line(0,`class ${clsName}(nn.Module):`);
    if(DOC)B.line(1,`"""${String(docLine).replace(/"""/g,'\'')}"""`);
    B.line(1,'def __init__(self):');
    B.line(2,'super().__init__()');
    initItems.forEach(it=>emitInitLine(2,it.item,it.node));
    codeInitNodes.forEach(n=>{
      if(DOC)B.line(2,`# 自定义代码节点 ${n.label} · init`);
      const ls=dedentCode(n.params.init);ls.forEach(l=>{if(l===''){if(!C)B.raw('')}else B.raw(' '.repeat(8)+l)});
    });
    emitParamGroups(paramEntries);
    B.blank();
    const argsSig=inputArgs.join(', ');
    B.line(1,`def forward(self, ${argsSig}):`);
    if(DOC&&!topLevel)B.line(2,`# 子网函数体：输入端口 ${(def.inputs||[]).map((p,i)=>p.name+'='+(i===0?'x':'x'+i)).join(', ')}`);
    if(!fwd.length)fpush(0,`return ${ret}`);
    else fpush(0,`return ${ret}${C?'':'  '+(DOC?'# 返回 '+ret:A?'# 输出':'')}`);
    fwd.forEach(l=>B.raw(l));
    customMethods.forEach(m=>{
      B.blank();
      if(DOC)B.line(1,`# 自定义代码节点：${m.node.label} (${m.node.id})${m.node.note?' — '+oneLine(m.node.note):''}`);
      B.line(1,`def ${m.name}(self, ${m.args.join(', ')}):`);
      emitUserBlock(m.code,2,null);
    });
    B.blank();
  }

  // ================= 图层函数类编译 =================
  function buildLegacyClass(def,clsName){
    const initItems=[],fwd=[],paramEntries=[];
    const fpush=(indent,text)=>fwd.push(' '.repeat((indent+1)*4)+text);
    const inputs=def.inputs||[];const argNames=inputs.length?inputs.map((_,k)=>k===0?'x':'x'+k):['x'];
    let prev=parseShape(inputs[0]?.shape||'');
    fpush(1,`h${C?'=':' = '}x${C?'':'  '+(DOC?'# 输入 '+argNames.join(', '):A?'# 输入':'')}`);
    (def.hidden||[]).forEach((r,i)=>{
      const prop='h'+i;const kind=r.kind;const pstr=String(r.params??'');const nums=(pstr.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);
      const prevLast=prev.length?(isNumericDim(prev[prev.length-1])?+prev[prev.length-1]:null):null;
      const prevC=prev.length>=3?(isNumericDim(prev[1])?+prev[1]:null):null;
      const rowShape=parseShape(r.shape||'');
      const rowLast=rowShape.length?(isNumericDim(rowShape[rowShape.length-1])?+rowShape[rowShape.length-1]:null):null;
      const rowC=rowShape.length>=2&&isNumericDim(rowShape[1])?+rowShape[1]:null;
      let call=null,desc='',actSkip=false;
      if(kind==='conv'){
        const inC=prevC||nums[0]||3;const outC=rowC||nums[nums.length-1]||64;
        initItems.push({code:`self.${prop} = nn.Conv2d(${inC}, ${outC}, kernel_size=3, padding=1)`,desc:`${def.name} · 隐藏层 ${i} Conv2d(${inC}, ${outC})`});
        call=`self.${prop}(h)`;
        paramEntries.push({expr:`[self.${prop}.weight]`,lr:DEFAULT_LR_W,label:`${def.name} · 隐藏层 ${i} · weight`},{expr:`[self.${prop}.bias]`,lr:DEFAULT_LR_B,label:`${def.name} · 隐藏层 ${i} · bias`});
      }else if(kind==='dense'){
        const inDim=prevLast||nums[0]||128;const outDim=rowLast||nums[nums.length-1]||inDim;
        initItems.push({code:`self.${prop} = nn.Linear(${inDim}, ${outDim})`,desc:`${def.name} · 隐藏层 ${i} Linear(${inDim}, ${outDim})`});
        call=`self.${prop}(h)`;
        paramEntries.push({expr:`[self.${prop}.weight]`,lr:DEFAULT_LR_W,label:`${def.name} · 隐藏层 ${i} · weight`},{expr:`[self.${prop}.bias]`,lr:DEFAULT_LR_B,label:`${def.name} · 隐藏层 ${i} · bias`});
      }else if(kind==='lstm'){
        const inDim=prevLast||nums[0]||128;const hidden=rowLast||nums[nums.length-1]||128;
        initItems.push({code:`self.${prop} = nn.LSTM(${inDim}, ${hidden}, batch_first=True)`,desc:`${def.name} · 隐藏层 ${i} LSTM(${inDim}, ${hidden})`});
        call=`self.${prop}(h)[0]`;
        paramEntries.push({expr:`[p for name, p in self.${prop}.named_parameters() if 'weight' in name]`,lr:DEFAULT_LR_W,label:`${def.name} · 隐藏层 ${i} · weight`},{expr:`[p for name, p in self.${prop}.named_parameters() if 'bias' in name]`,lr:DEFAULT_LR_B,label:`${def.name} · 隐藏层 ${i} · bias`});
      }else if(kind==='neuron'){
        const inDim=prevLast||nums[0]||1;
        initItems.push({code:`self.${prop} = nn.Linear(${inDim}, 1)`,desc:`${def.name} · 隐藏层 ${i} 单神经元 Linear(${inDim}, 1)`});
        call=`self.${prop}(h)`;
        paramEntries.push({expr:`[self.${prop}.weight]`,lr:DEFAULT_LR_W,label:`${def.name} · 隐藏层 ${i} · weight`},{expr:`[self.${prop}.bias]`,lr:DEFAULT_LR_B,label:`${def.name} · 隐藏层 ${i} · bias`});
      }else if(kind==='pool'){
        const k=nums[nums.length-1]||2;
        initItems.push({code:`self.${prop} = nn.MaxPool2d(${k})`,desc:`${def.name} · 隐藏层 ${i} MaxPool2d(${k})`});
        call=`self.${prop}(h)`;
      }else if(kind==='fn'){
        const child=fnDef(r.fnRef);if(!child)throw new Error(`图层函数“${def.name}”的隐藏层 ${i} 引用了不存在的神经函数。`);
        initItems.push({code:`self.${prop} = ${fnClassNames.get(child.id)}()`,desc:`${def.name} · 隐藏层 ${i} 嵌套调用 ${child.name}`});
        call=(child.inputs||[]).length>=2?`self.${prop}(h, h)`:`self.${prop}(h)`;
        paramEntries.push({expr:`[p for name, p in self.${prop}.named_parameters() if name.endswith('weight')]`,lr:DEFAULT_LR_W,label:`${def.name} · 隐藏层 ${i} · weight`},{expr:`[p for name, p in self.${prop}.named_parameters() if name.endswith('bias')]`,lr:DEFAULT_LR_B,label:`${def.name} · 隐藏层 ${i} · bias`});
        if(r.act&&r.act!=='Linear'&&(PRESET_ACT[r.act]||actLib[r.act])){call=actCode(r.act,call);actSkip=true}
      }else{call='h';desc='恒等'}
      if(!call)call='h';
      if(!actSkip&&r.act&&r.act!=='Linear'&&(PRESET_ACT[r.act]||actLib[r.act]))call=actCode(r.act,call);
      if(DOC)fpush(1,`# 隐藏层 ${i}: ${kind}${pstr?' · 参数 '+pstr:''}${r.act&&r.act!=='Linear'?' · 激活 '+r.act:''}${r.fnRef&&kind==='fn'?' · 引用 '+(fnDef(r.fnRef)?.name||r.fnRef):''}`);
      fpush(1,`h${C?'=':' = '}${call}${A?'  # '+(desc||('隐藏层 '+i+' '+kind)):''}`);
      if(rowShape.length)prev=rowShape;else if(kind==='conv'&&prev.length>=3)prev=[prev[0],rowC||prev[1],prev[2],prev[3]].map(String);
      else if((kind==='dense'||kind==='lstm'||kind==='neuron')&&rowLast)prev=['1',String(rowLast)];
      void desc;
    });
    const outN=Math.max(1,(def.outputs||[]).length);
    const ret=outN>1?'('+Array(outN).fill('h').join(', ')+',)':'h';
    fpush(1,`return ${ret}`);
    if(DOC)B.comment(0,'─'.repeat(18)+` ${clsName} `+'─'.repeat(18));
    B.line(0,`class ${clsName}(nn.Module):`);
    if(DOC)B.line(1,`"""${def.name}：图层函数，${inputs.length} 个输入、${(def.outputs||[]).length} 个输出${def.note?'；'+oneLine(def.note):''}"""`);
    B.line(1,'def __init__(self):');
    B.line(2,'super().__init__()');
    initItems.forEach(it=>emitInitLine(2,it,null));
    emitParamGroups(paramEntries);
    B.blank();
    B.line(1,`def forward(self, ${argNames.join(', ')}):`);
    fwd.forEach(l=>B.raw(l));
    B.blank();
  }

  // ================= 组装 =================
  docHeader();
  // 文档模式下，把子网类放在主网络之前（按依赖拓扑序）
  fnOrder.forEach(id=>{
    const d=fnDef(id);if(!d)return;
    if(fnKind(d)==='graph')buildGraphClass({clsName:fnClassNames.get(id),topLevel:false,def:d});
    else buildLegacyClass(d,fnClassNames.get(id));
  });
  buildGraphClass({clsName:'NGDNet',topLevel:true,def:null});
  if(C){
    B.raw('model=NGDNet()');
  }else if(DOC){
    B.comment(0,'='.repeat(46));
    B.comment(0,'使用示例');
    B.comment(0,'model = NGDNet()');
    B.comment(0,'optimizer = torch.optim.AdamW(model.param_groups(), weight_decay=1e-4)  # 每个 w/b 使用独立学习率，lr=0 自动冻结');
    B.comment(0,'='.repeat(46));
    B.raw('model = NGDNet()');
  }else{
    B.raw('model = NGDNet()');
  }
  return B.toString();
}

function openExportCode(mode){
  if(mode)exportMode=mode;
  if(!['A','B','C'].includes(exportMode))exportMode='A';
  document.querySelectorAll('#codeModes [data-code-mode]').forEach(b=>b.classList.toggle('on',b.dataset.codeMode===exportMode));
  const note=$('codeNote');if(note)note.textContent=CODE_MODE_NOTE[exportMode];
  let code='';
  try{
    code=generateCode(exportMode);
    lastGeneratedCode=code;
    $('codeOut').textContent=code;
    $('codeStats').textContent=`${code.split('\n').length} 行 · ${code.length} 字符`;
  }catch(err){
    lastGeneratedCode='';
    $('codeOut').textContent='# 导出失败：'+err.message+'\n# 请查看“校验报告”修复循环依赖或缺失引用后重试。';
    $('codeStats').textContent='导出失败';
    toast('导出失败：'+err.message);
  }
  openModal('codeModal');status('已生成 PyTorch 程序代码（模式 '+exportMode+'）');
}
// 兼容旧调用：exportCode() 不带参数时打开当前模式
function exportCode(mode){openExportCode(mode||exportMode)}
$('codeModes').addEventListener('click',ev=>{const b=ev.target.closest('[data-code-mode]');if(!b)return;openExportCode(b.dataset.codeMode)});
$('codeCopy').onclick=()=>{const txt=$('codeOut').textContent;try{navigator.clipboard?.writeText(txt).catch(()=>{})}catch(_){};toast('代码已复制到剪贴板')};
$('codeDownload').onclick=()=>{
  const txt=$('codeOut').textContent||'';if(!lastGeneratedCode){toast('当前没有可下载的代码，请先修复导出错误');return}
  const base=(projectName||'ngd-model').replace(/\.(ngd|json|nwr)$/i,'');const name=`${base}_mode${exportMode}.py`;
  downloadFile(name,txt,'text/x-python');toast(`已下载：${name}`);status(`代码已下载：${name}`);
};
