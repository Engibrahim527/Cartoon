import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium, devices } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
for (const [name, opts] of [['d', { viewport: { width: 1400, height: 860 } }], ['m', devices['iPhone 13']]]) {
  const p = await b.newPage(opts);
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:5199/'); await p.waitForTimeout(3500);
  if (name === 'm') await p.click('.mobile-nav [data-pane="script"]').catch(()=>{});
  await p.click('#btnProject'); await p.click('.modal button:has-text("جولة تعريفية")');
  for (let s = 1; s <= 10; s++) {
    await p.waitForTimeout(400);
    if ([1, 4, 6, 10].includes(s)) await p.screenshot({ path: `${SP}/tour_${name}${s}.png` });
    await p.click('.tour-card .btn.primary');
  }
  console.log(name, 'remaining', await p.locator('.tour-card').count(), await p.evaluate(() => localStorage.getItem('hakaya.toured')));
  await p.close();
}
await b.close();
