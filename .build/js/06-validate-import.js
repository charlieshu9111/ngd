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
const ISSUE_CAT={shape:'形状不匹配',isolated:'无输入 / 孤立节点',deadend:'未连接输出',param:'参数非法值',cycle:'循环依赖',ref:'引用缺失'};
const CAT_ORDER={shape:0,isolated:1,deadend:2,param:3,cycle:4,ref:5};
function findFnCycles(){
  const cycles=[],seen=new Set(),state={},stack=[];
  function dfs(id){
    state[id]=1;stack.push(id);
    for(const r of fnRefsOf(fnDef(id)||{})){
      if(!fnDef(r))continue;
      if(state[r]===1){const i=stack.indexOf(r);const cyc=[...stack.slice(i),r];const key=[...new Set(cyc)].sort().join('|');if(!seen.has(key)){seen.add(key);cycles.push(cyc)}}
      else if(!state[r])dfs(r);
    }
    stack.pop();state[id]=2;
  }
  fnLib.forEach(f=>{if(!state[f.id])dfs(f.id)});
  return cycles;
}
function validateNodeParams(n){
  const p=n.params||{},errs=[],T=n.type;
  const isPosInt=v=>v!==''&&v!=null&&typeof v!=='boolean'&&Number.isInteger(Number(v))&&Number(v)>0;
  const isNonNegInt=v=>v!==''&&v!=null&&typeof v!=='boolean'&&Number.isInteger(Number(v))&&Number(v)>=0;
  const isInt=v=>v!==''&&v!=null&&typeof v!=='boolean'&&Number.isInteger(Number(v));
  const isNum=v=>v!==''&&v!=null&&typeof v!=='boolean'&&isFinite(Number(v));
  const isBool=v=>typeof v==='boolean';
  const allowMinus=(T==='reshape');
  const sd=shapeDimsValid(parseShape(n.shape),{allowMinusOne:allowMinus});
  if(!sd.ok)errs.push(`输出形状“${n.shape??''}”非法：${sd.reason}`);
  if(n.shapeIn){
    const si=shapeDimsValid(parseShape(n.shapeIn),{allowMinusOne:allowMinus});
    if(!si.ok)errs.push(`自定义输入形状“${n.shapeIn}”非法：${si.reason}`);
  }
  if(n.shapeOut){
    const so=shapeDimsValid(parseShape(n.shapeOut),{allowMinusOne:allowMinus});
    if(!so.ok)errs.push(`自定义输出形状“${n.shapeOut}”非法：${so.reason}`);
  }
  if(!isNum(n.lrW)||+n.lrW<0)errs.push(`权重学习率 lr_w 非法：${n.lrW}（必须是非负有限数字，0 表示冻结）`);
  if(!isNum(n.lrB)||+n.lrB<0)errs.push(`偏置学习率 lr_b 非法：${n.lrB}（必须是非负有限数字，0 表示冻结）`);
  switch(T){
    case 'io':
      if(n.role!=='in'&&n.role!=='out')errs.push('端口角色 role 必须是 in 或 out');
      break;
    case 'conv':
      if(!isPosInt(p.inC))errs.push(`输入通道 inC 非法：${p.inC}`);
      if(!isPosInt(p.outC))errs.push(`输出通道 outC 非法：${p.outC}`);
      if(!isPosInt(p.kernel))errs.push(`卷积核 kernel 非法：${p.kernel}`);
      if(!isPosInt(p.stride))errs.push(`步长 stride 非法：${p.stride}`);
      if(!isNonNegInt(p.padding))errs.push(`填充 padding 非法：${p.padding}`);
      if(!isPosInt(p.dilation))errs.push(`膨胀 dilation 非法：${p.dilation}`);
      if(!isPosInt(p.groups))errs.push(`分组 groups 非法：${p.groups}`);
      else{
        if(isPosInt(p.inC)&&+p.inC%+p.groups!==0)errs.push(`groups=${p.groups} 不能整除输入通道 inC=${p.inC}`);
        if(isPosInt(p.outC)&&+p.outC%+p.groups!==0)errs.push(`groups=${p.groups} 不能整除输出通道 outC=${p.outC}`);
      }
      if(!isBool(p.bias))errs.push('偏置 bias 必须是布尔值');
      break;
    case 'fc':
      if(!isPosInt(p.in))errs.push(`输入维度 in 非法：${p.in}`);
      if(!isPosInt(p.out))errs.push(`输出维度 out 非法：${p.out}`);
      if(String(p.hidden??'').trim()!==''&&!hiddenTokensValid(p.hidden))errs.push(`隐藏层 hidden 非法：“${p.hidden}”（应为正整数，用 - 分隔，如 4-3-7-6）`);
      break;
    case 'rnn':
      if(!['LSTM','GRU','RNN'].includes(p.kind))errs.push(`循环单元类型非法：${p.kind}`);
      if(!isPosInt(p.input))errs.push(`输入维度 input 非法：${p.input}`);
      if(!isPosInt(p.hidden))errs.push(`隐藏维度 hidden 非法：${p.hidden}`);
      if(!isPosInt(p.layers))errs.push(`层数 layers 非法：${p.layers}`);
      if(typeof p.bidir!=='boolean')errs.push('双向 bidir 必须是布尔值');
      break;
    case 'res':
      if(!['identity','projection'].includes(p.mode))errs.push(`残差模式非法：${p.mode}`);
      if(p.mode==='projection'&&!isPosInt(p.outC))errs.push(`投影输出通道 outC 非法：${p.outC}`);
      break;
    case 'op':
      if(!['add','concat','mul'].includes(p.op))errs.push(`张量算子非法：${p.op}`);
      if(!isInt(p.dim))errs.push(`拼接维 dim 非法：${p.dim}`);
      break;
    case 'neuron':
      if(!isPosInt(p.nin))errs.push(`输入数 nin 非法：${p.nin}`);
      if(!isNum(p.wt))errs.push(`权重 w 非法：${p.wt}`);
      if(!isNum(p.bs))errs.push(`偏置 b 非法：${p.bs}`);
      break;
    case 'norm':
      if(!['BatchNorm1d','BatchNorm2d','LayerNorm','GroupNorm','InstanceNorm2d'].includes(p.kind))errs.push(`归一化类型非法：${p.kind}`);
      if(!isPosInt(p.num))errs.push(`特征数 num 非法：${p.num}`);
      if(p.kind==='GroupNorm'){
        if(!isPosInt(p.groups))errs.push(`分组数 groups 非法：${p.groups}`);
        else if(isPosInt(p.num)&&+p.num%+p.groups!==0)errs.push(`groups=${p.groups} 不能整除特征数 num=${p.num}`);
      }
      if(!isNum(p.eps)||+p.eps<=0)errs.push(`eps 非法：${p.eps}（必须为正数）`);
      if(!isBool(p.affine))errs.push('affine 必须是布尔值');
      break;
    case 'pool':
      if(!['MaxPool2d','AvgPool2d','AdaptiveAvgPool2d'].includes(p.kind))errs.push(`池化类型非法：${p.kind}`);
      if(!isPosInt(p.kernel))errs.push(`窗口 / 目标尺寸 kernel 非法：${p.kernel}`);
      if(!isPosInt(p.stride))errs.push(`步长 stride 非法：${p.stride}`);
      if(!isNonNegInt(p.padding))errs.push(`padding 非法：${p.padding}`);
      break;
    case 'reshape':
      if(!['Flatten','Reshape','Permute','Squeeze','Unsqueeze'].includes(p.op))errs.push(`变形操作非法：${p.op}`);
      if(p.op==='Flatten'){
        if(!isInt(p.start_dim))errs.push(`起始维 start_dim 非法：${p.start_dim}`);
      }else if(p.op==='Reshape'){
        const toks=parseShape(p.shape);const sdd=shapeDimsValid(toks,{allowMinusOne:true});
        if(!sdd.ok)errs.push(`目标形状 shape 非法：${sdd.reason}`);
        if(toks.filter(x=>x==='-1').length>1)errs.push('Reshape 目标形状中最多只能有一个 -1');
      }else if(p.op==='Permute'){
        const ds=String(p.dims??'').split(/[,\s]+/).filter(Boolean);
        if(ds.length<2||!ds.every(v=>/^\d+$/.test(v)))errs.push(`维顺序 dims 非法：“${p.dims}”（应为非负整数，逗号分隔，如 0,2,1,3）`);
        else if(new Set(ds).size!==ds.length)errs.push(`维顺序 dims 存在重复维度：${p.dims}`);
      }else{
        if(!isInt(p.dim))errs.push(`指定维 dim 非法：${p.dim}`);
      }
      break;
    case 'drop':
      if(!['Dropout','Dropout2d','AlphaDropout'].includes(p.kind))errs.push(`Dropout 类型非法：${p.kind}`);
      if(!isNum(p.p)||+p.p<0||+p.p>=1)errs.push(`丢弃率 p 非法：${p.p}（必须在 [0, 1) 内）`);
      break;
    case 'up':
      if(!['ConvTranspose2d','Upsample','PixelShuffle'].includes(p.kind))errs.push(`上采样类型非法：${p.kind}`);
      if(p.kind==='ConvTranspose2d'){
        if(!isPosInt(p.inC))errs.push(`输入通道 inC 非法：${p.inC}`);
        if(!isPosInt(p.outC))errs.push(`输出通道 outC 非法：${p.outC}`);
        if(!isPosInt(p.kernel))errs.push(`卷积核 kernel 非法：${p.kernel}`);
        if(!isPosInt(p.stride))errs.push(`步长 stride 非法：${p.stride}`);
      }else{
        if(!isPosInt(p.scale))errs.push(`放大倍数 scale 非法：${p.scale}`);
        if(p.kind==='PixelShuffle'&&isPosInt(p.scale)&&isPosInt(p.inC)&&+p.inC%((+p.scale)*(+p.scale))!==0)/* 仅当 inC 有效时提示 */errs.push(`PixelShuffle 要求输入通道 inC 能被 scale²=${(+p.scale)*(+p.scale)} 整除`);
      }
      break;
    case 'embed':
      if(!isPosInt(p.num))errs.push(`词表大小 num 非法：${p.num}`);
      if(!isPosInt(p.dim))errs.push(`嵌入维度 dim 非法：${p.dim}`);
      if(!isInt(p.padding_idx)||+p.padding_idx<-1||(isPosInt(p.num)&&+p.padding_idx>=+p.num))errs.push(`padding_idx 非法：${p.padding_idx}（应在 -1 ~ num-1 之间）`);
      break;
    case 'matmul':
      if(!['matmul','bmm','einsum'].includes(p.op))errs.push(`矩阵乘法 op 非法：${p.op}`);
      if(typeof p.transpose_b!=='boolean')errs.push('transpose_b 必须是布尔值');
      {
        const sc=String(p.scale??'1').trim();
        if(!/^[\d.\s+\-*/()a-zA-Z]+$/.test(sc)||/__|import|eval|exec|open|lambda|class|def/i.test(sc)||(sc.match(/\(/g)||[]).length!==(sc.match(/\)/g)||[]).length)errs.push(`缩放 scale 表达式非法：${p.scale}`);
      }
      if(p.op==='einsum'){
        const e=String(p.einsum||'').replace(/\s+/g,'');
        if(!/^[a-zA-Z,]+->[a-zA-Z]+$/.test(e)||e.split('->')[0].split(',').length!==2)errs.push(`einsum 表达式非法：“${p.einsum}”（示例：bqkd,bkd->bqk，需两个输入和一个 ->）`);
      }
      break;
    case 'code':
      if(!isPosInt(p.nin))errs.push(`输入个数 nin 非法：${p.nin}`);
      if(!String(p.forward||'').trim())errs.push('前向代码 forward 不能为空');
      else if(!/\breturn\b/.test(String(p.forward)))errs.push('前向代码 forward 必须包含 return 语句');
      break;
    case 'branch':
      if(!['where','if_else'].includes(p.mode))errs.push(`分支模式 mode 非法：${p.mode}`);
      break;
    case 'loop':
      if(!isPosInt(p.steps))errs.push(`循环次数 steps 非法：${p.steps}`);
      if(!isPosInt(p.hidden))errs.push(`隐藏维度 hidden 非法：${p.hidden}`);
      if(!isPosInt(p.inputDim))errs.push(`输入维度 inputDim 非法：${p.inputDim}`);
      if(!['fixed','auto'].includes(p.stepMode))errs.push(`步数模式 stepMode 非法：${p.stepMode}`);
      if(!['last','sequence'].includes(p.outMode))errs.push(`输出模式 outMode 非法：${p.outMode}`);
      break;
  }
  return errs;
}
function validateArchitecture(){
  const issues=[];
  const add=(category,severity,title,detail,refs={})=>issues.push({category,severity,title,detail,nodeId:refs.nodeId||null,edgeId:refs.edgeId||null,fnId:refs.fnId||null});
  // 1. 函数循环依赖 & 缺失引用
  findFnCycles().forEach(cyc=>add('cycle','error','神经函数循环依赖',`${fnCycleNames(cyc)} 形成循环引用，必须解除后才能正确导出代码。`,{fnId:cyc[0]}));
  fnLib.forEach(f=>{fnRefsOf(f).forEach(r=>{if(!fnDef(r))add('ref','error',`函数“${f.name}”嵌套引用缺失`,`引用的神经函数 ${r} 不存在，请修复或移除该隐藏层 / 实例。`,{fnId:f.id})})});
  // 2. 边检查
  edges.forEach(e=>{
    const a=findNode(e.from),b=findNode(e.to);
    if(!a||!b){add('ref','error','连接端点缺失',`连接 ${e.id} 的起点或终点节点不存在。`,{edgeId:e.id});return}
    if(isOutputNode(a)||isInputNode(b)){
      add('param','error',`非法连接方向：${a.label} → ${b.label}`,isOutputNode(a)?'输出节点没有输出端口，不应有出边。':'输入节点没有输入端口，不应有入边。',{edgeId:e.id,nodeId:b.id});return;
    }
    const chk=edgeCheck(e);
    if(chk.ok===false)add('shape','error',`连接形状不匹配：${a.label} → ${b.label}`,chk.reason,{edgeId:e.id,nodeId:b.id});
  });
  // 3. 节点检查
  nodes.forEach(n=>{
    const p=n.params||{};
    const ins=edges.filter(e=>e.to===n.id&&e.kind!=='loop'),outs=edges.filter(e=>e.from===n.id&&e.kind!=='loop');
    const isIn=isInputNode(n),isOut=isOutputNode(n);
    // 孤立 / 缺输入 / 未连接输出
    if(isIn){
      if(ins.length)add('param','error',`输入节点不应有入边：${n.label}`,`输入节点只有输出端口，当前却有 ${ins.length} 条入边。`,{nodeId:n.id});
      if(!outs.length)add('deadend','warning',`输入节点未连接：${n.label}`,`输入节点没有连接任何下游，数据不会流入网络。`,{nodeId:n.id});
    }else if(!ins.length){
      if(!outs.length)add('isolated','error',`孤立节点：${n.label}`,`节点“${n.label}”没有任何输入与输出连接。`,{nodeId:n.id});
      else add('isolated','error',`缺少输入：${n.label}`,`非输入节点没有任何入边，上游数据无法流入。`,{nodeId:n.id});
    }else if(!isOut&&!outs.length){
      add('deadend','warning',`未连接输出：${n.label}`,`节点“${n.label}”有输入但没有输出连接，结果不会传递到下游或输出节点。`,{nodeId:n.id});
    }
    if(isOut&&outs.length)add('param','error',`输出节点不应有出边：${n.label}`,`输出节点只有输入端口，当前却有 ${outs.length} 条出边。`,{nodeId:n.id});
    // 参数合法性
    validateNodeParams(n).forEach(msg=>add('param','error',`参数非法：${n.label}`,msg,{nodeId:n.id}));
    // 条件分支
    if(n.type==='branch'){
      const byPort={};ins.forEach(e=>{const pt=+e.toPort||0;if(byPort[pt]==null||true)byPort[pt]=e});
      const missing=[0,1,2].filter(pt=>!byPort[pt]);
      if(missing.length)add('param','error',`条件分支缺少输入端口：${n.label}`,`缺少端口：${missing.map(i=>['cond','a','b'][i]).join('、')}。条件分支需要 cond、a、b 三个输入。`,{nodeId:n.id});
      if(byPort[1]&&byPort[2]){
        const a=findNode(byPort[1].from),b=findNode(byPort[2].from);
        if(a&&b){const c=shapesCompatible(nodeShapeOut(a,byPort[1].fromPort||0),nodeShapeOut(b,byPort[2].fromPort||0));if(c.ok===false)add('shape','error',`分支输出形状不一致：${n.label}`,`a 分支与 b 分支形状不兼容：${c.reason}`,{nodeId:n.id})}
      }
    }
    // 循环模块
    if(n.type==='loop'){
      if(!ins.some(e=>(+e.toPort||0)===0))add('param','error',`循环模块缺少序列输入：${n.label}`,`循环模块必须把序列连接到 x 端口（端口 0），当前 x 端口悬空。`,{nodeId:n.id});
      if(p.cellFn){
        const d=fnDef(p.cellFn);
        if(!d)add('ref','error',`循环模块引用缺失：${n.label}`,`循环体函数 ${p.cellFn} 不存在，请重新选择。`,{nodeId:n.id});
        else if((d.inputs||[]).length<2)add('param','error',`循环体函数端口不足：${n.label}`,`循环体函数“${d.name}”需要 2 个输入端口 (x_t, h)，当前只有 ${(d.inputs||[]).length} 个。`,{nodeId:n.id});
      }
    }
    // 函数实例
    if(n.type==='fn'){
      const d=fnDef(n.fnId);
      if(!d)add('ref','error',`函数实例引用缺失：${n.label}`,`函数定义 ${n.fnId} 不存在，请删除此实例或恢复函数定义。`,{nodeId:n.id});
      else{
        const need=(d.inputs||[]).length;
        if(ins.length<need)add('param','error',`函数实例输入不足：${n.label}`, `函数“${d.name}”声明了 ${need} 个输入端口，当前只连接了 ${ins.length} 条入边。`,{nodeId:n.id});
        if((d.outputs||[]).length>1&&outs.length>0){
          const used=new Set(outs.map(e=>+e.fromPort||0));const missing=[];for(let i=0;i<d.outputs.length;i++)if(!used.has(i))missing.push(i);
          if(missing.length)add('deadend','warning',`函数实例部分输出未连接：${n.label}`,`函数“${d.name}”的输出端口 [${missing.join(', ')}] 没有连接下游。`,{nodeId:n.id});
        }
      }
    }
    // 多输入算子 / 矩阵乘
    if(n.type==='op'&&ins.length>1){
      const exprs=ins.map(e=>{const a=findNode(e.from);return a?nodeShapeOut(a,e.fromPort||0):''});
      if(p.op==='concat'){
        const first=parseShape(exprs[0]);
        const dimRaw=+p.dim||-1;const d=dimRaw<0?first.length+dimRaw:dimRaw;
        for(let i=1;i<ins.length;i++){
          const b=findNode(ins[i].from);const a=findNode(ins[0].from);if(!b||!a)continue;
          const c=shapesCompatible(exprs[0],exprs[i],'concat',{dim:d});if(c.ok===false)add('shape','error',`拼接形状不匹配：${n.label}`,c.reason,{nodeId:n.id});
        }
      }else if(p.op==='add'||p.op==='mul'){
        for(let i=1;i<ins.length;i++){
          const c=shapesCompatible(exprs[0],exprs[i]);if(c.ok===false)add('shape','error',`${p.op==='add'?'相加':'相乘'}输入形状不匹配：${n.label}`,c.reason,{nodeId:n.id});
        }
      }
    }
    if(n.type==='matmul'){
      if(p.op!=='einsum'){
        if(ins.length<2)add('param','error',`矩阵乘法输入不足：${n.label}`,`需要两个输入（A 与 B），当前只有 ${ins.length} 条入边。`,{nodeId:n.id});
        else{
          const a=findNode(ins[0].from),b=findNode(ins[1].from);
          if(a&&b){
            const A=parseShape(nodeShapeOut(a,ins[0].fromPort||0)),B=parseShape(nodeShapeOut(b,ins[1].fromPort||0));
            if(A.length<2||B.length<2)add('shape','error',`矩阵乘法输入维度不足：${n.label}`,`两个输入都至少需要 2 维，当前 [${A.join('×')||'?'}] 与 [${B.join('×')||'?'}]。`,{nodeId:n.id});
            else{
              const innerA=A[A.length-1],innerB=p.transpose_b?B[B.length-1]:B[B.length-2];
              if(isNumericDim(innerA)&&isNumericDim(innerB)&&+innerA!==+innerB)add('shape','error',`矩阵乘法内维不匹配：${n.label}`,`A 的最后一维 ${innerA} 与 B 的乘法维 ${innerB} 不一致${p.transpose_b?'（已启用 transpose_b）':''}。`,{nodeId:n.id});
            }
          }
        }
      }
    }
  });
  issues.sort((a,b)=>(CAT_ORDER[a.category]-CAT_ORDER[b.category])||((a.severity==='error'?0:1)-(b.severity==='error'?0:1)));
  issues.forEach((it,i)=>{it.id='iss'+(i+1)});
  return issues;
}

