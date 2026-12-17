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
/* ============ 菜单 ============ */
function closeMenus(){document.querySelectorAll('.menu-item.open').forEach(m=>m.classList.remove('open'))}
document.querySelectorAll('.menu-item[data-menu]').forEach(mi=>{
  mi.addEventListener('pointerdown',ev=>{
    if(ev.target.closest('.menu-drop'))return;
    const was=mi.classList.contains('open');
    closeMenus();
    if(!was)mi.classList.add('open');
    ev.stopPropagation();
  });
  mi.addEventListener('pointerenter',()=>{
    if(!document.querySelector('.menu-item.open'))return;
    if(mi.classList.contains('open'))return;
    closeMenus();mi.classList.add('open');
  });
});
document.addEventListener('pointerdown',ev=>{if(!ev.target.closest||!ev.target.closest('.menu-item'))closeMenus()},true);

/* ============ 视图：相机（viewBox）操作 ============ */
const VIEW_MIN_W=60, VIEW_MAX_W=80000, BASE_VB_W=1400, BASE_VB_H=820;
// 缩放灵敏度：鼠标滚轮一格 / 触控板捏合(Ctrl+滚轮) / 触屏双指捏合
const WHEEL_ZOOM_SENS=0.0016, TRACKPAD_PINCH_SENS=0.0065, PINCH_GESTURE_SENS=1.7;
let zoomAnim=null;
function setViewBox(x,y,w,h){
  if(!isFinite(x)||!isFinite(y)||!isFinite(w)||!isFinite(h)||w<=0||h<=0)return;
  svg.setAttribute('viewBox',`${x} ${y} ${w} ${h}`);
  updateZoomLabel();
}
function updateZoomLabel(){
  const el=$('zoomPct');if(!el)return;
  const vb=svg.viewBox.baseVal;
  const pct=vb&&vb.width?Math.round(BASE_VB_W/vb.width*100):100;
  el.textContent=pct+'%';
}
function viewCenterCanvas(){
  const vb=svg.viewBox.baseVal;
  return {x:vb.x+vb.width/2,y:vb.y+vb.height/2};
}
function zoomAt(f,cx,cy){
  const vb=svg.viewBox.baseVal;
  if(!(f>0)||!isFinite(f))return;
  let nw=vb.width/f;
  nw=Math.min(VIEW_MAX_W,Math.max(VIEW_MIN_W,nw));
  const k=vb.width/nw; // 实际缩放因子（受上下限约束）
  if(!(k>0)||!isFinite(k))return;
  setViewBox(cx-(cx-vb.x)/k, cy-(cy-vb.y)/k, nw, vb.height/k);
}
function zoomBy(f){
  const c=viewCenterCanvas();
  zoomAt(f,c.x,c.y);
  status(`缩放：${$('zoomPct').textContent}`);
}
function setView100(silent){
  const c=viewCenterCanvas();
  const el=wrap&&wrap.clientWidth?wrap:svg;
  let h=BASE_VB_H;
  if(el.clientWidth>0&&el.clientHeight>0)h=BASE_VB_W*el.clientHeight/el.clientWidth;
  setViewBox(c.x-BASE_VB_W/2, c.y-h/2, BASE_VB_W, h);
  if(!silent)status('视图已重置为 100%');
}
function frameAll(silent=false){
  const objs=[];
  nodes.forEach(n=>objs.push({x:n.x,y:n.y,w:n.w,h:n.h}));
  groups.forEach(g=>objs.push({x:g.x,y:g.y,w:g.w,h:g.h}));
  annotations.forEach(a=>objs.push({x:a.x,y:a.y,w:a.w,h:a.h}));
  if(!objs.length){setViewBox(0,0,BASE_VB_W,BASE_VB_H);if(!silent)status('画布为空');return}
  const minX=Math.min(...objs.map(o=>o.x))-90,minY=Math.min(...objs.map(o=>o.y))-90;
  const maxX=Math.max(...objs.map(o=>o.x+o.w))+90,maxY=Math.max(...objs.map(o=>o.y+o.h))+90;
  const w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY);
  const cw=wrap.clientWidth||svg.clientWidth||BASE_VB_W, ch=wrap.clientHeight||svg.clientHeight||BASE_VB_H;
  const aspect=cw/ch;
  let W=w,H=h;if(w/h>aspect)H=w/aspect;else W=h*aspect;
  setViewBox(minX-(W-w)/2, minY-(H-h)/2, W, H);
  if(!silent)status('视图已框显全部对象');
}

/* ============ 工具与 Shelf ============ */
const ICONS={io:'<circle cx="12" cy="12" r="2.4"/><path d="M3 12h7M14 12h7"/>',conv:'<rect x="3" y="7" width="18" height="10"/><path d="M7 7v10M12 7v10M17 7v10"/>',rnn:'<circle cx="8" cy="12" r="3"/><circle cx="16" cy="12" r="3"/><path d="M11 12h2M16 9c3-3 5 0 3 3"/>',res:'<path d="M3 12h5M14 12h7M8 12c2-7 6-7 8 0"/>',fc:'<circle cx="12" cy="4" r="2"/><circle cx="6" cy="20" r="2"/><circle cx="12" cy="20" r="2"/><circle cx="18" cy="20" r="2"/><path d="M12 6v6M6 18l6-6M12 12l6 6M12 12v6"/>',op:'<circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8"/>',
  norm:'<path d="M3 17l5-6 4 3 4-8 5 5"/>',
  pool:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  reshape:'<path d="M4 8h12v10H4zM8 4h12v10M16 14l4-4M16 4h4v4"/>',
  drop:'<path d="M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12zM9 13l6 4"/>',
  up:'<path d="M12 20V5M7 10l5-5 5 5M4 20h16"/>',
  embed:'<rect x="3" y="4" width="18" height="4"/><rect x="3" y="10" width="18" height="4"/><rect x="3" y="16" width="18" height="4"/>',
  matmul:'<rect x="3" y="4" width="7" height="7"/><rect x="3" y="13" width="7" height="7"/><path d="M13 8h8M17 4v8"/>',
  code:'<path d="M8 6l-5 6 5 6M16 6l5 6-5 6M14 4l-4 16"/>'};
