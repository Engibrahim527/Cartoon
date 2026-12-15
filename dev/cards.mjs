import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(3000);
const shots = await p.evaluate(async () => {
  const m = await import('/src/export/cards.js');
  const { PRESET_CHARACTERS } = await import('/src/data/characters.js');
  const byId = (id) => PRESET_CHARACTERS.find((c) => c.id === id);
  const info = await m.prepareCards(window.__hakaya.project, byId);
  const out = [];
  for (const [kind, t, W, H] of [['intro', 2.5, 1280, 720], ['credits', 1.5, 1280, 720], ['credits', 4.5, 1280, 720], ['credits', 4.5, 720, 1280]]) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    (kind === 'intro' ? m.drawIntro : m.drawCredits)(c.getContext('2d'), W, H, t, info);
    out.push(c.toDataURL('image/png'));
  }
  return { out, n: info.cast.length };
});
console.log('cast', shots.n);
const fs = await import('fs');
shots.out.forEach((u, i) => fs.writeFileSync(`${SP}/card${i}.png`, Buffer.from(u.split(',')[1], 'base64')));
await b.close();
