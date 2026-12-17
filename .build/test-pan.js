const { chromium } = require('playwright-core'); const path=require('path');
const results=[]; function ok(n,c,x){results.push({n,pass:!!c});console.log((c?'PASS ':'FAIL ')+n+(x!==undefined?' :: '+String(x).slice(0,200):''));}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto('file:///'+path.resolve(__dirname,'..','index.html').replace(/\\/g,'/')); await page.waitForTimeout(500);
 const view=async()=>await page.evaluate(()=>window.__app.state.view);
 const ctr=async()=>{const c=await page.evaluate(()=>{const vb=document.getElementById('canvas').viewBox.baseVal;return {x:vb.x+vb.width*0.5,y:vb.y+vb.height*0.5}});
   return await page.evaluate(([x,y])=>{const s=document.getElementById('canvas');const p=s.createSVGPoint();p.x=x;p.y=y;const q=p.matrixTransform(s.getScreenCTM());return {x:q.x,y:q.y}},[c.x,c.y]);};
 // 双指向下滚 → 视野向下（y 增大），内容向上移动
 await page.evaluate(()=>window.__app.frameAll(true));
 const c=await ctr(); await page.mouse.move(c.x,c.y);
 let v0=await view(); await page.mouse.wheel(0,120); await page.waitForTimeout(120); let v1=await view();
 ok('触控板向下滚 → 画布内容向上移动（视野 y 增大）', v1.y>v0.y+5 && Math.abs(v1.w-v0.w)<1, `y ${v0.y.toFixed(1)} -> ${v1.y.toFixed(1)}`);
 await page.mouse.wheel(0,-120); await page.waitForTimeout(120); let v2=await view();
 ok('触控板向上滚 → 反向移动', v2.y<v1.y-5, `y ${v1.y.toFixed(1)} -> ${v2.y.toFixed(1)}`);
 // 横向
 await page.mouse.wheel(-120,0); await page.waitForTimeout(120); let v3=await view();
 ok('触控板向左滚 → 视野向左（x 减小）', v3.x<v2.x-5, `x ${v2.x.toFixed(1)} -> ${v3.x.toFixed(1)}`);
 // 捏合灵敏度：ctrl+滚轮 少量增量 → 更明显缩放
 await page.evaluate(()=>window.__app.frameAll(true));
 const v4=await view();
 await page.keyboard.down('Control'); await page.mouse.wheel(0,30); await page.keyboard.up('Control'); await page.waitForTimeout(120);
 const v5=await view();
 const ratioCtrl=Math.abs(Math.log(v5.w/v4.w));
 ok('触控板捏合（Ctrl+滚轮）灵敏度提高', ratioCtrl>0.08, `w ${v4.w.toFixed(0)} -> ${v5.w.toFixed(0)} (ln ratio ${ratioCtrl.toFixed(3)})`);
 // 触屏双指捏合灵敏度
 await page.evaluate(()=>{window.__app.frameAll(true);});
 const v6=await view();
 await page.evaluate(([x,y])=>{
   const svg=document.getElementById('canvas');
   const mk=(t,id,cx,cy)=>svg.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:id,pointerType:'touch',clientX:cx,clientY:cy,button:0,isPrimary:id===51}));
   mk('pointerdown',51,x-100,y); mk('pointerdown',52,x+100,y);
   mk('pointermove',51,x-112,y); mk('pointermove',52,x+112,y);   // 仅 12% 张开
   mk('pointerup',51,x-112,y); mk('pointerup',52,x+112,y);
 },[c.x,c.y]);
 const v7=await view();
 const ratioPinch=Math.abs(Math.log(v7.w/v6.w));
 ok('触屏双指捏合灵敏度提高（小幅张开即明显放大）', ratioPinch>0.15, `w ${v6.w.toFixed(0)} -> ${v7.w.toFixed(0)} (ln ratio ${ratioPinch.toFixed(3)})`);
 await browser.close();
 const f=results.filter(r=>!r.pass);
 console.log(`\nSUMMARY: ${results.length-f.length}/${results.length} passed`);
 if(f.length)process.exit(2);
})().catch(e=>{console.error('CRASH',e);process.exit(1)});
