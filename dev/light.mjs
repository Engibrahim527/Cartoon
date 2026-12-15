import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto(process.env.URL || 'http://localhost:5199/');
await p.waitForTimeout(4000);
for (const set of (process.env.SETS || 'garden,majlis').split(',')) {
  await p.selectOption('#tab-scenes label:has-text("الديكور") select', set);
  await p.waitForTimeout(2500);
  for (const m of ['default','morning','noon','golden','night','dramatic']) {
    await p.evaluate((m) => window.__hakaya.stage.setLighting(m), m);
    await p.waitForTimeout(400);
    await p.locator('#stage').screenshot({ path: `${SP}/l_${set}_${m}.png` });
  }
}
await b.close();
