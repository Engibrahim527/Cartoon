import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4000);
const title = () => p.evaluate(() => window.__hakaya.project.title + ' fid=' + window.__hakaya.project.fid);
// عدّل العنوان ليُحفظ الفيلم الأول
await p.fill('#projectTitle', 'فيلمي الأول'); await p.dispatchEvent('#projectTitle', 'input'); await p.waitForTimeout(500);
console.log('1', await title());
for (const st of ['فانوس العاصفة', 'مفاجأة العيد']) {
  await p.click('#btnProject'); await p.click('.modal button:has-text("مكتبة القصص")'); await p.waitForTimeout(300);
  await p.click(`.story-card:has-text("${st}")`); await p.waitForTimeout(300); await p.click('.modal .btn.primary'); await p.waitForTimeout(3000);
  console.log('2', await title());
}
await p.click('#btnProject'); await p.click('.modal button:has-text("أفلامي")'); await p.waitForTimeout(800);
console.log('cards', await p.locator('.film-card').count());
await p.screenshot({ path: SP + '/films.png' });
await p.click('.film-card:has-text("فيلمي الأول") .film-thumb'); await p.waitForTimeout(3000);
console.log('3', await title(), await p.evaluate(() => window.__hakaya.project.scenes[0].lines[0].text.slice(0, 30)));
await p.reload(); await p.waitForTimeout(3500);
console.log('4 after reload', await title());
await b.close();
