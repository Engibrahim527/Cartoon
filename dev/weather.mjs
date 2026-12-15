import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto(process.env.URL || 'http://localhost:5199/'); if (process.env.WIDE) await p.evaluate(() => window.__WIDE = 1); await p.waitForTimeout(3000);
const cases = (process.env.CASES || 'forest:rain,forest:storm,garden:snow,desert:sand,forest:fireflies,garden:leaves,garden:petals,majlis:dust,beach:bubbles,souq:confetti').split(',');
for (const c of cases) {
  const [set, w] = c.split(':');
  await p.evaluate(([set, w]) => { const sc = window.__hakaya.project.scenes[0]; sc.set = set; sc.weather = w; if (w === 'fireflies') sc.lighting = 'night'; else delete sc.lighting; }, [set, w]);
  await p.locator('.scene-item').nth(1).click(); await p.waitForTimeout(400);
  await p.locator('.scene-item').nth(0).click(); await p.waitForTimeout(4500);
  await p.evaluate(() => { const d = window.__hakaya.director; d.seek(d.timeline[1].start + 1.0); if (window.__WIDE) { d.manualCamera = true; const c = window.__hakaya.stage.camera; c.position.set(0, 1.6, 6.5); c.lookAt(0, 1, 0); } });
  if (w === 'storm') await p.evaluate(() => { const d = window.__hakaya.director; for (let t = 1; t < 7; t += 0.02) { const s = window.__hakaya.stage; s.weather.update(t); if (s.weather.flash > 0.9) { d.seek(t); break; } } });
  await p.waitForTimeout(900);
  console.log(c, await p.evaluate(() => [window.__hakaya.stage.weather.mode, window.__hakaya.stage.weather.flash.toFixed(2)]));
  await p.locator('#stage').screenshot({ path: `${SP}/w_${w}.png` });
}
await b.close();
