import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium, devices } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(4000);
// افتح قصة «فانوس العاصفة» لتكون هي المشاركة
await p.evaluate(async () => { const m = await import('/src/data/stories.js'); });
await p.locator('#btnProject').click(); await p.waitForTimeout(200);
await p.locator('.modal button', { hasText: 'مشاركة الفيلم برابط' }).click(); await p.waitForTimeout(800);
const url = await p.locator('.share-url').inputValue();
console.log('url length', url.length, url.slice(0, 60));
await p.screenshot({ path: SP + '/share_modal.png' });
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('hakaya.films') || '[]').length);
// جهاز آخر: جوال
const m = await b.newContext({ ...devices['iPhone 13'] });
const q = await m.newPage(); q.on('pageerror', e => console.log('PAGEERR2', e.message));
await q.goto(url.replace(/^https?:\/\/[^/]+/, 'http://localhost:5199'), { waitUntil: 'domcontentloaded', timeout: 90000 }); await q.waitForSelector('.viewer-card:not(.hidden)', { timeout: 60000 }); await q.waitForTimeout(800);
await q.screenshot({ path: SP + '/share_viewer.png' });
console.log('viewer?', await q.evaluate(() => document.body.classList.contains('viewer')), 'title', await q.locator('.viewer-card h1').textContent());
console.log('stored project untouched', await q.evaluate(() => localStorage.getItem('hakaya.project') === null || !JSON.parse(localStorage.getItem('hakaya.project')).scenes));
await q.locator('.vc-play').click(); await q.waitForTimeout(3500);
await q.screenshot({ path: SP + '/share_playing.png' });
console.log('playing', await q.evaluate(() => window.__hakaya.director.playing));
// انتقل للنهاية بسرعة: اقفز لنهاية كل مشهد
for (let i = 0; i < 6; i++) { await q.evaluate(() => { const d = window.__hakaya.director; if (d.playing) d.seek(d.duration - 0.2); }); await q.waitForTimeout(2500); }
await q.waitForTimeout(1000);
console.log('end card', await q.locator('.viewer-card:not(.hidden) h1').textContent().catch(() => 'none'));
await q.screenshot({ path: SP + '/share_end.png' });
await q.locator('.viewer-card button', { hasText: 'افتح نسخة' }).click(); await q.waitForTimeout(1500);
console.log('after keep: viewer', await q.evaluate(() => document.body.classList.contains('viewer')), 'films', await q.evaluate(() => JSON.parse(localStorage.getItem('hakaya.films') || '[]').map(f => f.title)), 'hash', await q.evaluate(() => location.hash));
await b.close();
