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
function updateProjectName(){$('projName').textContent=projectName||'未命名.ngd'}
function downloadFile(filename,content,mime='application/json'){
  const blob=new Blob([content],{type:mime+';charset=utf-8'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function readTextFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(r.error||new Error('读取失败'));r.readAsText(file,'utf-8')})}
function projectPayload(){
  recomputeShapes();
  let view=null;try{const vb=svg.viewBox.baseVal;view={x:vb.x,y:vb.y,w:vb.width,h:vb.height}}catch(_){}
  return {format:'ngd-project',version:2,app:'NGD',savedAt:new Date().toISOString(),state:Object.assign(coreState(),{view,projectName})};
}
function newProject(){
  nodes=[];edges=[];fnLib=[];actLib={};fanoutGroups=[];groups=[];annotations=[];selection.clear();primary=null;nextId=1;
  projectName='未命名.ngd';updateProjectName();
  fnEditing=null;fnDraft=null;fnInspecting=null;pickMode=null;$('pickBanner').classList.remove('on');svg.classList.remove('picking');
  firstPaint=true;refreshAllUI();setView100();resetHistory();
  status('已新建空白工程');toast('已新建空白工程');
}
function openProjectPicker(){$('fileOpenNgd').click()}
function openProjectText(text,name){
  let obj;try{obj=JSON.parse(text)}catch(e){toast('打开失败：不是合法的 JSON / .ngd 文件');status('打开工程失败：JSON 解析错误');return false}
  const isProj=obj&&(obj.format==='ngd-project'||obj.format==='nwr-nn-project');   // 兼容旧版 .nwr 工程
  const state=isProj?(obj.state||{}):(obj&&obj.nodes?obj:{});
  if(!state||!Array.isArray(state.nodes)){toast('打开失败：不是 NGD 工程文件');return false}
  selection.clear();primary=null;nextId=1;historyLock=true;
  try{normalizeState(state)}finally{historyLock=false}
  projectName=name||obj?.state?.projectName||'未命名.ngd';updateProjectName();
  firstPaint=true;refresh();frameAll(true);resetHistory();
  status(`已打开工程：${projectName}（${nodes.length} 节点 / ${edges.length} 连接）`);toast(`已打开：${projectName}`);
  return true;
}
function saveProject(filename){
  const name=filename||projectName||'未命名.ngd';
  if(!/\.ngd$/i.test(name)&&!/\.json$/i.test(name))name=name+'.ngd';
  projectName=name;updateProjectName();
  const payload=projectPayload();
  downloadFile(projectName,JSON.stringify(payload,null,2),'application/json');
  status(`工程已保存：${projectName}`);toast(`已保存工程文件：${projectName}`);
  return payload;
}
function saveProjectAs(){
  const inp=$('saveName');if(!inp)return;
  inp.value=(projectName||'未命名.ngd').replace(/\.(ngd|json)$/i,'')+'.ngd';
  openModal('saveModal');setTimeout(()=>{inp.focus();inp.select()},30);
}
function saveConfirm(){
  let name=($('saveName').value||'').trim()||'未命名.ngd';
  if(!/\.(ngd|json)$/i.test(name))name+='.ngd';
  closeModal('saveModal');saveProject(name);
}
function exportData(){
  recomputeShapes();
  const data=Object.assign({format:'ngd-scene',version:2},coreState(),{projectName});
  $('exportJson').textContent=JSON.stringify(data,null,2);openModal('exportModal');
}

