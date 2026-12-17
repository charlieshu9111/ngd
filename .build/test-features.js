const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'test_out'); if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
const results = [];
function ok(name, cond, extra) { results.push({ name, pass: !!cond, extra: extra === undefined ? '' : String(extra) }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + String(extra).slice(0, 400) : '')); }
function pyCompile(file) {
  try { execFileSync('python', ['-c', `import py_compile,sys; py_compile.compile(r'${file}', doraise=True)`], { stdio: 'pipe' }); return { ok: true }; }
  catch (e) { return { ok: false, err: (e.stderr ? e.stderr.toString() : e.message).slice(-500) }; }
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.goto('file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await page.waitForTimeout(500);
  async function cv(x, y) { return await page.evaluate(([x, y]) => { const s = document.getElementById('canvas'); const p = s.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(s.getScreenCTM()); return { x: q.x, y: q.y }; }, [x, y]); }
  async function code(mode) { return await page.evaluate(m => window.__app.generateCode(m), mode); }
  function checkCode(tag, c) {
    ok(tag + ' no undefined/NaN', !/undefined|NaN|\[object/.test(c), (c.match(/.*(undefined|NaN|\[object).*/) || [''])[0].slice(0, 200));
    const f = path.join(OUT, tag + '.py'); fs.writeFileSync(f, c, 'utf8');
    const r = pyCompile(f); ok(tag + ' python syntax', r.ok, r.err);
  }

  // ===== 1. 场景三模式代码导出 =====
  for (const m of ['A', 'B', 'C']) {
    const c = await code(m);
    checkCode('scene_mode' + m, c);
    ok('mode' + m + ' has NGDNet + forward', /class NGDNet\(nn\.Module\)/.test(c) && /def forward\(self,\s*x/.test(c) && /model\s*=\s*NGDNet\(\)/.test(c));
  }
  const cA = await code('A'), cB = await code('B'), cC = await code('C');
  ok('mode A contains notes/labels', /FeatureEncoder/.test(cA) && /Classifier/.test(cA));
  ok('mode B longer than C', cB.length > cC.length * 1.3, `${cB.length} vs ${cC.length}`);
  ok('mode C compact (few comments)', (cC.match(/#/g) || []).length <= 2, (cC.match(/#/g) || []).length);
  ok('scene code uses self.Fn classes for layer fns', /class FeatureEncoder|class TemporalHead/.test(cA));

  // ===== 2. branch / loop 节点 + 代码 =====
  // 新建空白工程，构建 branch 与 loop
  await page.evaluate(() => window.__app.newProject());
  const build = await page.evaluate(() => {
    const A = window.__app;
    const inp = A.addNode('io', 0, 0, { _silent: true, role: 'in', shape: '1×2×3×3', label: 'x' });
    const b = A.addNode('branch', 220, 0, { _silent: true, label: 'Gate' });
    const c = A.addNode('code', 220, 160, { _silent: true, label: 'Cond', params: { nin: 1, init: '', forward: 'return (x > 0).float()', shape: '1×2×3×3' } });
    const a2 = A.addNode('code', 220, 300, { _silent: true, label: 'A', params: { nin: 1, init: '', forward: 'return x * 2', shape: '1×2×3×3' } });
    const b2 = A.addNode('code', 220, 440, { _silent: true, label: 'B', params: { nin: 1, init: '', forward: 'return x * 3', shape: '1×2×3×3' } });
    const out = A.addNode('io', 640, 0, { _silent: true, role: 'out', shape: '1×2×3×3', label: 'y' });
    A.addEdge(inp.id, c.id, { silent: true });
    A.addEdge(inp.id, a2.id, { silent: true });
    A.addEdge(inp.id, b2.id, { silent: true });
    A.addEdge(c.id, b.id, { silent: true, toPort: 0 });
    A.addEdge(a2.id, b.id, { silent: true, toPort: 1 });
    A.addEdge(b2.id, b.id, { silent: true, toPort: 2 });
    A.addEdge(b.id, out.id, { silent: true });
    return { b: b.id, out: out.id, inp: inp.id };
  });
  let cb = await code('A');
  checkCode('branch_modeA', cb);
  ok('branch exports torch.where', /torch\.where\(/.test(cb), (cb.match(/.*torch\.where.*/) || [''])[0]);

  // if_else 模式
  await page.evaluate(id => { const n = window.__app.findNode(id); n.params.mode = 'if_else'; window.__app.recomputeShapes(); window.__app.refresh(); }, build.b);
  let cb2 = await code('A');
  ok('branch if_else exports conditional expr', /if .*else/.test(cb2.split('\n').filter(l => !l.trim().startsWith('#')).join('\n')), cb2.split('\n').filter(l => /if |else/.test(l)).slice(0, 3).join(' || '));

  // loop 节点
  const loopInfo = await page.evaluate(id => {
    const A = window.__app;
    const loop = A.addNode('loop', 430, 300, { _silent: true, label: 'TimeLoop', params: { steps: 5, stepMode: 'fixed', hidden: 8, inputDim: 6, outMode: 'sequence', cellFn: '' } });
    const inp2 = A.addNode('io', 220, 600, { _silent: true, role: 'in', shape: '1×5×6', label: 'seq' });
    const out2 = A.addNode('io', 660, 600, { _silent: true, role: 'out', shape: '1×5×8', label: 'outseq' });
    A.addEdge(inp2.id, loop.id, { silent: true });
    A.addEdge(loop.id, out2.id, { silent: true });
    A.recomputeShapes(); A.refresh();
    return { loop: loop.id, shape: loop.shape, desc: loop.desc };
  }, build.b);
  ok('loop shape sequence', loopInfo.shape === '1×5×8', JSON.stringify(loopInfo));
  let cl = await code('A');
  checkCode('loop_modeA', cl);
  ok('loop exports for loop range(steps)', /for .* in range\(5\)/.test(cl), (cl.match(/.*for .*range.*/) || [''])[0]);
  ok('loop cell used', /LoopCell|RNNCell|LoopFn/.test(cl), (cl.match(/.*(LoopCell|RNNCell|LoopFn).*/) || [''])[0]);
  // auto 模式
  await page.evaluate(id => { const n = window.__app.findNode(id); n.params.stepMode = 'auto'; n.params.outMode = 'last'; window.__app.recomputeShapes(); window.__app.refresh(); }, loopInfo.loop);
  let cl2 = await code('A');
  ok('loop auto exports range(x.size(1))', /range\([^)]*\.size\(1\)/.test(cl2) || /range\([^)]*\.shape\[1\]/.test(cl2), (cl2.match(/.*for .*range.*/) || [''])[0]);
  checkCode('loop_auto_modeA', cl2);
  // validation should flag unconnected etc appropriately, but not crash
  let vi = await page.evaluate(() => window.__app.validateArchitecture().map(i => i.category + ':' + i.severity));
  ok('validation runs on branch/loop graph', Array.isArray(vi), JSON.stringify(vi));

  // ===== 3. 神经网络校验报告 UI =====
  await page.evaluate(() => window.__app.loadScene());
  await page.click('#btnValidate'); await page.waitForTimeout(120);
  const rep = await page.evaluate(() => ({ open: document.getElementById('reportDrawer').classList.contains('open'), sub: document.getElementById('reportSub').textContent, badge: document.getElementById('reportBadge').textContent }));
  ok('report drawer opens via toolbar', rep.open && /0|通过|共/.test(rep.sub), JSON.stringify(rep));
  // 制造一个孤立节点并重新扫描
  await page.evaluate(() => { window.__app.addNode('fc', -400, 700, { _silent: true }); window.__app.refresh(); });
  await page.click('#reportRefresh'); await page.waitForTimeout(100);
  const rep2 = await page.evaluate(() => ({
    n: window.__app.validateArchitecture().length,
    list: document.querySelectorAll('#reportList .issue').length,
    badge: document.getElementById('reportBadge').textContent, badgeShown: document.getElementById('reportBadge').style.display,
    chips: [...document.querySelectorAll('#reportChips .report-chip')].map(c => c.textContent)
  }));
  ok('report lists issues & badge', rep2.n >= 1 && rep2.list === rep2.n && rep2.badgeShown !== 'none' && rep2.badge === String(rep2.n), JSON.stringify(rep2));
  // 点击条目跳转
  const beforeSel = await page.evaluate(() => [...window.__app.selection]);
  await page.click('#reportList .issue'); await page.waitForTimeout(120);
  const afterSel = await page.evaluate(() => [...window.__app.selection]);
  ok('click issue jumps/selects', afterSel.length === 1 && afterSel[0] !== beforeSel[0], JSON.stringify(afterSel));
  await page.click('#reportClose');
  const repClosed = await page.evaluate(() => document.getElementById('reportDrawer').classList.contains('open'));
  ok('report drawer closes', repClosed === false);

  // ===== 4. 自定义激活函数（UI） =====
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  const neu = await page.evaluate(() => { const n = window.__app.addNode('neuron', 700, 650, { _silent: true }); window.__app.selection.clear(); window.__app.selection.add(n.id); window.__app.refreshSelectionUI(); return n.id; });
  await page.waitForTimeout(60);
  await page.click('#btnHandAct'); await page.waitForTimeout(60);
  await page.fill('#actName', 'MySwish');
  await page.fill('#actExpr', 'x * sigmoid(x)');
  await page.click('#actTry');
  const tryVal = await page.inputValue('#actResult');
  await page.click('#actSave'); await page.waitForTimeout(100);
  const actRes = await page.evaluate(id => ({ act: window.__app.findNode(id).act, lib: Object.keys(window.__app.actLib) }), neu);
  ok('custom activation saved & applied', actRes.act === 'MySwish' && actRes.lib.includes('MySwish'), JSON.stringify(actRes) + ' try=' + tryVal);
  ok('custom activation evaluates', /f\(1\)\s*=\s*0\.731/.test(tryVal), tryVal);
  let ca = await code('A');
  checkCode('custom_act_modeA', ca);
  ok('codegen inlines custom activation defn', /def MySwish\(/.test(ca) && /MySwish\(/.test(ca));

  // ===== 5. 打包函数 / 展开 / 嵌套循环检测 =====
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  const packRes = await page.evaluate(() => {
    const A = window.__app;
    const ns = A.nodes;
    const enc = ns.find(n => n.type === 'fn' && n.fnId === 'fnA');
    const add = ns.find(n => n.label === 'Add');
    // 选中 enc 与 add（中间还有 res 旁路？ enc→add 直接相连；含 add 及之后 head 更复杂）选择 add 与 head
    const head = ns.find(n => n.type === 'fn' && n.fnId === 'fnB');
    A.selection.clear(); A.selection.add(add.id); A.selection.add(head.id); A.refreshSelectionUI();
    const d = A.createPackageDraft();
    A.openPackageDialog();
    document.getElementById('pkgName').value = 'FusionHead';
    document.getElementById('pkgNote').value = '测试打包';
    A.confirmPackage();
    const fn = A.fnLib.find(f => f.name === 'FusionHead');
    return { draftErr: d && d.error, fnCount: A.fnLib.length, nodes: A.nodes.length, fnId: fn ? fn.id : null, kind: fn && fn.kind, ins: fn && fn.inputs.length, outs: fn && fn.outputs.length };
  });
  ok('package selected subgraph into graph fn', !packRes.draftErr && packRes.fnCount === 3 && packRes.kind === 'graph' && packRes.ins >= 1 && packRes.outs >= 1, JSON.stringify(packRes));
  let cp = await code('A');
  checkCode('packed_modeA', cp);
  ok('packed scene code has FusionHead class', /class FusionHead/.test(cp) && /FusionHead\(\)/.test(cp));
  const expRes = await page.evaluate(() => {
    const A = window.__app;
    const inst = A.nodes.find(n => n.type === 'fn' && n.fnId === A.fnLib.find(f => f.name === 'FusionHead').id);
    const before = A.nodes.length;
    A.expandFnInstance(inst.id);
    return { before, after: A.nodes.length, instLeft: A.nodes.some(n => n.id === inst.id) };
  });
  ok('expand graph fn back to canvas', expRes.instLeft === false && expRes.after > expRes.before, JSON.stringify(expRes));
  let ce = await code('A');
  checkCode('expanded_modeA', ce);
  // 循环依赖检测
  const cyc = await page.evaluate(() => {
    const A = window.__app;
    A.fnLib.push({ id: 'fnC', kind: 'layers', name: 'CycC', color: '#888', note: '', inputs: [{ name: 'x', shape: '1×1' }], hidden: [{ kind: 'fn', fnRef: 'fnA', params: '', act: 'Linear', shape: '1×1' }], outputs: [{ name: 'y', shape: '1×1' }] });
    const c1 = A.createsFnCycle('fnA', 'fnC');
    const c2 = A.createsFnCycle('fnA', 'fnB');
    return { c1: c1 ? A.fnCycleNames(c1) : null, c2 };
  });
  ok('fn cycle detection finds A→C→A and no false positive', !!cyc.c1 && cyc.c1.includes('CycC') && cyc.c2 === null, JSON.stringify(cyc));

  // ===== 6. 权重 / 偏置 / 每参数学习率 =====
  const wres = await page.evaluate(() => {
    const A = window.__app;
    A.newProject();
    const fc = A.addNode('fc', 100, 100, { _silent: true, label: 'Head', params: { in: 4, hidden: '3', out: 2 } });
    const inp = A.addNode('io', 0, 100, { _silent: true, role: 'in', shape: '1×4' });
    const out = A.addNode('io', 300, 100, { _silent: true, role: 'out', shape: '1×2' });
    A.addEdge(inp.id, fc.id, { silent: true }); A.addEdge(fc.id, out.id, { silent: true });
    fc.lrW = 0.0005; fc.lrB = 0;
    fc.weights = { w: null, b: [0.5, -0.25] };
    A.refresh();
    const payload = A.buildWeightsPayload();
    const ent = payload.entries.find(e => e.nodeId === fc.id);
    return { fmt: payload.format, n: payload.entries.length, ent: ent && { label: ent.label, lr_w: ent.lr_w, lr_b: ent.lr_b, hasW: !!ent.w, b: ent.b, wShape: ent.w_shape || ent.shape_w }, code: A.generateCode('A') };
  });
  ok('weights payload format & entries', wres.fmt === 'ngd-weights' && wres.n >= 1 && wres.ent && wres.ent.label === 'Head', JSON.stringify({ fmt: wres.fmt, n: wres.n, ent: wres.ent }));
  ok('weights payload carries per-param lr', wres.ent.lr_w === 0.0005 && wres.ent.lr_b === 0, JSON.stringify(wres.ent));
  checkCode('weights_modeA', wres.code);
  ok('codegen param_groups with lr', /param_groups/.test(wres.code) && /lr_w|0\.0005|lr_b/.test(wres.code), (wres.code.match(/.*param_groups.*/) || [''])[0]);
  // 导入回写
  const wimp = await page.evaluate(() => {
    const A = window.__app;
    const fc = A.nodes.find(n => n.label === 'Head');
    const payload = A.buildWeightsPayload();
    fc.weights = null; fc.lrW = 0.01; fc.lrB = 0.01;
    const txt = JSON.stringify(payload);
    const cnt = A.importWeightsText(txt, 'w.nwrw');
    return { cnt, lrW: fc.lrW, lrB: fc.lrB, w: fc.weights };
  });
  ok('import weights restores lr and weights', wimp.cnt >= 1 && wimp.lrW === 0.0005 && wimp.lrB === 0 && wimp.w && Array.isArray(wimp.w.b), JSON.stringify({ cnt: wimp.cnt, lrW: wimp.lrW, lrB: wimp.lrB, wb: wimp.w && wimp.w.b }));

  // ===== 7. PyTorch 逆向解析 =====
  const ptCnn = await page.evaluate(() => { const A = window.__app; A.newProject(); const r = A.importPyTorchText(A.PT_SAMPLE_CNN, 'replace'); return { r, n: A.nodes.length, e: A.edges.length, types: A.nodes.map(n => n.type), labels: A.nodes.map(n => n.label) }; });
  ok('import CNN sample creates graph', ptCnn.n >= 5 && ptCnn.e >= 4 && ptCnn.types.includes('conv'), JSON.stringify({ n: ptCnn.n, e: ptCnn.e, types: ptCnn.types, labels: ptCnn.labels }));
  let cc = await code('A'); checkCode('imported_cnn_modeA', cc);
  const ptMlp = await page.evaluate(() => { const A = window.__app; A.newProject(); const r = A.importPyTorchText(A.PT_SAMPLE_MLP, 'append'); return { r, n: A.nodes.length, e: A.edges.length, types: A.nodes.map(n => n.type), labels: A.nodes.map(n => n.label) }; });
  ok('import MLP sample with residual creates graph', ptMlp.n >= 5 && ptMlp.types.includes('fc') && ptMlp.types.includes('op'), JSON.stringify({ n: ptMlp.n, e: ptMlp.e, types: ptMlp.types, labels: ptMlp.labels }));
  let cm = await code('A'); checkCode('imported_mlp_modeA', cm);
  const ptBad = await page.evaluate(() => { try { window.__app.importPyTorchText('print("hello")', 'replace'); return { threw: false }; } catch (e) { return { threw: true, msg: e.message }; } });
  ok('import invalid code throws informative error', ptBad.threw && ptBad.msg.length > 3, ptBad.msg);
  const ptModes = await page.evaluate(() => { const A = window.__app; const errs = []; for (const m of ['A', 'B', 'C']) { try { A.generateCode(m); } catch (e) { errs.push(m + ':' + e.message); } } return errs; });
  ok('imported MLP codegen all modes', ptModes.length === 0, JSON.stringify(ptModes));

  // ===== 8. 批量全连接：画布框选拾取 =====
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  await page.waitForTimeout(80);
  await page.click('#btnBatchConnect'); await page.waitForTimeout(80);
  const batchOpen = await page.evaluate(() => document.getElementById('batchModal').classList.contains('open'));
  await page.click('#batchPickSrc'); await page.waitForTimeout(80);
  const pickState = await page.evaluate(() => ({ on: document.getElementById('pickBanner').classList.contains('on'), modal: document.getElementById('batchModal').classList.contains('open'), text: document.getElementById('pickText').textContent }));
  ok('pick mode starts & hides modal', batchOpen && pickState.on && !pickState.modal, JSON.stringify(pickState));
  // 框选左侧输入 x + FeatureEncoder 区域（canvas 20..430 x 260..380）
  const a = await cv(20, 250), b = await cv(430, 390);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
  await page.waitForTimeout(120);
  const pickRes = await page.evaluate(() => ({
    on: document.getElementById('pickBanner').classList.contains('on'), modal: document.getElementById('batchModal').classList.contains('open'),
    srcChecked: [...document.querySelectorAll('#batchSrc input:checked')].length, preview: document.getElementById('batchPreview').textContent.slice(0, 80)
  }));
  ok('canvas marquee picks nodes into batch dialog', !pickRes.on && pickRes.modal && pickRes.srcChecked >= 2, JSON.stringify(pickRes));
  const eBefore = await page.evaluate(() => window.__app.edges.length);
  await page.click('#batchApply'); await page.waitForTimeout(100);
  const eAfter = await page.evaluate(() => window.__app.edges.length);
  ok('batch apply creates edges', eAfter > eBefore, `${eBefore} -> ${eAfter}`);

  // ===== 9. 弹窗与手册 =====
  await page.evaluate(() => window.__app.loadScene()); await page.waitForTimeout(50);
  await page.click('#btnDoc'); await page.waitForTimeout(60);
  let docOpen = await page.evaluate(() => ({ open: document.getElementById('docModal').classList.contains('open'), tabs: document.querySelectorAll('#docTabs button').length }));
  ok('doc modal opens with node tabs', docOpen.open && docOpen.tabs >= 15, JSON.stringify(docOpen));
  await page.click('#docModal [data-close="docModal"]');
  // menu: help shortcuts via menu click
  await page.click('.menu-item[data-menu="help"]');
  let menuOpen = await page.evaluate(() => document.querySelector('.menu-item[data-menu="help"]').classList.contains('open'));
  await page.click('.menu-item[data-menu="help"] [data-cmd="shortcuts"]'); await page.waitForTimeout(60);
  let helpOpen = await page.evaluate(() => ({ m: document.getElementById('helpModal').classList.contains('open'), menu: document.querySelector('.menu-item[data-menu="help"]').classList.contains('open') }));
  ok('menu opens & shortcut command works', menuOpen && helpOpen.m && !helpOpen.menu, JSON.stringify(helpOpen));
  await page.keyboard.press('Escape'); await page.waitForTimeout(60);
  let helpClosed = await page.evaluate(() => document.getElementById('helpModal').classList.contains('open'));
  ok('Escape closes modal', helpClosed === false);

  // ===== 10. 工程保存包含所有新特性 =====
  const round = await page.evaluate(() => {
    const A = window.__app;
    A.loadScene();
    const g = A.createGroupFromSelection ? (function () { const ns = A.nodes; A.selection.clear(); ns.slice(0, 2).forEach(n => A.selection.add(n.id)); return A.createGroupFromSelection(); })() : null;
    const an = A.addAnnotation(); an.text = '设计注释：残差块';
    const p = JSON.stringify(A.projectPayload());
    A.newProject();
    const okOpen = A.openProjectText(p, 'full.nwr');
    return { okOpen, groups: A.groups.length, anns: A.annotations.length, annText: A.annotations[0] && A.annotations[0].text, nodes: A.nodes.length, code: A.generateCode('B') };
  });
  ok('project roundtrip keeps groups & annotations', round.okOpen && round.groups === 1 && round.anns === 1 && round.annText === '设计注释：残差块', JSON.stringify({ g: round.groups, a: round.anns, t: round.annText }));
  ok('mode B includes annotation & group text', /设计注释：残差块/.test(round.code), (round.code.match(/.*设计注释.*/) || [''])[0]);
  checkCode('roundtrip_modeB', round.code);

  ok('no runtime errors in feature tests', errors.length === 0, errors.join(' | ').slice(0, 800));
  await page.screenshot({ path: path.join(OUT, 'after-features.png') });
  await browser.close();
  const fails = results.filter(r => !r.pass);
  console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
  if (fails.length) { console.log('FAILED:\n' + fails.map(f => f.name + ' :: ' + f.extra).join('\n')); process.exit(2); }
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
