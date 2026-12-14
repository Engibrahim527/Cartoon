import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
await p.goto('http://localhost:5199/');
const r = await p.evaluate(async () => {
  const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const sup = types.map(t => [t, MediaRecorder.isTypeSupported(t)]);
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d');
  const out = {};
  for (const t of types.filter(t => MediaRecorder.isTypeSupported(t))) {
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: t }); const ch = [];
    rec.ondataavailable = e => ch.push(e.data.size); rec.start(200);
    for (let i = 0; i < 30; i++) { x.fillStyle = `hsl(${i*10},50%,50%)`; x.fillRect(0,0,320,180); await new Promise(r => setTimeout(r, 33)); }
    await new Promise(r => { rec.onstop = r; rec.stop(); });
    out[t] = ch;
  }
  return { sup, out };
});
console.log(JSON.stringify(r, null, 1));
await b.close();