/* ============ 剪贴板：复制 / 粘贴 / 剪切 ============ */
function copySelection(silent=false){
  const selIds=[...selection];
  const selNodes=selIds.map(findNode).filter(Boolean);
  const selEdges=selIds.map(findEdge).filter(Boolean);
  const nodeSet=new Set(selNodes.map(n=>n.id));
  selEdges.forEach(e=>{nodeSet.add(e.from);nodeSet.add(e.to)});
  if(!nodeSet.size){if(!silent)toast('没有可复制的节点');return false}
  const cn=nodes.filter(n=>nodeSet.has(n.id)).map(deepCopy);
  const ce=edges.filter(e=>{
    if(!nodeSet.has(e.from)||!nodeSet.has(e.to))return false;
    if(selNodes.length)return true;
    return selEdges.some(x=>x.id===e.id);
  }).map(deepCopy);
  const fgs=fanoutGroups.filter(fg=>ce.some(e=>e.fo&&e.fo.group===fg.id)).map(deepCopy);
  clipboard={nodes:cn,edges:ce,fanoutGroups:fgs};pasteCount=0;
  const payload=JSON.stringify({format:'ngd-clip',version:2,nodes:cn,edges:ce,fanoutGroups:fgs});
  try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(payload).catch(()=>{})}catch(_){}
  if(!silent){status(`已复制 ${cn.length} 个节点、${ce.length} 条连接`);toast(`已复制 ${cn.length} 个节点`)}
  return true;
}
function pasteClipboard(data){
  const clip=data&&Array.isArray(data.nodes)?data:clipboard;
  if(!clip||!clip.nodes||!clip.nodes.length){toast('剪贴板为空');return false}
  pasteCount++;
  const off=36*pasteCount;
  const idMap=new Map();
  const newNodes=clip.nodes.map(src=>{
    const c=deepCopy(src);const id=uid('n');idMap.set(src.id,id);c.id=id;
    c.x=(+c.x||0)+off;c.y=(+c.y||0)+off;
    if(!c.note)c.note='';if(!c.tags)c.tags='';if(c.lrW==null)c.lrW=DEFAULT_LR_W;if(c.lrB==null)c.lrB=DEFAULT_LR_B;
    return c;
  });
  const foMap=new Map(),newGroups=[];
  (clip.fanoutGroups||[]).forEach(fg=>{
    const gid=uid('fo');foMap.set(fg.id,gid);const c=deepCopy(fg);c.id=gid;
    if(idMap.has(c.source))c.source=idMap.get(c.source);
    c.targets=(c.targets||[]).map(t=>idMap.get(t)).filter(Boolean);
    newGroups.push(c);
  });
  const newEdges=[];
  (clip.edges||[]).forEach(e=>{
    if(!idMap.has(e.from)||!idMap.has(e.to))return;
    const c=deepCopy(e);c.id=uid('e');c.from=idMap.get(e.from);c.to=idMap.get(e.to);
    if(c.fo&&foMap.has(c.fo.group))c.fo.group=foMap.get(c.fo.group);else if(c.fo)c.fo=null;
    newEdges.push(c);
  });
  nodes.push(...newNodes);edges.push(...newEdges);fanoutGroups.push(...newGroups);
  selection=new Set(newNodes.map(n=>n.id));primary=newNodes[0].id;
  refresh();commit('粘贴');
  status(`已粘贴 ${newNodes.length} 个节点、${newEdges.length} 条连接`);toast(`已粘贴 ${newNodes.length} 个节点`);
  return true;
}
function pasteFromClipboard(){
  if(clipboard&&clipboard.nodes&&clipboard.nodes.length){pasteClipboard(clipboard);return}
  if(navigator.clipboard&&navigator.clipboard.readText){
    navigator.clipboard.readText().then(txt=>{
      try{const obj=JSON.parse(txt);if(obj&&(obj.format==='ngd-clip'||obj.format==='nwr-nn-clip')&&Array.isArray(obj.nodes)){pasteClipboard(obj);return}}catch(_){}
      toast('剪贴板里没有可粘贴的 NGD 节点');
    }).catch(()=>toast('无法读取系统剪贴板，请先在画布中复制节点'));
  }else toast('剪贴板为空');
}
function cutSelection(){
  if(!copySelection(true))return;
  const n=clipboard.nodes.length;
  deleteSelected(true);
  commit('剪切');status(`已剪切 ${n} 个节点`);toast(`已剪切 ${n} 个节点`);
}

/* ============ 在画布中框选拾取节点（批量连接 / 输出分配） ============ */
const PICK_TEXT={
  batchSrc:'在画布上拖拽框选【源节点组】；松手后自动返回对话框',
  batchDst:'在画布上拖拽框选【目标节点组】；松手后自动返回对话框',
  foSource:'在画布上拖拽框选或单击【源节点】；松手后自动返回对话框',
  foTargets:'在画布上拖拽框选【目标节点】（可多选）；松手后自动返回对话框'
};
function startPick(kind,modalId){
  pickMode={kind:kind,modal:modalId};
  if(modalId)closeModal(modalId);
  setTool('select',true);
  $('pickText').textContent=PICK_TEXT[kind]||'在画布上框选节点';
  $('pickBanner').classList.add('on');svg.classList.add('picking');
  status('框选拾取：'+($('pickText').textContent||''));
}
function endPick(reopen){
  const pm=pickMode;pickMode=null;
  $('pickBanner').classList.remove('on');svg.classList.remove('picking');
  if(pm&&pm.modal&&reopen){
    openModal(pm.modal);
    if(pm.modal==='batchModal')updateBatchPreview();
    if(pm.modal==='fanModal')updateFanPreview();
  }
  return pm;
}
function cancelPick(){endPick(true);status('已取消框选，返回对话框')}
function pickResult(hitIds){
  if(!pickMode)return;
  if(!hitIds||!hitIds.length){toast('框选区域内没有节点，请重新框选');status('未命中节点，请重新框选或点击“返回对话框”');return}
  const kind=pickMode.kind;
  if(kind==='foSource'){
    const sel=$('foSource');const id=hitIds[0];
    if(sel){sel.value=id;sel.dispatchEvent(new Event('change'))}
  }else if(kind==='foTargets'){
    const set=new Set(hitIds);$('foTargets').querySelectorAll('input').forEach(i=>{i.checked=set.has(i.value)});updateFanPreview();
  }else if(kind==='batchSrc'||kind==='batchDst'){
    const set=new Set(hitIds);const box=$(kind==='batchSrc'?'batchSrc':'batchDst');
    box.querySelectorAll('input').forEach(i=>{i.checked=set.has(i.value)});updateBatchPreview();
  }
  endPick(true);
  toast(`已框选 ${hitIds.length} 个节点并填入对话框`);
}