/* ============ 校验报告侧栏 ============ */
function updateReportBadge(){
  const b=$('reportBadge');if(!b)return;
  if(!reportState.scanned){b.style.display='none';return}
  const n=reportState.issues.length;b.textContent=String(n);b.style.display=n?'':'none';
  if(b.parentElement)b.parentElement.classList.toggle('on',false);
}
function openReportDrawer(){
  reportState.open=true;$('reportDrawer').classList.add('open');$('reportDrawer').setAttribute('aria-hidden','false');
  renderReport();
}
function closeReportDrawer(){reportState.open=false;$('reportDrawer').classList.remove('open');$('reportDrawer').setAttribute('aria-hidden','true')}
function runValidation(openDrawer=true){
  reportState.issues=validateArchitecture();reportState.scanned=true;reportState.filter='all';
  updateReportBadge();renderReport();
  if(openDrawer)openReportDrawer();
  const errs=reportState.issues.filter(i=>i.severity==='error').length,warns=reportState.issues.length-errs;
  status(`架构校验完成：${reportState.issues.length} 项问题（${errs} 错误 · ${warns} 警告）`);
  toast(reportState.issues.length?`校验完成：${errs} 个错误、${warns} 个警告`:'校验通过：未发现问题');
  return reportState.issues;
}
function renderReport(){
  const list=$('reportList'),chips=$('reportChips'),sub=$('reportSub');
  const issues=reportState.issues;
  const errN=issues.filter(i=>i.severity==='error').length,warnN=issues.length-errN;
  if(!reportState.scanned){sub.textContent='尚未扫描';chips.innerHTML='';list.innerHTML='<div class="issue-empty">点击右上角 ⟳ 扫描整张画布<small>检查形状不匹配、孤立节点、未连接输出、参数非法值与循环依赖</small></div>';return}
  sub.textContent=issues.length?`共 ${issues.length} 项 · ${errN} 错误 · ${warnN} 警告`:'通过 · 0 项问题';
  const f=reportState.filter;
  const mk=(k,label,n)=>`<button class="report-chip ${f===k?'on':''}" data-rfilter="${k}" type="button">${label} ${n}</button>`;
  chips.innerHTML=mk('all','全部',issues.length)+mk('error','错误',errN)+mk('warn','警告',warnN);
  chips.querySelectorAll('[data-rfilter]').forEach(b=>b.onclick=()=>{reportState.filter=b.dataset.rfilter;renderReport()});
  const shown=issues.filter(i=>f==='all'||(f==='error'?i.severity==='error':i.severity==='warning'));
  if(!issues.length){list.innerHTML='<div class="issue-empty">✓ 未发现架构问题<small>形状校验通过、无孤立节点、无未连接输出、参数合法、无循环依赖。</small></div>';return}
  if(!shown.length){list.innerHTML='<div class="issue-empty" style="color:var(--text3)">当前筛选条件下没有问题。</div>';return}
  list.innerHTML=shown.map(it=>{
    const jump=it.nodeId||it.edgeId||it.fnId;const sev=it.severity==='error'?'':'warn';
    const target=it.edgeId?(()=>{const e=findEdge(it.edgeId),a=e&&findNode(e.from),b=e&&findNode(e.to);return a&&b?`${a.label} → ${b.label}`:'连接'})():it.nodeId?(findNode(it.nodeId)?.label||it.nodeId):(it.fnId?(fnDef(it.fnId)?.name||it.fnId):'');
    return `<div class="issue ${sev}" data-issue="${it.id}" title="${jump?'点击跳转到画布对应位置':'点击查看'}">
      <div class="issue-ico">${it.severity==='error'?'✗':'!'}</div>
      <div class="issue-main"><div class="issue-title">${esc(it.title)}</div><div class="issue-detail">${esc(it.detail)}</div>
      <div class="issue-cat"><span>${esc(ISSUE_CAT[it.category]||it.category)}${target?' · '+esc(target):''}</span><span>${jump?'定位 →':''}</span></div></div></div>`;
  }).join('');
  list.querySelectorAll('[data-issue]').forEach(el=>el.onclick=()=>jumpToIssue(el.dataset.issue));
}
function centerViewOn(x,y){
  const vb=svg.viewBox.baseVal;setViewBox(x-vb.width/2,y-vb.height/2,vb.width,vb.height);
}
function edgeMidPoint(e){
  const path=edgesG.querySelector(`path.edge[data-edge="${e.id}"]`);
  if(path){try{const p=path.getPointAtLength(path.getTotalLength()/2);return {x:p.x,y:p.y}}catch(_){}}
  const a=findNode(e.from),b=findNode(e.to);if(!a||!b)return {x:0,y:0};
  const p1=portOutPos(a,e.fromPort||0),p2=portInPos(b,e.toPort||0);return {x:(p1.x+p2.x)/2,y:(p1.y+p2.y)/2};
}
function gotoMobileCanvas(){
  document.body.classList.remove('show-left','show-right');
  document.querySelectorAll('.mobile-tabs button').forEach(x=>x.classList.toggle('on',x.dataset.panel==='center'));
}
function jumpToIssue(issueId){
  const it=reportState.issues.find(x=>x.id===issueId);if(!it)return;
  gotoMobileCanvas();
  if(it.edgeId){
    const e=findEdge(it.edgeId);
    if(e){selection=new Set([e.id]);primary=e.id;refreshSelectionUI();const m=edgeMidPoint(e);centerViewOn(m.x,m.y);status(`已定位连接：${findNode(e.from)?.label||'?'} → ${findNode(e.to)?.label||'?'}`);return}
  }
  if(it.nodeId){
    const n=findNode(it.nodeId);
    if(n){
      selection=new Set([n.id]);primary=n.id;refreshSelectionUI();centerViewOn(n.x+n.w/2,n.y+n.h/2);
      flashNodeId=n.id;render();
      setTimeout(()=>{flashNodeId=null;render()},1100);
      status(`已定位节点：${n.label}`);return;
    }
  }
  if(it.fnId){
    const inst=nodes.find(n=>n.type==='fn'&&n.fnId===it.fnId);
    if(inst){selection=new Set([inst.id]);primary=inst.id;refreshSelectionUI();centerViewOn(inst.x+inst.w/2,inst.y+inst.h/2);status(`已定位函数实例：${inst.label}`);return}
    openFnInspector(it.fnId,null);status(`已打开函数定义：${fnDef(it.fnId)?.name||it.fnId}`);return;
  }
  toast('该条目没有可定位的画布对象');
}
$('reportClose').onclick=closeReportDrawer;
$('reportRefresh').onclick=()=>runValidation(false);

