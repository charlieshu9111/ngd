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
function openImportSubNetPicker(){const inp=$('fileImportFn');if(inp)inp.click()}

// 由导入工程的节点 / 边推导子网络的输入输出端口
function subNetPorts(impNodes,impEdges){
  const ins=[],outs=[];
  impNodes.filter(n=>n.type==='io'&&ioRole(n)==='in').forEach(n=>ins.push({name:n.label||'x',shape:n.shape||'1×1',target:n.id,targetPort:0}));
  impNodes.filter(n=>n.type==='io'&&ioRole(n)==='out').forEach(n=>outs.push({name:n.label||'y',shape:n.shape||'1×1',source:n.id,sourcePort:0}));
  if(!ins.length){
    const entry=impNodes.find(n=>!impEdges.some(e=>e.to===n.id));
    if(entry)ins.push({name:'x',shape:entry.shape||'1×1',target:entry.id,targetPort:0});
  }
  if(!outs.length){
    const exit=impNodes.find(n=>!impEdges.some(e=>e.from===n.id));
    if(exit)outs.push({name:'y',shape:exit.shape||'1×1',source:exit.id,sourcePort:0});
  }
  return {ins,outs};
}

// 导入一个 .ngd / 场景 JSON → 函数库中的“子网函数”，并在画布上放置一个实例
function importSubNetText(text,filename){
  let obj;try{obj=JSON.parse(text)}catch(e){toast('导入失败：不是合法的 JSON / .ngd 文件');status('子网络导入失败：JSON 解析错误');return null}
  const isProj=obj&&(obj.format==='ngd-project'||obj.format==='nwr-nn-project');   // 兼容旧版 .nwr 工程
  const state=isProj?(obj.state||{}):(obj&&obj.state&&obj.state.nodes?obj.state:(obj&&obj.nodes?obj:null));
  if(!state||!Array.isArray(state.nodes)||!state.nodes.length){toast('导入失败：文件里没有可用的节点');status('子网络导入失败：未找到节点');return null}
  const impNodes=deepCopy(state.nodes),impEdges=deepCopy(state.edges||[]),impFns=deepCopy(state.fnLib||[]),impFgs=deepCopy(state.fanoutGroups||[]);
  // 函数 id 重映射：保留被导入工程内部的嵌套引用关系
  const fnIdMap=new Map();
  impFns.forEach(f=>{const old=f.id;const nid=uid('fn');fnIdMap.set(old,nid);f.id=nid});
  const remap=n=>{if(n&&n.type==='fn'&&n.fnId&&fnIdMap.has(n.fnId))n.fnId=fnIdMap.get(n.fnId)};
  impNodes.forEach(remap);
  impFns.forEach(f=>{if(fnKind(f)==='graph')(f.nodes||[]).forEach(remap)});
  // 同名处理
  const usedNames=new Set(fnLib.map(f=>f.name));
  impFns.forEach(f=>{const base=f.name||'ImportedFn';let nm=base,k=2;while(usedNames.has(nm))nm=base+'_'+(k++);usedNames.add(nm);f.name=nm});
  // 激活函数库合并（保证被导入节点的自定义激活可用）
  const srcActs=state.actLib||{};
  Object.keys(srcActs).forEach(k=>{if(!actLib[k])actLib[k]=deepCopy(srcActs[k])});
  // 端口
  const {ins,outs}=subNetPorts(impNodes,impEdges);
  if(!ins.length||!outs.length){toast('导入失败：无法识别子网络的输入 / 输出边界');return null}
  const base=(filename||'子网络').replace(/\.(ngd|json)$/i,'')||'子网络';
  let name=base,k=2;const clash=new Set(fnLib.map(f=>f.name));while(clash.has(name))name=base+'_'+(k++);
  const def={id:uid('fn'),kind:'graph',name,color:'#43c4c4',
    note:`从工程文件 ${filename||''} 导入的子网络（${impNodes.length} 节点 / ${impEdges.length} 连接）`,
    inputs:ins,outputs:outs,nodes:impNodes,edges:impEdges,fanoutGroups:impFgs};
  // 暂时并入函数库做循环依赖检查，出问题就整体回滚
  const backup=fnLib.slice();
  fnLib.push(...impFns,def);
  const cycles=findFnCycles();
  if(cycles.length){
    fnLib=backup;
    toast('导入失败：被导入的工程存在循环依赖，已阻止导入');
    status('子网络导入被拦截：检测到循环依赖');
    return null;
  }
  // 在画布上放置实例
  const c=viewCenterCanvas();
  const inst=addFnInstance(def.id,Math.round(c.x-84),Math.round(c.y-36),{_silent:true});
  if(!inst){fnLib=backup;toast('导入失败：无法创建函数实例');return null}
  selection=new Set([inst.id]);primary=inst.id;
  refresh();commit('导入子网络');
  status(`已导入子网络：${name}（${impNodes.length} 节点 / ${impEdges.length} 连接 / ${ins.length} 入 ${outs.length} 出）${impFns.length?`，并带入 ${impFns.length} 个被引用的神经函数`:''}`);
  toast(`已导入子网络：${name}（可继续嵌套进其它函数）`);
  return def;
}

// 把当前选中的子图导出为独立的 .ngd 子网络工程文件
function exportSubNetSelection(){
  const selNodes=[...selection].map(findNode).filter(Boolean);
  if(!selNodes.length){toast('请先选中要导出的节点');return null}
  const selIds=new Set(selNodes.map(n=>n.id));
  const impNodes=selNodes.map(deepCopy);
  const impEdges=edges.filter(e=>selIds.has(e.from)&&selIds.has(e.to)).map(deepCopy);
  const usedFg=new Set(impEdges.filter(e=>e.fo&&e.fo.group).map(e=>e.fo.group));
  const {ins,outs}=subNetPorts(impNodes,impEdges);
  const payload={format:'ngd-project',version:2,app:'NGD',kind:'sub-network',
    savedAt:new Date().toISOString(),
    state:{nodes:impNodes,edges:impEdges,fnLib:[],actLib:deepCopy(actLib),fanoutGroups:fanoutGroups.filter(fg=>usedFg.has(fg.id)).map(deepCopy),groups:[],annotations:[],
      ports:{inputs:ins,outputs:outs},projectName:(projectName||'子网络').replace(/\.ngd$/i,'')+'-子网络.ngd'}};
  const fname=(projectName||'子网络').replace(/\.(ngd|json)$/i,'')+'-子网络.ngd';
  downloadFile(fname,JSON.stringify(payload,null,2),'application/json');
  status(`已导出子网络工程：${fname}（可用“导入子网络”再载入为函数）`);
  toast(`已导出：${fname}`);
  return payload;
}
