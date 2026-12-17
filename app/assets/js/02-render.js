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
function addNode(type,x,y,overrides={}){
  const d=DEFAULTS[type]||DEFAULTS.io;
  const role=overrides.role||'in';
  const base={id:uid('n'),type,x,y,w:d.w,h:d.h,label:d.label,desc:d.desc,shape:d.shape,act:d.act||'Linear',note:'',tags:'',lrW:DEFAULT_LR_W,lrB:DEFAULT_LR_B,weights:null,shapeIn:'',shapeOut:''};
  if(type==='io'){
    base.role=role;
    base.label=role==='out'?'Output':'Input';
    base.desc=role==='out'?'张量出口':'张量入口';
    base.shape=role==='out'?'1×10':'1×3×32×32';
  }
  const given=overrides.params?deepCopy(overrides.params):null;
  const n=Object.assign(base,overrides);
  if(type==='io')n.role=role;
  if(given)n.params=given;
  else if(d.params)n.params=deepCopy(d.params);
  else n.params=null;
  syncParams(n);
  nodes.push(n);
  if(!overrides._silent)refresh();
  return n;
}
function addFnInstance(defId,x,y,overrides={}){
  const d=fnDef(defId);if(!d)return null;
  const n=Object.assign({id:uid('n'),type:'fn',fnId:defId,x,y,w:158,h:68,label:d.name,
    desc:'',shape:d.outputs?.[0]?.shape||d.inputs?.[0]?.shape||'1×1',act:'Linear',note:'',tags:'',lrW:DEFAULT_LR_W,lrB:DEFAULT_LR_B,weights:null,shapeIn:'',shapeOut:''},overrides);
  syncParams(n);nodes.push(n);
  if(!overrides._silent)refresh();
  return n;
}
function addEdge(a,b,opts={}){
  if(a===b)return null;
  const na=findNode(a),nb=findNode(b);if(!na||!nb)return null;
  if(isOutputNode(na)||isInputNode(nb))return null;
  const kind=opts.kind||'forward',toPort=+opts.toPort||0,fromPort=+opts.fromPort||0;
  if(edges.some(e=>e.from===a&&e.to===b&&(e.kind||'forward')===kind&&(+e.toPort||0)===toPort&&(+e.fromPort||0)===fromPort))return null;
  const silent=!!opts.silent;
  const e=Object.assign({id:uid('e'),from:a,to:b,kind,color:'#8f8f8f',fo:null,toPort,fromPort},opts);
  delete e.silent;e.toPort=toPort;e.fromPort=fromPort;
  edges.push(e);
  if(!silent)refresh();
  return e;
}

/* ============ 分组 / 注释几何 ============ */
function refitGroup(g){
  const ms=(g.members||[]).map(findNode).filter(Boolean);if(!ms.length)return;
  const minX=Math.min(...ms.map(n=>n.x)),minY=Math.min(...ms.map(n=>n.y)),maxX=Math.max(...ms.map(n=>n.x+n.w)),maxY=Math.max(...ms.map(n=>n.y+n.h));
  g.x=minX-26;g.y=minY-44;g.w=Math.max(150,maxX-minX+52);g.h=Math.max(96,maxY-minY+68);
}
function refitAllGroups(){groups.forEach(refitGroup)}
function wrapAnnText(text,maxW){
  const lines=[];const wOf=ch=>{const c=ch.codePointAt(0);return c>255?12:6.8};
  String(text??'').split('\n').forEach(par=>{
    if(par===''){lines.push('');return}
    let cur='',w=0;
    for(const ch of par){
      const cw=wOf(ch);
      if(w+cw>maxW&&cur){lines.push(cur);cur='';w=0}
      cur+=ch;w+=cw;
    }
    if(cur)lines.push(cur);
  });
  return lines.length?lines:[''];
}
function annAutoHeight(a){const lines=wrapAnnText(a.text,a.w-20);return Math.max(a.h||96,lines.length*16+20)}

