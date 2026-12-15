import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text().slice(0,300)); });
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4000);
await p.click('[data-tab="scenes"]').catch(()=>{});
for (const id of (process.env.IDS || 'underwater,snow,kitchen,library').split(',')) {
  await p.selectOption('#tab-scenes select >> nth=0', id); await p.waitForTimeout(3500);
  await p.evaluate(() => window.__hakaya.director.seek(1.2)); await p.waitForTimeout(1200);
  await p.locator('#frame').screenshot({ path: `${SP}/set_${id}.png` });
}
await b.close();
