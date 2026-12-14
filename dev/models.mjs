// اختبار الشخصيات المستوردة داخل التطبيق: VRM المرفق + استيراد GLB
import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP, GLB = process.argv[2];
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('console', m => { if (m.type()==='error') console.log(m.type(), m.text().slice(0,300)); });
p.on('pageerror', e => console.log('PAGEERR', e.message, e.stack?.slice(0,400)));
await p.goto(process.env.URL || 'http://localhost:5199/');
await p.waitForTimeout(4000);
await p.click('.tabs button[data-tab=library]');
await p.waitForTimeout(500);
// إضافة سارة (VRM) إلى المشهد
const card = p.locator('.char-card', { hasText: 'سارة' });
await card.locator('.acts button').first().click();
await p.waitForTimeout(8000);
await card.scrollIntoViewIfNeeded();
await p.screenshot({ path: SP + '/mod1.png' });
// استيراد GLB
const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=استيراد VRM / GLB')]);
await fc.setFiles(GLB);
await p.waitForSelector('.modal:not(.hidden) canvas', { timeout: 60000 });
await p.waitForTimeout(6000);
console.log('toast:', await p.locator('#toast').textContent());
await p.screenshot({ path: SP + '/mod2.png' });
await p.click('.modal .btn.primary');
await p.waitForTimeout(500);
const name = await p.evaluate(() => JSON.parse(localStorage.getItem('hakaya.characters')).at(-1).name);
const c2 = p.locator('.char-card', { hasText: name }).first();
await c2.locator('.acts button').first().click();
await p.waitForTimeout(8000);
await p.click('#btnPlay');
await p.waitForTimeout(7000);
await p.screenshot({ path: SP + '/mod3.png' });
console.log('cast', await p.evaluate(() => [...window.__hakaya.director.performers.keys()].join(',')));
await b.close();