/* ============================================================
 * PyTorch 逆向解析（简单前馈代码 → 画布节点图）
 * ============================================================ */
function ptIndent(l){return (l.match(/^\s*/)||[''])[0].length}
function ptDedentLines(lines){const non=lines.filter(l=>l.trim());if(!non.length)return [];const min=Math.min(...non.map(ptIndent));return lines.map(l=>l.trim()?l.slice(min):'')}
function ptStripComment(line){
  let q=null,out='';
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(q){out+=ch;if(ch==='\\'){if(i+1<line.length){out+=line[++i]}continue}if(ch===q)q=null;continue}
    if(ch==='\''||ch==='"'){q=ch;out+=ch;continue}
    if(ch==='#')break;
    out+=ch;
  }
  return out;
}
function ptBracketDelta(s){
  let d=0,q=null;
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(q){if(ch==='\\'){i++;continue}if(ch===q)q=null;continue}
    if(ch==='\''||ch==='"'){q=ch;continue}
    if('([{'.includes(ch))d++;else if(')]}'.includes(ch))d--;
  }
  return d;
}
function ptMatchParen(s,open){
  let d=0,q=null;
  for(let i=open;i<s.length;i++){
    const ch=s[i];
    if(q){if(ch==='\\'){i++;continue}if(ch===q)q=null;continue}
    if(ch==='\''||ch==='"'){q=ch;continue}
    if(ch==='(')d++;else if(ch===')'){d--;if(d===0)return i}
  }
  return -1;
}
function ptStripOuter(s){
  s=String(s||'').trim();
  while(s.startsWith('(')){
    const close=ptMatchParen(s,0);if(close!==s.length-1)break;
    // 避免把 (a, b) 元组剥掉后变成 a, b
    const inner=s.slice(1,-1);if(ptSplitTop(inner).length>1)break;
    s=inner.trim();
  }
  return s;
}
function ptSplitTop(s,sep=','){
  const out=[];let cur='',d=0,q=null;
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(q){cur+=ch;if(ch==='\\'){if(i+1<s.length)cur+=s[++i];continue}if(ch===q)q=null;continue}
    if(ch==='\''||ch==='"'){q=ch;cur+=ch;continue}
    if('([{'.includes(ch)){d++;cur+=ch;continue}
    if(')]}'.includes(ch)){d--;cur+=ch;continue}
    if(ch===sep&&d===0){out.push(cur.trim());cur='';continue}
    cur+=ch;
  }
  if(cur.trim()!==''||s.trim()==='')out.push(cur.trim());
  return out;
}
function ptParseCall(s){
  s=String(s||'').trim();
  const m=s.match(/^([A-Za-z_][\w.]*)\s*\(/);if(!m)return null;
  const open=s.indexOf('(',m[1].length);const close=ptMatchParen(s,open);if(close!==s.length-1)return null;
  return {fn:m[1],argsStr:s.slice(open+1,close)};
}
function ptFindTopBinary(s,op){
  let d=0,q=null;
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(q){if(ch==='\\'){i++;continue}if(ch===q)q=null;continue}
    if(ch==='\''||ch==='"'){q=ch;continue}
    if('([{'.includes(ch)){d++;continue}
    if(')]}'.includes(ch)){d--;continue}
    if(d!==0||ch!==op)continue;
    if(op==='*'){
      if(s[i+1]==='*'||s[i-1]==='*')continue;
      const prev=s.slice(0,i).trimEnd();if(!prev||'([,+-*/=<>'.includes(prev[prev.length-1]))continue;
      return i;
    }
    if(op==='+'){
      const prev=s.slice(0,i).trimEnd();
      if(!prev||'([,+-*/=<>:'.includes(prev[prev.length-1]))continue;
      if(s[i+1]==='+'||s[i+1]==='=')continue;
      return i;
    }
  }
  return -1;
}
function ptParseVal(v){
  let t=String(v??'').trim();
  if(/^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(t))return Number(t);
  if(/^(True|true)$/.test(t))return true;
  if(/^(False|false)$/.test(t))return false;
  if(/^(None|null)$/.test(t))return null;
  if((t.startsWith("'")&&t.endsWith("'"))||(t.startsWith('"')&&t.endsWith('"')))return t.slice(1,-1);
  if((t.startsWith('(')&&t.endsWith(')'))||(t.startsWith('[')&&t.endsWith(']'))){
    const inner=t.slice(1,-1).trim();if(!inner)return [];
    return ptSplitTop(inner).map(ptParseVal);
  }
  return t;
}
function ptParseCallArgs(argsStr){
  const pos=[],kw={};ptSplitTop(argsStr).forEach(part=>{
    if(!part)return;
    const eq=ptFindTopEq(part);
    if(eq>0){kw[part.slice(0,eq).trim()]=ptParseVal(part.slice(eq+1))}
    else pos.push(ptParseVal(part));
  });
  return {pos,kw};
}
function ptFindTopEq(s){
  let d=0,q=null;
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(q){if(ch==='\\'){i++;continue}if(ch===q)q=null;continue}
    if(ch==='\''||ch==='"'){q=ch;continue}
    if('([{'.includes(ch)){d++;continue}
    if(')]}'.includes(ch)){d--;continue}
    if(d===0&&ch==='='){if(s[i+1]==='='||s[i-1]==='='||s[i-1]==='!'||s[i-1]==='<'||s[i-1]==='>')return -1;return i}
  }
  return -1;
}
function ptNumOf(v,def){
  if(Array.isArray(v))return v.length?ptNumOf(v[0],def):def;
  if(typeof v==='number'&&isFinite(v))return v;
  if(typeof v==='string'){const m=v.match(/-?\d+(?:\.\d+)?/);if(m)return Number(m[0])}
  return def;
}
function ptArg(args,idx,kwName,def){
  if(kwName&&Object.prototype.hasOwnProperty.call(args.kw,kwName)&&args.kw[kwName]!=null)return args.kw[kwName];
  if(idx>=0&&idx<args.pos.length&&args.pos[idx]!=null)return args.pos[idx];
  return def;
}
function ptCleanNum(v,def){return v==null||v==='None'?def:ptNumOf(v,def)}
function ptActName(path){
  const seg=String(path||'').split('.').pop().toLowerCase();
  const map={relu:'ReLU',leaky_relu:'LeakyReLU',sigmoid:'Sigmoid',tanh:'Tanh',gelu:'GELU',silu:'Swish',swish:'Swish',elu:'ELU',softmax:'Softmax'};
  return map[seg]||null;
}
function ptPrettyLabel(prop){if(!prop)return '';return prop.charAt(0).toUpperCase()+prop.slice(1)}
function importPyTorchText(code,mode='replace'){
  const src=String(code||'').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
  const lines=src.split('\n');
  let classLine=-1,classIndent=0;
  for(let i=0;i<lines.length;i++){
    const m=lines[i].match(/^(\s*)class\s+(\w+)\s*\(([^)]*nn\.Module[^)]*)\)\s*:/);
    if(m){classLine=i;classIndent=m[1].length;break}
  }
  if(classLine<0)throw new Error('未找到继承 nn.Module 的模型类（需要形如 class Net(nn.Module): 的定义）');
  const rawBody=[];
  for(let i=classLine+1;i<lines.length;i++){
    const ln=lines[i];if(!ln.trim()){rawBody.push('');continue}
    if(ptIndent(ln)<=classIndent)break;
    rawBody.push(ln);
  }
  const body=ptDedentLines(rawBody);
  function extractMethod(name){
    let start=-1;
    for(let i=0;i<body.length;i++){
      if(new RegExp('^\\s*def\\s+'+name+'\\s*\\([^)]*\\)\\s*:').test(body[i])){start=i;break}
    }
    if(start<0)return null;
    const out=[];for(let i=start+1;i<body.length;i++){
      const ln=body[i];if(ln.trim()&&ptIndent(ln)===0)break;out.push(ln);
    }
    return ptDedentLines(out);
  }
  const initRaw=extractMethod('__init__');if(initRaw==null)throw new Error('模型类缺少 __init__ 方法');
  const fwdRaw=extractMethod('forward');if(fwdRaw==null)throw new Error('模型类缺少 forward 方法');
  function joinStmts(rawLines,label){
    const stmts=[];let buf='',depth=0;
    for(const raw of rawLines){
      const noComment=ptStripComment(raw).replace(/\s+$/,'');if(!noComment.trim())continue;
      const ind=ptIndent(noComment),trimmed=noComment.trim();
      if(!buf&&ind>0)throw new Error(`${label} 中暂不支持嵌套控制流 / 缩进块：${trimmed}`);
      buf+=(buf?' ':'')+trimmed;
      depth+=ptBracketDelta(trimmed);
      if(depth<0)throw new Error(`${label} 中括号不匹配：${trimmed}`);
      if(depth===0){
        const st=buf.replace(/\\\s*$/,'').replace(/\s+/g,' ').trim();
        buf='';
        if(/^(if|elif|else|for|while|with|try|except|finally|match|case)\b/.test(st))throw new Error(`${label} 中暂不支持控制流语句：${st.slice(0,40)}…`);
        stmts.push(st);
      }
    }
    if(buf.trim())throw new Error(`${label} 中存在未闭合的括号：${buf.slice(0,60)}…`);
    return stmts;
  }
  const initStmts=joinStmts(initRaw,'__init__'),fwdStmts=joinStmts(fwdRaw,'forward');
  // 前向函数形参名
  const fwdDef=body.find(l=>/^\s*def\s+forward\s*\(/.test(l))||'';
  const pm=fwdDef.match(/def\s+forward\s*\(\s*self\s*,\s*([A-Za-z_]\w*)/);
  const inputParam=pm?pm[1]:'x';

  const created=[],localEdges=[];
  function pNode(type,patch,label){
    const d=DEFAULTS[type]||DEFAULTS.io;
    const n=Object.assign({id:uid('n'),type,x:0,y:0,w:d.w,h:d.h,label:label||d.label,desc:d.desc,shape:d.shape,act:d.act||'Linear',note:'',tags:'',lrW:DEFAULT_LR_W,lrB:DEFAULT_LR_B,weights:null},patch);
    if(type==='io'){n.params=null}
    else if(patch&&patch.params===null)n.params=null;
    else if(d.params)n.params=Object.assign(deepCopy(d.params),patch&&patch.params?patch.params:{});
    created.push(n);return n;
  }
  function pEdge(from,to,opts={}){
    if(!from||!to||from===to)return null;
    const toPort=+opts.toPort||0,fromPort=+opts.fromPort||0;
    if(localEdges.some(e=>e.from===from&&e.to===to&&(e.kind||'forward')===(opts.kind||'forward')&&(e.toPort||0)===toPort&&(e.fromPort||0)===fromPort))return null;
    const e=Object.assign({id:uid('e'),from,to,kind:'forward',color:'#8f8f8f',fo:null,toPort,fromPort},opts);e.toPort=toPort;e.fromPort=fromPort;localEdges.push(e);return e;
  }
  const inputNode=pNode('io',{role:'in',shape:'1×3×32×32',desc:'张量入口'},'Input');
  const ctx={created,edges:localEdges,modules:new Map(),env:new Map(),inputNode};
  ctx.env.set(inputParam,inputNode.id);

  function applyAct(id,act){
    const n=created.find(x=>x.id===id);if(!n)throw new Error('激活函数作用目标不存在');
    n.act=act;return id;
  }
  function newOp(op,ids,label){
    const n=pNode('op',{params:{op,dim:-1},shape:'1×1'},label||(op==='add'?'Add':'Mul'));
    ids.forEach(id=>pEdge(id,n.id,{toPort:0}));
    return n.id;
  }
  // ---- 解析 __init__ 中的模型定义 ----
  function moduleSpec(rhs,propName,labelOverride){
    const call=ptParseCall(rhs);if(!call)throw new Error(`无法解析层定义：${rhs.slice(0,50)}`);
    let fn=call.fn.replace(/^torch\.nn\./,'nn.');
    const args=ptParseCallArgs(call.argsStr);
    const rawArgs=ptSplitTop(call.argsStr).filter(Boolean);
    const label=labelOverride||ptPrettyLabel(propName)||fn.split('.').pop();
    if(fn==='nn.Sequential'){
      const seqParts=rawArgs.filter(p=>!ptFindTopEq(p)>0?true:true);
      let first=null,last=null,prev=null;
      seqParts.forEach((part,j)=>{
        const sp=moduleSpec(part,propName,labelOverride?labelOverride+'·'+(j+1):label+'·'+(j+1));
        const spFirst=sp.first||(sp.node&&sp.node.id),spLast=sp.last||(sp.node&&sp.node.id);
        if(sp.kind==='act'){if(prev&&prev.last)applyAct(prev.last,sp.act);else throw new Error('nn.Sequential 的第一个元素不能是纯激活函数');return}
        if(sp.kind==='identity')return;
        if(!first&&spFirst)first={first:spFirst};
        if(prev&&prev.last&&spFirst)pEdge(prev.last,spFirst);
        if(spLast){prev={kind:'node',last:spLast};last=spLast}
      });
      if(!first||!last)throw new Error('nn.Sequential 中没有可识别的层');
      return {kind:'seq',first:first.first,last};
    }
    if(fn==='nn.Identity')return {kind:'identity'};
    const actName=fn.startsWith('nn.')?ptActName(fn.slice(3)):null;
    if(actName)return {kind:'act',act:actName};
    if(fn==='nn.Linear'){
      const inD=ptNumOf(ptArg(args,0,'in_features',0)),outD=ptNumOf(ptArg(args,1,'out_features',1));
      return {kind:'node',node:pNode('fc',{params:{in:inD,hidden:'',out:outD}} ,label)};
    }
    if(fn==='nn.Conv2d'){
      const inC=ptNumOf(ptArg(args,0,'in_channels',3)),outC=ptNumOf(ptArg(args,1,'out_channels',16));
      const kernel=ptCleanNum(ptArg(args,2,'kernel_size',3),3),stride=ptCleanNum(ptArg(args,3,'stride',1),1),padding=ptCleanNum(ptArg(args,4,'padding',0),0);
      const dilation=ptCleanNum(args.kw.dilation,1),groups=ptCleanNum(args.kw.groups,1),bias=args.kw.bias!==undefined?!!args.kw.bias:true;
      return {kind:'node',node:pNode('conv',{params:{inC,outC,kernel,stride,padding,dilation,groups,bias}},label)};
    }
    if(fn==='nn.BatchNorm2d'||fn==='nn.BatchNorm1d'||fn==='nn.InstanceNorm2d'||fn==='nn.GroupNorm'||fn==='nn.LayerNorm'){
      let p;
      if(fn==='nn.GroupNorm'){
        const g=ptNumOf(ptArg(args,0,'num_groups',8)),num=ptNumOf(ptArg(args,1,'num_channels',64));
        p={kind:'GroupNorm',num,groups:g,eps:String(ptArg(args,-1,'eps',1e-5)),affine:args.kw.affine!==undefined?!!args.kw.affine:true};
      }else if(fn==='nn.LayerNorm'){
        let ns=ptArg(args,0,'normalized_shape',64);let num=Array.isArray(ns)?ns.reduce((a,b)=>a*(+b||1),1):ptNumOf(ns,64);
        p={kind:'LayerNorm',num,groups:8,eps:String(ptArg(args,-1,'eps',1e-5)),affine:(args.kw.elementwise_affine!==undefined?!!args.kw.elementwise_affine:(args.kw.affine!==undefined?!!args.kw.affine:true))};
      }else{
        const kind=fn.slice(3),num=ptNumOf(ptArg(args,0,'num_features',64));
        p={kind,num,groups:8,eps:String(ptArg(args,-1,'eps',1e-5)),affine:args.kw.affine!==undefined?!!args.kw.affine:true};
      }
      return {kind:'node',node:pNode('norm',{params:p},label)};
    }
    if(fn==='nn.MaxPool2d'||fn==='nn.AvgPool2d'){
      const k=ptCleanNum(ptArg(args,0,'kernel_size',2),2);
      const s=ptCleanNum(ptArg(args,1,'stride',k),k),pad=ptCleanNum(ptArg(args,2,'padding',0),0);
      return {kind:'node',node:pNode('pool',{params:{kind:fn.slice(3),kernel:k,stride:s,padding:pad}},label)};
    }
    if(fn==='nn.AdaptiveAvgPool2d'){
      const out=ptArg(args,0,'output_size',1);let k=1;if(Array.isArray(out))k=out.reduce((a,b)=>a*(+b||1),1);else k=ptNumOf(out,1);
      return {kind:'node',node:pNode('pool',{params:{kind:'AdaptiveAvgPool2d',kernel:Math.max(1,k),stride:1,padding:0}},label)};
    }
    if(fn==='nn.Dropout'||fn==='nn.Dropout2d'||fn==='nn.AlphaDropout'){
      const p=ptNumOf(ptArg(args,0,'p',0.5)),pct=p>1?p/100:p;
      return {kind:'node',node:pNode('drop',{params:{kind:fn.slice(3),p:pct}},label)};
    }
    if(fn==='nn.LSTM'||fn==='nn.GRU'||fn==='nn.RNN'){
      const input=ptNumOf(ptArg(args,0,'input_size',128)),hidden=ptNumOf(ptArg(args,1,'hidden_size',128));
      const layers=ptCleanNum(args.kw.num_layers,1),bidir=args.kw.bidirectional!==undefined?!!args.kw.bidirectional:false;
      return {kind:'node',node:pNode('rnn',{params:{kind:fn.slice(3),input,hidden,layers,bidir}},label)};
    }
    if(fn==='nn.Embedding'){
      const num=ptNumOf(ptArg(args,0,'num_embeddings',1000)),dim=ptNumOf(ptArg(args,1,'embedding_dim',128));
      const pi=ptCleanNum(args.kw.padding_idx,-1);
      return {kind:'node',node:pNode('embed',{params:{num,dim,padding_idx:pi}},label)};
    }
    if(fn==='nn.ConvTranspose2d'){
      const inC=ptNumOf(ptArg(args,0,'in_channels',32)),outC=ptNumOf(ptArg(args,1,'out_channels',16));
      const kernel=ptCleanNum(ptArg(args,2,'kernel_size',2),2),stride=ptCleanNum(ptArg(args,3,'stride',2),2),scale=stride;
      return {kind:'node',node:pNode('up',{params:{kind:'ConvTranspose2d',inC,outC,kernel,stride,scale}},label)};
    }
    if(fn==='nn.Upsample'){
      const scale=ptCleanNum(args.kw.scale_factor!==undefined?args.kw.scale_factor:ptArg(args,0,'size',2),2);
      return {kind:'node',node:pNode('up',{params:{kind:'Upsample',inC:1,outC:1,kernel:1,stride:1,scale}},label)};
    }
    if(fn==='nn.PixelShuffle'){
      const scale=ptCleanNum(ptArg(args,0,'upscale_factor',2),2);
      return {kind:'node',node:pNode('up',{params:{kind:'PixelShuffle',inC:scale*scale,outC:1,kernel:1,stride:1,scale}},label)};
    }
    if(fn==='nn.Flatten'){
      const sd=ptCleanNum(ptArg(args,0,'start_dim',1),1);
      return {kind:'node',node:pNode('reshape',{params:{op:'Flatten',start_dim:sd,shape:'-1, 128',dims:'0,2,1,3',dim:1}},label)};
    }
    throw new Error(`暂不支持的层：${fn}（目前支持 Linear / Conv2d / BatchNorm / LayerNorm / GroupNorm / Pool / Dropout / LSTM / GRU / RNN / Embedding / ConvTranspose2d / Upsample / PixelShuffle / Flatten / Sequential / 常见激活）`);
  }
  initStmts.forEach(stmt=>{
    if(/^super\s*\(/.test(stmt)||/^nn\./.test(stmt)&&false)return;
    if(/^self\.\w+\.\w+\s*=/.test(stmt))throw new Error('暂不支持在 __init__ 中修改子模块属性：'+stmt.slice(0,40));
    const m=stmt.match(/^self\.(\w+)\s*=\s*([\s\S]+)$/);if(!m)throw new Error('无法解析 __init__ 语句：'+stmt.slice(0,60));
    ctx.modules.set(m[1],moduleSpec(m[2],m[1],null));
  });

  // ---- 解析 forward ----
  function invokeModule(spec,argExprs){
    if(spec.kind==='act'){if(!argExprs.length)throw new Error(`激活函数 ${spec.act} 缺少输入`);const id=evalExpr(argExprs[0]);return applyAct(id,spec.act)}
    if(spec.kind==='identity'){if(!argExprs.length)return ctx.inputNode.id;return evalExpr(argExprs[0])}
    if(spec.kind==='seq'){if(!argExprs.length)throw new Error('Sequential 调用缺少输入');const pid=evalExpr(argExprs[0]);if(spec.first)pEdge(pid,spec.first);return spec.last||pid}
    if(!argExprs.length)throw new Error('层调用缺少输入张量');
    const ids=argExprs.map(a=>evalExpr(a));ids.forEach((id,i)=>pEdge(id,spec.node.id,{toPort:i}));return spec.node.id;
  }
  function evalSeqArg(s){
    s=ptStripOuter(s);
    if((s.startsWith('[')&&s.endsWith(']'))||(s.startsWith('(')&&s.endsWith(')'))){
      const inner=s.slice(1,-1).trim();return inner?ptSplitTop(inner).map(evalExpr):[];
    }
    return [evalExpr(s)];
  }
  function makeReshapeNode(srcId,op,extra,label){
    const d=DEFAULTS.reshape;
    const p=Object.assign({op,start_dim:1,shape:'-1, 128',dims:'0,2,1,3',dim:1},extra);
    const n=pNode('reshape',{params:p},label||op);pEdge(srcId,n.id);return n.id;
  }
  function evalExpr(raw){
    let s=ptStripOuter(raw);if(!s)throw new Error('空表达式');
    // 二元 + / *（残差、门控）
    const pi=ptFindTopBinary(s,'+');
    if(pi>0&&pi<s.length-1){const a=evalExpr(s.slice(0,pi)),b=evalExpr(s.slice(pi+1));return newOp('add',[a,b],'Add')}
    const mi=ptFindTopBinary(s,'*');
    if(mi>0&&mi<s.length-1){const a=evalExpr(s.slice(0,mi)),b=evalExpr(s.slice(mi+1));return newOp('mul',[a,b],'Mul')}
    // 方法链：x.view(...), x.flatten(...), x.reshape(...), x.permute(...)
    const mm=s.match(/^([\s\S]+)\.(view|reshape|flatten|permute|squeeze|unsqueeze)\(([\s\S]*)\)$/);
    if(mm){
      const recv=mm[1];const close=ptMatchParen(s,s.length-mm[3].length-2);
      if(close===s.length-1&&recv.trim()){
        const recvId=evalExpr(recv);const meth=mm[2];const argStr=mm[3];
        const args=ptParseCallArgs(argStr);const rawArgs=ptSplitTop(argStr).filter(Boolean);
        if(meth==='view'||meth==='reshape'){
          const isBatchArg=a=>/size\s*\(\s*0\s*\)|shape\s*\[\s*0\s*\]/.test(a);
          if(meth==='view'&&rawArgs.length>=2&&isBatchArg(rawArgs[0])&&rawArgs.slice(1).every(a=>a.trim()==='-1'||/^\d+$/.test(a.trim()))&&rawArgs.slice(1).filter(a=>a.trim()==='-1').length===1){
            return makeReshapeNode(recvId,'Flatten',{start_dim:1},'Flatten');
          }
          const toks=rawArgs.map(a=>isBatchArg(a)?'-1':a.trim().replace(/\s+/g,''));
          if(toks.length===1&&toks[0]==='-1')return makeReshapeNode(recvId,'Flatten',{start_dim:1},'Flatten');
          if(toks.some(t=>!/^-?\d+$/.test(t)))throw new Error(`暂不支持动态 shape 的 ${meth}：${argStr}`);
          return makeReshapeNode(recvId,'Reshape',{shape:toks.join(', ')},'Reshape');
        }
        if(meth==='flatten'){const sd=ptCleanNum(args.kw.start_dim!==undefined?args.kw.start_dim:ptArg(args,0,'start_dim',1),1);return makeReshapeNode(recvId,'Flatten',{start_dim:sd},'Flatten')}
        if(meth==='permute'){const ds=rawArgs.map(a=>ptNumOf(a)).join(', ');return makeReshapeNode(recvId,'Permute',{dims:ds},'Permute')}
        if(meth==='squeeze'||meth==='unsqueeze'){const d=ptCleanNum(args.kw.dim!==undefined?args.kw.dim:ptArg(args,0,'dim',0),0);return makeReshapeNode(recvId,meth==='squeeze'?'Squeeze':'Unsqueeze',{dim:d},meth==='squeeze'?'Squeeze':'Unsqueeze')}
      }
    }
    const call=ptParseCall(s);
    if(call){
      const path=call.fn;const seg=path.split('.').pop();const low=seg.toLowerCase();
      const rawArgs=ptSplitTop(call.argsStr).filter(Boolean);
      const tensorArgs=rawArgs.filter(a=>ptFindTopEq(a)<=0);
      // 激活
      const actName=ptActName(path);
      if(actName){
        if(!tensorArgs.length)throw new Error(`激活函数 ${path} 缺少输入`);
        // 兼容 F.relu(x) / torch.relu(x) / nn.ReLU 调用
        const id=evalExpr(tensorArgs[0]);return applyAct(id,actName);
      }
      if(path.startsWith('self.')){
        const prop=path.slice(5);const spec=ctx.modules.get(prop);
        if(!spec)throw new Error(`forward 引用了未在 __init__ 定义的模块：self.${prop}`);
        return invokeModule(spec,tensorArgs);
      }
      if(low==='flatten'&&(path.startsWith('torch')||path.startsWith('F')||path.startsWith('torch.nn.functional'))){
        if(!tensorArgs.length)throw new Error('flatten 缺少输入');const id=evalExpr(tensorArgs[0]);
        const a=ptParseCallArgs(call.argsStr);const sd=ptCleanNum(a.kw.start_dim!==undefined?a.kw.start_dim:ptArg(a,1,'start_dim',1),1);
        return makeReshapeNode(id,'Flatten',{start_dim:sd},'Flatten');
      }
      if(low==='cat'&&(path.startsWith('torch')||path.startsWith('F'))){
        if(!rawArgs.length)throw new Error('torch.cat 缺少输入');
        const a=ptParseCallArgs(call.argsStr);const dim=ptCleanNum(a.kw.dim!==undefined?a.kw.dim:ptArg(a,1,'dim',0),0);
        const ids=evalSeqArg(rawArgs[0]);const n=pNode('op',{params:{op:'concat',dim}}, 'Concat');ids.forEach(id=>pEdge(id,n.id));return n.id;
      }
      if((low==='add'||low==='mul')&&(path.startsWith('torch')||path.startsWith('F')||path.startsWith('operator'))){
        if(tensorArgs.length<2)throw new Error(`torch.${low} 需要两个输入`);
        return newOp(low,[evalExpr(tensorArgs[0]),evalExpr(tensorArgs[1])],low==='add'?'Add':'Mul');
      }
      if((low==='matmul'||low==='bmm')&&(path.startsWith('torch')||path.startsWith('F'))){
        if(tensorArgs.length<2)throw new Error(`torch.${low} 需要两个输入`);
        const n=pNode('matmul',{params:{op:low,transpose_b:false,scale:'1',einsum:''}});pEdge(evalExpr(tensorArgs[0]),n.id,{toPort:0});pEdge(evalExpr(tensorArgs[1]),n.id,{toPort:1});return n.id;
      }
      if(low==='where'&&path.startsWith('torch')){
        if(tensorArgs.length<3)throw new Error('torch.where 需要 cond, a, b 三个输入');
        const n=pNode('branch',{params:{mode:'where'}},'Where');[0,1,2].forEach(i=>pEdge(evalExpr(tensorArgs[i]),n.id,{toPort:i}));return n.id;
      }
      if((low==='max_pool2d'||low==='avg_pool2d'||low==='adaptive_avg_pool2d')&&(path.startsWith('F')||path.startsWith('torch.nn.functional'))){
        const a=ptParseCallArgs(call.argsStr);if(!tensorArgs.length)throw new Error('池化调用缺少输入');const id=evalExpr(tensorArgs[0]);
        let params;
        if(low==='adaptive_avg_pool2d'){const out=ptArg(a,1,'output_size',1);let k=Array.isArray(out)?out.reduce((x,y)=>x*(+y||1),1):ptNumOf(out,1);params={kind:'AdaptiveAvgPool2d',kernel:Math.max(1,k),stride:1,padding:0}}
        else{const k=ptCleanNum(a.kw.kernel_size!==undefined?a.kw.kernel_size:ptArg(a,1,'kernel_size',2),2);const s=ptCleanNum(a.kw.stride!==undefined?a.kw.stride:ptArg(a,2,'stride',k),k);const pad=ptCleanNum(a.kw.padding!==undefined?a.kw.padding:ptArg(a,3,'padding',0),0);params={kind:low==='max_pool2d'?'MaxPool2d':'AvgPool2d',kernel:k,stride:s,padding:pad}}
        const n=pNode('pool',{params},low==='max_pool2d'?'MaxPool':'Pool');pEdge(id,n.id);return n.id;
      }
      if(low==='dropout'&&(path.startsWith('F')||path.startsWith('torch.nn.functional'))){
        const a=ptParseCallArgs(call.argsStr);if(!tensorArgs.length)throw new Error('F.dropout 缺少输入');const id=evalExpr(tensorArgs[0]);
        const p=ptNumOf(a.kw.p!==undefined?a.kw.p:ptArg(a,1,'p',0.5),0.5);const n=pNode('drop',{params:{kind:'Dropout',p}}, 'Dropout');pEdge(id,n.id);return n.id;
      }
      throw new Error(`暂不支持的前向调用：${path}()`);
    }
    // 环境变量
    if(/^[A-Za-z_]\w*$/.test(s)){
      if(ctx.env.has(s))return ctx.env.get(s);
      throw new Error(`forward 中使用了未定义的变量：${s}`);
    }
    throw new Error(`暂不支持的前向表达式：${s.slice(0,60)}`);
  }

  let returned=false;
  fwdStmts.forEach(stmt=>{
    if(returned)throw new Error('forward 在 return 之后仍存在语句');
    if(/^pass$/.test(stmt))return;
    if(/^return\b/.test(stmt)){
      const rest=stmt.replace(/^return\s*/,'').trim();if(!rest)throw new Error('return 缺少返回值');
      if((rest.startsWith('(')||rest.startsWith('['))&&ptSplitTop(rest.slice(1,-1)).length>1)throw new Error('暂不支持多返回值 return tuple；请只返回一个张量');
      const id=evalExpr(rest);
      const outN=pNode('io',{role:'out',label:'Output',desc:'张量出口',shape:'1×1'},'Output');pEdge(id,outN.id);
      returned=true;return;
    }
    const am=stmt.match(/^([A-Za-z_]\w*)\s*(\+|\-|\*)?=\s*([\s\S]+)$/);
    if(am){
      const lhs=am[1],op=am[2],rhs0=am[3];
      let rhs=rhs0;
      if(op==='+')rhs=`${lhs} + (${rhs0})`;
      else if(op==='*')rhs=`${lhs} * (${rhs0})`;
      else if(op==='-')throw new Error('暂不支持 -= 语句，请写成 x = x - ... 或改用 torch.add');
      const id=evalExpr(rhs);ctx.env.set(lhs,id);return;
    }
    evalExpr(stmt);
  });
  if(!returned)throw new Error('forward 中未找到 return 语句，无法确定输出节点');
  // 推断输入节点形状
  const firstEdge=localEdges.find(e=>e.from===ctx.inputNode.id);
  const firstTarget=firstEdge?created.find(n=>n.id===firstEdge.to):null;
  if(firstTarget){
    if(firstTarget.type==='conv')ctx.inputNode.shape=`1×${+firstTarget.params.inC||3}×32×32`;
    else if(firstTarget.type==='fc')ctx.inputNode.shape=`1×${+firstTarget.params.in||1}`;
    else if(firstTarget.type==='rnn')ctx.inputNode.shape=`1×8×${+firstTarget.params.input||128}`;
    else if(firstTarget.type==='embed')ctx.inputNode.shape='1×16';
    else if(firstTarget.type==='up'&&firstTarget.params.kind==='ConvTranspose2d')ctx.inputNode.shape=`1×${+firstTarget.params.inC||1}×16×16`;
  }
  // ---- 提交到画布 ----
  const append=mode==='append'&&nodes.length>0;
  let oldMaxX=0,oldMinY=0,oldMaxY=0;
  if(append){
    oldMaxX=Math.max(...nodes.map(n=>n.x+n.w));oldMinY=Math.min(...nodes.map(n=>n.y));oldMaxY=Math.max(...nodes.map(n=>n.y+n.h));
  }
  // 布局（局部拓扑分层）
  (function layoutLocal(){
    const ids=new Set(created.map(n=>n.id)),indeg={},out={};created.forEach(n=>{indeg[n.id]=0;out[n.id]=[]});
    localEdges.forEach(e=>{if(ids.has(e.from)&&ids.has(e.to)){indeg[e.to]++;out[e.from].push(e.to)}});
    const q=created.filter(n=>indeg[n.id]===0).map(n=>n.id),level={};q.forEach(id=>level[id]=0);
    while(q.length){const id=q.shift();(out[id]||[]).forEach(t=>{level[t]=Math.max(level[t]??0,(level[id]??0)+1);if(--indeg[t]===0)q.push(t)})}
    created.forEach(n=>{if(level[n.id]==null)level[n.id]=0});
    const cols={};created.forEach(n=>{(cols[level[n.id]]=cols[level[n.id]]||[]).push(n)});
    const baseX=append?oldMaxX+150:90;
    const centerY=append?(oldMinY+oldMaxY)/2:300;
    Object.keys(cols).forEach(lv=>{
      const g=cols[lv];let y=0;g.forEach(n=>{n.x=baseX+(+lv)*235;n.y=y;y+=n.h+36});const total=y-36;
      g.forEach(n=>{n.y=Math.round(n.y-total/2+centerY)});
    });
  })();
  if(!append){nodes=[];edges=[];groups=[];annotations=[];fanoutGroups=[];selection.clear();primary=null}
  nodes.push(...created);edges.push(...localEdges);
  // 输出 io 形状与上游一致
  created.filter(isOutputNode).forEach(n=>{const e=localEdges.find(x=>x.to===n.id);if(e){const src=created.find(x=>x.id===e.from);if(src)n.shape=nodeShapeOut(src,e.fromPort||0)}});
  selection=new Set(created.map(n=>n.id));primary=created[0]?.id||null;
  firstPaint=false;recomputeShapes();refresh();frameAll(true);commit('导入 PyTorch 代码');
  status(`PyTorch 逆向解析成功：生成 ${created.length} 个节点、${localEdges.length} 条连接（${append?'追加':'替换'}）`);
  return {nodes:created.length,edges:localEdges.length};
}

const PT_SAMPLE_CNN=`import torch
import torch.nn as nn
import torch.nn.functional as F

class SmallCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv1 = nn.Conv2d(3, 16, kernel_size=3, padding=1)
        self.bn1 = nn.BatchNorm2d(16)
        self.pool = nn.MaxPool2d(2, 2)
        self.fc1 = nn.Linear(16 * 16 * 16, 64)
        self.drop = nn.Dropout(0.3)
        self.fc2 = nn.Linear(64, 10)

    def forward(self, x):
        x = self.pool(F.relu(self.bn1(self.conv1(x))))
        x = x.view(x.size(0), -1)
        x = F.relu(self.fc1(x))
        x = self.drop(x)
        x = self.fc2(x)
        return x
`;
const PT_SAMPLE_MLP=`import torch
import torch.nn as nn
import torch.nn.functional as F

class ResidualMLP(nn.Module):
    def __init__(self):
        super().__init__()
        self.stem = nn.Linear(128, 128)
        self.block = nn.Sequential(
            nn.Linear(128, 256),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(256, 128),
        )
        self.head = nn.Linear(128, 10)

    def forward(self, x):
        h = F.relu(self.stem(x))
        h = h + self.block(h)
        h = F.relu(h)
        return self.head(h)
`;
function openImportPyTorch(){
  $('ptErr').classList.remove('on');$('ptErr').textContent='';
  const ta=$('ptCode');if(ta&&!ta.value.trim())ta.value=PT_SAMPLE_CNN;
  openModal('ptModal');
}
$('ptFileBtn').onclick=()=>$('fileImportTorch').click();
$('fileImportTorch').addEventListener('change',async ev=>{
  const f=ev.target.files&&ev.target.files[0];ev.target.value='';if(!f)return;
  try{const txt=await readTextFile(f);$('ptCode').value=txt;$('ptErr').classList.remove('on');toast(`已读取：${f.name}`)}catch(err){$('ptErr').textContent='读取失败：'+err.message;$('ptErr').classList.add('on')}
});
$('ptSampleCnn').onclick=()=>{$('ptCode').value=PT_SAMPLE_CNN;$('ptErr').classList.remove('on')};
$('ptSampleMlp').onclick=()=>{$('ptCode').value=PT_SAMPLE_MLP;$('ptErr').classList.remove('on')};
$('ptParse').onclick=()=>{
  const err=$('ptErr');err.classList.remove('on');err.textContent='';
  const code=$('ptCode').value;
  if(!code.trim()){err.textContent='请先粘贴或读取 PyTorch 代码';err.classList.add('on');return}
  try{
    const res=importPyTorchText(code,$('ptMode').value);
    closeModal('ptModal');toast(`逆向解析完成：${res.nodes} 个节点、${res.edges} 条连接`);
  }catch(e){
    err.textContent='解析失败：'+e.message;err.classList.add('on');toast('解析失败：'+e.message);
  }
};
