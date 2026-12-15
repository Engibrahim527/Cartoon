// تصدير قصير بمشهد فيه شخصية VRM للتأكد من عمل التصدير مع النماذج
import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, acceptDownloads: true });
p.on('console', m => { if (['error'].includes(m.type())) console.log('C', m.text().slice(0,300)); });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.addInitScript(() => {
  if (localStorage.getItem('t')) return; localStorage.setItem('t', 1);
  localStorage.setItem('hakaya.project', JSON.stringify({ title: 'انتقال', scenes: [{ id: 's1', name: 'أ', set: 'garden', transition: 'iris', cast: ['layla', 'sami'], lines: [
    { id: 'a', char: 'layla', text: 'مرحباً يا سامي!', emotion: 'happy', action: 'wave', shot: 'medium', pause: 0.2 } ] },
   { id: 's2', name: 'ب', set: 'majlis', transition: 'wipe', cast: ['layla', 'sami'], lines: [
    { id: 'b', char: 'sami', text: 'أهلاً يا ليلى.', emotion: 'happy', action: 'none', shot: 'medium', pause: 0.2 } ] },
   { id: 's3', name: 'ج', set: 'garden', cast: ['layla', 'sami'], lines: [
    { id: 'c', char: 'layla', text: 'إلى اللقاء.', emotion: 'happy', action: 'wave', shot: 'medium', pause: 0.2 } ] }] }));
});
await p.goto('http://localhost:5199/');
await p.waitForTimeout(8000);
await p.click('#btnExport'); await p.waitForTimeout(500);
await p.selectOption('.modal select >> nth=0', 'all');
await p.selectOption('.modal select >> nth=1', process.env.FMT || 'landscape');
await p.selectOption('.modal select >> nth=2', '720');
const dl = p.waitForEvent('download', { timeout: 600000 });
const t0 = Date.now();
for (const c of await p.locator('.modal input[type=checkbox]').all()) await c.uncheck().catch(()=>{});
await p.click('.modal .btn.primary');
const d = await dl; console.log('secs', (Date.now()-t0)/1000);
await d.saveAs(SP + '/trans.mp4');
console.log(await p.locator('#toast').textContent());
await b.close();
