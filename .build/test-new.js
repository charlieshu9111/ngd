const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const results = [];
function ok(name, cond, extra) { results.push({ name, pass: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + String(extra).slice(0, 300) : '')); }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.goto('file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/'));
  await page.waitForTimeout(500);
  async function cv(x, y) { return await page.evaluate(([x, y]) => { const s = document.getElementById('canvas'); const p = s.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(s.getScreenCTM()); return { x: q.x, y: q.y }; }, [x, y]); }
  async function view() { return await page.evaluate(() => window.__app.state.view); }

  /* ---------- 1. 打包并替换按钮 ---------- */
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  await page.waitForTimeout(60);
  const before = await page.evaluate(() => ({ n: window.__app.nodes.length, e: window.__app.edges.length, f: window.__app.fnLib.length }));
  await page.evaluate(() => { const A = window.__app; const ns = A.nodes; A.selection.clear(); A.selection.add(ns[3].id); A.selection.add(ns[4].id); A.refreshSelectionUI(); });
  await page.click('#btnPackageFn'); await page.waitForTimeout(120);
  const modalOpen = await page.evaluate(() => document.getElementById('packageModal').classList.contains('open'));
  await page.fill('#pkgName', 'PackUI');
  await page.click('#pkgConfirm'); await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({ n: window.__app.nodes.length, e: window.__app.edges.length, f: window.__app.fnLib.length, has: window.__app.fnLib.some(f => f.name === 'PackUI'), modal: document.getElementById('packageModal').classList.contains('open'), err: document.getElementById('pkgErr').textContent }));
  ok('打包按钮打开对话框', modalOpen);
  ok('点击「打包并替换为节点」生效', after.has && after.f === before.f + 1 && after.n === before.n - 1 && !after.modal, JSON.stringify({ before, after }));

  // 只选中一个函数实例也能打包
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  await page.waitForTimeout(60);
  const single = await page.evaluate(() => {
    const A = window.__app; const fn = A.nodes.find(n => n.type === 'fn');
    A.selection.clear(); A.selection.add(fn.id); A.refreshSelectionUI();
    A.openPackageDialog();
    const opened = document.getElementById('packageModal').classList.contains('open');
    document.getElementById('pkgName').value = 'PackFnOnly';
    document.getElementById('pkgConfirm').click();
    return { opened, has: A.fnLib.some(f => f.name === 'PackFnOnly'), err: document.getElementById('pkgErr').textContent };
  });
  ok('只选中函数实例也能打包', single.opened && single.has, JSON.stringify(single));

  /* ---------- 2. 选择模式下双指移动 ---------- */
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  await page.waitForTimeout(60);
  const v0 = await view();
  const c0 = await cv(700, 330);
  await page.evaluate(([x, y]) => {
    const svg = document.getElementById('canvas');
    const mk = (t, id, cx, cy) => svg.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: id, pointerType: 'touch', clientX: cx, clientY: cy, button: 0, isPrimary: id === 31 }));
    mk('pointerdown', 31, x - 60, y); mk('pointerdown', 32, x + 60, y);
    mk('pointermove', 31, x - 60, y + 120); mk('pointermove', 32, x + 60, y + 120);   // 两指同向平移
    mk('pointerup', 31, x - 60, y + 120); mk('pointerup', 32, x + 60, y + 120);
  }, [c0.x, c0.y]);
  const v1 = await view();
  const panOk = Math.abs(v1.y - v0.y) > 50 && Math.abs(v1.w - v0.w) < 1;
  ok('选择模式双指拖动 = 平移画布（不缩放）', panOk, `y ${v0.y.toFixed(0)} -> ${v1.y.toFixed(0)}，w ${v0.w.toFixed(0)} -> ${v1.w.toFixed(0)}`);
  ok('双指平移后没有产生框选', (await page.evaluate(() => [...window.__app.selection])).length === 0);

  // 双指捏合 = 缩放且保持宽高比
  const v2 = await view();
  const c2 = await cv(700, 330);
  await page.evaluate(([x, y]) => {
    const svg = document.getElementById('canvas');
    const mk = (t, id, cx, cy) => svg.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: id, pointerType: 'touch', clientX: cx, clientY: cy, button: 0, isPrimary: id === 41 }));
    mk('pointerdown', 41, x - 60, y); mk('pointerdown', 42, x + 60, y);
    mk('pointermove', 41, x - 120, y); mk('pointermove', 42, x + 120, y);
    mk('pointerup', 41, x - 120, y); mk('pointerup', 42, x + 120, y);
  }, [c2.x, c2.y]);
  const v3 = await view();
  const ratio0 = v2.w / v2.h, ratio1 = v3.w / v3.h;
  ok('双指捏合缩放且保持宽高比', v3.w < v2.w - 10 && Math.abs(ratio0 - ratio1) < 0.01, `w ${v2.w.toFixed(0)}->${v3.w.toFixed(0)} ratio ${ratio0.toFixed(3)}/${ratio1.toFixed(3)}`);

  // 桌面：Alt + 拖拽平移
  const vA = await view();
  const ctr = await page.evaluate(() => { const vb = document.getElementById('canvas').viewBox.baseVal; return { x: vb.x + vb.width * 0.5, y: vb.y + vb.height * 0.5 }; });
  const pA = await cv(ctr.x, ctr.y);
  await page.keyboard.down('Alt');
  await page.mouse.move(pA.x, pA.y); await page.mouse.down(); await page.mouse.move(pA.x + 160, pA.y, { steps: 6 }); await page.mouse.up();
  await page.keyboard.up('Alt');
  const vB = await view();
  ok('电脑端 Alt+拖拽可平移画布', Math.abs(vB.x - vA.x) > 50, `x ${vA.x.toFixed(0)} -> ${vB.x.toFixed(0)}`);

  /* ---------- 3. 滚轮行为切换 ---------- */
  await page.evaluate(() => { window.__app.frameAll(true); });
  const wheelBefore = await view();
  await page.evaluate(() => { window.__app.toggleWheelMode(); window.__app.toggleWheelMode(); });  // auto -> zoom -> pan
  const modeNow = await page.evaluate(() => window.__app.wheelMode);
  const pW = await cv(700, 330);
  await page.mouse.move(pW.x, pW.y); await page.mouse.wheel(0, 300); await page.waitForTimeout(120);
  const wheelAfter = await view();
  ok('滚轮可切换为平移模式', modeNow === 'pan' && Math.abs(wheelAfter.y - wheelBefore.y) > 20 && Math.abs(wheelAfter.w - wheelBefore.w) < 1, `mode=${modeNow} y ${wheelBefore.y.toFixed(0)}->${wheelAfter.y.toFixed(0)}`);
  await page.evaluate(() => { window.__app.toggleWheelMode(); window.__app.toggleWheelMode(); window.__app.toggleWheelMode(); });  // 回到 auto

  /* ---------- 4. 工具栏上下留白 ---------- */
  const shelfPad = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.shelf')); return { top: s.paddingTop, bottom: s.paddingBottom, h: document.querySelector('.shelf').getBoundingClientRect().height }; });
  ok('工具栏上下有留白', parseFloat(shelfPad.top) >= 3 && parseFloat(shelfPad.bottom) >= 3, JSON.stringify(shelfPad));

  /* ---------- 5. 注释：四角连线 + 折叠 ---------- */
  const ann = await page.evaluate(() => {
    const A = window.__app; A.loadScene();
    const a = A.addAnnotation(); a.text = '这个残差块需要注意通道数';
    A.selection.clear(); A.selection.add(a.id); A.refreshSelectionUI();
    const target = A.nodes.find(n => n.type === 'fc');
    a.targets = [target.id];
    A.refresh();
    const link = document.querySelector('#annG .ann-link');
    const handles = document.querySelectorAll('#annG .ann-corner').length;
    document.getElementById('aCollapsed').checked = true;
    document.getElementById('aCollapsed').dispatchEvent(new Event('change'));
    const collapsed = A.annotations[0].collapsed;
    const title = document.querySelector('#annG .ann-title');
    const code = A.generateCode('B');
    return { dotted: !!link, handles, collapsed, title: title ? title.textContent : null, codeHasTarget: /这个残差块/.test(code), targetId: A.annotations[0].targets[0] };
  });
  ok('注释可通过连线连接到节点', ann.dotted === true && !!ann.targetId, JSON.stringify(ann));
  ok('注释渲染出四角连线手柄', ann.handles === 4, JSON.stringify({ handles: ann.handles }));
  ok('注释可折叠成一行标题', ann.collapsed === true && !!ann.title, JSON.stringify({ collapsed: ann.collapsed, title: ann.title }));
  ok('文档模式包含注释内容', ann.codeHasTarget === true);
  const annPersist = await page.evaluate(() => {
    const A = window.__app; const p = JSON.stringify(A.projectPayload()); A.newProject();
    A.openProjectText(p, 'ann.nwr');
    return { collapsed: A.annotations[0] && A.annotations[0].collapsed, targets: A.annotations[0] && A.annotations[0].targets };
  });
  ok('注释折叠/连线状态随工程保存', annPersist.collapsed === true && Array.isArray(annPersist.targets) && annPersist.targets.length === 1, JSON.stringify(annPersist));

  /* ---------- 6. 导入子网络 ---------- */
  const subnet = await page.evaluate(() => {
    const A = window.__app; A.loadScene();
    const ns = A.nodes;
    A.selection.clear(); A.selection.add(ns[1].id); A.selection.add(ns[2].id); A.refreshSelectionUI();
    const payload = A.exportSubNetSelection();
    const beforeFn = A.fnLib.length, beforeNodes = A.nodes.length;
    const def = A.importSubNetText(JSON.stringify(payload), 'demo-subnet.nwr');
    const inst = A.nodes.find(n => n.type === 'fn' && n.fnId === (def && def.id));
    return {
      exported: !!payload, exportedNodes: payload ? payload.state.nodes.length : 0,
      fnGrew: A.fnLib.length === beforeFn + 1, instPlaced: !!inst, nodeDelta: A.nodes.length - beforeNodes,
      kind: def && def.kind, ins: def && def.inputs.length, outs: def && def.outputs.length
    };
  });
  ok('可把选中子图导出为 .nwr 子网络', subnet.exported && subnet.exportedNodes >= 2, JSON.stringify(subnet));
  ok('可把 .nwr 工程导入为子网络函数并放置实例', subnet.fnGrew && subnet.instPlaced && subnet.kind === 'graph' && subnet.ins >= 1 && subnet.outs >= 1, JSON.stringify(subnet));

  const nested = await page.evaluate(() => {
    const A = window.__app;
    const payload = JSON.stringify(A.projectPayload());   // 整个工程（含 fnA / fnB 两个函数）
    A.newProject();
    const def = A.importSubNetText(payload, 'whole.nwr');
    const nestedFns = A.fnLib.filter(f => f.kind === 'graph' && (f.nodes || []).some(n => n.type === 'fn'));
    const inst = A.nodes.find(n => n.type === 'fn' && n.fnId === (def && def.id));
    const inner = def && (def.nodes || []).filter(n => n.type === 'fn').map(n => n.fnId);
    const resolved = inner && inner.map(id => (A.fnLib.find(f => f.id === id) || {}).name);
    const code = A.generateCode('A');
    return { defKind: def && def.kind, hasFnNodes: nestedFns.length > 0, inst: !!inst, innerNames: resolved, codeOk: /class NGDNet/.test(code), libLen: A.fnLib.length };
  });
  ok('导入的工程保留内部函数嵌套关系', nested.hasFnNodes && nested.innerNames && nested.innerNames.length > 0, JSON.stringify(nested));

  const cyc = await page.evaluate(() => {
    const A = window.__app;
    const bad = { format: 'nwr-nn-project', version: 2, state: { nodes: [], edges: [], fnLib: [] } };
    const r = A.importSubNetText(JSON.stringify(bad), 'empty.nwr');
    return { res: r === null };
  });
  ok('非法子网络文件被拒绝', cyc.res === true);

  // 通过文件选择器完整走一遍“导入子网络”
  const payloadJson = await page.evaluate(() => {
    const A = window.__app; A.loadScene();
    const ns = A.nodes; A.selection.clear(); A.selection.add(ns[3].id); A.selection.add(ns[4].id); A.refreshSelectionUI();
    return JSON.stringify(A.exportSubNetSelection());
  });
  const tmpFile = path.join(__dirname, 'test_out', 'demo-subnet.nwr');
  fs.writeFileSync(tmpFile, payloadJson, 'utf8');
  const beforeImp = await page.evaluate(() => ({ f: window.__app.fnLib.length, n: window.__app.nodes.length }));
  await page.setInputFiles('#fileImportFn', tmpFile);
  await page.waitForTimeout(300);
  const afterImp = await page.evaluate(() => ({ f: window.__app.fnLib.length, n: window.__app.nodes.length, last: window.__app.fnLib[window.__app.fnLib.length - 1].name, kind: window.__app.fnLib[window.__app.fnLib.length - 1].kind }));
  ok('通过文件选择器导入 .nwr 子网络', afterImp.f === beforeImp.f + 1 && afterImp.kind === 'graph' && afterImp.n === beforeImp.n + 1, JSON.stringify({ beforeImp, afterImp }));

  /* ---------- 7. 报告侧栏可拖拽 ---------- */
  await page.click('#btnValidate'); await page.waitForTimeout(150);
  const drawerBefore = await page.evaluate(() => { const r = document.getElementById('reportDrawer').getBoundingClientRect(); return { w: r.width, top: r.top }; });
  const handle = await page.evaluate(() => { const r = document.getElementById('reportResize').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 120 }; });
  await page.mouse.move(handle.x, handle.y); await page.mouse.down(); await page.mouse.move(handle.x - 120, handle.y, { steps: 6 }); await page.mouse.up();
  const drawerW = await page.evaluate(() => document.getElementById('reportDrawer').getBoundingClientRect().width);
  ok('报告侧栏可拖拽调整宽度', drawerW > drawerBefore.w + 60, `${drawerBefore.w.toFixed(0)} -> ${drawerW.toFixed(0)}`);
  const head = await page.evaluate(() => { const r = document.getElementById('reportHead').getBoundingClientRect(); return { x: r.left + 120, y: r.top + 12 }; });
  await page.mouse.move(head.x, head.y); await page.mouse.down(); await page.mouse.move(head.x, head.y + 70, { steps: 6 }); await page.mouse.up();
  const drawerTop = await page.evaluate(() => document.getElementById('reportDrawer').getBoundingClientRect().top);
  ok('报告侧栏可拖拽上下移动', drawerTop > drawerBefore.top + 30, `${drawerBefore.top.toFixed(0)} -> ${drawerTop.toFixed(0)}`);

  /* ---------- 8. 多文件版本可用 ---------- */
  const page2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs2 = [];
  page2.on('pageerror', e => errs2.push(e.message));
  await page2.goto('file:///' + path.join(ROOT, 'app', 'index.html').replace(/\\/g, '/'));
  await page2.waitForTimeout(700);
  const multi = await page2.evaluate(() => window.__app ? window.__app.state : null);
  ok('多文件工程版本可正常运行', !!multi && multi.nodes === 7 && errs2.length === 0, JSON.stringify({ multi, errs2 }));
  const multiCss = await page2.evaluate(() => getComputedStyle(document.querySelector('.node') || document.body).fill);
  await page2.close();

  ok('本轮无运行时错误', errors.length === 0, errors.join(' | ').slice(0, 500));
  await browser.close();
  const fails = results.filter(r => !r.pass);
  console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
  if (fails.length) { console.log('FAILED:\n' + fails.map(f => f.name).join('\n')); process.exit(2); }
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
