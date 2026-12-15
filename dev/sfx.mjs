import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForTimeout(3000);
const res = await p.evaluate(async () => {
  const m = await import('/src/audio/music.js'); const { SFX } = await import('/src/data/constants.js');
  const out = [];
  for (const s of SFX.filter(x => x.id)) {
    const L = new Float32Array(44100 * 4), R = new Float32Array(44100 * 4);
    const t0 = performance.now(); m.lineSfx(L, R, s.id, 0.1);
    let pk = 0, e = 0, nan = false; for (let i = 0; i < L.length; i++) { const v = L[i]; if (Number.isNaN(v)) nan = true; pk = Math.max(pk, Math.abs(v)); e += v * v; }
    out.push(`${s.id} peak=${pk.toFixed(2)} rms=${Math.sqrt(e / L.length).toFixed(3)} ${nan ? 'NaN!' : ''} ${(performance.now() - t0).toFixed(0)}ms`);
  }
  return out;
});
console.log(res.join('\n'));
// واجهة: قائمة المؤثر موجودة في كل سطر
console.log('selects', await p.locator('.line select.span2').count());
await p.locator('.line').first().screenshot({ path: process.env.SP + '/sfxline.png' });
await b.close();
