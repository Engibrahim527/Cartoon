import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(3000);
await p.evaluate(() => { const L = window.__hakaya.project.scenes[0].lines; L[1].action = 'approach'; L[2].action = 'step_back'; L[3].action = 'come_forward'; });
await p.locator('.scene-item').nth(1).click(); await p.waitForTimeout(400);
await p.locator('.scene-item').nth(0).click(); await p.waitForTimeout(7000);
for (const [i, f] of [[0, 0.9], [1, 0.95], [2, 0.95], [3, 0.95]]) {
  const r = await p.evaluate(([i, f]) => { const d = window.__hakaya.director, e = d.timeline[i]; d.seek(e.start + (e.end - e.start) * f);
    d.manualCamera = true; const c = window.__hakaya.stage.camera; c.position.set(0, 3.2, 5.5); c.lookAt(0, 0.8, 0);
    return e.line.char + ' ' + e.line.action + ' | ' + [...d.performers].map(([id, q]) => id + ':' + q.root.position.x.toFixed(2) + ',' + q.root.position.z.toFixed(2)).join(' '); }, [i, f]);
  await p.waitForTimeout(500); console.log(i, r);
  await p.locator('#stage').screenshot({ path: `${SP}/mv_${i}.png` });
}
// seek backwards must restore
console.log(await p.evaluate(() => { const d = window.__hakaya.director; d.seek(0.5); d.update(0, 0.016); return [...d.performers].map(([id, q]) => id + ':' + q.root.position.x.toFixed(2) + ',' + q.root.position.z.toFixed(2)).join(' '); }));
await b.close();
