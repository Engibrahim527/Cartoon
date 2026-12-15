import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 }, acceptDownloads: true });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4000);
await p.evaluate(() => window.__hakaya.director.seek(5)); await p.waitForTimeout(1000);
await p.click('#btnProject'); await p.click('.modal button:has-text("صورة الغلاف")'); await p.waitForTimeout(1500);
await p.screenshot({ path: SP + '/poster_modal.png' });
let n = 0;
for (const size of ['youtube', 'story']) for (const style of ['bold', 'cinema', 'kids']) {
  await p.selectOption('.poster-form select >> nth=0', size); await p.selectOption('.poster-form select >> nth=1', style);
  if (n === 0) await p.fill('.poster-form input >> nth=1', 'جدّ يخبّئ سرّاً، وطفلان يفتّشان عنه في كل زاوية من الحارة القديمة.');
  await p.waitForTimeout(800);
  const dl = p.waitForEvent('download'); await p.click('.poster-form .btn.primary'); const d = await dl;
  await d.saveAs(`${SP}/poster_${size}_${style}.png`); n++;
}
await p.click('.poster-form button:has-text("صورة الفيلم")'); await p.waitForTimeout(300);
console.log('thumb', await p.evaluate(() => JSON.parse(localStorage.getItem('hakaya.films'))[0].thumb?.length));
await b.close();
