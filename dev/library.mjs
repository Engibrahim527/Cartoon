// اختبار مكتبة القصص والتراجع/الإعادة
import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text().slice(0,300)); });
await p.goto(process.env.URL || 'http://localhost:5199/');
await p.waitForTimeout(4000);
const proj = () => p.evaluate(() => { const x = window.__hakaya.project; return x.title + ' ' + x.scenes.map(s => s.cast.length + 'c/' + s.lines.length + 'l').join(','); });
console.log('start', await proj());
for (const title of ['رحلة إلى القمر', 'لغز الكعك المفقود', 'حكمة السلطان', 'ليلة في المخيم']) {
  await p.click('#btnProject'); await p.click('.modal button:has-text("مكتبة القصص")');
  await p.waitForTimeout(300);
  if (title === 'رحلة إلى القمر') await p.screenshot({ path: SP + '/lib1.png' });
  await p.click(`.story-card:has-text("${title}")`);
  await p.waitForTimeout(300);
  await p.click('.modal .btn.primary');
  await p.waitForTimeout(2500);
  console.log('loaded', await proj());
}
await p.click('#btnUndo'); await p.waitForTimeout(1500); console.log('undo', await proj());
await p.click('#btnUndo'); await p.waitForTimeout(1500); console.log('undo2', await proj());
await p.click('#btnRedo'); await p.waitForTimeout(1500); console.log('redo', await proj());
await p.keyboard.press('Control+y'); await p.waitForTimeout(1500); console.log('ctrl+y', await proj());
await p.locator('.scene-item').nth(1).click(); await p.waitForTimeout(3000);
await p.click('#btnPlay'); await p.waitForTimeout(7000);
await p.screenshot({ path: SP + '/lib2.png' });
await b.close();
