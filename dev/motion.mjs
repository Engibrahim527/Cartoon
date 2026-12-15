import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text()));
await p.goto(process.env.URL || 'http://localhost:5199/');
await p.waitForTimeout(3000);
await p.click('[data-tab="library"]');
await p.click('text=🎞 الحركات');
const fc = p.waitForEvent('filechooser');
await p.click('text=⬆ استيراد حركة');
(await fc).setFiles(['dev/tmp/samba.fbx', 'dev/tmp/test.vrma', 'dev/tmp/Xbot.glb']);
await p.waitForTimeout(8000);
console.log(await p.evaluate(() => JSON.parse(localStorage.getItem('hakaya.motions')).map(m => `${m.id} ${m.name} ${m.dur.toFixed(2)} ${m.src}`)));
await p.locator('.modal-body').screenshot({ path: `${SP}/motlist.png` });
// assign: line0 samba, line1 vrma ; add VRM sara to cast
const ms = await p.evaluate(() => JSON.parse(localStorage.getItem('hakaya.motions')));
const samba = ms.find(m => m.src === 'fbx'), vrma = ms.find(m => m.src === 'vrma');
await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.modal-close')?.click());
await p.click('[data-tab="scenes"]');
const info = await p.evaluate(([a, c]) => { const sc = window.__hakaya.project.scenes[0]; sc.cast.push('vrm_sample');
  sc.lines[0].action = 'm:' + a; sc.lines[1].action = 'm:' + c; sc.lines[2].char = 'vrm_sample'; sc.lines[2].action = 'm:' + a;
  return sc.lines.slice(0, 3).map(l => l.char); }, [samba.id, vrma.id]);
console.log(info);
await p.locator('.scene-item').nth(1).click(); await p.waitForTimeout(500);
await p.locator('.scene-item').nth(0).click(); await p.waitForTimeout(9000);
await p.click('#btnPlay').catch(() => {}); await p.waitForTimeout(300); await p.click('#btnPlay').catch(() => {});
const evs = await p.evaluate(() => window.__hakaya.director.timeline?.slice(0, 3).map(e => [e.line.char, e.start.toFixed(1), e.end.toFixed(1), e.line?.action]));
console.log(JSON.stringify(evs));
for (const [i, frac] of [[2, 0.2], [2, 0.45], [2, 0.7], [2, 0.95]]) {
  const r = await p.evaluate(([i, frac]) => { const d = window.__hakaya.director; const e = d.timeline[i]; d.seek(e.start + (e.end - e.start) * frac);
    const pf = d.performers.get(e.line.char); d.manualCamera = true; const c = window.__hakaya.stage.camera; const x = pf.root.position;
    c.position.set(x.x, 1.2, x.z + 3.2); c.lookAt(x.x, 0.9, x.z); return [e.line.char, JSON.stringify(pf.action || pf.act || null).slice(0,60)]; }, [i, frac]);
  await p.waitForTimeout(700);
  console.log(i, frac, r);
  await p.locator('#stage').screenshot({ path: `${SP}/mot_${i}_${frac}.png` });
}
await b.close();
