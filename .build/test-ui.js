const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, 'test_out'); if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
const results = [];
function ok(name, cond, extra) { results.push({ name, pass: !!cond, extra: extra === undefined ? '' : String(extra) }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  const url = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
  await page.goto(url); await page.waitForTimeout(600);

  // helper: canvas -> client
  async function cv(x, y) { return await page.evaluate(([x, y]) => { const s = document.getElementById('canvas'); const p = s.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(s.getScreenCTM()); return { x: q.x, y: q.y }; }, [x, y]); }
  async function centerOfNode(id) { return await page.evaluate(id => { const el = document.querySelector(`[data-node-id="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, id); }
  async function vw() { return await page.evaluate(() => { const vb = document.getElementById('canvas').viewBox.baseVal; return { x: vb.x, y: vb.y, w: vb.width, h: vb.height }; }); }

  // 1 initial
  let st = await page.evaluate(() => window.__app.state);
  ok('initial nodes=7 edges=7 fnLib=2', st.nodes === 7 && st.edges === 7 && st.fnLib === 2, JSON.stringify(st));
  // validation on scene
  let issues = await page.evaluate(() => window.__app.validateArchitecture().map(i => i.severity + ':' + i.title + ':' + i.detail));
  ok('scene validation clean', issues.length === 0, JSON.stringify(issues));

  // 2 click node selects
  const n2 = await centerOfNode('n2');
  await page.mouse.click(n2.x, n2.y);
  let sel = await page.evaluate(() => [...window.__app.selection]);
  ok('click node selects', sel.length === 1 && sel[0] === 'n2', JSON.stringify(sel));

  // 3 blank click no marquee flash
  const blank = await cv(900, 600);
  await page.mouse.move(blank.x, blank.y);
  await page.mouse.down();
  await page.waitForTimeout(40);
  let mq1 = await page.evaluate(() => document.getElementById('marquee').style.display);
  await page.mouse.move(blank.x + 3, blank.y + 2);
  let mq2 = await page.evaluate(() => document.getElementById('marquee').style.display);
  await page.mouse.up();
  let mq3 = await page.evaluate(() => document.getElementById('marquee').style.display);
  sel = await page.evaluate(() => [...window.__app.selection]);
  ok('blank tap no marquee flash & clears selection', mq1 === 'none' && mq2 === 'none' && mq3 === 'none' && sel.length === 0, `${mq1}/${mq2}/${mq3} sel=${sel.length}`);

  // 4 marquee drag threshold shows marquee & selects nodes + edges
  const a = await cv(20, 140), b = await cv(1400, 440);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  let mq4 = await page.evaluate(() => { const m = document.getElementById('marquee'); return { disp: m.style.display, w: +m.getAttribute('width') }; });
  await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
  let selArr = await page.evaluate(() => [...window.__app.selection]);
  const app = await page.evaluate(() => ({ nodes: window.__app.nodes.map(n => n.id), edges: window.__app.edges.map(e => e.id) }));
  let sn = selArr.filter(id => app.nodes.includes(id)), se = selArr.filter(id => app.edges.includes(id));
  ok('marquee shows after threshold', mq4.disp === '' && mq4.w > 0, JSON.stringify(mq4));
  ok('marquee selects nodes and edges', sn.length >= 5 && se.length >= 5, `nodes=${sn.length} edges=${se.length}`);

  // 5 uncheck edges filter -> only nodes
  await page.click('#chkMarqueeEdges');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  selArr = await page.evaluate(() => [...window.__app.selection]);
  let se2 = selArr.filter(id => app.edges.includes(id));
  ok('marquee filter excludes edges', se2.length === 0 && selArr.length > 0, `sel=${selArr.length} edges=${se2.length}`);
  await page.click('#chkMarqueeEdges');
  let mf = await page.evaluate(() => JSON.stringify(window.__app && document.getElementById('chkMarqueeNodes').checked));
  ok('filter checkbox restored', mf === 'true', mf);

  // 6 node drag & infinite canvas (negative coords)
  // pan right by 500 px using pan tool so node n1 near left moves to right
  await page.evaluate(() => window.__app.setTool('pan'));
  const p0 = await cv(900, 600);
  const v0 = await vw();
  await page.mouse.move(p0.x, p0.y); await page.mouse.down(); await page.mouse.move(p0.x + 200, p0.y, { steps: 5 }); await page.mouse.up();
  const v1 = await vw();
  ok('pan changes view', Math.abs(v1.x - v0.x) > 100, `${v0.x.toFixed(1)} -> ${v1.x.toFixed(1)}`);
  await page.evaluate(() => window.__app.setTool('select'));
  const c1 = await centerOfNode('n1');
  await page.mouse.move(c1.x, c1.y); await page.mouse.down(); await page.mouse.move(c1.x - 650, c1.y, { steps: 10 }); await page.mouse.up();
  let pos = await page.evaluate(() => { const n = window.__app.findNode('n1'); return { x: n.x, y: n.y }; });
  ok('node drag allows negative canvas coords', pos.x < 0, JSON.stringify(pos));

  // 7 undo / redo
  await page.keyboard.press('Control+z'); await page.waitForTimeout(80);
  let posU = await page.evaluate(() => window.__app.findNode('n1').x);
  await page.keyboard.press('Control+y'); await page.waitForTimeout(80);
  let posR = await page.evaluate(() => window.__app.findNode('n1').x);
  ok('undo/redo restores node x', Math.abs(posU - 40) < 1 && Math.abs(posR - pos.x) < 1, `u=${posU} r=${posR} orig=${pos}`);

  // 8 wheel zoom at pointer keeps canvas point under cursor
  await page.evaluate(() => window.__app.frameAll(true));
  const cc = await page.evaluate(() => { const vb = document.getElementById('canvas').viewBox.baseVal; return { x: vb.x + vb.width * 0.5, y: vb.y + vb.height * 0.5 }; }); const wpt = await cv(cc.x, cc.y);
  const before = await vw();
  const cBefore = await page.evaluate(([x, y]) => window.__app.toCanvas(x, y), [wpt.x, wpt.y]);
  await page.mouse.move(wpt.x, wpt.y);
  await page.mouse.wheel(0, -400); await page.waitForTimeout(100);
  const after = await vw();
  const cAfter = await page.evaluate(([x, y]) => window.__app.toCanvas(x, y), [wpt.x, wpt.y]);
  ok('wheel zooms in', after.w < before.w - 10, `${before.w.toFixed(1)} -> ${after.w.toFixed(1)}`);
  ok('wheel zoom anchored near pointer', Math.abs(cBefore.x - cAfter.x) < 2 && Math.abs(cBefore.y - cAfter.y) < 2, `${cBefore.x.toFixed(1)}/${cAfter.x.toFixed(1)}`);

  // 9 zoom buttons
  await page.click('#zoomPct'); await page.waitForTimeout(50);
  let vz = await vw();
  ok('zoomPct resets to 100%', Math.abs(vz.w - 1400) < 1, vz.w.toFixed(1));
  const label = await page.textContent('#zoomPct');
  ok('zoom label 100%', label.trim() === '100%', label);
  await page.click('#zoomIn'); await page.waitForTimeout(50);
  let vz2 = await vw(); ok('zoomIn button zooms', vz2.w < vz.w - 50, `${vz.w.toFixed(0)} -> ${vz2.w.toFixed(0)}`);
  await page.click('#zoomOut'); await page.click('#zoomOut'); let vz3 = await vw(); ok('zoomOut button zooms out', vz3.w > vz.w + 50, `${vz3.w.toFixed(0)}`);
  await page.click('#zoomFit'); await page.waitForTimeout(50);

  // 10 pinch (synthetic two pointers)
  const vbP0 = await vw();
  const pc = await cv(700, 330);
  await page.evaluate(([x, y]) => {
    const svg = document.getElementById('canvas');
    const mk = (type, id, cx, cy) => svg.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', clientX: cx, clientY: cy, button: 0, isPrimary: id === 21 }));
    mk('pointerdown', 21, x - 60, y); mk('pointerdown', 22, x + 60, y);
    mk('pointermove', 21, x - 120, y); mk('pointermove', 22, x + 120, y);
  }, [pc.x, pc.y]);
  const vbP1 = await vw();
  await page.evaluate(([x, y]) => {
    const svg = document.getElementById('canvas');
    const mk = (type, id, cx, cy) => svg.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', clientX: cx, clientY: cy, button: 0 }));
    mk('pointerup', 21, x - 120, y); mk('pointerup', 22, x + 120, y);
  }, [pc.x, pc.y]);
  ok('pinch out zooms in', vbP1.w < vbP0.w - 50, `${vbP0.w.toFixed(0)} -> ${vbP1.w.toFixed(0)}`);
  await page.evaluate(() => window.__app.frameAll(true));

  // 11 link creation via drag between ports (new nodes from shelf)
  await page.evaluate(() => { window.__app.loadScene(); window.__app.frameAll(true); }); await page.waitForTimeout(50);
  const cnt0 = await page.evaluate(() => ({ n: window.__app.nodes.length, e: window.__app.edges.length }));
  await page.click('#shelfBasic [data-add="fc"]');
  const idA = await page.evaluate(() => [...window.__app.selection][0]);
  await page.evaluate(() => { const A = window.__app; const c = A.viewCenterCanvas(); const ns = A.nodes; const n = ns[ns.length - 1]; n.x = Math.round(c.x - 420); n.y = Math.round(c.y + 170); A.refresh(); });
  await page.click('#shelfBasic [data-add="fc"]');
  const idB = await page.evaluate(() => [...window.__app.selection][0]);
  await page.evaluate(() => { const A = window.__app; const c = A.viewCenterCanvas(); const ns = A.nodes; const n = ns[ns.length - 1]; n.x = Math.round(c.x + 40); n.y = Math.round(c.y + 170); A.refresh(); });
  const ports = await page.evaluate(([a, b]) => {
    const pa = document.querySelector(`[data-node-id="${a}"] .port[data-dir="out"]`); const pb = document.querySelector(`[data-node-id="${b}"] .port[data-dir="in"]`);
    const ra = pa.getBoundingClientRect(), rb = pb.getBoundingClientRect();
    return { ax: ra.left + ra.width / 2, ay: ra.top + ra.height / 2, bx: rb.left + rb.width / 2, by: rb.top + rb.height / 2 };
  }, [idA, idB]);
  await page.mouse.move(ports.ax, ports.ay); await page.mouse.down(); await page.mouse.move((ports.ax + ports.bx) / 2, ports.ay + 30, { steps: 5 }); await page.mouse.move(ports.bx, ports.by, { steps: 5 }); await page.mouse.up();
  const cnt1 = await page.evaluate(() => ({ n: window.__app.nodes.length, e: window.__app.edges.length }));
  let linked = await page.evaluate(([a, b]) => window.__app.edges.some(e => e.from === a && e.to === b), [idA, idB]);
  ok('shelf add + port drag link', cnt0.n + 2 === cnt1.n && linked, JSON.stringify({ cnt0, cnt1, linked }));

  // 12 edge click selection (fat hit area)
  const eMid = await page.evaluate(id => { const a = window.__app.findNode(id); const b = window.__app.findNode(id); const pe = document.querySelector(`[data-edge-group="${id}"] .edge`); if (!pe) return null; const p = pe.getPointAtLength(pe.getTotalLength() / 2); const s = document.getElementById('canvas').createSVGPoint(); s.x = p.x; s.y = p.y; const q = s.matrixTransform(document.getElementById('canvas').getScreenCTM()); return { x: q.x, y: q.y }; }, await page.evaluate(([a, b]) => window.__app.edges.find(e => e.from === a && e.to === b).id, [idA, idB]));
  await page.mouse.click(eMid.x, eMid.y);
  sel = await page.evaluate(() => [...window.__app.selection]);
  let edgeSelOk = await page.evaluate(([a, b]) => { const e = window.__app.edges.find(e => e.from === a && e.to === b); return [...window.__app.selection].includes(e.id); }, [idA, idB]);
  ok('click edge selects edge', edgeSelOk, JSON.stringify(sel));

  // 13 copy / paste
  await page.evaluate(id => { window.__app.selection.clear(); window.__app.selection.add(id); }, idA);
  const nBefore = await page.evaluate(() => window.__app.nodes.length);
  await page.evaluate(() => { window.__app.copySelection(); });
  await page.keyboard.press('Control+v'); await page.waitForTimeout(100);
  const nAfter = await page.evaluate(() => window.__app.nodes.length);
  ok('copy + Ctrl+V pastes node', nAfter === nBefore + 1, `${nBefore} -> ${nAfter}`);
  await page.keyboard.press('Escape');

  // 14 save/open project roundtrip
  const snap = await page.evaluate(() => { const p = window.__app.projectPayload(); window.__saved = JSON.stringify(p); return { n: p.state.nodes.length, e: p.state.edges.length }; });
  await page.evaluate(() => window.__app.newProject());
  const nNew = await page.evaluate(() => window.__app.nodes.length);
  const opened = await page.evaluate(() => window.__app.openProjectText(window.__saved, 'roundtrip.nwr'));
  const afterOpen = await page.evaluate(() => ({ n: window.__app.nodes.length, e: window.__app.edges.length, name: document.getElementById('projName').textContent }));
  ok('new project empties canvas', nNew === 0, nNew);
  ok('save/open .nwr roundtrip', opened === true && afterOpen.n === snap.n && afterOpen.e === snap.e && afterOpen.name === 'roundtrip.nwr', JSON.stringify({ snap, afterOpen }));

  // 15 group / align / annotation
  await page.evaluate(() => { const ns = window.__app.nodes; window.__app.selection.clear(); ns.slice(0, 3).forEach(n => window.__app.selection.add(n.id)); window.__app.refreshSelectionUI(); });
  const gOk = await page.evaluate(() => { const g = window.__app.createGroupFromSelection(); return g ? { id: g.id, m: g.members.length, w: g.w } : null; });
  ok('create group from selection', gOk && gOk.m === 3 && gOk.w > 100, JSON.stringify(gOk));
  const annOk = await page.evaluate(() => { const a = window.__app.addAnnotation(); return { id: a.id, w: a.w, h: a.h }; });
  ok('add annotation', annOk && annOk.w === 280 && annOk.h > 50, JSON.stringify(annOk));
  await page.evaluate(() => { const ns = window.__app.nodes; window.__app.selection.clear(); ns.slice(0, 3).forEach(n => window.__app.selection.add(n.id)); window.__app.refreshSelectionUI(); });
  const al = await page.evaluate(() => { window.__app.applyAlign('top'); const ns = [...window.__app.selection].map(id => window.__app.findNode(id)); return ns.map(n => n.y); });
  ok('align top aligns y', new Set(al).size === 1, JSON.stringify(al));

  // 16 errors check after interactions
  ok('no runtime errors after UI tests', errors.length === 0, errors.join(' | ').slice(0, 600));
  await page.screenshot({ path: path.join(OUT, 'after-ui.png') });
  await browser.close();
  const fails = results.filter(r => !r.pass);
  console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
  if (fails.length) { console.log('FAILED:', fails.map(f => f.name + ' :: ' + f.extra).join('\n')); process.exit(2); }
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