const SHELF_LABEL={io:'I/O',conv:'卷积',rnn:'RNN',res:'残差',fc:'全连接',op:'算子',norm:'归一化',pool:'池化',reshape:'变形',drop:'Dropout',up:'上采样',embed:'嵌入',matmul:'矩阵乘',code:'自定义'};
function buildShelf(){
  const box=$('shelfBasic');if(!box)return;box.innerHTML='';
  BASIC_TYPES.forEach(t=>{
    const b=document.createElement('div');b.className='shelf-btn';b.dataset.add=t;b.style.setProperty('--c',COLORS[t]);b.title=TYPE_NAME[t];
    b.innerHTML=`<svg viewBox="0 0 24 24">${ICONS[t]||''}</svg>${SHELF_LABEL[t]||TYPE_NAME[t]}`;
    box.appendChild(b);
  });
}
const TOOL_NAME={select:'选择',pan:'平移',link:'连线'};
function setTool(t,silent=false){
  tool=['select','pan','link'].includes(t)?t:'select';
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('hot',b.dataset.tool===tool));
  svg.classList.toggle('pan-mode',tool==='pan');
  if($('btnSelectMode'))$('btnSelectMode').classList.toggle('on',tool==='select');
  if($('btnPanMode'))$('btnPanMode').classList.toggle('on',tool==='pan');
  if(!silent){updateStatus();status('工具已切换：'+TOOL_NAME[tool])}
}
function refreshAllUI(){
  refresh();updateProjectName();updateZoomLabel();updateReportBadge();updateHistoryUI();
}

/* ============ 指针手势管理（统一支持鼠标 / 触控 / 双指捏合） ============ */
const ptrs=new Map();
let gesture=null, pinch=null;
function cancelGesture(){
  const g=gesture;gesture=null;
  if(g&&typeof g.cancel==='function'){try{g.cancel()}catch(_){}}
}
function startPinch(){
  const pts=[...ptrs.values()];if(pts.length<2)return;
  const mid={x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2};
  const vb=svg.viewBox.baseVal;
  pinch={
    d:Math.max(1,Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)),
    mid:mid,
    zoom:tool!=='pan'   // 平移工具下双指只平移；选择工具下双指 = 平移 + 捏合缩放
  };
  marquee.style.display='none';
  svg.classList.add('panning');
  status(pinch.zoom?'双指手势：拖动平移画布，捏合缩放':'双指手势：拖动平移画布');
}
function updatePinch(){
  if(!pinch||ptrs.size<2)return;
  const [p1,p2]=[...ptrs.values()];
  const d=Math.max(1,Math.hypot(p1.x-p2.x,p1.y-p2.y));
  const mid={x:(p1.x+p2.x)/2,y:(p1.y+p2.y)/2};
  const r=svg.getBoundingClientRect();if(!(r.width>0&&r.height>0))return;
  const live=svg.viewBox.baseVal;
  const sc=Math.min(r.width/live.width,r.height/live.height)||1;
  const anchor=toCanvas(mid.x,mid.y);        // 中点对应的画布坐标（缩放锚点）
  let nx=live.x,ny=live.y,nw=live.width,nh=live.height;
  if(pinch.zoom){
    const s=Math.pow(d/pinch.d,PINCH_GESTURE_SENS);
    if(Math.abs(s-1)>0.0005){
      let tw=live.width/s;
      tw=Math.min(VIEW_MAX_W,Math.max(VIEW_MIN_W,tw));
      const k=live.width/tw;
      nx=anchor.x-(anchor.x-live.x)*k;
      ny=anchor.y-(anchor.y-live.y)*k;
      nw=tw;nh=live.height/k;
    }
  }
  // 双指中点位移 → 平移
  nx+=-(mid.x-pinch.mid.x)/sc;
  ny+=-(mid.y-pinch.mid.y)/sc;
  setViewBox(nx,ny,nw,nh);
  pinch.d=d;pinch.mid=mid;
}
svg.addEventListener('pointerdown',ev=>{
  ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(ptrs.size===2){
    cancelGesture();
    foOutline=null;
    startPinch();
    return;
  }
  // Alt + 拖拽：在任何位置（节点、边、空白）都能平移画布
  if(ev.altKey&&ev.button===0&&!pinch&&tool!=='link'){
    ev.preventDefault();ev.stopPropagation();
    startPan(ev);
  }
},true);
window.addEventListener('pointermove',ev=>{
  if(ptrs.has(ev.pointerId))ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pinch)updatePinch();
},true);
function releasePtr(ev){
  ptrs.delete(ev.pointerId);
  if(pinch&&ptrs.size<2){
    pinch=null;svg.classList.remove('panning');
  }
}
window.addEventListener('pointerup',releasePtr,true);
window.addEventListener('pointercancel',releasePtr,true);