/* ============ 渲染 ============ */
function render(){
  recomputeShapes();
  refitAllGroups();
  groupsG.innerHTML='';annG.innerHTML='';nodesG.innerHTML='';edgesG.innerHTML='';
  renderGroups();renderAnnotations();renderEdges();renderNodes();
  firstPaint=false;
  updateViewInfo();updateZoomLabel();
}
function renderGroups(){
  groups.forEach(g=>{
    const gg=elem('g',{class:'group-node'+(isSel(g.id)?' selected':'')+(flashGroupId===g.id?' flash':''),'data-group-id':g.id});
    gg.appendChild(elem('rect',{class:'group-box',x:g.x,y:g.y,width:g.w,height:g.h,rx:3,fill:g.color,stroke:g.color}));
    gg.appendChild(elem('rect',{class:'group-head',x:g.x,y:g.y,width:g.w,height:26,rx:3,fill:g.color,'fill-opacity':.9}));
    const t=elem('text',{class:'group-title',x:g.x+10,y:g.y+17});t.textContent=g.label||'分组';gg.appendChild(t);
    const cnt=(g.members||[]).filter(id=>findNode(id)).length;
    const sub=elem('text',{class:'group-sub',x:g.x+g.w-9,y:g.y+17,'text-anchor':'end'});
    sub.textContent=`${cnt} 节点${g.note?' · ✎':''}`;gg.appendChild(sub);
    const title=elem('title');title.textContent=`${g.label} · ${cnt} 个节点${g.note?'\n备注：'+g.note:''}\n拖动标题栏可整体移动分组`;
    gg.appendChild(title);
    gg.addEventListener('pointerdown',ev=>{
      if(ev.target.classList.contains('group-box'))return;
      if(ev.button!==0&&ev.pointerType==='mouse')return;
      if(pickMode)return;
      ev.stopPropagation();
      pressSelectId(g.id,ev);
      startGroupDrag(ev,g);
    });
    groupsG.appendChild(gg);
  });
}
function renderAnnotations(){
  annotations.forEach(a=>{
    const collapsed=!!a.collapsed;
    const cw=collapsed?Math.min(a.w||220,220):a.w;
    const ch=collapsed?26:(a.h||96);
    const g=elem('g',{class:'ann-node'+(isSel(a.id)?' selected':'')+(flashAnnId===a.id?' flash':''),'data-ann-id':a.id});
    // 与节点之间的连线（从注释框连到目标节点）
    const targets=Array.isArray(a.targets)?a.targets:[];
    targets.forEach(tid=>{
      const t=findNode(tid);if(!t)return;
      const x1=a.x+cw/2,y1=a.y+ch/2,x2=t.x+t.w/2,y2=t.y+t.h/2;
      g.appendChild(elem('path',{class:'ann-link',d:`M ${x1} ${y1} L ${x2} ${y2}`,'marker-end':'url(#arrow-amber)'}));
      g.appendChild(elem('circle',{cx:x2,cy:y2,r:4,class:'ann-link-dot'}));
    });
    g.appendChild(elem('rect',{class:'ann-box',x:a.x,y:a.y,width:cw,height:ch,rx:2}));
    g.appendChild(elem('rect',{class:'ann-cap',x:a.x,y:a.y,width:cw,height:3,fill:a.color}));
    if(collapsed){
      const first=String(a.text||'').split(/\r?\n/)[0]||'注释';
      const tt=elem('text',{class:'ann-title',x:a.x+9,y:a.y+18});
      tt.textContent=first.length>20?first.slice(0,20)+'…':first;
      g.appendChild(tt);
      const t2=elem('title');t2.textContent=`已折叠：${first}\n点击 ▸ 展开`;g.appendChild(t2);
    }else{
      const lines=wrapAnnText(a.text,a.w-20);const maxLines=Math.max(1,Math.floor((a.h-14)/16));
      const txt=elem('text',{class:'ann-text'});
      lines.slice(0,maxLines).forEach((ln,i)=>{const ts=elem('tspan',{x:a.x+10,dy:i===0?0:16});if(i===0)ts.setAttribute('y',a.y+22);ts.textContent=ln||' ';txt.appendChild(ts)});
      g.appendChild(txt);
      // 缩放手柄（右下角内侧，避开四角连线手柄）
      g.appendChild(elem('rect',{class:'ann-handle',x:a.x+cw-26,y:a.y+ch-13,width:12,height:12,rx:1}));
      const t2=elem('title');t2.textContent=`${String(a.text||'').slice(0,120)}\n双击可编辑文字`;g.appendChild(t2);
    }
    // 折叠 / 展开按钮（右上角内侧）
    g.appendChild(elem('rect',{class:'ann-fold',x:a.x+cw-32,y:a.y+6,width:13,height:13,rx:1}));
    const ft=elem('text',{class:'ann-fold-t',x:a.x+cw-25.5,y:a.y+16,'text-anchor':'middle'});
    ft.textContent=collapsed?'▸':'▾';g.appendChild(ft);
    // 四角连线手柄：拖到节点上即可把注释连到它
    const corners=[[a.x-7,a.y-7],[a.x+cw-7,a.y-7],[a.x-7,a.y+ch-7],[a.x+cw-7,a.y+ch-7]];
    corners.forEach((c,i)=>{g.appendChild(elem('rect',{class:'ann-corner',x:c[0],y:c[1],width:14,height:14,rx:2,'data-corner':i}))});
    const ct=elem('title');ct.textContent='四角上的手柄：拖到任意节点即可把注释连到它';g.appendChild(ct);
    g.addEventListener('pointerdown',ev=>{
      ev.stopPropagation();if(pickMode)return;
      if(ev.target.classList.contains('ann-fold')){
        a.collapsed=!a.collapsed;render();commit(collapsed?'展开注释':'折叠注释');
        status(collapsed?'已展开注释文本框':'已折叠注释文本框');
        return;
      }
      if(ev.target.classList.contains('ann-corner')){
        pressSelectId(a.id,ev);startAnnConnect(ev,a,+ev.target.getAttribute('data-corner')||0);return;
      }
      if(ev.target.classList.contains('ann-handle')){pressSelectId(a.id,ev);startAnnResize(ev,a);return}
      pressSelectId(a.id,ev);startAnnDrag(ev,a);
    });
    g.addEventListener('dblclick',ev=>{ev.stopPropagation();setTimeout(()=>{const t=$('aText');if(t){t.focus();t.select()}},30)});
    annG.appendChild(g);
  });
}
function edgePath(a,b,kind='forward',fromPort=0,toPort=0){
  const p1=portOutPos(a,fromPort),p2=portInPos(b,toPort);
  if(kind==='loop'){const midY=Math.min(p1.y,p2.y)-50;return `M ${p1.x} ${p1.y} C ${p1.x+46} ${midY}, ${p2.x-46} ${midY}, ${p2.x} ${p2.y}`}
  if(kind==='skip'){const midY=Math.min(p1.y,p2.y)-62;return `M ${p1.x} ${p1.y} C ${p1.x+62} ${midY}, ${p2.x-62} ${midY}, ${p2.x} ${p2.y}`}
  if(p2.x<p1.x-12){
    const low=Math.max(p1.y,p2.y)+86,midX=(p1.x+p2.x)/2;
    return `M ${p1.x} ${p1.y} C ${p1.x+80} ${p1.y}, ${p1.x+80} ${low}, ${midX} ${low} S ${p2.x-80} ${p2.y}, ${p2.x} ${p2.y}`;
  }
  const dx=Math.max(42,(p2.x-p1.x)/2);
  return `M ${p1.x} ${p1.y} C ${p1.x+dx} ${p1.y}, ${p2.x-dx} ${p2.y}, ${p2.x} ${p2.y}`;
}
function renderEdges(){
  edges.forEach((e,i)=>{
    const a=findNode(e.from),b=findNode(e.to);if(!a||!b)return;
    const chk=edgeCheck(e);
    const d=edgePath(a,b,e.kind,e.fromPort||0,e.toPort||0);
    const col=chk.ok===false?'#e2574c':(e.color||'#8f8f8f');
    const marker=e.kind==='loop'?'url(#arrow-purple)':e.kind==='skip'?'url(#arrow-amber)':chk.ok===false?'url(#arrow-red)':'url(#arrow)';
    const grp=elem('g',{class:'edge-group','data-edge-group':e.id});
    const hit=elem('path',{class:'edge-hit',d});
    const path=elem('path',{class:'edge'+(selection.has(e.id)?' selected':''),d,stroke:col,'data-edge':e.id,'marker-end':marker});
    if(chk.ok===false)path.setAttribute('stroke-dasharray','7 5');
    if(firstPaint&&chk.ok!==false){try{const len=path.getTotalLength();path.style.strokeDasharray=len;path.style.strokeDashoffset=len;path.style.animation=`draw .8s ${i*0.025}s ease forwards`}catch(_){}}
    const selectEdge=ev=>{
      ev.stopPropagation();if(pickMode)return;
      if(ev.button!==0&&ev.pointerType==='mouse')return;
      pressSelectId(e.id,ev);
    };
    hit.addEventListener('pointerdown',selectEdge);
    path.addEventListener('pointerdown',selectEdge);
    grp.appendChild(hit);grp.appendChild(path);
    try{
      const len=path.getTotalLength();const mid=path.getPointAtLength(len/2);
      if(chk.ok===false||chk.ok===null){
        grp.appendChild(elem('circle',{cx:mid.x,cy:mid.y,r:7.5,fill:'#2a2a2a',stroke:col,'stroke-width':1,class:'edge-badge','pointer-events':'none'}));
        const badge=elem('text',{x:mid.x,y:mid.y+3.5,class:'edge-label','font-size':9,fill:chk.ok===false?'#ef8f86':'#b0b0b0','text-anchor':'middle'});
        badge.textContent=chk.ok===false?'✗':'?';grp.appendChild(badge);
      }
      if(e.fo){
        const fl=elem('text',{class:'edge-fo',x:mid.x,y:mid.y-13,'text-anchor':'middle'});
        fl.textContent=e.fo.mode==='split'?`${e.fo.channels}/${e.fo.total}`:`×${e.fo.total} 广播`;
        grp.appendChild(fl);
      }
      // 多输出函数端口标注
      if(a.type==='fn'&&(e.fromPort||0)>0){const def=fnDef(a.fnId);if(def&&(def.outputs||[]).length>1){const p=path.getPointAtLength(Math.min(26,len*0.15));const lbl=elem('text',{class:'edge-port',x:p.x+3,y:p.y-8});lbl.textContent='out'+(e.fromPort||0);grp.appendChild(lbl)}}
    }catch(_){}
    edgesG.appendChild(grp);
  });
}
function renderNodes(){
  nodes.forEach((n,i)=>{
    const cls=['node'];if(n.type==='fn')cls.push('fnnode');if(n.type==='branch')cls.push('branch');if(n.type==='loop')cls.push('loop');if(isSel(n.id))cls.push('selected');if(flashNodeId===n.id)cls.push('flash');
    const g=elem('g',{class:cls.join(' '),transform:`translate(${n.x},${n.y})`,'data-node-id':n.id});
    if(firstPaint)g.style.animation=`nodeIn .35s ${Math.min(i,20)*0.02}s ease both`;
    const c=COLORS[n.type]||'#999';
    g.appendChild(elem('rect',{class:'body',width:n.w,height:n.h}));
    g.appendChild(elem('rect',{class:'cap',width:n.w,height:4,fill:c}));
    const compact=(n.type==='branch'||n.type==='loop');
    if(n.type==='fn'){
      const def=fnDef(n.fnId);const badge=elem('rect',{x:n.w-20,y:8,width:14,height:14,fill:c,rx:2});g.appendChild(badge);
      const ft=elem('text',{x:n.w-13,y:19,class:'tag-txt','text-anchor':'middle'});ft.textContent=def&&fnKind(def)==='graph'?'▣':'ƒ';g.appendChild(ft);
    }
    if(n.note||n.tags){
      const flag=elem('text',{x:n.type==='fn'?n.w-34:n.w-17,y:19,class:'note-flag','text-anchor':'middle'});flag.textContent='✎';g.appendChild(flag);
    }
    if(n.type==='neuron'){
      g.appendChild(elem('circle',{cx:14,cy:n.h/2+4,r:9,class:'neuron-body',stroke:c}));
      const t=elem('text',{x:30,y:24,class:'label'});t.textContent=n.label;g.appendChild(t);
      const s=elem('text',{x:30,y:40,class:'desc'});s.textContent=n.desc;g.appendChild(s);
    }else if(compact){
      const t=elem('text',{x:11,y:19,class:'label'});t.textContent=n.label;g.appendChild(t);
      const s=elem('text',{x:11,y:35,class:'desc'});s.textContent=n.desc;g.appendChild(s);
    }else{
      const t=elem('text',{x:11,y:24,class:'label'});t.textContent=n.label;g.appendChild(t);
      const s=elem('text',{x:11,y:41,class:'desc'});s.textContent=n.desc;g.appendChild(s);
    }
    const tip=elem('title');
    tip.textContent=`${n.label} · ${TYPE_NAME[n.type]||n.type}\n形状: ${n.shape||'-'}${n.tags?'\n标签: '+n.tags:''}${n.note?'\n备注: '+n.note:''}`;g.appendChild(tip);
    inputPorts(n).forEach(p=>{
      g.appendChild(elem('circle',{cx:0,cy:p.y,r:5,class:'port',stroke:c,'data-node':n.id,'data-dir':'in','data-port':p.port}));
      if(p.label){const lbl=elem('text',{x:11,y:p.y+3.4,class:'port-lbl'});lbl.textContent=p.label;g.appendChild(lbl)}
    });
    outputPorts(n).forEach(p=>{
      const pout=elem('circle',{cx:n.w,cy:p.y,r:5,class:'port',stroke:c,'data-node':n.id,'data-dir':'out','data-port':p.port});
      pout.addEventListener('pointerdown',ev=>{ev.stopPropagation();if(pickMode)return;if(ev.button!==0&&ev.pointerType==='mouse')return;startLink(n.id,ev,p.port)});
      g.appendChild(pout);
      if(p.label){const lbl=elem('text',{x:n.w-11,y:p.y+3.4,class:'port-lbl','text-anchor':'end'});lbl.textContent=p.label;g.appendChild(lbl)}
    });
    g.addEventListener('pointerdown',ev=>{
      if(ev.target.classList.contains('port'))return;
      if(ev.button!==0&&ev.pointerType==='mouse')return;
      ev.stopPropagation();
      if(pickMode){pickResult([n.id]);return}
      pressSelect(n,ev);
      if(ev.detail>=2&&n.type==='fn'){openFnInspector(n.fnId,n.id);return}
      startNodeDrag(ev,n);
    });
    nodesG.appendChild(g);
  });
}
function updateViewInfo(){
  const el=$('viewInfo');
  if(el)el.textContent=`${nodes.length} 节点 · ${edges.length} 连接${groups.length?' · '+groups.length+' 分组':''}${annotations.length?' · '+annotations.length+' 注释':''}`;
}
function updateStatus(){
  $('sbSel').textContent='选择: '+selection.size;
  $('sbObj').textContent='对象: '+nodes.length;
  $('sbFn').textContent='函数: '+fnLib.length;
  $('sbTool').textContent='工具: '+(tool==='select'?'选择':tool==='pan'?'平移':'连线');
  updateViewInfo();
}
function updateOutliner(){
  const ol=$('outliner');ol.innerHTML='';
  const types=[...BASIC_TYPES,'neuron','branch','loop','fn'];
  types.forEach(type=>{
    const list=nodes.filter(n=>n.type===type);if(!list.length)return;
    const g=document.createElement('div');g.className='tree-group';g.textContent=`${TYPE_NAME[type]||type} (${list.length})`;ol.appendChild(g);
    list.forEach(n=>{
      const d=document.createElement('div');d.className='tree-item'+(isSel(n.id)?' active':'');
      const meta=type==='io'?(ioRole(n)==='out'?'OUT':'IN'):n.id;
      d.innerHTML=`<span class="glyph" style="background:${COLORS[n.type]}"></span><span class="name">${esc(n.label)}${n.note?' <span style="color:var(--orange2)">✎</span>':''}</span><span class="meta">${esc(meta)}</span>`;
      d.onclick=ev=>clickSelect(n.id,ev);ol.appendChild(d);
    });
  });
  if(groups.length){
    const g0=document.createElement('div');g0.className='tree-group';g0.textContent=`分组 Group (${groups.length})`;ol.appendChild(g0);
    groups.forEach(g=>{
      const d=document.createElement('div');d.className='tree-item'+(isSel(g.id)?' active':'');
      d.innerHTML=`<span class="glyph" style="background:${g.color}"></span><span class="name">${esc(g.label)}</span><span class="meta">${(g.members||[]).length} 节点</span>`;
      d.onclick=ev=>clickSelect(g.id,ev);ol.appendChild(d);
    });
  }
  if(annotations.length){
    const a0=document.createElement('div');a0.className='tree-group';a0.textContent=`注释 Annotation (${annotations.length})`;ol.appendChild(a0);
    annotations.forEach(a=>{
      const d=document.createElement('div');d.className='tree-item'+(isSel(a.id)?' active':'');
      const first=String(a.text||'').split('\n')[0].slice(0,16)||'注释';
      d.innerHTML=`<span class="glyph" style="background:${a.color}"></span><span class="name">${esc(first)}</span><span class="meta">${a.id}</span>`;
      d.onclick=ev=>clickSelect(a.id,ev);ol.appendChild(d);
    });
  }
  $('outCount').textContent=nodes.length;
}
function renderFnList(){
  const box=$('fnList');box.innerHTML='';
  if(!fnLib.length){box.innerHTML='<div class="tree-item" style="color:var(--text3)">（空 · 点击 + 新建）</div>';$('sbFn').textContent='0';return}
  fnLib.forEach(f=>{
    const g=fnKind(f)==='graph';
    const d=document.createElement('div');d.className='tree-item fn-item'+(g?' graph':'');
    const inst=nodes.filter(n=>n.type==='fn'&&n.fnId===f.id).length;
    d.innerHTML=`<span class="glyph" style="background:${f.color}"></span><span class="name">${esc(f.name)}</span><span class="fn-tag">${g?'子网':'图层'}</span><span class="meta">×${inst}</span>`;
    d.title=g?`子网函数 · ${f.nodes.length} 节点 / ${f.inputs.length}入 / ${f.outputs.length}出`:`图层函数 · ${f.inputs.length}入 / ${f.hidden.length}隐藏 / ${f.outputs.length}出`;
    d.onclick=()=>{
      const c=viewCenterCanvas();const n=addFnInstance(f.id,c.x-79,c.y-34);selection=new Set([n.id]);primary=n.id;refreshSelectionUI();commit('创建函数实例');toast(`已创建实例：${f.name}`);
    };
    d.ondblclick=ev=>{ev.stopPropagation();openFnInspector(f.id,null)};
    d.draggable=true;d.ondragstart=ev=>ev.dataTransfer.setData('fnId',f.id);
    box.appendChild(d);
  });
  $('sbFn').textContent=fnLib.length;
}

