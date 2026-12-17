const { chromium } = require('playwright-core'); const path=require('path'); const fs=require('fs');
const OUT=path.join(__dirname,'test_out');
const results=[]; function ok(n,c,x){results.push({n,pass:!!c});console.log((c?'PASS ':'FAIL ')+n+(x!==undefined?' :: '+String(x).slice(0,300):''));}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('file:///'+path.resolve(__dirname,'..','index.html').replace(/\\/g,'/')); await page.waitForTimeout(500);

 // 1. 新建图层函数（含 fn 类型引用列）
 await page.click('#btnNewFnShelf'); await page.waitForTimeout(80);
 ok('fn modal opens from shelf', await page.evaluate(()=>document.getElementById('fnModal').classList.contains('open')));
 await page.fill('#fnName','EncoderV2');
 await page.click('#fnModal [data-add-row="hidden"]');
 // 切换第二行类型为 fn，检查引用下拉
 await page.selectOption('#fnHidden tr:nth-child(2) select[data-k="kind"]','fn');
 const fnOpts=await page.evaluate(()=>[...document.querySelectorAll('#fnHidden tr:nth-child(2) select[data-k="fnRef"] option')].map(o=>o.textContent));
 ok('fn hidden layer fn-ref options listed', fnOpts.length>=3, JSON.stringify(fnOpts));
 await page.selectOption('#fnHidden tr:nth-child(2) select[data-k="fnRef"]','fnA');
 await page.click('#fnSave'); await page.waitForTimeout(120);
 const fnRes=await page.evaluate(()=>({n:window.__app.fnLib.length,last:window.__app.fnLib[window.__app.fnLib.length-1].name,modal:document.getElementById('fnModal').classList.contains('open')}));
 ok('save layer fn with nested ref', fnRes.n===3&&fnRes.last==='EncoderV2'&&!fnRes.modal, JSON.stringify(fnRes));
 let code=await page.evaluate(()=>window.__app.generateCode('A'));
 ok('nested fn code generated', /class EncoderV2/.test(code)&&/FeatureEncoder\(\)/.test(code.split('class EncoderV2')[1]||'') , '');

 // 2. 编辑器内循环引用拦截：新建一个 fn 引用 EncoderV2 再编辑 EncoderV2 引用它？ 简化：打开 EncoderV2 编辑，把引用改为自己不可选（编辑时自身选项被禁用）
 await page.evaluate(()=>window.__app.openFnEditor(window.__app.fnLib.find(f=>f.name==='EncoderV2').id)); await page.waitForTimeout(80);
 const selfOpt=await page.evaluate(()=>{const sel=document.querySelector('#fnHidden tr:nth-child(2) select[data-k="fnRef"]');const o=[...sel.options].find(o=>/EncoderV2/.test(o.textContent));return o?{disabled:o.disabled,text:o.textContent}:null;});
 ok('fn editor disables self reference (cycle guard)', selfOpt&&selfOpt.disabled, JSON.stringify(selfOpt));
 await page.click('#fnModal [data-close="fnModal"]');

 // 3. 权重编辑器 UI
 await page.evaluate(()=>window.__app.loadScene()); await page.waitForTimeout(60);
 await page.evaluate(()=>{const A=window.__app;const fc=A.nodes.find(n=>n.type==='fc');A.selection.clear();A.selection.add(fc.id);A.refreshSelectionUI();}); await page.waitForTimeout(80);
 const hasBtn=await page.evaluate(()=>!!document.getElementById('btnEditWeights'));
 await page.click('#btnEditWeights'); await page.waitForTimeout(80);
 const wOpen=await page.evaluate(()=>({open:document.getElementById('weightModal').classList.contains('open'),lrW:document.getElementById('wLrW').value,w:document.getElementById('wJson').value.slice(0,30)}));
 ok('weight editor opens with lr and json', wOpen.open&&wOpen.w.length>0&&wOpen.lrW==='0.001', JSON.stringify(wOpen));
 await page.fill('#wLrW','0.0002'); await page.fill('#wLrB','0');
 await page.click('#wApply'); await page.waitForTimeout(100);
 const wAfter=await page.evaluate(()=>{const fc=window.__app.nodes.find(n=>n.type==='fc');return {lrW:fc.lrW,lrB:fc.lrB,open:document.getElementById('weightModal').classList.contains('open'),code:window.__app.generateCode('A')};});
 ok('apply weight editor updates lr & closes', wAfter.lrW===0.0002&&wAfter.lrB===0&&!wAfter.open, JSON.stringify({lrW:wAfter.lrW,lrB:wAfter.lrB,open:wAfter.open}));
 ok('param_groups reflects new lr & frozen bias', /0\.0002/.test(wAfter.code)&&!/L6\.bias\]\]?, 0\.001/.test(wAfter.code), '');
 // reopen & reset
 await page.click('#btnEditWeights'); await page.waitForTimeout(60); await page.click('#wReset'); await page.waitForTimeout(80);
 const wReset=await page.evaluate(()=>{const fc=window.__app.nodes.find(n=>n.type==='fc');return {w:fc.weights, lrW:fc.lrW};});
 ok('reset auto weights clears explicit weights', wReset.w===null, JSON.stringify(wReset));
 await page.click('#weightModal [data-close="weightModal"]');

 // 4. 导出代码模态 UI
 await page.click('#btnExportCode'); await page.waitForTimeout(120);
 const c1=await page.evaluate(()=>({open:document.getElementById('codeModal').classList.contains('open'),txt:document.getElementById('codeOut').textContent.length,modeOn:document.querySelector('#codeModes .on')?.dataset.codeMode}));
 await page.click('#codeModes [data-code-mode="B"]'); await page.waitForTimeout(100);
 const c2=await page.evaluate(()=>({txt:document.getElementById('codeOut').textContent.length,modeOn:document.querySelector('#codeModes .on')?.dataset.codeMode,stats:document.getElementById('codeStats').textContent}));
 ok('export code modal opens & switches mode', c1.open&&c1.modeOn==='A'&&c2.modeOn==='B'&&c2.txt>c1.txt, JSON.stringify({c1,c2}));
 await page.click('#codeModal [data-close="codeModal"]');

 // 5. PyTorch 导入模态 UI
 await page.click('#btnImportTorch'); await page.waitForTimeout(80);
 await page.click('#ptSampleMlp'); await page.click('#ptParse'); await page.waitForTimeout(200);
 const ptRes=await page.evaluate(()=>({nodes:window.__app.nodes.length,edges:window.__app.edges.length,modal:document.getElementById('ptModal').classList.contains('open'),hasFc:window.__app.nodes.some(n=>n.type==='fc')}));
 ok('import pytorch modal parses MLP sample', ptRes.nodes>=5&&ptRes.hasFc&&!ptRes.modal&&ptRes.edges>=4, JSON.stringify(ptRes));

 // 6. 校验报告跳转（边错误） + 筛选
 await page.evaluate(()=>window.__app.loadScene()); await page.waitForTimeout(60);
 await page.evaluate(()=>{const A=window.__app;const a=A.nodes.find(n=>n.label==='FeatureEncoder');const fc=A.nodes.find(n=>n.type==='fc');const e=A.addEdge(a.id,fc.id,{silent:true});if(e){e.kind='forward'}A.refresh();});
 // 这条边形状来自 fn 输出 1×64×32×32 与 fc 输入（nodeShapeIn 对 fc 返回 1×128?） -> 可能报形状不匹配
 await page.click('#btnValidate'); await page.waitForTimeout(120);
 const rep=await page.evaluate(()=>({n:document.querySelectorAll('#reportList .issue').length,issues:window.__app.validateArchitecture().map(i=>i.category+':'+i.severity+':'+(i.edgeId||i.nodeId||'')),sub:document.getElementById('reportSub').textContent}));
 ok('validation finds planted issues', rep.n>=1, JSON.stringify(rep));
 if(rep.n){ await page.evaluate(()=>{const el=document.querySelector('#reportList .issue');el.click()}); await page.waitForTimeout(120);
   const sel=await page.evaluate(()=>[...window.__app.selection]); ok('issue click selects target', sel.length===1, JSON.stringify(sel)); }
 await page.click('#reportClose');

 // 7. 对齐分布按钮（右侧面板）
 await page.evaluate(()=>{const A=window.__app;const ns=A.nodes;A.selection.clear();ns.slice(0,3).forEach(n=>A.selection.add(n.id));A.refreshSelectionUI();}); await page.waitForTimeout(80);
 const alEnabled=await page.evaluate(()=>!document.querySelector('[data-align="distH"]').disabled);
 await page.click('[data-align="distH"]'); await page.waitForTimeout(80);
 const gaps=await page.evaluate(()=>{const A=window.__app;const ns=[...A.selection].map(id=>A.findNode(id)).sort((a,b)=>a.x-b.x);return ns.slice(1).map((n,i)=>Math.round(n.x-(ns[i].x+ns[i].w)));});
 ok('align buttons enabled & distribute equal gaps', alEnabled&&new Set(gaps).size===1, JSON.stringify(gaps));

 // 8. 新建工程 + 菜单文件操作
 await page.click('.menu-item[data-menu="file"]'); await page.click('[data-cmd="newProject"]'); await page.waitForTimeout(100);
 const np=await page.evaluate(()=>({n:window.__app.nodes.length,name:document.getElementById('projName').textContent}));
 ok('menu new project works', np.n===0&&np.name==='未命名.ngd', JSON.stringify(np));

 ok('no runtime errors in modal tests', errors.length===0, errors.join(' | ').slice(0,500));
 await browser.close();
 const fails=results.filter(r=>!r.pass);
 console.log('\nSUMMARY: '+(results.length-fails.length)+'/'+results.length+' passed'+(fails.length?'\nFAILED: '+fails.map(f=>f.n).join('; '):''));
 if(fails.length)process.exit(2);
})().catch(e=>{console.error('TEST CRASH',e);process.exit(1)});