/* ============ 画布交互：平移 / 框选 / 拖拽 / 连线 ============ */
function startPan(ev){
  if(pinch||ptrs.size>1)return;
  const vb=svg.viewBox.baseVal;
  const st={sx:ev.clientX,sy:ev.clientY,vx:vb.x,vy:vb.y,w:vb.width,h:vb.height};
  const sc=canvasScale()||1;
  svg.classList.add('panning');
  const g={type:'pan',cancel(){cleanup()}};
  function cleanup(){svg.classList.remove('panning');window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    if(e.pointerId!=null&&ptrs.size>1)return;
    setViewBox(st.vx-(e.clientX-st.sx)/sc, st.vy-(e.clientY-st.sy)/sc, st.w, st.h);
  }
  function up(){cleanup()}
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

function pathHitsRect(pathEl,rc){
  try{
    const len=pathEl.getTotalLength();
    if(!(len>0))return false;
    const n=Math.max(4,Math.ceil(len/12));
    for(let i=0;i<=n;i++){
      const p=pathEl.getPointAtLength(len*i/n);
      if(p.x>=rc.x1&&p.x<=rc.x2&&p.y>=rc.y1&&p.y<=rc.y2)return true;
    }
  }catch(_){}
  return false;
}

function startRubber(ev){
  if(pinch||ptrs.size>1)return;
  const start={x:ev.clientX,y:ev.clientY};
  const p0=toCanvas(start.x,start.y);
  const add=!!(ev.shiftKey||ev.ctrlKey||ev.metaKey);
  const rb={started:false,pointerId:ev.pointerId};
  rubber=rb;
  const g={type:'rubber',cancel(){cleanup();marquee.style.display='none';rubber=null}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g)return;
    if(rb.pointerId!=null&&e.pointerId!=null&&e.pointerId!==rb.pointerId)return;
    if(!rb.started){
      // 拖拽阈值：轻点 / 按下不显示框选区域（修复 iPad 点空白闪烁框选）
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<7)return;
      rb.started=true;marquee.style.display='';
    }
    const q=toCanvas(e.clientX,e.clientY);
    const x=Math.min(p0.x,q.x),y=Math.min(p0.y,q.y),w=Math.abs(q.x-p0.x),h=Math.abs(q.y-p0.y);
    marquee.setAttribute('x',x);marquee.setAttribute('y',y);marquee.setAttribute('width',w);marquee.setAttribute('height',h);
  }
  function up(e){
    const wasStarted=rb.started;
    const q=toCanvas(e.clientX,e.clientY);
    cleanup();
    marquee.style.display='none';rubber=null;
    if(e.type==='pointercancel'){return}
    if(!wasStarted){
      // 视为点击空白
      if(pickMode){return}
      if(!add&&tool==='select'){clearSelection();showAttr()}
      return;
    }
    const rc={x1:Math.min(p0.x,q.x),x2:Math.max(p0.x,q.x),y1:Math.min(p0.y,q.y),y2:Math.max(p0.y,q.y)};
    const hitNodes=marqueeFilter.nodes?nodes.filter(n=>n.x<rc.x2&&n.x+n.w>rc.x1&&n.y<rc.y2&&n.y+n.h>rc.y1).map(n=>n.id):[];
    const hitEdges=[];
    if(marqueeFilter.edges){
      edges.forEach(ed=>{
        const a=findNode(ed.from),b=findNode(ed.to);if(!a||!b)return;
        const pe=edgesG.querySelector(`path.edge[data-edge="${ed.id}"]`);
        let hit=false;
        if(pe)hit=pathHitsRect(pe,rc);
        else{
          const p1=portOutPos(a,ed.fromPort||0),p2=portInPos(b,ed.toPort||0);
          hit=(p1.x>=rc.x1&&p1.x<=rc.x2&&p1.y>=rc.y1&&p1.y<=rc.y2)||(p2.x>=rc.x1&&p2.x<=rc.x2&&p2.y>=rc.y1&&p2.y<=rc.y2);
        }
        if(hit)hitEdges.push(ed.id);
      });
    }
    if(pickMode){
      if(hitNodes.length)pickResult(hitNodes);
      else{toast('框选区域内没有节点，请重新框选');status('未命中节点，请继续框选或点击“返回对话框”')}
      return;
    }
    const hits=[...hitNodes,...hitEdges];
    if(add){
      hits.forEach(id=>selection.add(id));
      if(hits.length)primary=hits[hits.length-1];
      refreshSelectionUI();
    }else if(hits.length){
      selection=new Set(hits);primary=hits[0];refreshSelectionUI();
    }else{
      clearSelection();showAttr();
    }
    if(hits.length){
      status(`框选：${hitNodes.length} 个节点、${hitEdges.length} 条边`);
    }
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

svg.addEventListener('pointerdown',ev=>{
  if(ev.target!==svg&&ev.target!==$('gridRect'))return;
  if(pinch||ptrs.size>1)return;
  if(ev.button===1||tool==='pan'||spaceDown||ev.altKey){
    ev.preventDefault();
    startPan(ev);
    return;
  }
  if(tool==='select'&&(ev.button===0||ev.pointerType!=='mouse')){
    ev.preventDefault();
    startRubber(ev);
  }
});

// 滚轮行为：auto（自动识别触控板双指滚动 = 平移，鼠标滚轮一格 = 缩放）/ 缩放 / 平移
let wheelMode='auto';
const WHEEL_MODE_NAME={auto:'自动（触控板平移 / 滚轮缩放）',zoom:'缩放',pan:'平移'};
function updateWheelModeUI(silent){
  const b=document.querySelector('[data-cmd="toggleWheelMode"]');
  if(b&&b.firstChild&&b.firstChild.nodeType===3)b.firstChild.nodeValue=`滚轮行为：${WHEEL_MODE_NAME[wheelMode]||wheelMode}`;
  if(!silent)status(`滚轮行为：${WHEEL_MODE_NAME[wheelMode]||wheelMode}（触控板双指滚动 = 平移画布，Ctrl/⌘ + 滚轮 = 缩放）`);
}
function wheelActionOf(ev){
  if(wheelMode!=='auto')return wheelMode;
  if(ev.ctrlKey||ev.metaKey)return 'zoom';                                   // 触控板捏合 / ⌘+滚轮
  if(ev.deltaX)return 'pan';                                                  // 横向滚动 = 平移
  if(ev.deltaMode!==0)return 'zoom';                                          // 行/页模式 = 传统鼠标滚轮
  const d=Math.abs(ev.deltaY);
  if(d>=100&&Math.abs(d%100)<0.01)return 'zoom';                              // 鼠标滚轮一格（100/120 的整数倍）
  return 'pan';                                                               // 触控板双指滚动 → 平移
}
svg.addEventListener('wheel',ev=>{
  ev.preventDefault();
  const unit=ev.deltaMode===1?18:ev.deltaMode===2?400:1;
  const dx=ev.deltaX*unit,dy=ev.deltaY*unit;
  if(!dx&&!dy)return;
  const act=wheelActionOf(ev);
  if(act==='zoom'){
    const sens=(ev.ctrlKey||ev.metaKey)?TRACKPAD_PINCH_SENS:WHEEL_ZOOM_SENS;
    const f=Math.exp(-Math.max(-120,Math.min(120,dy))*sens);
    const p=toCanvas(ev.clientX,ev.clientY);
    zoomAt(f,p.x,p.y);
  }else{
    const vb=svg.viewBox.baseVal;const sc=canvasScale()||1;
    let mx=dx,my=dy;
    if(ev.shiftKey&&!mx){mx=dy;my=0}
    setViewBox(vb.x+mx/sc, vb.y+my/sc, vb.width, vb.height);
  }
},{passive:false});

function startNodeDrag(ev,n){
  if(pinch||ptrs.size>1)return;
  const p=toCanvas(ev.clientX,ev.clientY);
  const arr=isSel(n.id)?[...selection].map(findNode).filter(Boolean):[n];
  const orig=arr.map(o=>({o,x:o.x,y:o.y}));
  let moved=false;
  const g={type:'drag',cancel(){cleanup()}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    if(!moved){
      if(Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<3)return;
      moved=true;
    }
    const q=toCanvas(e.clientX,e.clientY);
    const dx=q.x-p.x,dy=q.y-p.y;
    // 画布无限大：不做坐标下限限制
    orig.forEach(({o,x,y})=>{o.x=x+dx;o.y=y+dy});
    render();
  }
  function up(){
    cleanup();
    if(moved){refitAllGroups();render();commit('移动节点');status(`移动 ${arr.length} 个节点`)}
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

function pickFreeInputPort(nodeId){
  const n=findNode(nodeId);if(!n)return 0;
  const ps=inputPorts(n);
  for(const p of ps){if(!edges.some(e=>e.to===nodeId&&(e.toPort||0)===p.port))return p.port}
  return ps.length?ps[0].port:0;
}
function startLink(fromId,ev,fromPort=0){
  if(pinch||ptrs.size>1)return;
  const a=findNode(fromId);if(!a)return;
  const start=portOutPos(a,fromPort);
  const preview=elem('path',{class:'link-preview',d:`M ${start.x} ${start.y} L ${start.x} ${start.y}`});
  overlayG.appendChild(preview);
  const g={type:'link',cancel(){cleanup()}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(preview.parentNode)preview.remove();if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    const q=toCanvas(e.clientX,e.clientY);
    const dx=Math.max(30,(q.x-start.x)/2);
    preview.setAttribute('d',`M ${start.x} ${start.y} C ${start.x+dx} ${start.y}, ${q.x-dx} ${q.y}, ${q.x} ${q.y}`);
  }
  function up(e){
    cleanup();
    if(e.type==='pointercancel')return;
    const t=document.elementFromPoint(e.clientX,e.clientY);
    if(!t)return;
    let toId=null,toPort=null;
    const portEl=t.closest?t.closest('.port'):null;
    if(portEl){
      if(portEl.getAttribute('data-dir')!=='in'){toast('请连接到目标节点的输入端口（节点左侧）');return}
      toId=portEl.getAttribute('data-node');
      toPort=+portEl.getAttribute('data-port')||0;
    }else{
      const host=t.closest?t.closest('[data-node-id]'):null;
      if(host){toId=host.getAttribute('data-node-id');toPort=pickFreeInputPort(toId)}
    }
    if(!toId)return;
    if(toId===fromId){toast('不能连接到节点自身');return}
    const b=findNode(toId);if(!b)return;
    if(isOutputNode(a)){toast('输出节点没有输出连接点');return}
    if(isInputNode(b)){toast('输入节点没有输入连接点');return}
    if(b.type==='io'&&ioRole(b)==='in'){toast('输入节点没有输入连接点');return}
    const edge=addEdge(fromId,toId,{toPort:toPort,fromPort:fromPort});
    if(edge){
      commit('连线');
      status(`已连接 ${a.label} → ${b.label}`);
      toast(`已连接：${a.label} → ${b.label}`);
    }else{
      toast('连接已存在或无效');
    }
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

function startGroupDrag(ev,gr){
  if(pinch||ptrs.size>1)return;
  const p=toCanvas(ev.clientX,ev.clientY);
  const ms=(gr.members||[]).map(findNode).filter(Boolean);
  const orig=[{o:gr,x:gr.x,y:gr.y},...ms.map(o=>({o,x:o.x,y:o.y}))];
  let moved=false;
  const g={type:'groupdrag',cancel(){cleanup()}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    if(!moved){if(Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<3)return;moved=true}
    const q=toCanvas(e.clientX,e.clientY);
    const dx=q.x-p.x,dy=q.y-p.y;
    orig.forEach(({o,x,y})=>{o.x=x+dx;o.y=y+dy});
    render();
  }
  function up(){
    cleanup();
    if(moved){refitAllGroups();render();commit('移动分组');status(`移动分组：${gr.label}（${ms.length} 个节点）`)}
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

function startAnnDrag(ev,a){
  if(pinch||ptrs.size>1)return;
  const p=toCanvas(ev.clientX,ev.clientY);
  const ox=a.x,oy=a.y;
  let moved=false;
  const g={type:'anndrag',cancel(){cleanup()}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    if(!moved){if(Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<3)return;moved=true}
    const q=toCanvas(e.clientX,e.clientY);
    a.x=ox+(q.x-p.x);a.y=oy+(q.y-p.y);
    render();
  }
  function up(){
    cleanup();
    if(moved){render();commit('移动注释');status('移动注释文本框')}
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

function startAnnResize(ev,a){
  if(pinch||ptrs.size>1)return;
  const p=toCanvas(ev.clientX,ev.clientY);
  const ow=a.w,oh=a.h;
  let moved=false;
  const g={type:'annresize',cancel(){cleanup()}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    if(!moved){if(Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<2)return;moved=true}
    const q=toCanvas(e.clientX,e.clientY);
    a.w=Math.max(120,Math.round(ow+(q.x-p.x)));
    a.h=Math.max(56,Math.round(oh+(q.y-p.y)));
    render();
  }
  function up(){
    cleanup();
    if(moved){a.h=annAutoHeight(a);render();commit('调整注释尺寸');status('调整注释尺寸')}
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

// 从注释框四角拖出连线 → 连接到节点
function startAnnConnect(ev,a,cornerIndex=0){
  if(pinch||ptrs.size>1)return;
  const collapsed=!!a.collapsed;
  const cw=collapsed?Math.min(a.w||220,220):a.w;
  const ch=collapsed?26:(a.h||96);
  const corners=[[a.x,a.y],[a.x+cw,a.y],[a.x,a.y+ch],[a.x+cw,a.y+ch]];
  const c=corners[cornerIndex]||corners[0];
  const c0=toCanvas(c[0],c[1]);
  const preview=elem('path',{class:'ann-link ann-link-preview',d:`M ${c0.x} ${c0.y} L ${c0.x} ${c0.y}`});
  overlayG.appendChild(preview);
  const g={type:'annconnect',cancel(){cleanup()}};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(preview.parentNode)preview.remove();if(gesture===g)gesture=null}
  function move(e){
    if(gesture!==g||pinch)return;
    const q=toCanvas(e.clientX,e.clientY);
    preview.setAttribute('d',`M ${c0.x} ${c0.y} L ${q.x} ${q.y}`);
  }
  function up(e){
    cleanup();
    if(e.type==='pointercancel')return;
    const t=document.elementFromPoint(e.clientX,e.clientY);
    const host=t&&t.closest?t.closest('[data-node-id]'):null;
    if(!host){status('未连接：把手柄拖到节点上再松手');return}
    const nid=host.getAttribute('data-node-id');
    const node=findNode(nid);if(!node)return;
    a.targets=Array.isArray(a.targets)?a.targets:[];
    if(a.targets.includes(nid)){status('该节点已经连接过了');toast('该节点已连接');return}
    a.targets.push(nid);
    render();commit('连接注释与节点');
    status(`注释已连接到：${node.label}`);toast(`已连接：${node.label}`);
  }
  gesture=g;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);
  window.addEventListener('pointercancel',up);
}

/* ============ 分组 / 注释 / 选中操作 ============ */
function createGroupFromSelection(){
  const ms=[...selection].map(findNode).filter(Boolean);
  if(!ms.length){toast('请先选中要分组的节点');return null}
  const g={id:uid('g'),label:'分组 '+(groups.length+1),color:'#d8a83c',members:ms.map(n=>n.id),note:'',x:0,y:0,w:0,h:0};
  groups.push(g);refitGroup(g);
  selection=new Set([g.id]);primary=g.id;
  refresh();commit('创建分组');
  status(`已创建分组：${g.label}（${ms.length} 个节点）`);toast('已创建分组，拖动标题栏可整体移动');
  return g;
}
function addAnnotation(){
  const c=viewCenterCanvas();
  const a={id:uid('t'),x:Math.round(c.x-140),y:Math.round(c.y-60),w:280,h:96,color:'#e0b040',text:'在此输入设计注释…'};
  a.h=annAutoHeight(a);
  annotations.push(a);
  selection=new Set([a.id]);primary=a.id;
  refresh();commit('添加注释');
  status('已添加注释文本框，可在右侧属性面板编辑文字');toast('已添加注释文本框');
  return a;
}
function selectAll(){
  selection=new Set(nodes.map(n=>n.id));primary=null;
  refreshSelectionUI();
  status(`已全选 ${nodes.length} 个节点`);
}
function toggleGrid(){
  gridVisible=!gridVisible;
  const g=$('gridRect');if(g)g.style.display=gridVisible?'':'none';
  const b=$('btnGrid');if(b)b.classList.toggle('on',gridVisible);
  status(gridVisible?'网格已显示':'网格已隐藏');
}

/* ============ 自动布局（拓扑分层） ============ */
function autoLayout(opts={}){
  const scope=opts&&opts.selectedOnly?nodes.filter(n=>selection.has(n.id)):[...nodes];
  if(!scope.length){toast('画布为空');return}
  const set=new Set(scope.map(n=>n.id));
  const inEdges={};scope.forEach(n=>inEdges[n.id]=[]);
  edges.forEach(e=>{if(e.kind!=='loop'&&set.has(e.from)&&set.has(e.to)&&inEdges[e.to])inEdges[e.to].push(e.from)});
  const level={},visiting=new Set();
  function lv(id){
    if(level[id]!=null)return level[id];
    if(visiting.has(id))return 0;
    visiting.add(id);
    const ps=inEdges[id]||[];
    level[id]=ps.length?Math.max(...ps.map(p=>lv(p)+1)):0;
    visiting.delete(id);return level[id];
  }
  scope.forEach(n=>lv(n.id));
  const byLv={};scope.forEach(n=>{(byLv[level[n.id]]=byLv[level[n.id]]||[]).push(n)});
  const cols=Object.keys(byLv).map(Number).sort((a,b)=>a-b);
  const gapX=230,rowH=112;
  // 以原选区中心为锚点，避免布局后“跳走”
  const cx0=scope.reduce((s,n)=>s+n.x+n.w/2,0)/scope.length;
  const cy0=scope.reduce((s,n)=>s+n.y+n.h/2,0)/scope.length;
  const maxRows=Math.max(...cols.map(c=>byLv[c].length));
  const totalW=(cols.length-1)*gapX;
  cols.forEach((lvIdx,ci)=>{
    const g=byLv[lvIdx].sort((a,b)=>a.y-b.y);
    g.forEach((n,i)=>{
      n.x=Math.round(cx0-totalW/2+ci*gapX-n.w/2);
      n.y=Math.round(cy0-(g.length-1)*rowH/2+i*rowH-n.h/2);
    });
  });
  refitAllGroups();render();commit('自动整理排布');
  if(!opts.selectedOnly)frameAll(true);
  status(`整理完成：${cols.length} 层布局`);toast('节点排布已整理');
}

/* ============ 报告侧栏：自由拖动 + 调整大小 ============ */
function initReportDrawerDrag(){
  const drawer=$('reportDrawer'),rs=$('reportResize'),rc=$('reportResizeCorner'),head=$('reportHead');
  if(!drawer)return;
  let st=null;
  const clampBox=()=>{
    const r=drawer.getBoundingClientRect();
    const maxW=Math.max(260,window.innerWidth-24),maxH=Math.max(160,window.innerHeight-24);
    let w=Math.min(maxW,Math.max(260,r.width)),h=Math.min(maxH,Math.max(140,r.height));
    let l=Math.min(window.innerWidth-w-6,Math.max(6,r.left)),t=Math.min(window.innerHeight-h-6,Math.max(6,r.top));
    drawer.style.width=w+'px';drawer.style.height=h+'px';
    drawer.style.left=l+'px';drawer.style.top=t+'px';
    drawer.style.right='auto';drawer.style.bottom='auto';
  };
  const ensureBoxed=()=>{ if(drawer.dataset.boxed!=='1'){clampBox();drawer.dataset.boxed='1'} };
  const onMove=e=>{
    if(!st)return;
    const r=drawer.getBoundingClientRect();
    if(st.mode==='move'){
      const l=Math.min(window.innerWidth-80,Math.max(6,st.left+(e.clientX-st.sx)));
      const t=Math.min(window.innerHeight-60,Math.max(6,st.top+(e.clientY-st.sy)));
      drawer.style.left=l+'px';drawer.style.top=t+'px';
    }else if(st.mode==='w'){
      const w=Math.min(window.innerWidth-12,Math.max(260,st.w-(e.clientX-st.sx)));
      drawer.style.width=w+'px';
    }else if(st.mode==='wh'){
      const w=Math.min(window.innerWidth-12,Math.max(260,st.w+(e.clientX-st.sx)));
      const h=Math.min(window.innerHeight-12,Math.max(140,st.h+(e.clientY-st.sy)));
      drawer.style.width=w+'px';drawer.style.height=h+'px';
    }
    void r;
  };
  const onUp=()=>{
    st=null;drawer.classList.remove('dragging');
    window.removeEventListener('pointermove',onMove);
    window.removeEventListener('pointerup',onUp);
    window.removeEventListener('pointercancel',onUp);
  };
  const begin=(mode,e)=>{
    e.preventDefault();e.stopPropagation();
    ensureBoxed();
    const r=drawer.getBoundingClientRect();
    st={mode,sx:e.clientX,sy:e.clientY,left:r.left,top:r.top,w:r.width,h:r.height};
    drawer.classList.add('dragging');
    window.addEventListener('pointermove',onMove);window.addEventListener('pointerup',onUp);window.addEventListener('pointercancel',onUp);
  };
  if(rs)rs.addEventListener('pointerdown',e=>begin('w',e));
  if(rc)rc.addEventListener('pointerdown',e=>begin('wh',e));
  if(head)head.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;
    begin('move',e);
  });
  drawer.dataset.boxed='0';
}
initReportDrawerDrag();

/* ============ 菜单 / Shelf / 工具栏命令分发 ============ */
const CMD_ACTIONS={
  newProject:()=>newProject(),
  openProject:openProjectPicker,
  saveProject:()=>saveProject(),
  saveProjectAs:saveProjectAs,
  importPyTorch:openImportPyTorch,
  exportCode:()=>exportCode(),
  exportWeights:exportWeightsFile,
  importWeights:()=>$('fileWeights').click(),
  exportData:exportData,
  undo:undo,redo:redo,
  cut:cutSelection,
  copy:()=>copySelection(),
  paste:pasteFromClipboard,
  delete:()=>deleteSelected(),
  selectAll:selectAll,
  deselect:()=>{clearSelection();showAttr()},
  group:createGroupFromSelection,
  addAnnotation:addAnnotation,
  newLayerFn:()=>openFnEditor(null),
  packageFn:openPackageDialog,
  autoLayout:()=>autoLayout(),
  validate:()=>runValidation(true),
  frameAll:()=>frameAll(),
  zoom100:()=>setView100(),
  zoomIn:()=>zoomBy(1.25),
  zoomOut:()=>zoomBy(1/1.25),
  toggleGrid:toggleGrid,
  toggleReport:()=>{if(reportState.open)closeReportDrawer();else{runValidation(false);openReportDrawer()}},
  openDoc:openDoc,
  shortcuts:openShortcuts,
  batchConnect:openBatchConnect,
  fanout:openFanout,
  actLib:openActLib,
  importSubNet:()=>openImportSubNetPicker(),
  exportSubNet:()=>exportSubNetSelection(),
  toggleWheelMode:()=>{wheelMode=wheelMode==='auto'?'zoom':(wheelMode==='zoom'?'pan':'auto');updateWheelModeUI()}
};
document.querySelectorAll('[data-cmd]').forEach(b=>{
  b.addEventListener('click',ev=>{
    const cmd=b.dataset.cmd;
    closeMenus();
    if(cmd==='packageFn')return; // 由 04-dialogs 中的监听器打开打包对话框
    const fn=CMD_ACTIONS[cmd];
    if(fn){ev.preventDefault();fn()}
  });
});

/* 工具按钮 */
document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
if($('btnNewFn'))$('btnNewFn').onclick=()=>openFnEditor(null);
if($('btnSelectMode'))$('btnSelectMode').onclick=()=>setTool('select');
if($('btnPanMode'))$('btnPanMode').onclick=()=>setTool('pan');
if($('btnUndo'))$('btnUndo').onclick=()=>undo();
if($('btnRedo'))$('btnRedo').onclick=()=>redo();
if($('btnFrameAll'))$('btnFrameAll').onclick=()=>frameAll();
if($('btnZoom100'))$('btnZoom100').onclick=()=>setView100();
if($('btnGrid'))$('btnGrid').onclick=toggleGrid;
if($('btnValidate'))$('btnValidate').onclick=()=>runValidation(true);
if($('btnDoc'))$('btnDoc').onclick=openDoc;
if($('btnExport'))$('btnExport').onclick=exportData;
if($('btnActLib'))$('btnActLib').onclick=openActLib;
if($('btnBatchConnect'))$('btnBatchConnect').onclick=openBatchConnect;
if($('btnFanout'))$('btnFanout').onclick=openFanout;
if($('btnAutoLayout'))$('btnAutoLayout').onclick=()=>autoLayout();

/* 缩放控件 */
if($('zoomIn'))$('zoomIn').onclick=()=>zoomBy(1.25);
if($('zoomOut'))$('zoomOut').onclick=()=>zoomBy(1/1.25);
if($('zoomPct'))$('zoomPct').onclick=()=>setView100();
if($('zoomFit'))$('zoomFit').onclick=()=>frameAll();

/* 框选过滤复选框 */
function syncMarqueeChecks(){
  if($('chkMarqueeNodes'))$('chkMarqueeNodes').checked=marqueeFilter.nodes;
  if($('chkMarqueeEdges'))$('chkMarqueeEdges').checked=marqueeFilter.edges;
}
if($('chkMarqueeNodes'))$('chkMarqueeNodes').addEventListener('change',ev=>{marqueeFilter.nodes=ev.target.checked;status(`框选过滤：节点 ${marqueeFilter.nodes?'✓':'✗'} / 边 ${marqueeFilter.edges?'✓':'✗'}`)});
if($('chkMarqueeEdges'))$('chkMarqueeEdges').addEventListener('change',ev=>{marqueeFilter.edges=ev.target.checked;status(`框选过滤：节点 ${marqueeFilter.nodes?'✓':'✗'} / 边 ${marqueeFilter.edges?'✓':'✗'}`)});

/* 对齐按钮 */
document.querySelectorAll('[data-align]').forEach(b=>b.addEventListener('click',()=>applyAlign(b.dataset.align)));

/* 对话框按钮 */
if($('pickDone'))$('pickDone').onclick=cancelPick;
if($('saveConfirm'))$('saveConfirm').onclick=saveConfirm;
if($('exportCopy'))$('exportCopy').onclick=()=>{const t=$('exportJson').textContent||'';try{navigator.clipboard&&navigator.clipboard.writeText(t).catch(()=>{})}catch(_){};toast('已复制到剪贴板')};
if($('wApply'))$('wApply').onclick=()=>applyWeightEditor(false);
if($('wReset'))$('wReset').onclick=()=>applyWeightEditor(true);

/* 文件输入 */
if($('fileOpenNgd'))$('fileOpenNgd').addEventListener('change',async ev=>{
  const f=ev.target.files&&ev.target.files[0];ev.target.value='';if(!f)return;
  try{const txt=await readTextFile(f);openProjectText(txt,f.name)}catch(err){toast('打开失败：'+err.message);status('打开工程失败')}
});
if($('fileImportFn'))$('fileImportFn').addEventListener('change',async ev=>{
  const f=ev.target.files&&ev.target.files[0];ev.target.value='';if(!f)return;
  try{const txt=await readTextFile(f);importSubNetText(txt,f.name)}catch(err){toast('导入子网络失败：'+err.message);status('子网络导入失败')}
});
if($('fileWeights'))$('fileWeights').addEventListener('change',async ev=>{
  const f=ev.target.files&&ev.target.files[0];ev.target.value='';if(!f)return;
  try{const txt=await readTextFile(f);importWeightsText(txt,f.name)}catch(err){toast('权重导入失败：'+err.message)}
});

/* Shelf 添加节点（点击） */
document.addEventListener('click',ev=>{
  const add=ev.target.closest&&ev.target.closest('[data-add]');
  if(!add)return;
  const t=add.dataset.add;if(!DEFAULTS[t])return;
  const c=viewCenterCanvas();
  const d=DEFAULTS[t];
  const jitter=(nodes.length%5)*18;
  const n=addNode(t,Math.round(c.x-d.w/2+jitter),Math.round(c.y-d.h/2+jitter));
  selection=new Set([n.id]);primary=n.id;
  refreshSelectionUI();commit('创建节点');
  status(`已创建 ${TYPE_NAME[t]||t}`);toast(`已创建：${TYPE_NAME[t]||t}`);
});

/* 函数库拖放到画布 */
wrap.addEventListener('dragover',ev=>ev.preventDefault());
wrap.addEventListener('drop',ev=>{
  ev.preventDefault();
  const fnId=ev.dataTransfer&&ev.dataTransfer.getData('fnId');
  if(!fnId)return;
  const p=toCanvas(ev.clientX,ev.clientY);
  const n=addFnInstance(fnId,p.x-79,p.y-34);
  if(n){selection=new Set([n.id]);primary=n.id;refreshSelectionUI();commit('创建函数实例');toast('已创建函数实例')}
});

/* 移动端面板 tabs */
document.querySelectorAll('.mobile-tabs button').forEach(b=>{
  b.addEventListener('click',()=>{
    const p=b.dataset.panel;
    const left=b.classList.contains('on')&&p==='left';
    const right=b.classList.contains('on')&&p==='right';
    document.body.classList.remove('show-left','show-right');
    document.querySelectorAll('.mobile-tabs button').forEach(x=>x.classList.toggle('on',x===b));
    if(p==='left'&&!left)document.body.classList.add('show-left');
    if(p==='right'&&!right)document.body.classList.add('show-right');
    if((p==='left'&&left)||(p==='right'&&right))document.querySelectorAll('.mobile-tabs button')[1].classList.add('on');
  });
});

/* ============ 键盘快捷键 ============ */
function isTypingTarget(){
  const a=document.activeElement;
  if(!a)return false;
  const tag=a.tagName;
  return tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA'||a.isContentEditable;
}
let modHeld=false;
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'){
    if(pickMode){cancelPick();ev.preventDefault();return}
    if(document.querySelector('.modal-mask.open')){closeAllModals();ev.preventDefault();return}
    closeMenus();
    if(reportState.open){closeReportDrawer();ev.preventDefault();return}
    cancelGesture();
    clearSelection();showAttr();ev.preventDefault();return;
  }
  if(isTypingTarget())return;
  if(document.querySelector('.modal-mask.open'))return;
  const mod=ev.ctrlKey||ev.metaKey;
  const k=(ev.key||'').toLowerCase();
  if(ev.code==='Space'){
    spaceDown=true;if(tool!=='pan')svg.classList.add('pan-mode');
    ev.preventDefault();return;
  }
  if(mod){
    if(k==='z'){ev.preventDefault();if(ev.shiftKey)redo();else undo();return}
    if(k==='y'){ev.preventDefault();redo();return}
    if(k==='c'){ev.preventDefault();copySelection();return}
    if(k==='v'){ev.preventDefault();pasteFromClipboard();return}
    if(k==='x'){ev.preventDefault();cutSelection();return}
    if(k==='a'){ev.preventDefault();selectAll();return}
    if(k==='s'){ev.preventDefault();saveProjectAs();return}
    if(k==='o'){ev.preventDefault();openProjectPicker();return}
    if(k==='n'){ev.preventDefault();newProject();return}
    if(k==='e'){ev.preventDefault();exportCode();return}
    if(k==='0'){ev.preventDefault();setView100();return}
    if(k==='='||k==='+'){ev.preventDefault();zoomBy(1.25);return}
    if(k==='-'||k==='_'){ev.preventDefault();zoomBy(1/1.25);return}
    return;
  }
  if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();deleteSelected();return}
  if(k==='f'){ev.preventDefault();frameAll();return}
  if(k==='g'){ev.preventDefault();createGroupFromSelection();return}
  if(ev.key==='+'||ev.key==='='){ev.preventDefault();zoomBy(1.25);return}
  if(ev.key==='-'){ev.preventDefault();zoomBy(1/1.25);return}
});
document.addEventListener('keyup',ev=>{
  if(ev.code==='Space'){
    spaceDown=false;
    if(tool!=='pan')svg.classList.remove('pan-mode');
  }
});
window.addEventListener('blur',()=>{
  spaceDown=false;modHeld=false;if(tool!=='pan')svg.classList.remove('pan-mode');
  cancelGesture();
  if(pinch){pinch=null;svg.classList.remove('panning')}
  ptrs.clear();
});
window.addEventListener('resize',()=>{updateZoomLabel()});

/* ============ 示例场景 ============ */
function loadScene(){
  nodes=[];edges=[];fanoutGroups=[];groups=[];annotations=[];actLib={};
  selection.clear();primary=null;nextId=1;firstPaint=false;
  fnLib=[
    {id:'fnA',kind:'layers',name:'FeatureEncoder',color:'#43c4c4',note:'两层卷积特征提取器',
      inputs:[{name:'x',shape:'1×3×32×32'}],
      hidden:[{kind:'conv',params:'32',act:'ReLU',shape:'1×32×32×32',fnRef:''},{kind:'conv',params:'64',act:'ReLU',shape:'1×64×32×32',fnRef:''}],
      outputs:[{name:'feat',shape:'1×64×32×32'}]},
    {id:'fnB',kind:'layers',name:'TemporalHead',color:'#a988d4',note:'展平并映射到 128 维特征',
      inputs:[{name:'feat',shape:'1×64×32×32'}],
      hidden:[{kind:'dense',params:'128',act:'ReLU',shape:'1×128',fnRef:''}],
      outputs:[{name:'h',shape:'1×128'}]}
  ];
  const inp=addNode('io',40,300,{_silent:true,role:'in',label:'输入 x',desc:'图像张量',shape:'1×3×32×32'});
  const enc=addFnInstance('fnA',245,300,{_silent:true});
  const res=addNode('res',480,170,{_silent:true,label:'Skip',params:{mode:'projection',outC:64}});
  const add=addNode('op',675,300,{_silent:true,label:'Add',shape:'1×64×32×32'});
  const head=addFnInstance('fnB',845,300,{_silent:true});
  const fc=addNode('fc',1055,300,{_silent:true,label:'Classifier',act:'Linear',params:{in:128,hidden:'64',out:4}});
  const out=addNode('io',1250,300,{_silent:true,role:'out',label:'输出 y',desc:'4 类输出',shape:'1×4'});
  addEdge(inp.id,enc.id,{silent:true});
  addEdge(inp.id,res.id,{silent:true,kind:'skip',color:'#d8a83c'});
  addEdge(res.id,add.id,{silent:true,kind:'skip',color:'#d8a83c'});
  addEdge(enc.id,add.id,{silent:true});
  addEdge(add.id,head.id,{silent:true});
  addEdge(head.id,fc.id,{silent:true});
  addEdge(fc.id,out.id,{silent:true});
  recomputeShapes();refresh();
  status(`示例场景已载入 · ${fnLib.length} 个函数定义 / ${nodes.length} 个对象`);
}

/* ============ 初始化 ============ */
buildShelf();
syncMarqueeChecks();
updateWheelModeUI(true);
setTool('select',true);
loadScene();
resetHistory();
updateProjectName();
updateZoomLabel();
updateHistoryUI();
frameAll(true);

/* ============ 暴露测试接口 ============ */
window.__app={
  get nodes(){return nodes},get edges(){return edges},get fnLib(){return fnLib},get groups(){return groups},get annotations(){return annotations},
  get selection(){return selection},get tool(){return tool},get history(){return {len:history.length,index:hIndex}},
  compileAct,tryEval,actDef,tokenizeAct,splitCount,parseRatio,topoOrder,autoLayout,generateCode,openExportCode,exportCode,
  parseHidden,convOutSize,pyScale,indentLines,syncParams,recomputeShapes,validateArchitecture,runValidation,validateNodeParams,
  importPyTorchText,PT_SAMPLE_CNN,PT_SAMPLE_MLP,
  addNode,addFnInstance,addEdge,findNode,findEdge,refresh,refreshSelectionUI,commit,undo,redo,
  copySelection,pasteClipboard,cutSelection,deleteSelected,selectAll,applyAlign,createGroupFromSelection,addAnnotation,
  saveProject,openProjectText,projectPayload,newProject,exportWeightsFile,buildWeightsPayload,importWeightsText,weightEntryForNode,
  frameAll,setViewBox,setView100,zoomBy,zoomAt,viewCenterCanvas,toCanvas,canvasScale,updateZoomLabel,
  createPackageDraft:computePackageDraft,openPackageDialog,confirmPackage,expandFnInstance,
  startPick,endPick,cancelPick,pickResult,
  setTool,loadScene,edgeCheck,shapesCompatible,parseShape,
  createsFnCycle,fnDependencyPath,fnCycleNames,fnRefsOf,openFnEditor,openFnInspector,
  get importSubNetText(){return importSubNetText},
  get exportSubNetSelection(){return exportSubNetSelection},
  get openImportSubNetPicker(){return openImportSubNetPicker},
  get subNetPorts(){return subNetPorts},
  get actLib(){return actLib},
  tidyAnnotations:()=>tidyAnnotations(),
  alignableItems:()=>alignableItems(),
  startAnnConnect:(ev,a,c)=>startAnnConnect(ev,a,c),
  get ptrCount(){return ptrs.size},
  get pinching(){return !!pinch},
  get wheelMode(){return wheelMode},
  toggleWheelMode:()=>{wheelMode=wheelMode==='auto'?'zoom':(wheelMode==='zoom'?'pan':'auto');updateWheelModeUI()},
  get state(){return {nodes:nodes.length,edges:edges.length,fnLib:fnLib.length,groups:groups.length,annotations:annotations.length,selection:selection.size,actLib:Object.keys(actLib),view:(()=>{const vb=svg.viewBox.baseVal;return {x:vb.x,y:vb.y,w:vb.width,h:vb.height}})()}}
};
