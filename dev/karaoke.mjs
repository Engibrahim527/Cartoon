import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4000);
const e1 = await p.evaluate(() => { const e = window.__hakaya.director.timeline[0]; return [e.start, e.end]; });
await p.evaluate((t) => window.__hakaya.director.seek(t), e1[0] + (e1[1] - e1[0]) * 0.45); await p.waitForTimeout(500);
console.log(await p.evaluate(() => [...document.querySelectorAll('#subtitle .w')].map(w => (w.classList.contains('said') ? '✓' : '·') + w.textContent).join(' ')));
await p.locator('#frame').screenshot({ path: SP + '/karaoke.png' });
// اختبار رسم المسجّل
const url = await p.evaluate(async () => {
  const { Recorder } = await import('/src/export/recorder.js');
  const src = document.createElement('canvas'); src.width = 1280; src.height = 720; const c = src.getContext('2d'); c.fillStyle = '#345'; c.fillRect(0, 0, 1280, 720);
  const r = new Recorder(src, 1280, 720); r.subtitle = 'أبو سالم: تعالوا يا أحبائي، اجلسوا قريباً مني. عندي لكم حكاية لم أخبر بها أحداً من قبل.'; r.subProgress = 0.55; r.frame();
  return r.out.toDataURL('image/png');
});
require('fs').writeFileSync(SP + '/karaoke_rec.png', Buffer.from(url.split(',')[1], 'base64'));
await b.close();
