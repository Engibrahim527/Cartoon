import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4500);
const tl = await p.evaluate(() => window.__hakaya.director.timeline.map(e => ({ c: e.line.char, s: e.shotType, l: e.listener, r: e.reaction, st: +e.start.toFixed(2), en: +e.end.toFixed(2) })));
console.log(JSON.stringify(tl));
const e = tl.find(x => x.r);
if (e) {
  const shots = [0.3, (e.r[0] + e.r[1]) / 2, 0.92];
  for (const [i, k] of shots.entries()) {
    await p.evaluate((t) => { const d = window.__hakaya.director; d.seek(t); d.forceCut = true; }, e.st + (e.en - e.st) * k);
    await p.waitForTimeout(700);
    await p.locator('#frame').screenshot({ path: `${SP}/react${i}.png` });
  }
}
await b.close();
