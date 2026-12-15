import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto(process.env.URL || 'http://localhost:5199/'); await p.waitForTimeout(3000);
await p.click('#btnPlay'); await p.waitForTimeout(6000); await p.evaluate(() => window.__hakaya.pause());
await p.selectOption('#camMode', 'free');
const seekTo = (i, f) => p.evaluate(([i, f]) => { const d = window.__hakaya.director, e = d.timeline[i]; d.seek(e.start + (e.end - e.start) * f); return e.line.char; }, [i, f]);
await seekTo(1, 0.05);
await p.evaluate(() => { const c = window.__hakaya.stage.camera; c.position.set(-3, 2.6, 3); });
await p.click('#btnCamFrom');
await p.evaluate(() => { const c = window.__hakaya.stage.camera; c.position.set(3, 1.2, 2.5); });
await p.click('#btnCamTo');
console.log(await p.evaluate(() => JSON.stringify(window.__hakaya.project.scenes[0].lines[1].cam), ));
await p.selectOption('#camMode', 'director'); await p.evaluate(() => { const s = document.querySelector('#scrub'); s.dispatchEvent(new Event('input')); }); await p.waitForTimeout(1500); await p.evaluate(() => window.__hakaya.pause());
for (const f of [0.02, 0.5, 0.98]) {
  await seekTo(1, f); await p.waitForTimeout(600);
  console.log(f, await p.evaluate(() => window.__hakaya.stage.camera.position.toArray().map(v => v.toFixed(2)).join(',')), await p.locator('#lineInfo').innerText());
  await p.locator('#stage').screenshot({ path: `${SP}/cam_${f}.png` });
}
console.log(await p.locator('.line select[title="اللقطة"]').nth(1).inputValue().catch(e => 'nosel'));
await b.close();
