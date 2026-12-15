import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
await p.evaluate(() => window.__hakaya.director.seek(5));
const ids = ['none','bright','comic','memory','vintage','noir','dream','horror'];
for (const id of ids) {
  await p.evaluate((id) => window.__hakaya.stage.setLook(id), id); await p.waitForTimeout(500);
  await p.locator('#frame').screenshot({ path: `${SP}/look_${id}.png` });
}
// تبديل الإضاءة بعد الطابع لا يفسد الكسب
await p.evaluate(() => { const s = window.__hakaya.stage; s.setLook('dream'); s.setLighting('night'); s.setLighting('default'); s.setLook('none'); });
console.log('grade', await p.evaluate(() => window.__hakaya.stage.grade.uniforms.grade.value.toArray().map(v => +v.toFixed(3))), 'bloom', await p.evaluate(() => +window.__hakaya.stage.bloom.strength.toFixed(3)));
await b.close();
