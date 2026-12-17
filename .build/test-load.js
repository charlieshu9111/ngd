const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  const url = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
  await page.goto(url);
  await page.waitForTimeout(700);
  const state = await page.evaluate(() => window.__app ? window.__app.state : null);
  console.log('STATE', JSON.stringify(state));
  console.log('ERRORS', JSON.stringify(errors, null, 1));
  await page.screenshot({ path: path.join(__dirname, 'shot-initial.png') });
  await browser.close();
})();
