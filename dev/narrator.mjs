import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1300, height: 820 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(3000);
await p.evaluate(() => { const pr = window.__hakaya.project; pr.scenes[0].lines.unshift({ id: 'nar1', char: 'narrator', text: 'في ليلة شتوية هادئة، اجتمع الأحفاد حول جدّهم في المجلس…', emotion: 'neutral', action: 'none', shot: 'auto', pause: 0.4 }); localStorage.setItem('hakaya.project', JSON.stringify(pr)); });
await p.reload(); await p.waitForTimeout(6000);
await p.click('#btnToggle'); await p.waitForTimeout(1500); await p.evaluate(() => window.__hakaya.pause());
await p.evaluate(() => { const d = window.__hakaya.director; d.seek(d.timeline[0].start + 1.5); });
await p.waitForTimeout(800);
console.log(await p.locator('#subtitle').evaluate(e => e.className + ' | ' + e.textContent), await p.locator('#lineInfo').textContent());
await p.screenshot({ path: `${SP}/narr.png` });
// screenplay parsing
await p.click('text=كتابة كنص'); await p.waitForTimeout(400);
console.log((await p.locator('.modal textarea').inputValue()).split('\n')[0]);
await b.close();
