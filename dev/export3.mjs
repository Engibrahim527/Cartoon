// تصدير قصير بمشهد فيه شخصية VRM للتأكد من عمل التصدير مع النماذج
import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, acceptDownloads: true });
p.on('console', m => { if (['error'].includes(m.type())) console.log('C', m.text().slice(0,300)); });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.addInitScript(() => {
  if (localStorage.getItem('t')) return; localStorage.setItem('t', 1);
  localStorage.setItem('hakaya.project', JSON.stringify({ title: 'اختبار', scenes: [{ id: 's1', name: 'لقاء', set: 'garden', cast: ['vrm_sample', 'sami'], lines: [
    { id: 'a', char: 'vrm_sample', text: 'مرحباً يا سامي!', emotion: 'happy', action: 'wave', shot: 'medium', pause: 0.2 },
    { id: 'b', char: 'sami', text: 'أهلاً يا سارة.', emotion: 'surprised', action: 'none', shot: 'close', pause: 0.2 } ] }] }));
});
await p.goto('http://localhost:5199/');
await p.waitForTimeout(8000);
await p.click('#btnExport'); await p.waitForTimeout(500);
await p.selectOption('.modal select >> nth=0', 'scene');
await p.selectOption('.modal select >> nth=1', process.env.FMT || 'landscape');
await p.selectOption('.modal select >> nth=2', '720');
const dl = p.waitForEvent('download', { timeout: 600000 });
const t0 = Date.now();
await p.click('.modal .btn.primary');
const d = await dl; console.log('secs', (Date.now()-t0)/1000);
await d.saveAs(SP + '/export3' + (process.env.FMT || '') + '.mp4');
console.log(await p.locator('#toast').textContent());
await b.close();