/* ============ 权重 / 偏置：规格、导出、导入、编辑器 ============ */
function seedFromString(str){let h=2166136261;for(let i=0;i<String(str).length;i++){h^=String(str).charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function seededRandom(seed){let s=(seed>>>0)||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function shapeSize(shape){return (shape||[]).reduce((a,b)=>a*(+b||1),1)}
function reshapeFlat(flat,shape){
  if(!shape||!shape.length)return flat[0]??0;
  if(shape.length===1)return flat.slice(0,shape[0]);
  const stride=shapeSize(shape.slice(1));const out=[];
  for(let i=0;i<shape[0];i++)out.push(reshapeFlat(flat.slice(i*stride,(i+1)*stride),shape.slice(1)));
  return out;
}
function genTensor(shape,seed,scale=0.08,bias=0){
  const total=shapeSize(shape);if(!total||total>6000)return null;
  const rng=seededRandom(seed);const flat=[];for(let i=0;i<total;i++)flat.push(Math.round(((rng()*2-1)*scale+bias)*10000)/10000);
  return reshapeFlat(flat,shape);
}
function weightSpecForNode(n){
  const p=n.params||{};const spec={summary:'',wShape:null,bShape:null,autoW:null,autoB:null};
  const seed=seedFromString(n.id+n.type+n.label);
  if(n.type==='neuron'){
    const nin=Math.max(1,parseInt(p.nin)||1);
    spec.summary=`Linear(${nin}, 1) · weight[${nin}] / bias[1]`;spec.wShape=[nin];spec.bShape=[1];
    spec.autoW=genTensor([nin],seed,0.05,+p.wt||0);spec.autoB=[+p.bs||0];
  }else if(n.type==='fc'){
    const dims=[parseInt(p.in)||1,...parseHidden(p.hidden),parseInt(p.out)||1];const okDims=dims.every(d=>d>0);
    if(okDims){
      let total=0;for(let i=0;i<dims.length-1;i++)total+=dims[i]*dims[i+1]+dims[i+1];
      spec.summary=dims.map((d,i)=>i?'Linear → '+d:String(d)).join(' → ')+` · weight 为各层矩阵列表，bias 为各层向量列表`;
      spec.wShape=dims.slice(1).map((d,i)=>[dims[i],d]);spec.bShape=dims.slice(1).map(d=>[d]);
      if(total<=6000){
        spec.autoW=[];spec.autoB=[];let layerSeed=seed;
        for(let i=0;i<dims.length-1;i++){
          spec.autoW.push(genTensor([dims[i],dims[i+1]],layerSeed++,1/Math.sqrt(dims[i])));
          spec.autoB.push(genTensor([dims[i+1]],layerSeed++,0.02,0));
        }
      }
    }else spec.summary='全连接维度非法，无法推断形状';
  }else if(n.type==='conv'){
    const outC=parseInt(p.outC)||1,inC=parseInt(p.inC)||1,groups=Math.max(1,parseInt(p.groups)||1),k=Math.max(1,parseInt(p.kernel)||3);
    spec.wShape=[outC,Math.max(1,Math.floor(inC/groups)),k,k];spec.bShape=[outC];
    spec.summary=`Conv2d(${inC}, ${outC}, k=${k}) · weight[${spec.wShape.join('×')}] / bias[${outC}]`;
    spec.autoW=genTensor(spec.wShape,seed,0.08);spec.autoB=genTensor([outC],seed+7,0.02);
  }else if(n.type==='norm'){
    const num=parseInt(p.num)||1;
    spec.wShape=p.affine!==false?[num]:null;spec.bShape=p.affine!==false?[num]:null;
    spec.summary=`${p.kind||'Norm'}(${num}) · weight[${num}] / bias[${num}]`;
    if(p.affine!==false&&num<=6000){spec.autoW=new Array(num).fill(1);spec.autoB=new Array(num).fill(0)}
  }else if(n.type==='embed'){
    const num=parseInt(p.num)||1,dim=parseInt(p.dim)||1;spec.wShape=[num,dim];spec.bShape=null;
    spec.summary=`Embedding(${num}, ${dim}) · weight[${num}×${dim}] / 无 bias`;
    spec.autoW=genTensor([num,dim],seed,0.05);
  }else if(n.type==='up'&&p.kind==='ConvTranspose2d'){
    const inC=parseInt(p.inC)||1,outC=parseInt(p.outC)||1,k=parseInt(p.kernel)||2;
    spec.wShape=[inC,outC,k,k];spec.bShape=[outC];spec.summary=`ConvTranspose2d(${inC}, ${outC}, k=${k}) · weight[${spec.wShape.join('×')}] / bias[${outC}]`;
    spec.autoW=genTensor(spec.wShape,seed,0.06);spec.autoB=genTensor([outC],seed+3,0.02);
  }else if(n.type==='rnn'){
    const h=parseInt(p.hidden)||1,inD=parseInt(p.input)||1,dirs=p.bidir?2:1,layers=parseInt(p.layers)||1;const gates=p.kind==='LSTM'?4:p.kind==='GRU'?3:1;
    spec.summary=`${p.kind}(${inD}, ${h}, layers=${layers}) · weight / bias 为循环门参数（建议由训练框架导出）`;
    spec.wShape=[layers*dirs,gates*h,inD+h];spec.bShape=[layers*dirs,gates*h];
  }else if(n.type==='loop'){
    const h=parseInt(p.hidden)||64,inD=parseInt(p.inputDim)||32;
    spec.summary=p.cellFn?`自定义循环体：引用函数 ${fnDef(p.cellFn)?.name||'?'}，参数位于子网络内部`:`RNNCell(${inD}, ${h}) · weight_ih[${h}×${inD}] / weight_hh[${h}×${h}] / bias 各 ${h}`;
    spec.wShape=p.cellFn?null:[h,inD+h];spec.bShape=p.cellFn?null:[h];
  }else if(n.type==='res'){
    const outC=parseInt(p.outC)||1;spec.summary=`1×1 投影卷积 · weight[${outC}×inC×1×1] / bias[${outC}]`;spec.wShape=[outC,'inC',1,1];spec.bShape=[outC];
  }else if(n.type==='fn'){
    const d=fnDef(n.fnId);spec.summary=`子网络 ${d?.name||'?'} 的全部参数；顶层学习率会作为整组参数的学习率`;spec.wShape=null;spec.bShape=null;
  }else if(n.type==='code'){
    spec.summary='自定义代码节点内部声明的参数（如 nn.Linear）；形状由代码决定';spec.wShape=null;spec.bShape=null;
  }else{spec.summary='无自动规格'}
  return spec;
}
function weightEntryForNode(n){
  const spec=weightSpecForNode(n);
  const hasOwn=n.weights&&typeof n.weights==='object';
  return {nodeId:n.id,label:n.label,type:n.type,shape_in:nodeShapeIn(n,0)||'',shape_out:n.shape||'',lr_w:n.lrW,lr_b:n.lrB,spec:spec.summary,
    w_shape:spec.wShape,b_shape:spec.bShape,
    w:hasOwn&&'w' in n.weights?n.weights.w:spec.autoW,
    b:hasOwn&&'b' in n.weights?n.weights.b:spec.autoB};
}
function buildWeightsPayload(){
  const entries=nodes.filter(isLearnableNode).map(weightEntryForNode);
  return {format:'ngd-weights',version:1,savedAt:new Date().toISOString(),model:'NGDNet',entries};
}
function exportWeightsFile(){
  const payload=buildWeightsPayload();
  if(!payload.entries.length){toast('当前画布没有可导出权重 / 偏置的节点');return null}
  const name=(projectName||'ngd-project').replace(/\.(ngd|json|nwr|nwrw)$/i,'')+'.ngdw';
  downloadFile(name,JSON.stringify(payload,null,2),'application/json');
  status(`已导出权重 / 偏置：${name}（${payload.entries.length} 个条目）`);toast(`已导出权重文件：${name}`);
  return payload;
}
function importWeightsText(text,filename){
  let obj;try{obj=JSON.parse(text)}catch(e){toast('导入权重失败：文件不是合法 JSON');return 0}
  const entries=Array.isArray(obj)?obj:(Array.isArray(obj?.entries)?obj.entries:null);
  if(!entries){toast('导入权重失败：缺少 entries 列表');return 0}
  let count=0;const used=new Set();
  entries.forEach(ent=>{
    if(!ent||typeof ent!=='object')return;
    let n=ent.nodeId?findNode(ent.nodeId):null;
    if(!n&&ent.label){const c=nodes.filter(x=>x.label===ent.label&&!used.has(x.id));if(c.length===1)n=c[0]}
    if(!n)return;
    used.add(n.id);
    if(ent.lr_w!=null&&isFinite(+ent.lr_w)&&+ent.lr_w>=0)n.lrW=+ent.lr_w;
    if(ent.lr_b!=null&&isFinite(+ent.lr_b)&&+ent.lr_b>=0)n.lrB=+ent.lr_b;
    const hasW=Object.prototype.hasOwnProperty.call(ent,'w'),hasB=Object.prototype.hasOwnProperty.call(ent,'b');
    if(hasW||hasB){
      const cur=n.weights&&typeof n.weights==='object'?n.weights:{};
      n.weights={w:hasW?ent.w:cur.w,b:hasB?ent.b:cur.b};
      if(n.weights.w==null&&n.weights.b==null)n.weights=null;
    }
    count++;
  });
  if(count){recomputeShapes();refresh();commit('导入权重/偏置');status(`已从 ${filename||'权重文件'} 导入 ${count} 个节点的权重/偏置与学习率`);toast(`已导入 ${count} 个节点的权重/偏置`)}
  else toast('没有匹配到任何节点（按 nodeId 或 label 匹配）');
  return count;
}
let weightEditTarget=null;
function openWeightEditor(n){
  weightEditTarget=n;const e=weightEntryForNode(n);
  $('wTitle').textContent=`权重与偏置 · ${n.label}`;
  $('wMeta').innerHTML=`<b>${esc(TYPE_NAME[n.type]||n.type)}</b> · ${esc(e.spec)}<br><span style="color:var(--text3)">输入 ${esc(e.shape_in||'-')} → 输出 ${esc(e.shape_out||'-')} · 节点 ${esc(n.id)}</span>`;
  $('wLrW').value=n.lrW;$('wLrB').value=n.lrB;
  $('wJson').value=JSON.stringify(e.w,null,1);$('bJson').value=JSON.stringify(e.b,null,1);
  $('wErr').classList.remove('on');$('wErr').textContent='';
  openModal('weightModal');
}
function applyWeightEditor(reset){
  const n=weightEditTarget;if(!n)return;
  const ew=$('wErr');
  if(reset){
    n.weights=null;const e=weightEntryForNode(n);
    n.lrW=parseFloat($('wLrW').value);n.lrB=parseFloat($('wLrB').value);
    if(!(n.lrW>=0))n.lrW=DEFAULT_LR_W;if(!(n.lrB>=0))n.lrB=DEFAULT_LR_B;
    $('wJson').value=JSON.stringify(weightSpecForNode(n).autoW,null,1);$('bJson').value=JSON.stringify(weightSpecForNode(n).autoB,null,1);
    refresh();commit('恢复自动权重');toast('已清除显式权重，恢复自动生成');ew.classList.remove('on');return;
  }
  let w,b;try{w=JSON.parse($('wJson').value.trim()||'null')}catch(err){ew.textContent='weight JSON 解析失败：'+err.message;ew.classList.add('on');return}
  try{b=JSON.parse($('bJson').value.trim()||'null')}catch(err){ew.textContent='bias JSON 解析失败：'+err.message;ew.classList.add('on');return}
  const lw=parseFloat($('wLrW').value),lb=parseFloat($('wLrB').value);
  if(!(lw>=0)||!isFinite(lw)||!(lb>=0)||!isFinite(lb)){ew.textContent='学习率必须是非负有限数字（0 表示冻结）';ew.classList.add('on');return}
  n.weights=(w==null&&b==null)?null:{w,b};n.lrW=lw;n.lrB=lb;
  refresh();commit('编辑权重/偏置');closeModal('weightModal');toast(`已保存 ${n.label} 的权重 / 偏置与学习率`);status(`已更新 ${n.label} 的权重 / 偏置`);
}
