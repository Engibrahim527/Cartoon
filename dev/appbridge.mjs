import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium, devices } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ ...devices['Pixel 7'] });
// محاكاة الجانب الأصلي (Kotlin) من الجسر
await ctx.addInitScript({ path: new URL('./nativemock.js', import.meta.url).pathname });

const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/', { waitUntil: 'domcontentloaded', timeout: 90000 }); const T0 = Date.now(); await p.waitForFunction(() => window.__hakaya.director.timeline.length > 0, null, { timeout: 80000 }); console.log('timeline ready after', ((Date.now() - T0) / 1000).toFixed(1), 's');
p.on('console', m => m.type() !== 'log' && console.log('CONSOLE', m.type(), m.text().slice(0, 200)));
console.log('in-app class', await p.evaluate(() => document.body.classList.contains('in-app')));
console.log('badges', await p.evaluate(() => [...document.querySelectorAll('.badge')].map(b => b.textContent).join(' | ')));
console.log('tts calls', await p.evaluate(() => window.__nativeLog.tts), 'timeline modes', await p.evaluate(() => window.__hakaya.director.timeline.map(e => e.media.mode).join(',')));
// حفظ المشروع كملف عبر الجسر
await p.evaluate(async () => { const m = await import('/src/export/recorder.js'); await m.download(new Blob([new Uint8Array(1500000)], { type: 'video/mp4' }), 'test.mp4'); });
console.log('saved', JSON.stringify(await p.evaluate(() => window.__nativeLog.saved)));
// زر الرجوع: يغلق نافذة مفتوحة
await p.evaluate(() => document.querySelector('#btnSettings').click()); await p.waitForTimeout(300);
await p.screenshot({ path: SP + '/app_settings.png' });
console.log('back closes modal', await p.evaluate(() => window.__hakayaNative.back()), await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden')));
console.log('back at root', await p.evaluate(() => window.__hakayaNative.back()));
// مشاركة: الرابط يشير للنسخة العامة
const url = await p.evaluate(async () => { const s = await import('/src/data/share.js'); return s.filmLink('zTEST'); });
console.log('share url', url);
// فتح ملف مشروع من الجوال
await p.evaluate(() => window.__hakayaNative.openProject(JSON.stringify({ title: 'مشروع من واتساب', scenes: [{ id: 'x1', name: 'مشهد', set: 'kitchen', cast: ['sami'], lines: [{ id: 'l1', char: 'sami', text: 'مرحباً!', emotion: 'happy', action: 'wave', shot: 'auto' }] }] })));
await p.waitForTimeout(1500);
console.log('opened', await p.evaluate(() => window.__hakaya.project.title));
await b.close();
