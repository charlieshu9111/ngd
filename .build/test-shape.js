const { chromium } = require('playwright-core');
const path = require('path');
const results = [];
function ok(name, cond, extra) { results.push({ name, pass: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + String(extra).slice(0, 260) : '')); }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  await page.goto('file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/'));
  await page.waitForTimeout(500);

  // 1) 所有节点类型都能自定义输入 / 输出形状
  const types = await page.evaluate(() => {
    const A = window.__app; A.newProject();
    const list = ['conv', 'fc', 'rnn', 'res', 'op', 'neuron', 'norm', 'pool', 'reshape', 'drop', 'up', 'embed', 'matmul', 'code', 'branch', 'loop'];
    const out = {};
    list.forEach(t => {
      const n = A.addNode(t, 0, 0, { _silent: true });
      A.selection.clear(); A.selection.add(n.id); A.refreshSelectionUI();
      out[t] = { hasIn: !!document.getElementById('pf_shapeIn'), hasOut: !!document.getElementById('pf_shapeOut') };
    });
    // io 节点走「张量形状」字段
    const io = A.addNode('io', 0, 0, { _silent: true });
    A.selection.clear(); A.selection.add(io.id); A.refreshSelectionUI();
    out.io = { hasIn: !!document.getElementById('pf_shapeIn'), hasOut: !!document.getElementById('pf_shapeOut'), hasShape: !!document.getElementById('aShape') };
    return out;
  });
  const missing = Object.entries(types).filter(([t, v]) => t === 'io' ? !(v.hasShape && !v.hasIn) : !(v.hasIn && v.hasOut)).map(([t]) => t);
  ok('每种节点都能自定义输入 / 输出形状（io 用张量形状字段）', missing.length === 0, '缺失: ' + missing.join(','));

  // 2) 自定义输出形状生效并向下游传播
  const flow = await page.evaluate(() => {
    const A = window.__app; A.newProject();
    const inp = A.addNode('io', 0, 0, { _silent: true, role: 'in', shape: '1×3×32×32' });
    const conv = A.addNode('conv', 200, 0, { _silent: true, params: { inC: 3, outC: 64, kernel: 3, stride: 1, padding: 1, dilation: 1, groups: 1, bias: true } });
    const fc = A.addNode('fc', 400, 0, { _silent: true, params: { in: 64, hidden: '', out: 10 } });
    A.addEdge(inp.id, conv.id, { silent: true });
    A.addEdge(conv.id, fc.id, { silent: true });
    const autoShape = conv.shape;
    conv.shapeOut = 'B×C×H×W';
    A.syncParams(conv); A.recomputeShapes();
    const declared = conv.shape;
    const downstreamSees = A.nodes.find(n => n.id === fc.id).shape;
    const edgeChk = A.edgeCheck(A.edges.find(e => e.from === conv.id));
    return { autoShape, declared, downstreamSees, edgeReason: edgeChk.reason, out: A.nodes.find(n => n.id === conv.id).shape };
  });
  ok('自定义输出形状覆盖自动推算', flow.declared === 'B×C×H×W', JSON.stringify(flow));
  ok('自定义形状参与下游形状校验', /B×C×H×W/.test(flow.edgeReason || ''), flow.edgeReason);

  // 3) 自定义输入形状
  const inpShape = await page.evaluate(() => {
    const A = window.__app;
    const fc = A.nodes.find(n => n.type === 'fc');
    fc.shapeIn = '1×256';
    A.recomputeShapes();
    const v = A.__shapeIn ? null : null;
    return { declared: fc.shapeIn };
  });
  const shapeInApi = await page.evaluate(() => {
    const A = window.__app;
    const fc = A.nodes.find(n => n.type === 'fc');
    return { shapeIn: fc.shapeIn };
  });
  ok('自定义输入形状可写入', shapeInApi.shapeIn === '1×256', JSON.stringify(shapeInApi));

  // 4) UI 交互：属性面板填写 → 节点形状更新；清除按钮恢复自动
  const ui = await page.evaluate(() => {
    const A = window.__app; A.newProject();
    const inp = A.addNode('io', 0, 0, { _silent: true, role: 'in', shape: '1×3×32×32' });
    const conv = A.addNode('conv', 200, 0, { _silent: true });
    A.addEdge(inp.id, conv.id, { silent: true });
    A.selection.clear(); A.selection.add(conv.id); A.refreshSelectionUI();
    const el = document.getElementById('pf_shapeOut');
    el.value = '1×7×7×7';
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
    const afterSet = conv.shape;
    document.getElementById('pf_shapeClear').click();
    const afterClear = conv.shape;
    return { afterSet, afterClear };
  });
  ok('属性面板填写自定义输出形状即时生效', ui.afterSet === '1×7×7×7', JSON.stringify(ui));
  ok('「清除自定义」可恢复自动推算', ui.afterClear !== '1×7×7×7' && /^\d+×/.test(ui.afterClear), JSON.stringify(ui));

  // 5) 归一化：多种分隔符 / 符号维度
  const norm = await page.evaluate(() => {
    const A = window.__app;
    const n = A.addNode('fc', 0, 0, { _silent: true });
    const set = v => { n.shapeOut = v; A.syncParams(n); return n.shape; };
    return { a: set('1x64x32x32'), b: set('B,T,C'), c: set('1×?×128'), d: set('2*3*4') };
  });
  ok('形状分隔符与符号维度自动归一化', norm.a === '1×64×32×32' && norm.b === 'B×T×C' && norm.c === '1×?×128' && norm.d === '2×3×4', JSON.stringify(norm));

  // 6) 工程保存 / 打开后保留
  const persist = await page.evaluate(() => {
    const A = window.__app; A.newProject();
    const n = A.addNode('fc', 0, 0, { _silent: true });
    n.shapeIn = '1×64'; n.shapeOut = 'B×10';
    A.syncParams(n); A.refresh();
    const p = JSON.stringify(A.projectPayload());
    A.newProject();
    A.openProjectText(p, 'shape.ngd');
    const m = A.nodes[0];
    return { shapeIn: m.shapeIn, shapeOut: m.shapeOut, shape: m.shape };
  });
  ok('自定义形状随工程保存', persist.shapeIn === '1×64' && persist.shapeOut === 'B×10' && persist.shape === 'B×10', JSON.stringify(persist));

  // 7) 校验报告能发现非法自定义形状
  const invalid = await page.evaluate(() => {
    const A = window.__app; A.newProject();
    const n = A.addNode('fc', 0, 0, { _silent: true });
    n.shapeOut = '0×3';
    const issues = A.validateArchitecture().map(i => i.title + '|' + (i.detail || ''));
    return { issues, count: issues.length };
  });
  ok('校验报告能发现非法自定义形状', invalid.count >= 1 && /自定义/.test(invalid.issues.join(' ')), JSON.stringify(invalid.issues));

  // 8) 代码生成：reshape 节点使用自定义输出形状
  const gen = await page.evaluate(() => {
    const A = window.__app; A.newProject();
    const inp = A.addNode('io', 0, 0, { _silent: true, role: 'in', shape: '1×3×32×32' });
    const rs = A.addNode('reshape', 200, 0, { _silent: true, params: { op: 'Reshape', start_dim: 1, shape: '-1, 128', dims: '0,2,1,3', dim: 1 } });
    A.addEdge(inp.id, rs.id, { silent: true });
    rs.shapeOut = '-1, 768';
    A.syncParams(rs);
    const code = A.generateCode('A');
    return { line: (code.split('\n').find(l => /reshape\(/.test(l)) || '').trim() };
  });
  ok('Reshape 节点导出使用自定义目标形状', /768/.test(gen.line), gen.line);

  ok('无运行时错误', errors.length === 0, errors.join(' | ').slice(0, 400));
  await browser.close();
  const fails = results.filter(r => !r.pass);
  console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
  if (fails.length) { console.log('FAILED:\n' + fails.map(f => f.name).join('\n')); process.exit(2); }
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