/* ============ 选择系统 ============ */
function isSel(id){return selection.has(id)}
function pressSelectId(id,ev){
  if(ev&&(ev.ctrlKey||ev.metaKey)){
    if(selection.has(id)){selection.delete(id);if(primary===id)primary=null}
    else{selection.add(id);primary=id}
  }else if(ev&&ev.shiftKey){
    selection.add(id);primary=id;
  }else if(!selection.has(id)){
    selection=new Set([id]);primary=id;
  }else if(primary!==id&&selection.size===1){primary=id}
  refreshSelectionUI();
}
function pressSelect(n,ev){pressSelectId(n.id,ev)}
function clickSelect(id,ev){pressSelectId(id,ev)}
function clearSelection(){selection.clear();primary=null;refreshSelectionUI()}
function refreshSelectionUI(){render();updateOutliner();showAttr();updateStatus();renderSelList();updateAlignUI()}
function refresh(){render();updateOutliner();renderFnList();showAttr();updateStatus();renderSelList();updateAlignUI();updateReportBadge()}
function renderSelList(){
  $('selCount').textContent=selection.size;
  const box=$('selList');
  if(!selection.size){box.innerHTML='Ctrl/Shift 点击可多选；空白处拖拽框选（可在上方过滤节点/边）。';return}
  const ids=[...selection];
  const parts=[];
  ids.forEach(id=>{
    const n=findNode(id);if(n){parts.push(`<div style="padding:2px 0;color:var(--text2)">· ${esc(n.label)} <span style="color:var(--text3)">(${TYPE_NAME[n.type]||n.type})</span></div>`);return}
    const e=findEdge(id);if(e){const a=findNode(e.from),b=findNode(e.to);parts.push(`<div style="padding:2px 0;color:var(--text2)">→ ${esc(a?.label||'?')} → ${esc(b?.label||'?')} <span style="color:var(--text3)">(边)</span></div>`);return}
    const g=findGroup(id);if(g){parts.push(`<div style="padding:2px 0;color:var(--text2)">▣ ${esc(g.label)} <span style="color:var(--text3)">(分组)</span></div>`);return}
    const a=findAnn(id);if(a){parts.push(`<div style="padding:2px 0;color:var(--text2)">✎ ${esc(String(a.text||'').slice(0,18))} <span style="color:var(--text3)">(注释)</span></div>`)}
  });
  const nodeCount=ids.filter(id=>findNode(id)).length;
  const extra=nodeCount>=2?`<button class="btn-edit" id="selBatchConnect" style="margin-top:8px">批量全连接</button><button class="btn-edit" id="selPackage" style="margin-top:4px">打包为神经函数</button><button class="btn-edit" id="selGroup" style="margin-top:4px">创建分组</button>`:(nodeCount===1?`<button class="btn-edit" id="selPackage" style="margin-top:8px">把此节点打包为神经函数</button>`:'');
  box.innerHTML=`<div style="color:var(--orange2);margin-bottom:4px">已选 ${ids.length} 个对象</div>`+parts.join('')+extra;
  if($('selBatchConnect'))$('selBatchConnect').onclick=openBatchConnect;
  if($('selPackage'))$('selPackage').onclick=openPackageDialog;
  if($('selGroup'))$('selGroup').onclick=createGroupFromSelection;
}

/* ============ 属性面板 ============ */
const PARAM_HELP_INDEX={conv:{inC:0,outC:1,kernel:2,stride:3,padding:4,dilation:5,groups:6,bias:7},rnn:{kind:0,input:1,hidden:2,layers:3,bidir:4},res:{mode:0,outC:1},fc:{in:0,hidden:1,out:2},op:{op:0,dim:1},neuron:{nin:0,wt:1,bs:2},
  norm:{kind:0,num:1,groups:2,eps:3,affine:4},pool:{kind:0,kernel:1,stride:2,padding:3},reshape:{op:0,start_dim:1,shape:2,dims:3,dim:4},drop:{kind:0,p:1},
  up:{kind:0,inC:1,outC:2,kernel:3,stride:4,scale:5},embed:{num:0,dim:1,padding_idx:2},matmul:{op:0,transpose_b:1,scale:2,einsum:3},code:{nin:0,init:1,forward:2,shape:3},branch:{mode:0},loop:{steps:0,stepMode:1,hidden:2,cellFn:3,outMode:4}};
