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
// 用 SVG 原生矩阵做屏幕→画布换算，自动覆盖 viewBox 原点/缩放/居中留白
const _pt=svg.createSVGPoint();
function toCanvas(cx,cy){
  const m=svg.getScreenCTM();
  if(!m)return {x:cx,y:cy};
  _pt.x=cx;_pt.y=cy;
  const p=_pt.matrixTransform(m.inverse());
  return {x:p.x,y:p.y};
}
function canvasScale(){
  const m=svg.getScreenCTM();
  return m?Math.hypot(m.a,m.b):1;
}

/* ============ 激活函数表达式：确定性解析与代码生成 ============ */
const ACT_FUNCS=['abs','exp','log','sqrt','sin','cos','tanh','sigmoid','relu','min','max','pow'];
const ACT_CONST={e:'2.718281828459045',pi:'3.141592653589793'};
function tokenizeAct(s){
  const re=/\s*([A-Za-z_][A-Za-z_0-9]*|\d+(?:\.\d+)?|[+\-*/^()]|,)/g;
  const out=[];let pos=0,m;
  while((m=re.exec(s))!==null){
    if(m.index!==pos)return {ok:false,err:`无法识别字符：“${s[pos]}”`};
    out.push(m[1]);pos=re.lastIndex;
  }
  if(pos!==s.length)return {ok:false,err:`表达式末尾存在无法识别内容：“${s.slice(pos)}”`};
  return {ok:true,tokens:out};
}
function compileAct(expr){
  const t=tokenizeAct(String(expr||'').trim());
  if(!t.ok)return {ok:false,err:t.err};
  const toks=t.tokens;
  if(!toks.length)return {ok:false,err:'表达式为空'};
  for(let i=0;i<toks.length;i++){
    const tk=toks[i];
    if(/^[A-Za-z_]/.test(tk)){
      const isFunc=ACT_FUNCS.includes(tk)&&toks[i+1]==='(';
      const isConst=tk in ACT_CONST;
      if(tk!=='x'&&!isFunc&&!isConst)return {ok:false,err:`未知标识符：“${tk}”（可用：x ${ACT_FUNCS.join(' ')} ${Object.keys(ACT_CONST).join(' ')}）`};
    }
  }
  const jsMap={abs:'Math.abs',exp:'Math.exp',log:'Math.log',sqrt:'Math.sqrt',sin:'Math.sin',cos:'Math.cos',tanh:'Math.tanh',sigmoid:'sigmoid',relu:'relu',min:'Math.min',max:'Math.max',pow:'Math.pow'};
  const pyMap={abs:'torch.abs',exp:'torch.exp',log:'torch.log',sqrt:'torch.sqrt',sin:'torch.sin',cos:'torch.cos',tanh:'torch.tanh',sigmoid:'torch.sigmoid',relu:'F.relu',min:'torch.minimum',max:'torch.maximum',pow:'torch.pow'};
  let js='',py='';
  toks.forEach(tk=>{
    if(/^[A-Za-z_]/.test(tk)){
      if(tk==='x'){js+='x';py+='x'}
      else if(tk in ACT_CONST){js+=ACT_CONST[tk];py+=ACT_CONST[tk]}
      else if(ACT_FUNCS.includes(tk)){js+=jsMap[tk];py+=pyMap[tk]}
    }
    else if(tk==='^'){js+='**';py+='**'}
    else{js+=tk;py+=tk}
  });
  // 括号配对校验
  let bal=0;for(const tk of toks){if(tk==='(')bal++;if(tk===')')bal--;if(bal<0)return {ok:false,err:'括号不匹配'}}
  if(bal!==0)return {ok:false,err:'括号未闭合'};
  return {ok:true,expr:toks.join('').replace(/,/g,', '),js,py};
}
function actDef(name){return PRESET_ACT[name]||actLib[name]||null}
function tryEval(expr,x){
  const c=compileAct(expr);
  if(!c.ok)return {ok:false,err:c.err};
  try{
    const sigmoid=v=>1/(1+Math.exp(-v)),relu=v=>Math.max(0,v);
    const softmax=v=>{const e=Math.exp(v),s=e.reduce((a,b)=>a+b,0);return e.map(z=>z/s)};
    const fn=new Function('x','sigmoid','relu','softmax',`return (${c.js});`);
    return {ok:true,value:fn(x,sigmoid,relu,softmax)};
  }catch(err){return {ok:false,err:'求值失败：'+err.message}}
}
