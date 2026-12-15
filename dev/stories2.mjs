import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text().slice(0,300)); });
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4000);
for (const [i,title] of ['فانوس العاصفة', 'مفاجأة العيد'].entries()) {
  await p.click('#btnProject'); await p.click('.modal button:has-text("مكتبة القصص")'); await p.waitForTimeout(300);
  console.log('cards', await p.locator('.story-card').count());
  await p.click(`.story-card:has-text("${title}")`); await p.waitForTimeout(300);
  await p.click('.modal .btn.primary'); await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => { const x = window.__hakaya.project; return JSON.stringify(x.scenes.map(s => ({w:s.weather,l:s.lighting,seat:s.seated,c:s.cast,props:s.props, n:s.lines.length, first:s.lines[0].char, lp:s.lines.map(l=>l.prop||'').join(',')}))); }));
  await p.click('#btnPlay'); await p.waitForTimeout(9000);
  await p.screenshot({ path: SP + `/st${i}a.png` });
  await p.locator('.scene-item').nth(1).click().catch(()=>{}); await p.waitForTimeout(3000);
  await p.click('#btnPlay'); await p.waitForTimeout(9000);
  await p.screenshot({ path: SP + `/st${i}b.png` });
}
await b.close();
