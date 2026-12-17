const { chromium } = require('playwright-core'); const path=require('path');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const page=await ctx.newPage(); const errors=[];
 page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('file:///'+path.resolve(__dirname,'..','index.html').replace(/\\/g,'/')); await page.waitForTimeout(600);
 console.log('state', await page.evaluate(()=>JSON.stringify(window.__app.state)));
 console.log('errors', JSON.stringify(errors));
 await page.screenshot({path:path.join(__dirname,'test_out','mobile.png')});
 // tap blank -> no marquee flash, mobile tabs
 await page.tap('.mobile-tabs button[data-panel="right"]'); await page.waitForTimeout(150);
 const showRight=await page.evaluate(()=>document.body.classList.contains('show-right'));
 await page.tap('.mobile-tabs button[data-panel="center"]'); await page.waitForTimeout(100);
 const cleared=await page.evaluate(()=>!document.body.classList.contains('show-right')&&!document.body.classList.contains('show-left'));
 console.log('tabs', JSON.stringify({showRight,cleared}));
 // tap on blank canvas
 const box=await page.evaluate(()=>{const r=document.getElementById('canvas').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*0.8};});
 await page.touchscreen.tap(box.x,box.y); await page.waitForTimeout(120);
 const mq=await page.evaluate(()=>document.getElementById('marquee').style.display);
 console.log('marquee after tap', mq);
 // zoom buttons
 await page.tap('#zoomIn'); await page.waitForTimeout(80);
 console.log('zoom after tap', await page.textContent('#zoomPct'));
 console.log('errors2', JSON.stringify(errors));
 await browser.close();
})();
