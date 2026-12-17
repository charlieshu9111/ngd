const { chromium } = require('playwright-core');
const path = require('path');
const results = [];
function ok(name, cond, extra) { results.push({ name, pass: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + String(extra).slice(0, 250) : '')); }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  await page.goto('file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/'));
  await page.waitForTimeout(500);

  const brand = await page.evaluate(() => ({
    title: document.title,
    logo: (document.querySelector('.menu-logo b') || {}).textContent,
    subtitle: [...document.querySelectorAll('.menu-right span')].map(s => s.textContent).join(' | '),
    projDefault: document.getElementById('projName').textContent
  }));
  ok('页面标题为 NGD · Neural Graph Designer', brand.title === 'NGD · Neural Graph Designer', brand.title);
  ok('左上角标识为 NGD', brand.logo === 'NGD', brand.logo);
  ok('右上角显示 Neural Graph Designer 与版本', /Neural Graph Designer/.test(brand.subtitle) && /v2\.2/.test(brand.subtitle), brand.subtitle);
  ok('默认工程名为 未命名.ngd', brand.projDefault === '未命名.ngd', brand.projDefault);

  const fmt = await page.evaluate(() => {
    const A = window.__app;
    const p = A.projectPayload();
    const w = A.buildWeightsPayload();
    const code = A.generateCode('A');
    return {
      fmt: p.format, app: p.app, wfmt: w.format, wmodel: w.model,
      hasNGD: /class NGDNet/.test(code) && /model = NGDNet\(\)/.test(code),
      hasNWR: /NWR/.test(code),
      header: code.split('\n')[0]
    };
  });
  ok('工程文件格式标识为 ngd-project', fmt.fmt === 'ngd-project' && fmt.app === 'NGD', JSON.stringify({ fmt: fmt.fmt, app: fmt.app }));
  ok('权重文件格式标识为 ngd-weights', fmt.wfmt === 'ngd-weights' && fmt.wmodel === 'NGDNet', JSON.stringify({ wfmt: fmt.wfmt, wmodel: fmt.wmodel }));
  ok('生成的 Python 使用 NGDNet 且无 NWR 残留', fmt.hasNGD && !fmt.hasNWR, fmt.header);

  // 保存文件名的扩展名
  const saveName = await page.evaluate(() => {
    const A = window.__app;
    A.projectName = 'demo';
    let captured = null;
    const origCreate = document.createElement.bind(document);
    document.createElement = (tag) => { const el = origCreate(tag); if (tag === 'a') { const origClick = el.click.bind(el); el.click = () => { captured = el.download; }; } return el; };
    A.saveProject();
    document.createElement = origCreate;
    return captured;
  });
  ok('保存工程使用 .ngd 扩展名', /\.ngd$/.test(String(saveName)), saveName);

  const legacy = await page.evaluate(() => {
    const A = window.__app;
    const legacyPayload = { format: 'nwr-nn-project', version: 2, app: 'NWR-NN', state: { nodes: [{ id: 'n1', type: 'io', role: 'in', x: 0, y: 0, shape: '1×4' }], edges: [], fnLib: [], actLib: {}, fanoutGroups: [], groups: [], annotations: [] } };
    const okOpen = A.openProjectText(JSON.stringify(legacyPayload), 'old.nwr');
    const clipLegacy = JSON.stringify({ format: 'nwr-nn-clip', version: 2, nodes: [{ id: 'n9', type: 'fc', x: 0, y: 0, w: 100, h: 50, label: 'Legacy', params: { in: 2, hidden: '', out: 2 } }], edges: [], fanoutGroups: [] });
    return { okOpen, nodes: A.nodes.length };
  });
  ok('仍可打开旧版 .nwr 工程文件（向后兼容）', legacy.okOpen === true && legacy.nodes === 1, JSON.stringify(legacy));

  const legacyClip = await page.evaluate(() => {
    const A = window.__app; A.loadScene();
    const before = A.nodes.length;
    const clip = { format: 'nwr-nn-clip', version: 2, nodes: [{ id: 'nX', type: 'fc', x: 10, y: 10, w: 100, h: 50, label: 'LegacyClip', params: { in: 2, hidden: '', out: 2 } }], edges: [], fanoutGroups: [] };
    A.pasteClipboard(clip);
    return { before, after: A.nodes.length };
  });
  ok('仍可粘贴旧版剪贴板内容', legacyClip.after === legacyClip.before + 1, JSON.stringify(legacyClip));

  const menus = await page.evaluate(() => {
    const txt = [...document.querySelectorAll('[data-cmd]')].map(b => b.textContent).join(' | ');
    return { hasNwr: /\.nwr(?!\w)/.test(txt), hasNgd: /\.ngd/.test(txt), sample: txt.split(' | ').filter(t => /\.ngd|\.ngdw/.test(t)).slice(0, 6) };
  });
  ok('菜单与工具栏文案已改用 .ngd / .ngdw', menus.hasNgd && !menus.hasNwr, JSON.stringify(menus.sample));

  ok('无运行时错误', errors.length === 0, errors.join(' | ').slice(0, 400));
  await browser.close();
  const fails = results.filter(r => !r.pass);
  console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
  if (fails.length) { console.log('FAILED:\n' + fails.map(f => f.name).join('\n')); process.exit(2); }
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
