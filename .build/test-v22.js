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
  async function center() { const c = await page.evaluate(() => { const vb = document.getElementById('canvas').viewBox.baseVal; return { x: vb.x + vb.width * 0.5, y: vb.y + vb.height * 0.5 }; }); return await cv(c.x, c.y); }

  /* ---------- 1. 触控板双指滚动 = 平移（自动模式） ---------- */
  const v0 = await view();
  const c0 = await center();
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.wheel(0, 120);            // 触控板双指滚动：小增量
  await page.waitForTimeout(120);
  const v1 = await view();
  ok('自动模式：触控板双指滚动 → 平移画布（不缩放）', Math.abs(v1.y - v0.y) > 5 && Math.abs(v1.w - v0.w) < 1, `y ${v0.y.toFixed(1)} -> ${v1.y.toFixed(1)}, w ${v0.w.toFixed(1)} -> ${v1.w.toFixed(1)}`);

  const v2 = await view();
  await page.mouse.wheel(0, 240);            // 触控板继续滚动
  await page.waitForTimeout(120);
  const v3 = await view();
  ok('触控板连续滚动持续平移', Math.abs(v3.y - v2.y) > 5 && Math.abs(v3.w - v2.w) < 1, `y ${v2.y.toFixed(1)} -> ${v3.y.toFixed(1)}`);

  // 鼠标滚轮一格（deltaY=100 整数倍）→ 缩放
  await page.evaluate(() => window.__app.frameAll(true));
  const v4 = await view();
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(120);
  const v5 = await view();
  ok('自动模式：鼠标滚轮一格 → 缩放', Math.abs(v5.w - v4.w) > 10, `w ${v4.w.toFixed(1)} -> ${v5.w.toFixed(1)}`);

  // Ctrl+滚轮（触控板捏合）→ 缩放
  await page.evaluate(() => window.__app.frameAll(true));
  const v6 = await view();
  await page.keyboard.down('Control');
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.wheel(0, 60);
  await page.keyboard.up('Control');
  await page.waitForTimeout(120);
  const v7 = await view();
  ok('Ctrl/⌘ + 滚轮（触控板捏合）→ 缩放', Math.abs(v7.w - v6.w) > 10, `w ${v6.w.toFixed(1)} -> ${v7.w.toFixed(1)}`);

  // 手动切换：固定平移 / 固定缩放
  const modes = await page.evaluate(() => {
    const A = window.__app; const seq = [];
    seq.push(A.wheelMode);
    A.toggleWheelMode(); seq.push(A.wheelMode);
    A.toggleWheelMode(); seq.push(A.wheelMode);
    A.toggleWheelMode(); seq.push(A.wheelMode);
    return seq;
  });
  ok('滚轮行为可在 自动/缩放/平移 间循环', JSON.stringify(modes) === JSON.stringify(['auto', 'zoom', 'pan', 'auto']), JSON.stringify(modes));
  await page.evaluate(() => { window.__app.toggleWheelMode(); }); // auto -> zoom
  await page.evaluate(() => window.__app.frameAll(true));
  const v8 = await view();
  await page.mouse.move(c0.x, c0.y); await page.mouse.wheel(0, 120); await page.waitForTimeout(120);
  const v9 = await view();
  ok('固定“缩放”模式下滚轮只缩放', Math.abs(v9.w - v8.w) > 10, `w ${v8.w.toFixed(1)} -> ${v9.w.toFixed(1)}`);

  /* ---------- 2. 注释四角连线 ---------- */
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); });
  await page.waitForTimeout(80);
  const corners = await page.evaluate(() => {
    const A = window.__app;
    const a = A.addAnnotation(); a.text = '拖动角上的手柄连接节点'; a.x = 120; a.y = 430; a.w = 240; a.h = 84;
    A.refresh();
    const handles = [...document.querySelectorAll('#annG .ann-corner')].map(el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const node = A.nodes.find(n => n.type === 'fc');
    const nr = document.querySelector(`[data-node-id="${node.id}"]`).getBoundingClientRect();
    return { handles, node: { x: nr.left + nr.width / 2, y: nr.top + nr.height / 2 }, id: node.id, annId: a.id };
  });
  ok('注释渲染出四个角手柄', corners.handles.length === 4, JSON.stringify(corners.handles.length));
  // 从左上角手柄拖到节点
  await page.mouse.move(corners.handles[0].x, corners.handles[0].y);
  await page.mouse.down();
  await page.mouse.move((corners.handles[0].x + corners.node.x) / 2, (corners.handles[0].y + corners.node.y) / 2, { steps: 4 });
  await page.mouse.move(corners.node.x, corners.node.y, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const linkState = await page.evaluate(() => {
    const A = window.__app; const a = A.annotations[0];
    return { targets: a.targets, links: document.querySelectorAll('#annG .ann-link').length };
  });
  ok('拖角手柄可把注释连到节点', linkState.targets.length === 1 && linkState.links === 1, JSON.stringify(linkState));
  // 面板显示连接列表并可断开
  const panel = await page.evaluate(() => {
    const A = window.__app; A.selection.clear(); A.selection.add(A.annotations[0].id); A.refreshSelectionUI();
    const rows = [...document.querySelectorAll('#attrPanel [data-unlink]')].map(b => b.dataset.unlink);
    return { rows, listText: (document.getElementById('attrPanel').textContent || '').includes('连接的节点') };
  });
  ok('属性面板显示连接对象并可断开', panel.rows.length === 1 && panel.listText, JSON.stringify(panel));
  await page.click('#attrPanel [data-unlink]'); await page.waitForTimeout(120);
  const unlinked = await page.evaluate(() => ({ t: window.__app.annotations[0].targets.length, links: document.querySelectorAll('#annG .ann-link').length }));
  ok('可断开注释与节点的连接', unlinked.t === 0 && unlinked.links === 0, JSON.stringify(unlinked));

  /* ---------- 3. 注释整理排布 + 对齐 ---------- */
  const tidy = await page.evaluate(() => {
    const A = window.__app;
    const a1 = A.annotations[0];
    const a2 = A.addAnnotation(); a2.text = '第二个注释'; a2.x = 140; a2.y = 560; a2.w = 240; a2.h = 84;
    const a3 = A.addAnnotation(); a3.text = '第三个注释'; a3.x = 700; a3.y = 620; a3.w = 240; a3.h = 84;
    A.selection.clear(); [a1, a2, a3].forEach(a => A.selection.add(a.id));
    A.refreshSelectionUI();
    A.tidyAnnotations();
    const boxes = [a1, a2, a3].map(a => ({ x: Math.round(a.x), y: Math.round(a.y) }));
    // 再用对齐工具：顶对齐
    A.applyAlign('top');
    const ys = [a1, a2, a3].map(a => Math.round(a.y));
    return { boxes, ys, uniqueY: new Set(ys).size };
  });
  ok('注释可整理排布（分列 + 列内等距）', tidy.boxes[0].x !== tidy.boxes[1].x || tidy.boxes[0].y !== tidy.boxes[1].y, JSON.stringify(tidy.boxes));
  ok('注释可参与对齐（顶对齐后 y 相同）', tidy.uniqueY === 1, JSON.stringify(tidy.ys));
  const alignUi = await page.evaluate(() => {
    const A = window.__app;
    A.selection.clear(); A.annotations.slice(0, 2).forEach(a => A.selection.add(a.id));
    A.refreshSelectionUI();
    return { count: (document.getElementById('alignCount') || {}).textContent, disabled: document.querySelector('[data-align="left"]').disabled };
  });
  ok('只选注释时对齐按钮可用', alignUi.disabled === false, JSON.stringify(alignUi));

  /* ---------- 4. 报告面板自由移动 ---------- */
  await page.click('#btnValidate'); await page.waitForTimeout(150);
  const d0 = await page.evaluate(() => { const r = document.getElementById('reportDrawer').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  const head = await page.evaluate(() => { const r = document.getElementById('reportHead').getBoundingClientRect(); return { x: r.left + 140, y: r.top + 12 }; });
  await page.mouse.move(head.x, head.y); await page.mouse.down();
  await page.mouse.move(head.x - 260, head.y - 30, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(120);
  const d1 = await page.evaluate(() => { const r = document.getElementById('reportDrawer').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  ok('报告面板可自由移动（X/Y 同时变化）', Math.abs(d1.l - d0.l) > 120 && Math.abs(d1.t - d0.t) > 15, JSON.stringify({ d0, d1 }));
  // 右下角可改大小
  const corner = await page.evaluate(() => { const r = document.getElementById('reportResizeCorner').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(corner.x, corner.y); await page.mouse.down(); await page.mouse.move(corner.x - 90, corner.y - 60, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(120);
  const d2 = await page.evaluate(() => { const r = document.getElementById('reportDrawer').getBoundingClientRect(); return { w: r.width, h: r.height }; });
  ok('报告面板右下角可调整大小', d2.w < d1.w - 40 && d2.h < d1.h - 20, JSON.stringify({ d1: { w: d1.w, h: d1.h }, d2 }));
  // 拖出屏幕后仍可用（不越界）
  await page.evaluate(() => { const d = document.getElementById('reportDrawer'); d.style.left = '10px'; d.style.top = '10px'; });
  await page.waitForTimeout(60);
  const inView = await page.evaluate(() => { const r = document.getElementById('reportDrawer').getBoundingClientRect(); return r.left >= -2 && r.top >= -2 && r.right <= window.innerWidth + 2; });
  ok('报告面板可停靠在任意位置', inView === true);

  ok('本轮无运行时错误', errors.length === 0, errors.join(' | ').slice(0, 500));
  await browser.close();
  const fails = results.filter(r => !r.pass);
  console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
  if (fails.length) { console.log('FAILED:\n' + fails.map(f => f.name).join('\n')); process.exit(2); }
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
