import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(3000);
console.log(await p.evaluate(() => { const sc = window.__hakaya.project.scenes[0]; sc.cast.push('vrm_sample');
  const L = sc.lines; L[0].prop = 'map'; L[0].action = 'show'; L[1].prop = 'finjan'; L[1].action = 'none'; L[2].char = 'vrm_sample'; L[2].prop = 'lantern'; L[2].action = 'none';
  L[3].char = L[0].char; L[3].action = 'give'; return L.slice(0, 4).map(l => l.char); }));
await p.locator('.scene-item').nth(1).click(); await p.waitForTimeout(400);
await p.locator('.scene-item').nth(0).click(); await p.waitForTimeout(8000);
for (const [i, f, cam] of [[0, 0.5, 'near0'], [2, 0.6, 'wide'], [3, 0.15, 'wide'], [3, 0.9, 'wide']]) {
  const r = await p.evaluate(([i, f, cam]) => { const d = window.__hakaya.director, e = d.timeline[i]; d.seek(e.start + (e.end - e.start) * f);
    d.manualCamera = true; const c = window.__hakaya.stage.camera;
    if (cam === 'wide') { c.position.set(0, 1.5, 4.6); c.lookAt(0, 1.0, 0); } else { const x = d.performers.get(e.line.char).root.position; c.position.set(x.x, 1.3, x.z + 2.2); c.lookAt(x.x, 1.0, x.z); }
    return [...d.performers].map(([id, q]) => id + ':' + (q.propAt(d.time) || '-')).join(' '); }, [i, f, cam]);
  await p.waitForTimeout(700);
  console.log(i, f, r);
  await p.locator('#stage').screenshot({ path: `${SP}/prop_${i}_${f}.png` });
}
await b.close();