function helpOf(type,key){const i=PARAM_HELP_INDEX[type]?.[key];return i!=null?(NODE_DOC[type]?.params?.[i]?.m||''):''}
function fld(n,key,label,type,opts){
  const p=n.params||{},val=p[key]??'';
  if(type==='bool')return `<div class="pf-check"><input type="checkbox" id="pf_${key}" ${val?'checked':''}><label for="pf_${key}" style="color:var(--text2);font-size:10.5px">${label}</label></div><div class="pf-help">${helpOf(n.type,key)}</div>`;
  if(type==='select')return `<div class="pf-field"><label>${label}</label><div class="ctrl"><select class="inp" id="pf_${key}">${opts}</select></div><div class="pf-help">${helpOf(n.type,key)}</div></div>`;
  if(type==='textarea')return `<div class="pf-field"><label>${label}</label><div class="ctrl"><textarea class="inp code-inp" id="pf_${key}" rows="4" spellcheck="false">${esc(val)}</textarea></div><div class="pf-help">${helpOf(n.type,key)}</div></div>`;
  return `<div class="pf-field"><label>${label}</label><div class="ctrl"><input class="inp" id="pf_${key}" type="${type==='number'?'number':'text'}" value="${escAttr(val)}"></div><div class="pf-help">${helpOf(n.type,key)}</div></div>`;
}
function paramFieldsHTML(n){
  if(n.type==='fn'){
    const d=fnDef(n.fnId);const g=d&&fnKind(d)==='graph';
    const refs=d?fnRefsOf(d):[];
    const refNames=refs.map(id=>fnDef(id)?.name||id);
    return `<div class="pf-title">函数实例 · Instance</div><div class="pf-formula">引用：${esc(d?.name||'⚠ 缺失')}<br>类型：${g?'子网函数（画布打包）':'图层函数（表格定义）'}<br>结构：${esc(n.desc)}</div>
      <button class="btn-edit" id="editFn">${g?'▸ 查看子网 / 展开到画布':'▸ 编辑函数结构（影响全部实例）'}</button>
      <div class="pf-help">这个函数内部${refNames.length?`嵌套引用了：<b style="color:var(--fn)">${esc(refNames.join('、'))}</b>（层级化子网络）`:'目前没有嵌套引用'}${refs.length?'；循环引用会被自动拦截':''}。要把它嵌进别的函数：打开函数编辑器 → 点“＋ 引用神经函数”。</div>
      <button class="btn-edit" id="fnNestHint">＋ 在此函数中引用其它神经函数</button>
      <button class="btn-edit" id="fnOpenDef">打开函数定义</button>`;
  }
  if(n.type==='io'){
    return `<div class="pf-title">端口角色 · Role</div>
      <div class="pf-field"><label>节点角色</label><select class="inp" id="pf_role"><option value="in" ${ioRole(n)==='in'?'selected':''}>输入 Input（无左侧连接点）</option><option value="out" ${ioRole(n)==='out'?'selected':''}>输出 Output（无右侧连接点）</option></select><div class="pf-help">${helpOf('io','role')}</div></div>
      <div class="pf-title">张量 · Tensor</div><div class="pf-field"><label>张量形状</label><div class="ctrl"><input class="inp" id="aShape" value="${escAttr(n.shape)}"></div><div class="pf-help">${helpOf('io','shape')}</div></div>`;
  }
  const p=n.params||{};let h='';
  if(n.type==='conv'){
    h=`<div class="pf-title">卷积配置 · Conv2D</div>`+fld(n,'inC','输入通道 C_in','number')+fld(n,'outC','输出通道 C_out','number')+fld(n,'kernel','卷积核 kernel','number')+fld(n,'stride','步长 stride','number')+fld(n,'padding','填充 padding','number')+fld(n,'dilation','膨胀 dilation','number')+fld(n,'groups','分组 groups','number')+fld(n,'bias','偏置 bias','bool')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='fc'){
    h=`<div class="pf-title">全连接配置 · MLP</div>`+fld(n,'in','输入维度 in','number')+`<div class="pf-field"><label>隐藏层 hidden</label><div class="ctrl"><input class="inp" id="pf_hidden" type="text" value="${escAttr(p.hidden)}"></div><div class="pf-help">${helpOf('fc','hidden')}</div></div>`+fld(n,'out','输出维度 out','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='rnn'){
    h=`<div class="pf-title">循环单元配置 · Recurrent</div>`+fld(n,'kind','类型','select',opt(['LSTM','GRU','RNN'],p.kind))+fld(n,'input','输入维度 input','number')+fld(n,'hidden','隐藏维度 hidden','number')+fld(n,'layers','层数 layers','number')+fld(n,'bidir','双向 bidir','bool')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='res'){
    h=`<div class="pf-title">旁路配置 · Residual</div>`+fld(n,'mode','模式','select',opt(['identity','projection'],p.mode))+fld(n,'outC','输出通道','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='op'){
    h=`<div class="pf-title">算子配置 · Operator</div>`+fld(n,'op','算子','select',opt(['add','concat','mul'],p.op))+fld(n,'dim','拼接维 dim','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='neuron'){
    h=`<div class="pf-title">神经元配置 · Neuron</div>`+fld(n,'nin','输入数 nin','number')+fld(n,'wt','权重 w','number')+fld(n,'bs','偏置 b','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='norm'){
    h=`<div class="pf-title">归一化配置 · Normalization</div>`+fld(n,'kind','类型 kind','select',opt(['BatchNorm1d','BatchNorm2d','LayerNorm','GroupNorm','InstanceNorm2d'],p.kind))+fld(n,'num','特征数 num','number')+fld(n,'groups','分组数 groups（GroupNorm）','number')+fld(n,'eps','eps','text')+fld(n,'affine','可学习 affine','bool')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='pool'){
    h=`<div class="pf-title">池化配置 · Pooling</div>`+fld(n,'kind','类型 kind','select',opt(['MaxPool2d','AvgPool2d','AdaptiveAvgPool2d'],p.kind))+fld(n,'kernel','窗口 / 目标尺寸 kernel','number')+fld(n,'stride','步长 stride','number')+fld(n,'padding','padding','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='reshape'){
    h=`<div class="pf-title">张量变形 · Reshape</div>`+fld(n,'op','操作 op','select',opt(['Flatten','Reshape','Permute','Squeeze','Unsqueeze'],p.op))+fld(n,'start_dim','起始维 start_dim','number')+fld(n,'shape','目标形状 shape','text')+fld(n,'dims','维顺序 dims（Permute）','text')+fld(n,'dim','指定维 dim','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='drop'){
    h=`<div class="pf-title">正则化 · Dropout</div>`+fld(n,'kind','类型 kind','select',opt(['Dropout','Dropout2d','AlphaDropout'],p.kind))+fld(n,'p','丢弃率 p','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='up'){
    h=`<div class="pf-title">上采样 · Upsample</div>`+fld(n,'kind','类型 kind','select',opt(['ConvTranspose2d','Upsample','PixelShuffle'],p.kind))+fld(n,'inC','输入通道 inC','number')+fld(n,'outC','输出通道 outC','number')+fld(n,'kernel','卷积核 kernel','number')+fld(n,'stride','步长 stride','number')+fld(n,'scale','放大倍数 scale','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='embed'){
    h=`<div class="pf-title">词嵌入 · Embedding</div>`+fld(n,'num','词表大小 num','number')+fld(n,'dim','嵌入维度 dim','number')+fld(n,'padding_idx','填充索引 padding_idx','number')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='matmul'){
    h=`<div class="pf-title">矩阵乘法 · MatMul</div>`+fld(n,'op','操作 op','select',opt(['matmul','bmm','einsum'],p.op))+fld(n,'transpose_b','转置 B transpose_b','bool')+fld(n,'scale','缩放 scale','text')+fld(n,'einsum','einsum 表达式','text')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='code'){
    h=`<div class="pf-title">自定义代码 · Custom Op</div>`+fld(n,'nin','输入个数 nin','number')+fld(n,'init','模块定义 init（Python）','textarea')+fld(n,'forward','前向代码 forward（Python，最后一行 return）','textarea')+fld(n,'shape','输出形状 shape','text')+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='branch'){
    h=`<div class="pf-title">条件分支 · Branch</div>`+fld(n,'mode','分支模式 mode','select',opt(['where','if_else'],p.mode))+`<div class="pf-formula" id="pfFormula"></div>`;
  }else if(n.type==='loop'){
    const fnOpts=`<option value="">（无 · 使用内置 RNNCell）</option>`+fnLib.map(f=>`<option value="${escAttr(f.id)}" ${p.cellFn===f.id?'selected':''}>${esc(f.name)}（${fnKind(f)==='graph'?'子网':'图层'}）</option>`).join('');
    h=`<div class="pf-title">循环模块 · Time Loop</div>`+fld(n,'steps','循环次数 steps','number')+fld(n,'stepMode','步数模式','select',opt(['fixed','auto'],p.stepMode))+fld(n,'hidden','隐藏维度 hidden','number')+fld(n,'inputDim','输入维度 inputDim（内置 RNNCell）','number')+fld(n,'cellFn','循环体函数 cellFn','select',fnOpts)+fld(n,'outMode','输出模式 outMode','select',opt(['last','sequence'],p.outMode))+`<div class="pf-formula" id="pfFormula"></div>`;
  }
  return h;
}
function updateParamFormula(n){
  const f=$('pfFormula');if(!f)return;const p=n.params||{};
  if(n.type==='fc'){const hs=parseHidden(p.hidden);f.textContent=`${p.in} → ${hs.length?hs.join(' → '):'（无隐藏层，直连）'} → ${p.out}`}
  else if(n.type==='conv'){f.textContent=`输出形状：${n.shape}　尺寸 = ⌊(H+2p−d(k−1)−1)/s⌋+1`}
  else if(n.type==='rnn'){f.textContent=`输出形状：${n.shape}`}
  else if(n.type==='neuron'){f.textContent=`y = f(${p.wt} × Σ(${p.nin} 个输入) + ${p.bs})`}
  else if(n.type==='norm'){f.textContent=`${p.kind}(${p.num||64}${p.kind==='GroupNorm'?', groups='+p.groups:''}) → 同形状`}
  else if(n.type==='pool'){f.textContent=p.kind==='AdaptiveAvgPool2d'?`输出固定 ${p.kernel||1}×${p.kernel||1}（与输入尺寸无关）`:`输出形状：${n.shape}　⌊(H+2p−k)/s⌋+1`}
  else if(n.type==='reshape'){f.textContent=`${p.op} → ${n.shape}`+(p.op==='Permute'?`（维度顺序 ${p.dims}）`:'')}
  else if(n.type==='drop'){f.textContent=`训练时以 p=${p.p??0.5} 随机置零；推理关闭；形状不变`}
  else if(n.type==='up'){f.textContent=`输出形状：${n.shape}`}
  else if(n.type==='embed'){f.textContent=`[B,T] 整数编号 → [B,T,${p.dim||128}]　词表 ${p.num||10000}`}
  else if(n.type==='matmul'){f.textContent=p.op==='einsum'?`einsum("${p.einsum}")`:`A @ ${p.transpose_b?'Bᵀ':'B'}${p.scale!=='1'?' × '+p.scale:''}`}
  else if(n.type==='code'){f.textContent=`输入 x, x1…（${p.nin||1} 个）→ ${String(p.forward||'').trim().split('\n').pop()||'（空）'}`}
  else if(n.type==='branch'){f.textContent=p.mode==='if_else'?'cond 为真走 a，否则走 b → 导出 Python 条件表达式':'torch.where(cond, a, b) → 逐元素条件选择'}
  else if(n.type==='loop'){
    const d=fnDef(p.cellFn);
    const range=p.stepMode==='auto'?'range(x.size(1))':`range(${+p.steps||0})`;
    f.textContent=`h = h0 或 zeros；for _t in ${range}: h = ${p.cellFn&&d?d.name+'(x[:, _t], h)':'RNNCell(x[:, _t], h)'} → ${p.outMode==='sequence'?'torch.stack(outputs, dim=1)':'最后一步 h'}`
  }
  else f.textContent=n.desc;
}
function isLearnableNode(n){
  if(!n)return false;
  if(['conv','fc','rnn','neuron','embed','fn','loop'].includes(n.type))return true;
  if(n.type==='norm')return n.params?.affine!==false;
  if(n.type==='up')return n.params?.kind==='ConvTranspose2d';
  if(n.type==='res')return n.params?.mode==='projection';
  if(n.type==='code')return /nn\.|Parameter\s*\(/.test(String(n.params?.init||''));
  return false;
}
function bindParamFields(n){
  const ef=$('editFn');if(ef)ef.onclick=()=>openFnInspector(n.fnId,n.id);
  const nest=$('fnNestHint');if(nest)nest.onclick=()=>{openFnEditor(n.fnId);setTimeout(()=>{const btn=document.querySelector('[data-add-ref]');if(btn)btn.click()},60)};
  const opd=$('fnOpenDef');if(opd)opd.onclick=()=>openFnInspector(n.fnId,n.id);
  const eR=$('pf_role');
  if(eR)eR.addEventListener('change',()=>{n.role=eR.value;n.desc=n.role==='out'?'张量出口':'张量入口';recomputeShapes();render();showAttr();updateOutliner();commit('切换端口角色')});
  if(!n.params){bind('aShape',v=>{n.shape=v;recomputeShapes();render();commit('修改形状')},"change");return}
  Object.keys(n.params).forEach(key=>{
    const el=$('pf_'+key);if(!el)return;
    const apply=()=>{
      n.params[key]=el.type==='checkbox'?el.checked:(el.type==='number'?(el.value===''?'':parseFloat(el.value)):el.value);
      syncParams(n);recomputeShapes();updateParamFormula(n);render();
    };
    if(el.type==='checkbox'||el.tagName==='SELECT'){
      el.addEventListener('change',()=>{apply();if(key==='cellFn'||key==='mode'||key==='kind'||key==='op'){/* 保持面板结构 */}commit('修改参数：'+key)});
    }else{
      el.addEventListener('input',apply);
      el.addEventListener('change',()=>{apply();commit('修改参数：'+key)});
    }
  });
}
function bind(id,fn,evt='input'){const e=$(id);if(e)e.addEventListener(evt,ev=>fn(ev.target.value))}
function channelFields(n){
  if(n&&n.w!=null)return `<div class="ch-row"><label>对象</label><div style="color:var(--orange2);font-size:10px">${n.id} · ${n.type}</div></div>`+chField('translateX','X',n.x)+chField('translateY','Y',n.y)+chField('width','W',n.w)+chField('height','H',n.h);
  return `<div class="ch-row"><label>对象</label><div style="color:var(--text3);font-size:10px;padding-left:2px">未选中</div></div>`;
}
function chField(id,label,val){return `<div class="ch-row"><label>${label}</label><div class="ch-field"><input id="ch_${id}" type="number" value="${Math.round(val)}"></div></div>`}
function bindChannel(n){['translateX','translateY','width','height'].forEach((id,k)=>{const inp=$('ch_'+id);if(!inp)return;inp.addEventListener('input',()=>{n[['x','y','w','h'][k]]=+inp.value||0;render()});inp.addEventListener('change',()=>commit('修改尺寸/位置'))})}
function setAttrHead(title,type,glyph){$('attrTitle').textContent=title;$('attrType').textContent=type;$('attrGlyph').innerHTML=glyph}
function showAttr(){
  const panel=$('attrPanel'),cb=$('channelBox');
  const ids=[...selection];
  const selNodes=ids.map(findNode).filter(Boolean),selEdges=ids.map(findEdge).filter(Boolean),selGroups=ids.map(findGroup).filter(Boolean),selAnns=ids.map(findAnn).filter(Boolean);
  if(!ids.length){
    setAttrHead('未选中对象','Attribute Editor','');
    panel.innerHTML='<div class="attr-empty">在视口或大纲中选择对象以编辑属性。<br><br>选择工具下：单击选中、Ctrl/Shift 多选、空白处拖拽框选（可同时框选节点与边）；平移工具下拖拽空白可移动画布。</div>';
    cb.innerHTML=channelFields(null);return;
  }
  if(ids.length===1){
    if(selNodes[0])return showNodeAttr(selNodes[0]);
    if(selEdges[0])return showEdgeAttr(selEdges[0]);
    if(selGroups[0])return showGroupAttr(selGroups[0]);
    if(selAnns[0])return showAnnAttr(selAnns[0]);
  }
  showMultiAttr(panel,cb,{ids,selNodes,selEdges,selGroups,selAnns});
}
function showNodeAttr(n){
  const panel=$('attrPanel'),cb=$('channelBox'),c=COLORS[n.type]||'#999',doc=NODE_DOC[n.type]||NODE_DOC.io;
  const isIO=n.type==='io';
  setAttrHead(n.label||TYPE_NAME[n.type]||'节点',isIO?(ioRole(n)==='out'?'输出节点 Output':'输入节点 Input'):(TYPE_NAME[n.type]||n.type),`<rect x="3" y="3" width="14" height="14" fill="${c}" stroke="#1a1a1a"/>`);
  let rows=`<div class="row"><label>名称</label><div class="ctrl"><input class="inp" id="aLabel" value="${escAttr(n.label)}"></div></div>`;
  rows+=paramFieldsHTML(n);
  if(n.type==='io'){
    rows+=`<div class="pf-help">输入 / 输出节点的形状由上面的「张量形状」直接指定（输入节点即为它的输出张量，输出节点即为它接收的张量）。</div>`;
  }else{
    rows+=`<div class="pf-title">自定义形状 · Shape Override</div>
      <div class="pf-grid">
        <div class="pf-field"><label>输入形状</label><input class="inp" id="pf_shapeIn" type="text" placeholder="留空=自动，如 1×64×32×32"></div>
        <div class="pf-field"><label>输出形状</label><input class="inp" id="pf_shapeOut" type="text" placeholder="留空=自动，如 B×T×128"></div>
      </div>
      <div class="pf-help">留空表示按参数自动推算；填写后以你的声明为准，下游节点按此做形状校验与代码生成。可用 ? 或符号维度（B / T / C），用 × 分隔任意多维。</div>
      <button class="btn-edit" id="pf_shapeClear">清除自定义（恢复自动推算）</button>`;
  }
  const actNames=[...Object.keys(PRESET_ACT),...Object.keys(actLib)];
  const curAct=n.act||'Linear';
  rows+=`<div class="pf-title">激活函数 · Activation</div>
    <div class="row"><label>激活函数</label><div class="ctrl"><select class="inp" id="aAct">${opt(actNames,curAct)}${actDef(curAct)?'':`<option value="${escAttr(curAct)}" selected>${esc(curAct)}</option>`}</select></div></div>
    <div class="pf-help">对该节点的输出套用一个函数；预设与“激活库”里的手写函数均可选。</div>
    <button class="btn-act" id="btnHandAct">✎ 手写 / 编辑激活函数</button>`;
  const learn=isLearnableNode(n);
  rows+=`<div class="pf-title">注释与标签 · Metadata</div>
    <div class="pf-field"><label>节点备注 note</label><textarea class="inp" id="pf_note" rows="2" placeholder="设计意图、张量含义、训练注意事项…">${esc(n.note||'')}</textarea><div class="pf-help">备注会写入导出的 PyTorch 代码（模式 A / 文档模式 B；极简模式 C 去除注释）。</div></div>
    <div class="pf-field"><label>标签 tags</label><div class="ctrl"><input class="inp" id="pf_tags" value="${escAttr(n.tags||'')}" placeholder="用逗号分隔，如 backbone, 下采样"></div></div>`;
  rows+=`<div class="pf-title">学习率 · 权重 / 偏置</div>
    <div class="pf-grid"><div class="pf-field"><label>权重 lr_w</label><input class="inp" id="pf_lrW" type="number" step="any" min="0" value="${n.lrW}"></div><div class="pf-field"><label>偏置 lr_b</label><input class="inp" id="pf_lrB" type="number" step="any" min="0" value="${n.lrB}"></div></div>
    <div class="pf-help">w 与 b 分别使用独立学习率，导出为 param_groups()。设为 0 表示冻结该参数（不进入优化器）；已训练好的子网络可设为 0 或极小值，避免被过度修改。${learn?'':' 当前节点没有可训练 w/b，学习率仅作记录。'}</div>
    <button class="btn-edit" id="btnEditWeights" ${learn?'':'disabled style="opacity:.4;cursor:not-allowed"'}>⚖ 编辑 / 查看权重与偏置</button>`;
  rows+=`<button class="btn-del" id="delSel">删除对象及相连边</button>`;
  panel.innerHTML=`<div class="doc-box"><b>${TYPE_NAME[n.type]||n.type}</b>：${doc.d}<br><span style="color:var(--text3)">用途：${doc.use}　·　接口：${doc.io}</span>${doc.note?`<br><span style="color:var(--text3)">注意：${doc.note}</span>`:''}</div>
    <div class="attr-section"><div class="attr-sec-head">变换 · Transform</div><div class="attr-rows">
      <div class="row"><label>位置 X</label><div class="ctrl"><input class="inp num-inp" id="aX" value="${Math.round(n.x)}"><span class="unit">px</span></div></div>
      <div class="row"><label>位置 Y</label><div class="ctrl"><input class="inp num-inp" id="aY" value="${Math.round(n.y)}"><span class="unit">px</span></div></div>
    </div></div>
    <div class="attr-section"><div class="attr-sec-head">节点参数 · Parameters</div><div class="attr-rows">${rows}</div></div>`;
  cb.innerHTML=channelFields(n);
  $('aX').addEventListener('input',ev=>{n.x=+ev.target.value||0;render();bindChannel(n)});
  $('aY').addEventListener('input',ev=>{n.y=+ev.target.value||0;render();bindChannel(n)});
  $('aX').addEventListener('change',()=>commit('移动节点'));
  $('aY').addEventListener('change',()=>commit('移动节点'));
  const aLabel=$('aLabel');aLabel.addEventListener('input',()=>{n.label=aLabel.value;render();updateOutliner();$('attrTitle').textContent=aLabel.value||TYPE_NAME[n.type]});aLabel.addEventListener('change',()=>commit('重命名节点'));
  bindParamFields(n);updateParamFormula(n);
  $('aAct').addEventListener('change',ev=>{n.act=ev.target.value;render();commit('修改激活函数');toast(`激活函数：${n.act}`)});
  $('btnHandAct').onclick=()=>openActEditor(n,()=>{render();showAttr();commit('编辑激活函数')});
  const noteEl=$('pf_note'),tagsEl=$('pf_tags');
  noteEl.addEventListener('input',()=>{n.note=noteEl.value;render()});noteEl.addEventListener('change',()=>commit('修改备注'));
  tagsEl.addEventListener('input',()=>{n.tags=tagsEl.value;render()});tagsEl.addEventListener('change',()=>commit('修改标签'));
  ['lrW','lrB'].forEach(k=>{const el=$('pf_'+k);el.addEventListener('input',()=>{n[k]=el.value===''?0:parseFloat(el.value)});el.addEventListener('change',()=>{n[k]=el.value===''?0:parseFloat(el.value);commit('修改学习率')})});
  $('btnEditWeights').onclick=()=>{if(learn)openWeightEditor(n);else toast('该节点没有可训练的权重 / 偏置')};
  // 自定义输入 / 输出形状
  const sIn=$('pf_shapeIn'),sOut=$('pf_shapeOut');
  if(sIn){
    sIn.value=n.shapeIn||'';
    sIn.addEventListener('input',()=>{n.shapeIn=normShapeText(sIn.value);syncParams(n);recomputeShapes();render()});
    sIn.addEventListener('change',()=>{n.shapeIn=normShapeText(sIn.value);syncParams(n);recomputeShapes();render();commit('自定义输入形状');status(n.shapeIn?`输入形状已声明为：${n.shapeIn}`:'输入形状恢复自动推算')});
  }
  if(sOut){
    sOut.value=n.shapeOut||'';
    sOut.addEventListener('input',()=>{n.shapeOut=normShapeText(sOut.value);syncParams(n);recomputeShapes();render()});
    sOut.addEventListener('change',()=>{n.shapeOut=normShapeText(sOut.value);syncParams(n);recomputeShapes();render();commit('自定义输出形状');status(n.shapeOut?`输出形状已声明为：${n.shapeOut}`:'输出形状恢复自动推算')});
  }
  if($('pf_shapeClear'))$('pf_shapeClear').onclick=()=>{n.shapeIn='';n.shapeOut='';syncParams(n);recomputeShapes();render();commit('清除自定义形状');showAttr();toast('已恢复按参数自动推算形状')};
  $('delSel').onclick=()=>deleteSelected();
  bindChannel(n);
}
function showEdgeAttr(e){
  const panel=$('attrPanel'),cb=$('channelBox');
  const a=findNode(e.from),b=findNode(e.to),chk=edgeCheck(e);
  setAttrHead('连接',`${a?.label||'?'} → ${b?.label||'?'}`,`<path d="M3 10h5M12 10h5" stroke="#8f8f8f"/><circle cx="10" cy="10" r="2" fill="#f5a623"/>`);
  let fo='';if(e.fo){const fg=finderGroup(e.fo.group);fo=`<div class="row"><label>扇出</label><div class="ctrl"><input class="inp" value="${e.fo.mode==='split'?e.fo.channels+'/'+e.fo.total+' 通道':'×'+e.fo.total+' 广播'}" disabled></div></div>`}
  panel.innerHTML=`<div class="attr-section"><div class="attr-sec-head">连接信息</div><div class="attr-rows">
      <div class="row"><label>起点</label><div class="ctrl"><input class="inp" value="${escAttr(a?.label||'')}" disabled></div></div>
      <div class="row"><label>终点</label><div class="ctrl"><input class="inp" value="${escAttr(b?.label||'')}" disabled></div></div>
      <div class="row"><label>类型</label><div class="ctrl"><select class="inp" id="eKind"><option value="forward" ${e.kind==='forward'?'selected':''}>forward</option><option value="skip" ${e.kind==='skip'?'selected':''}>skip 残差</option><option value="loop" ${e.kind==='loop'?'selected':''}>loop 回环</option></select></div></div>
      ${e.kind==='skip'?`<div class="row"><label>颜色</label><div class="ctrl"><input type="color" id="eColor" value="${e.color||'#d8a83c'}" style="width:44px;height:22px;background:#2a2a2a;border:1px solid var(--line2);padding:0"></div></div>`:''}
      ${fo}
      <div class="row"><label>形状校验</label><div class="ctrl"><input class="inp" value="${escAttr(chk.reason)}" disabled style="color:${chk.ok===false?'#ef8f86':chk.ok===null?'#9b9b9b':'#7ed321'}"></div></div>
      <div class="pf-help">边的可点击热区已加宽（18px），可单击选中；也可在空白处拖拽框选边（配合“框选边”过滤）。</div>
      <button class="btn-del" id="delSel">删除此连接</button></div></div>`;
  cb.innerHTML=`<div class="ch-row"><label>对象</label><div style="color:var(--orange2);font-size:10px">${e.id} · edge</div></div>`;
  $('eKind').addEventListener('change',ev=>{e.kind=ev.target.value;if(e.kind==='skip'&&(!e.color||e.color==='#8f8f8f'))e.color='#d8a83c';edgeCheck(e);render();showAttr();commit('修改连接类型')});
  if($('eColor'))$('eColor').addEventListener('input',ev=>{e.color=ev.target.value;render()});
  if($('eColor'))$('eColor').addEventListener('change',()=>commit('修改连接颜色'));
  $('delSel').onclick=()=>deleteSelected();
}
function showGroupAttr(g){
  const panel=$('attrPanel'),cb=$('channelBox');
  const members=(g.members||[]).map(findNode).filter(Boolean);
  setAttrHead(g.label||'分组','分组容器 · Group',`<rect x="2" y="4" width="16" height="12" fill="${g.color}" fill-opacity=".5" stroke="${g.color}"/><path d="M2 8h16" stroke="#1a1a1a"/>`);
  panel.innerHTML=`<div class="doc-box"><b>分组容器</b>：把相关节点收纳进一个可整体移动的框。拖动顶部标题栏移动全部成员；删除分组只移除容器、保留内部节点。可在“打包函数”时把整个分组变成子网络。</div>
    <div class="attr-section"><div class="attr-sec-head">分组属性</div><div class="attr-rows">
      <div class="row"><label>名称</label><div class="ctrl"><input class="inp" id="gLabel" value="${escAttr(g.label)}"></div></div>
      <div class="row"><label>颜色</label><div class="ctrl"><input type="color" id="gColor" value="${g.color}" style="width:44px;height:22px;background:#2a2a2a;border:1px solid var(--line2);padding:0"></div></div>
      <div class="pf-field"><label>分组备注</label><textarea class="inp" id="gNote" rows="2" placeholder="这个模块的职责…（会体现在文档模式导出中）">${esc(g.note||'')}</textarea></div>
      <div class="pf-help">成员（${members.length}）：${members.map(n=>esc(n.label)).join('、')||'（空）'}</div>
      <button class="btn-edit" id="gSelMembers">选中全部成员</button>
      <button class="btn-edit" id="gPackage">把分组打包为神经函数</button>
      <button class="btn-del" id="gUngroup">解散分组（保留内部节点）</button>
    </div></div>`;
  cb.innerHTML=`<div class="ch-row"><label>对象</label><div style="color:var(--orange2);font-size:10px">${g.id} · group</div></div><div class="ch-row"><label>成员</label><div style="font-family:var(--mono);font-size:10px">${members.length} 个节点</div></div>`;
  const gl=$('gLabel');gl.addEventListener('input',()=>{g.label=gl.value;render();updateOutliner();$('attrTitle').textContent=gl.value||'分组'});gl.addEventListener('change',()=>commit('重命名分组'));
  $('gColor').addEventListener('input',ev=>{g.color=ev.target.value;render()});$('gColor').addEventListener('change',()=>commit('修改分组颜色'));
  const gn=$('gNote');gn.addEventListener('input',()=>{g.note=gn.value;render()});gn.addEventListener('change',()=>commit('修改分组备注'));
  $('gSelMembers').onclick=()=>{selection=new Set(members.map(n=>n.id));primary=members[0]?.id||null;refreshSelectionUI()};
  $('gPackage').onclick=()=>{selection=new Set(members.map(n=>n.id));refreshSelectionUI();openPackageDialog()};
  $('gUngroup').onclick=()=>{selection=new Set([g.id]);deleteSelected()};
}
function showAnnAttr(a){
  const panel=$('attrPanel'),cb=$('channelBox');
  const targets=(Array.isArray(a.targets)?a.targets:[]).map(findNode).filter(Boolean);
  const linkRows=targets.length?targets.map(t=>`<div class="pi" style="display:flex;align-items:center;gap:6px;justify-content:space-between">
      <span>🔗 <b>${esc(t.label)}</b> <span style="color:var(--text3)">${t.id}</span></span>
      <button class="mini-btn" data-unlink="${t.id}" title="断开这条连接">×</button></div>`).join('')
    :'<div class="pi" style="color:var(--text3)">（未连接任何节点）</div>';
  setAttrHead('注释文本框','Annotation',`<rect x="2" y="3" width="16" height="14" fill="#3a3628" stroke="${a.color}"/><path d="M5 7h10M5 10h8M5 13h6" stroke="#e8e0c8"/>`);
  panel.innerHTML=`<div class="doc-box"><b>注释文本框</b>：自由放置在画布上的说明文字，不参与计算与形状校验；设计说明会进入文档模式 B 的导出头部。<br><b>连接对象</b>：直接拖动注释框<b>四个角上的手柄</b>到任意节点，即可把注释连到它（可连多个）；<b>整理排布</b>可把选中的注释整齐排列。</div>
    <div class="attr-section"><div class="attr-sec-head">注释内容</div><div class="attr-rows">
      <div class="pf-field"><label>文本</label><textarea class="inp" id="aText" rows="4">${esc(a.text||'')}</textarea></div>
      <div class="row"><label>颜色</label><div class="ctrl"><input type="color" id="aColor" value="${a.color}" style="width:44px;height:22px;background:#2a2a2a;border:1px solid var(--line2);padding:0"></div></div>
      <div class="pf-grid"><div class="pf-field"><label>X</label><input class="inp" id="aAnnX" type="number" value="${Math.round(a.x)}"></div><div class="pf-field"><label>Y</label><input class="inp" id="aAnnY" type="number" value="${Math.round(a.y)}"></div><div class="pf-field"><label>宽 W</label><input class="inp" id="aAnnW" type="number" min="80" value="${Math.round(a.w)}"></div><div class="pf-field"><label>高 H</label><input class="inp" id="aAnnH" type="number" min="40" value="${Math.round(a.h)}"></div></div>
    </div></div>
    <div class="attr-section"><div class="attr-sec-head">连接的节点 · Links</div><div class="attr-rows">
      <div class="pkg-list">${linkRows}</div>
      <div class="pf-help">拖动注释框四角的手柄到节点上即可连线；点 × 可断开。</div>
      ${targets.length?'<button class="btn-edit" id="aGotoTarget">定位到连接的节点</button>':''}
    </div></div>
    <div class="attr-section"><div class="attr-sec-head">折叠与排布</div><div class="attr-rows">
      <div class="pf-check"><input type="checkbox" id="aCollapsed" ${a.collapsed?'checked':''}><label for="aCollapsed" style="color:var(--text2);font-size:10.5px">折叠为一行标题</label></div>
      <button class="btn-edit" id="aToggleFold">${a.collapsed?'展开注释框':'折叠注释框'}</button>
      <button class="btn-edit" id="aTidy">整理排布（选中的注释）</button>
      <button class="btn-del" id="delSel">删除注释</button>
    </div></div>`;
  cb.innerHTML=`<div class="ch-row"><label>对象</label><div style="color:var(--orange2);font-size:10px">${a.id} · annotation</div></div><div class="ch-row"><label>位置</label><div style="font-family:var(--mono);font-size:10px">${Math.round(a.x)}, ${Math.round(a.y)}</div></div><div class="ch-row"><label>连接</label><div style="color:var(--code);font-size:10px">${targets.length} 个节点</div></div>`;
  const t=$('aText');t.addEventListener('input',()=>{a.text=t.value;a.h=annAutoHeight(a);render()});t.addEventListener('change',()=>{a.text=t.value;a.h=annAutoHeight(a);commit('修改注释文本');refreshSelectionUI()});
  $('aColor').addEventListener('input',ev=>{a.color=ev.target.value;render()});$('aColor').addEventListener('change',()=>commit('修改注释颜色'));
  [['aAnnX','x'],['aAnnY','y'],['aAnnW','w'],['aAnnH','h']].forEach(([id,k])=>{const el=$(id);el.addEventListener('input',()=>{a[k]=+el.value||0;a.w=Math.max(80,a.w);a.h=Math.max(40,a.h);render()});el.addEventListener('change',()=>commit('调整注释框'))});
  panel.querySelectorAll('[data-unlink]').forEach(b=>b.onclick=()=>{
    a.targets=(a.targets||[]).filter(id=>id!==b.dataset.unlink);
    render();commit('断开注释连接');showAttr();status('已断开连接');
  });
  const chk=$('aCollapsed');if(chk)chk.addEventListener('change',()=>{a.collapsed=chk.checked;render();commit('折叠/展开注释');showAttr()});
  $('aToggleFold').onclick=()=>{a.collapsed=!a.collapsed;render();commit('折叠/展开注释');showAttr()};
  $('aTidy').onclick=()=>{tidyAnnotations();showAttr()};
  if($('aGotoTarget')&&targets.length)$('aGotoTarget').onclick=()=>{const t0=targets[0];selection=new Set([t0.id]);primary=t0.id;refreshSelectionUI();const vb=svg.viewBox.baseVal;setViewBox(t0.x+t0.w/2-vb.width/2,t0.y+t0.h/2-vb.height/2,vb.width,vb.height);status(`已定位到：${t0.label}`)};
  $('delSel').onclick=()=>deleteSelected();
}
function showMultiAttr(panel,cb,{ids,selNodes,selEdges,selGroups,selAnns}){
  setAttrHead(`已选 ${ids.length} 个对象`,'批量编辑 · Multi-Select',`<rect x="2" y="2" width="7" height="7" fill="#7ed321"/><rect x="11" y="11" width="7" height="7" fill="#7ed321"/>`);
  const actNames=[...Object.keys(PRESET_ACT),...Object.keys(actLib)];
  const counts=[`${selNodes.length} 节点`,selEdges.length?`${selEdges.length} 边`:'',selGroups.length?`${selGroups.length} 分组`:'',selAnns.length?`${selAnns.length} 注释`:''].filter(Boolean).join(' · ');
  let h=`<div class="doc-box">已选择 <b>${ids.length}</b> 个对象（${counts}）。可统一设置激活函数、对齐分布、批量连接或打包为函数。</div>`;
  if(selNodes.length>=2){
    h+=`<div class="attr-section"><div class="attr-sec-head">对齐与分布 · ${selNodes.length} 节点</div><div class="attr-rows">
      <div class="align-grid" style="padding:2px 0 4px;grid-template-columns:1fr 1fr">
        <button class="align-btn" data-align="left">左对齐</button><button class="align-btn" data-align="centerX">水平居中</button><button class="align-btn" data-align="right">右对齐</button>
        <button class="align-btn" data-align="top">顶对齐</button><button class="align-btn" data-align="centerY">垂直居中</button><button class="align-btn" data-align="bottom">底对齐</button>
        <button class="align-btn" data-align="distH" ${selNodes.length<3?'disabled':''}>水平等距</button><button class="align-btn" data-align="distV" ${selNodes.length<3?'disabled':''}>垂直等距</button>
      </div>
      <div class="pf-help">对齐以选区包围盒为基准；等距分布保持两端节点不动，使相邻间距相等（需 ≥3 个节点）。</div>
    </div></div>`;
  }
  if(selNodes.length>=1){
    h+=`<div class="attr-section"><div class="attr-sec-head">批量操作</div><div class="attr-rows">`;
    if(selNodes.length>=2)h+=`<div class="row"><label>统一激活</label><div class="ctrl"><select class="inp" id="mAct">${opt(actNames,'ReLU')}</select></div></div><button class="btn-act" id="mApplyAct">应用到全部 ${selNodes.length} 个节点</button>`;
    if(selNodes.length>=2)h+=`<button class="btn-edit" id="mBatchConnect">批量全连接（两组两两相连）</button>`;
    h+=`<button class="btn-edit" id="mPackage">打包为神经函数（${selNodes.length} 节点）</button>`;
    if(selNodes.length>=2)h+=`<button class="btn-edit" id="mGroup">创建分组容器</button><button class="btn-edit" id="mAutoLayout">整理选中节点排布</button>`;
    h+=`<button class="btn-del" id="mDel">删除全部选中对象</button></div></div>`;
  }else{
    h+=`<div class="attr-section"><div class="attr-sec-head">批量操作</div><div class="attr-rows"><button class="btn-del" id="mDel">删除全部选中对象</button></div></div>`;
  }
  panel.innerHTML=h;
  cb.innerHTML=`<div class="ch-row"><label>对象</label><div style="color:var(--orange2);font-size:10px">${ids.length} selected</div></div>`;
  document.querySelectorAll('#attrPanel [data-align]').forEach(b=>b.onclick=()=>applyAlign(b.dataset.align));
  if($('mApplyAct'))$('mApplyAct').onclick=()=>{const a=$('mAct').value;selNodes.forEach(n=>n.act=a);render();commit('批量设置激活函数');toast(`已将 ${selNodes.length} 个节点设为 ${a}`)};
  if($('mBatchConnect'))$('mBatchConnect').onclick=openBatchConnect;
  if($('mPackage'))$('mPackage').onclick=openPackageDialog;
  if($('mGroup'))$('mGroup').onclick=createGroupFromSelection;
  if($('mAutoLayout'))$('mAutoLayout').onclick=()=>autoLayout({selectedOnly:true});
  if($('mDel'))$('mDel').onclick=()=>deleteSelected();
}
function deleteSelected(silent=false){
  if(!selection.size)return;
  const ids=[...selection];
  const nodeIds=new Set(ids.filter(id=>findNode(id)));
  const edgeIds=new Set(ids.filter(id=>findEdge(id)));
  const groupIds=new Set(ids.filter(id=>findGroup(id)));
  const annIds=new Set(ids.filter(id=>findAnn(id)));
  let n=0,e=0,gc=0,ac=0;
  ids.forEach(id=>{if(nodeIds.has(id))n++;else if(edgeIds.has(id))e++;else if(groupIds.has(id))gc++;else if(annIds.has(id))ac++});
  nodes=nodes.filter(x=>!nodeIds.has(x.id));
  edges=edges.filter(x=>!edgeIds.has(x.id)&&!nodeIds.has(x.from)&&!nodeIds.has(x.to));
  groups=groups.filter(g=>!groupIds.has(g.id));
  groups.forEach(g=>{g.members=g.members.filter(id=>!nodeIds.has(id))});
  groups=groups.filter(g=>g.members.length>0);
  annotations=annotations.filter(a=>!annIds.has(a.id));
  fanoutGroups=fanoutGroups.filter(fg=>edges.some(x=>x.fo&&x.fo.group===fg.id));
  selection.clear();primary=null;
  refresh();
  if(!silent){commit('删除');status(`已删除 ${n} 个节点、${e} 条连接${gc?'、'+gc+' 个分组':''}${ac?'、'+ac+' 条注释':''}`)}
}

/* ============ 对齐与分布 ============ */
function alignableItems(){
  // 可参与对齐的画布对象：节点 + 注释文本框
  const items=[];
  [...selection].forEach(id=>{
    const n=findNode(id);if(n)items.push(n);
    const a=findAnn(id);if(a)items.push(a);
  });
  return items;
}
function updateAlignUI(){
  const items=alignableItems();
  const nNodes=items.filter(i=>i.type).length,nAnns=items.length-nNodes;
  const can=items.length>=2,canDist=items.length>=3;
  document.querySelectorAll('[data-align]').forEach(b=>{
    const dist=b.dataset.align==='distH'||b.dataset.align==='distV';
    b.disabled=dist?!canDist:!can;
  });
  const ac=$('alignCount');if(ac)ac.textContent=items.length?`${nNodes? nNodes+' 节点':''}${nNodes&&nAnns?' + ':''}${nAnns? nAnns+' 注释':''}`:'0 对象';
  const hint=document.querySelector('#alignBlock .align-hint');
  if(hint)hint.textContent=canDist?'可执行对齐与等距分布：以选区包围盒为基准，等距分布保持首尾不动。':can?`已选 ${items.length} 个对象：可对齐；再选 1 个即可启用等距分布。`:'选中 ≥2 个对象（节点或注释）启用对齐；≥3 个启用等距分布。注释也可以整理排布。';
  void items.length;
}
function applyAlign(kind){
  const arr=alignableItems();
  if(arr.length<2){toast('请先选中至少 2 个节点或注释');return}
  if((kind==='distH'||kind==='distV')&&arr.length<3){toast('等距分布需要至少 3 个对象');return}
  const minX=Math.min(...arr.map(n=>n.x)),maxX=Math.max(...arr.map(n=>n.x+n.w));
  const minY=Math.min(...arr.map(n=>n.y)),maxY=Math.max(...arr.map(n=>n.y+n.h));
  const labels={left:'左对齐',centerX:'水平居中',right:'右对齐',top:'顶对齐',centerY:'垂直居中',bottom:'底对齐',distH:'水平等距分布',distV:'垂直等距分布'};
  if(kind==='left')arr.forEach(n=>n.x=minX);
  else if(kind==='centerX'){const cx=(minX+maxX)/2;arr.forEach(n=>n.x=Math.round(cx-n.w/2))}
  else if(kind==='right')arr.forEach(n=>n.x=maxX-n.w);
  else if(kind==='top')arr.forEach(n=>n.y=minY);
  else if(kind==='centerY'){const cy=(minY+maxY)/2;arr.forEach(n=>n.y=Math.round(cy-n.h/2))}
  else if(kind==='bottom')arr.forEach(n=>n.y=maxY-n.h);
  else if(kind==='distH'){
    const s=[...arr].sort((a,b)=>a.x-b.x);const total=s.reduce((a,n)=>a+n.w,0);const gap=(maxX-minX-total)/(s.length-1);
    let cur=minX;s.forEach(n=>{n.x=Math.round(cur);cur+=n.w+gap});
  }else if(kind==='distV'){
    const s=[...arr].sort((a,b)=>a.y-b.y);const total=s.reduce((a,n)=>a+n.h,0);const gap=(maxY-minY-total)/(s.length-1);
    let cur=minY;s.forEach(n=>{n.y=Math.round(cur);cur+=n.h+gap});
  }
  render();refitAllGroups();render();commit(labels[kind]||'对齐分布');
  status(`${labels[kind]||'对齐'}完成（${arr.length} 个对象）`);toast(`${labels[kind]||'对齐'}：${arr.length} 个对象`);
}

// 注释整理排布：按列聚类、列内等距、整体对齐
function tidyAnnotations(){
  const sel=[...selection].map(findAnn).filter(Boolean);
  const list=sel.length?sel:[...annotations];
  if(!list.length){toast('没有可整理的注释');return null}
  const cols=[];
  const sorted=[...list].sort((a,b)=>a.x-b.x||a.y-b.y);
  sorted.forEach(a=>{
    let col=cols.find(c=>Math.abs(c.x-a.x)<=140);
    if(!col){col={x:a.x,items:[]};cols.push(col)}
    col.items.push(a);
  });
  const colGap=60,rowGap=34;
  cols.forEach(col=>{
    col.items.sort((a,b)=>a.y-b.y);
    const maxW=Math.max(...col.items.map(i=>i.w));
    col.items.forEach(i=>{i.x=Math.round(col.x+(maxW-i.w)/2)});
    let y=col.items[0].y;
    col.items.forEach((i,idx)=>{
      if(idx>0)y=col.items[idx-1].y+col.items[idx-1].h+rowGap;
      i.y=Math.round(y);
    });
  });
  // 列之间按最左边界等距
  let x=cols[0].x;
  cols.forEach((col,ci)=>{
    if(ci>0)x=cols[ci-1].x+cols[ci-1].maxW+colGap;
    const shift=x-col.x;
    col.items.forEach(i=>{i.x=Math.round(i.x+shift)});
    col.maxW=Math.max(...col.items.map(i=>i.w));
  });
  render();commit('整理注释排布');
  status(`已整理 ${list.length} 个注释（${cols.length} 列）`);toast(`已整理 ${list.length} 个注释`);
  return list;
}
