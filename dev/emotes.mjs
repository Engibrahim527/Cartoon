import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(3000);
const em = [['surprised'], ['angry'], ['sad'], ['shy'], ['happy', 'hearts'], ['thinking']];
await p.evaluate((em) => { const sc = window.__hakaya.project.scenes[0]; sc.cast.push('vrm_sample'); const L = sc.lines;
  em.forEach(([e, x], i) => { L[i].emotion = e; L[i].action = 'none'; if (x) L[i].emote = x; }); L[3].char = 'vrm_sample'; }, em);
await p.locator('.scene-item').nth(1).click(); await p.waitForTimeout(400);
await p.locator('.scene-item').nth(0).click(); await p.waitForTimeout(8000);
for (let i = 0; i < 6; i++) {
  await p.evaluate((i) => { const d = window.__hakaya.director, e = d.timeline[i]; d.seek(e.start + 0.9);
    d.manualCamera = true; const c = window.__hakaya.stage.camera; const q = d.performers.get(e.line.char); const hw = q.headWorld();
    c.position.set(hw.x * 0.6, hw.y + 0.2, 2.6); c.lookAt(hw.x, hw.y + 0.1, hw.z); }, i);
  await p.waitForTimeout(600);
  await p.locator('#stage').screenshot({ path: `${SP}/em_${i}.png` });
}
await b.close();
