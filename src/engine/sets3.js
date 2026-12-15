// ديكورات المجموعة الثالثة: عالم تحت البحر، قرية ثلجية، مطبخ البيت، مكتبة قديمة.
import * as THREE from 'three';
import { canvasTex, std, glow, add, skyDome, sunLight, pointLight, pineTree, rug } from './sets2.js';

const R = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

export const BUILDERS3 = {
  underwater(g, scene) {
    g.add(skyDome('#0a3a6a', '#041a2e', '#0f5a8a', 0.6)); scene.fog = new THREE.FogExp2('#0d4f7c', 0.055);
    const r = R(7);
    const sand = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#d8c290'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(150,120,70,${0.15 + r() * 0.15})`; c.lineWidth = 3; c.beginPath(); const y = r() * h; c.moveTo(0, y); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.05 + i) * 6); c.stroke(); }
      for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.25})`; c.fillRect(r() * w, r() * h, 2, 2); }
    }, [5, 5]);
    add(g, new THREE.PlaneGeometry(40, 40, 30, 30), std('#ffffff', 0.95, { map: sand }), [0, 0, -4], [-Math.PI / 2, 0, 0]);
    // مرجان ملوّن
    const coralCols = ['#ff6b8a', '#ff9f43', '#c56cf0', '#ffd23f', '#ff5e57', '#48dbfb'];
    const coral = (x, z, s, col) => {
      const cg = new THREE.Group(); cg.position.set(x, 0, z); cg.scale.setScalar(s); g.add(cg);
      const m = std(col, 0.7, { emissive: col, emissiveIntensity: 0.12 });
      for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2, t = 0.2 + r() * 0.35; add(cg, new THREE.CylinderGeometry(0.05, 0.08, 0.7 + r() * 0.6, 6), m, [Math.cos(a) * 0.15, 0.35, Math.sin(a) * 0.15], [Math.cos(a) * t, 0, Math.sin(a) * t]); }
      for (let i = 0; i < 5; i++) add(cg, new THREE.SphereGeometry(0.1 + r() * 0.08, 8, 6), m, [(r() - 0.5) * 0.6, 0.75 + r() * 0.4, (r() - 0.5) * 0.6]);
    };
    for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 16, z = -2.5 - r() * 8; if (Math.abs(x) < 2.5 && z > -4) continue; coral(x, z, 0.8 + r() * 1.2, coralCols[i % coralCols.length]); }
    for (const [x, z] of [[-4.5, 0.5], [4.8, 0.2], [-3.6, -1.6], [3.8, -1.9]]) coral(x, z, 1.1, coralCols[Math.floor(r() * 6)]);
    // صخور
    const rockM = std('#5a6a72', 0.95);
    for (let i = 0; i < 10; i++) { const s = 0.4 + r() * 1.2; add(g, new THREE.DodecahedronGeometry(s, 0), rockM, [(r() - 0.5) * 18, s * 0.4, -5 - r() * 8], [r(), r(), r()]); }
    // أعشاب بحرية تتمايل
    const weeds = [];
    const weedM = std('#2e8b57', 0.8, { side: THREE.DoubleSide });
    for (let i = 0; i < 22; i++) {
      const x = (r() - 0.5) * 14, z = -1.5 - r() * 7; if (Math.abs(x) < 1.8 && z > -3) continue;
      const hgt = 1.2 + r() * 2.2;
      const geo = new THREE.PlaneGeometry(0.22, hgt, 1, 10); geo.translate(0, hgt / 2, 0);
      const m = add(g, geo, weedM, [x, 0, z], [0, r() * Math.PI, 0], null, false);
      m.userData.base = geo.attributes.position.array.slice(); m.userData.ph = r() * 6; weeds.push(m);
    }
    // صندوق كنز غارق
    const chest = new THREE.Group(); chest.position.set(2.6, 0, -2.4); chest.rotation.y = -0.5; g.add(chest);
    add(chest, new THREE.BoxGeometry(0.9, 0.5, 0.6), std('#6a4422', 0.8), [0, 0.25, 0]);
    add(chest, new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12, 1, false, 0, Math.PI), std('#7a5028', 0.8), [0, 0.5, 0], [0, 0, Math.PI / 2]);
    add(chest, new THREE.BoxGeometry(0.95, 0.06, 0.65), std('#d4a64a', 0.3, { metalness: 0.8 }), [0, 0.5, 0]);
    add(chest, new THREE.SphereGeometry(0.12, 10, 8), glow('#ffd76a', 1.6), [0, 0.55, 0.28], null, null, false);
    // أسماك تسبح في مدارات
    const fishes = [];
    const fishCols = ['#ffb142', '#ff793f', '#34ace0', '#f7f1e3', '#ffda79'];
    for (let i = 0; i < 14; i++) {
      const f = new THREE.Group(); g.add(f);
      const col = fishCols[i % 5], m = std(col, 0.5);
      add(f, new THREE.SphereGeometry(0.14, 10, 8), m, [0, 0, 0], null, [1.6, 1, 0.6], false);
      add(f, new THREE.ConeGeometry(0.1, 0.18, 4), m, [-0.26, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.3], false);
      add(f, new THREE.SphereGeometry(0.025, 6, 4), std('#111', 0.3), [0.14, 0.04, 0.06], null, null, false);
      fishes.push({ f, rad: 3 + r() * 6, y: 1 + r() * 3, cz: -4 - r() * 5, sp: (0.15 + r() * 0.25) * (i % 2 ? 1 : -1), ph: r() * 6 });
    }
    // فقاعات صاعدة
    const bubM = new THREE.MeshStandardMaterial({ color: '#cfefff', transparent: true, opacity: 0.45, roughness: 0.1 });
    const bubbles = [];
    for (let i = 0; i < 40; i++) { const b = add(g, new THREE.SphereGeometry(0.03 + r() * 0.05, 8, 6), bubM, [0, 0, 0], null, null, false); bubbles.push({ b, x: (r() - 0.5) * 12, z: -1 - r() * 8, sp: 0.4 + r() * 0.6, ph: r() * 10 }); }
    // أشعة ضوء من السطح
    const rayM = new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const rays = [];
    for (let i = 0; i < 7; i++) { const m = add(g, new THREE.ConeGeometry(1.2 + r(), 14, 16, 1, true), rayM, [(r() - 0.5) * 14, 7, -3 - r() * 7], [0, 0, (r() - 0.5) * 0.4], null, false); rays.push(m); }
    const key = sunLight(g, '#bfe8ff', 1.4, [2, 10, 4], 9);
    g.add(new THREE.HemisphereLight('#7fd0ff', '#1a3a4a', 0.7));
    pointLight(g, '#ffd76a', 1.2, [2.6, 0.8, -2.0], 3);
    return {
      env: 0.35, exposure: 0.95, bloom: 0.35, grade: [0.9, 1.02, 1.1], key,
      tick: (t) => {
        for (const w of weeds) {
          const p = w.geometry.attributes.position, b = w.userData.base;
          for (let j = 0; j < p.count; j++) { const y = b[j * 3 + 1]; p.array[j * 3] = b[j * 3] + Math.sin(t * 1.3 + w.userData.ph + y * 1.2) * 0.12 * y; }
          p.needsUpdate = true;
        }
        for (const o of fishes) { const a = o.ph + t * o.sp; o.f.position.set(Math.cos(a) * o.rad, o.y + Math.sin(t * 0.8 + o.ph) * 0.2, o.cz + Math.sin(a) * o.rad * 0.4); o.f.rotation.y = -a + (o.sp > 0 ? -Math.PI / 2 : Math.PI / 2); }
        for (const o of bubbles) { const y = ((t * o.sp + o.ph) % 6); o.b.position.set(o.x + Math.sin(t * 2 + o.ph) * 0.08, y, o.z); }
        rays.forEach((m, i) => (m.material.opacity = 0.05 + 0.03 * Math.sin(t * 0.6 + i)));
      },
    };
  },

  snow(g, scene) {
    g.add(skyDome('#7f9cc4', '#dfe7f0', '#c9d6e6', 0.7)); scene.fog = new THREE.Fog('#c9d6e6', 16, 55);
    const r = R(11);
    const snowT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#dfe7f1'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '170,190,220' : '255,255,255'},${r() * 0.6})`; c.fillRect(r() * w, r() * h, 2, 2); } }, [8, 8]);
    const ground = new THREE.PlaneGeometry(60, 60, 60, 60);
    const gp = ground.attributes.position;
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i), d = Math.hypot(x, y + 4); if (d > 7) gp.setZ(i, Math.sin(x * 0.3) * Math.cos(y * 0.25) * 0.6 * Math.min(1, (d - 7) / 6)); }
    ground.computeVertexNormals();
    add(g, ground, std('#ffffff', 0.9, { map: snowT }), [0, 0, -4], [-Math.PI / 2, 0, 0]);
    // أشجار صنوبر مكسوّة بالثلج
    const capM = std('#eef3fa', 0.85);
    const snowyPine = (x, z, s) => {
      pineTree(g, [x, 0, z], s, '#24452f');
      for (let i = 0; i < 4; i++) add(g, new THREE.ConeGeometry((1.1 - i * 0.22) * 0.75 * s, 0.45 * s, 9), capM, [x, (1.4 + i * 0.75 + 0.42) * s, z]);
    };
    for (let i = 0; i < 18; i++) { const x = (r() - 0.5) * 26, z = -5 - r() * 14; if (Math.abs(x) < 3 && z > -7) continue; snowyPine(x, z, 0.8 + r() * 0.9); }
    for (const [x, z] of [[-5.5, -1], [5.8, -1.5], [-6.5, -3.5]]) snowyPine(x, z, 1.1);
    // كوخ خشبي بنوافذ دافئة
    const cabin = new THREE.Group(); cabin.position.set(2.8, 0, -5.5); cabin.rotation.y = -0.35; g.add(cabin);
    const logM = std('#7a4e2c', 0.9);
    add(cabin, new THREE.BoxGeometry(4, 2.4, 3), logM, [0, 1.2, 0]);
    for (let i = 0; i < 8; i++) add(cabin, new THREE.CylinderGeometry(0.13, 0.13, 4.1, 8), std(i % 2 ? '#6a4224' : '#86582f', 0.9), [0, 0.15 + i * 0.3, 1.52], [0, 0, Math.PI / 2], null, false);
    for (const s of [-1, 1]) add(cabin, new THREE.BoxGeometry(4.6, 0.15, 2.1), std('#5a3a22', 0.9), [0, 3.0, s * 0.85], [s * 0.62, 0, 0]);
    for (const s of [-1, 1]) add(cabin, new THREE.BoxGeometry(4.7, 0.18, 2.1), capM, [0, 3.12, s * 0.88], [s * 0.62, 0, 0]);
    for (const x of [-1, 1]) { add(cabin, new THREE.PlaneGeometry(0.8, 0.7), glow('#ffb35c', 1.3), [x, 1.4, 1.68], null, null, false); }
    add(cabin, new THREE.BoxGeometry(0.4, 1.2, 0.4), std('#6a6a6a', 0.9), [1.3, 3.4, -0.5]);
    pointLight(cabin, '#ffb35c', 3, [0, 1.4, 2.4], 6);
    // رجل ثلج
    const sm = new THREE.Group(); sm.position.set(-2.8, 0, -1.8); sm.rotation.y = 0.5; g.add(sm);
    add(sm, new THREE.SphereGeometry(0.55, 16, 12), capM, [0, 0.5, 0]); add(sm, new THREE.SphereGeometry(0.4, 16, 12), capM, [0, 1.25, 0]); add(sm, new THREE.SphereGeometry(0.28, 16, 12), capM, [0, 1.8, 0]);
    add(sm, new THREE.ConeGeometry(0.05, 0.3, 8), std('#ff7a1a', 0.6), [0, 1.8, 0.33], [Math.PI / 2, 0, 0]);
    for (const x of [-0.1, 0.1]) add(sm, new THREE.SphereGeometry(0.035, 6, 4), std('#111'), [x, 1.9, 0.25]);
    for (let i = 0; i < 3; i++) add(sm, new THREE.SphereGeometry(0.04, 6, 4), std('#111'), [0, 1.1 + i * 0.15, 0.39]);
    add(sm, new THREE.TorusGeometry(0.27, 0.06, 8, 20), std('#c0392b', 0.9), [0, 1.56, 0], [Math.PI / 2, 0, 0]);
    add(sm, new THREE.CylinderGeometry(0.22, 0.22, 0.3, 16), std('#222', 0.6), [0, 2.15, 0]); add(sm, new THREE.CylinderGeometry(0.32, 0.32, 0.03, 16), std('#222', 0.6), [0, 2.0, 0]);
    // فوانيس شارع
    for (const x of [-4, 4.2]) {
      add(g, new THREE.CylinderGeometry(0.05, 0.07, 2.6, 8), std('#2a2a2a', 0.5, { metalness: 0.6 }), [x, 1.3, 0.8]);
      add(g, new THREE.SphereGeometry(0.16, 12, 8), glow('#ffd28a', 1.8), [x, 2.7, 0.8], null, null, false);
      pointLight(g, '#ffcf8a', 1.6, [x, 2.6, 0.8], 5);
    }
    const key = sunLight(g, '#ffe9d0', 1.25, [-6, 7, 6], 10);
    g.add(new THREE.HemisphereLight('#cfdcf5', '#8a96aa', 0.45));
    return { env: 0.45, exposure: 0.72, bloom: 0.05, grade: [0.97, 1.0, 1.06], key };
  },

  kitchen(g) {
    g.add(skyDome('#cfe4ff', '#e8dccb', '#f4eadb'));
    const r = R(5);
    const tiles = canvasTex(512, 512, (c, w, h) => { const n = 8, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? '#e8e2d6' : '#c9bfae'; c.fillRect(x * s, y * s, s, s); } }, [6, 5]);
    add(g, new THREE.PlaneGeometry(14, 12), std('#ffffff', 0.6, { map: tiles }), [0, 0, -1], [-Math.PI / 2, 0, 0]);
    const wallT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f3ead8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.06)'; for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) c.strokeRect(x, y, 32, 32); }, [8, 3]);
    const wallM = std('#ffffff', 0.9, { map: wallT });
    add(g, new THREE.BoxGeometry(12, 4, 0.2), wallM, [0, 2, -4]);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.2, 4, 9), std('#efe2c8', 0.95), [s * 6, 2, 0.5]);
    // خزائن وطاولة عمل
    const cab = std('#6aa58a', 0.6), top = std('#efe9dd', 0.35);
    add(g, new THREE.BoxGeometry(8, 0.9, 0.7), cab, [0, 0.45, -3.55]);
    add(g, new THREE.BoxGeometry(8.1, 0.06, 0.78), top, [0, 0.93, -3.52]);
    for (let i = 0; i < 8; i++) add(g, new THREE.BoxGeometry(0.06, 0.06, 0.02), std('#c9a24a', 0.3, { metalness: 0.8 }), [-3.5 + i, 0.75, -3.19], null, null, false);
    add(g, new THREE.BoxGeometry(8, 0.8, 0.4), cab, [0, 2.9, -3.75]);
    for (let i = 0; i < 8; i++) add(g, new THREE.BoxGeometry(0.9, 0.7, 0.02), std('#7cb79a', 0.6), [-3.5 + i, 2.9, -3.54], null, null, false);
    // موقد وقدر
    add(g, new THREE.BoxGeometry(1.2, 0.04, 0.6), std('#222', 0.4), [1.5, 0.97, -3.5]);
    for (const x of [1.2, 1.8]) add(g, new THREE.TorusGeometry(0.15, 0.02, 6, 20), std('#444'), [x, 1.0, -3.5], [Math.PI / 2, 0, 0], null, false);
    add(g, new THREE.CylinderGeometry(0.22, 0.2, 0.3, 20), std('#b83a3a', 0.35, { metalness: 0.3 }), [1.2, 1.15, -3.5]);
    const steam = [];
    const stM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false });
    for (let i = 0; i < 6; i++) steam.push(add(g, new THREE.SphereGeometry(0.07, 8, 6), stM, [1.2, 1.4, -3.5], null, null, false));
    // ثلاجة
    add(g, new THREE.BoxGeometry(1, 2.2, 0.8), std('#e8eef2', 0.3, { metalness: 0.2 }), [-4.8, 1.1, -3.4]);
    add(g, new THREE.BoxGeometry(0.05, 0.6, 0.05), std('#999', 0.3, { metalness: 0.8 }), [-4.4, 1.5, -2.98], null, null, false);
    // نافذة
    add(g, new THREE.PlaneGeometry(2, 1.2), new THREE.MeshBasicMaterial({ color: '#bfe0f7' }), [-1.8, 2.1, -3.88], null, null, false);
    add(g, new THREE.BoxGeometry(2.2, 0.08, 0.1), std('#fff'), [-1.8, 2.1, -3.85], null, null, false);
    add(g, new THREE.BoxGeometry(0.08, 1.3, 0.1), std('#fff'), [-1.8, 2.1, -3.85], null, null, false);
    // طاولة طعام وكراسي وسلة فواكه
    add(g, new THREE.BoxGeometry(2.2, 0.08, 1.1), std('#8a5a32', 0.5), [3.6, 0.78, -1.4]);
    for (const [x, z] of [[2.6, -1.85], [4.6, -1.85], [2.6, -0.95], [4.6, -0.95]]) add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.78, 6), std('#6a4428'), [x, 0.39, z]);
    add(g, new THREE.CylinderGeometry(0.3, 0.22, 0.15, 16), std('#c8a26a', 0.9), [3.6, 0.9, -1.4]);
    const fr = ['#e74c3c', '#f39c12', '#f1c40f', '#27ae60'];
    for (let i = 0; i < 7; i++) add(g, new THREE.SphereGeometry(0.09, 10, 8), std(fr[i % 4], 0.5), [3.6 + (r() - 0.5) * 0.35, 1.0 + r() * 0.08, -1.4 + (r() - 0.5) * 0.35], null, null, false);
    // أوانٍ معلّقة
    for (let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), std('#b87333', 0.3, { metalness: 0.8 }), [-3.6 + i * 0.4, 2.1, -3.82], [Math.PI / 2, 0, 0], null, false);
    pointLight(g, '#fff1d6', 2.4, [0, 3.6, -1], 9, true);
    const key = sunLight(g, '#fff4e0', 1.5, [-4, 7, 5], 9);
    g.add(new THREE.HemisphereLight('#fff4e4', '#8a6a4a', 0.5));
    return { env: 0.35, exposure: 0.88, bloom: 0.12, grade: [1.03, 1.0, 0.96], key, tick: (t) => steam.forEach((m, i) => { const k = (t * 0.4 + i / 6) % 1; m.position.set(1.2 + Math.sin(t + i) * 0.05, 1.35 + k * 0.8, -3.5); m.scale.setScalar(0.6 + k * 1.6); m.material.opacity = 0.25 * (1 - k); }) };
  },

  library(g, scene) {
    g.add(skyDome('#2a2018', '#120c08', '#3a2a1c')); scene.fog = new THREE.Fog('#2a1e14', 10, 30);
    const r = R(23);
    const wood = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#5a3a22' : '#66442a'; c.fillRect(0, i * 32, w, 32); } for (let k = 0; k < 300; k++) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(r() * w, r() * h, 40, 1); } }, [6, 6]);
    add(g, new THREE.PlaneGeometry(16, 14), std('#ffffff', 0.7, { map: wood }), [0, 0, -2], [-Math.PI / 2, 0, 0]);
    const rugT = canvasTex(512, 512, (c, w, h) => rug(c, w, h, '#6a1f24', '#d4a64a', '#1f3a5a'));
    add(g, new THREE.PlaneGeometry(4.6, 3.2), std('#ffffff', 0.95, { map: rugT }), [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
    // رفوف كتب شاهقة
    const shelfM = std('#4a2e1a', 0.7), bc = ['#7a1f1f', '#1f4a7a', '#2a5a2a', '#8a6a1f', '#4a2a6a', '#a04a2a', '#2a2a2a'];
    const shelf = (x, z, ry, w = 2.4, hgt = 4.2) => {
      const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
      add(s, new THREE.BoxGeometry(w, hgt, 0.5), shelfM, [0, hgt / 2, 0]);
      const rows = Math.floor(hgt / 0.6);
      for (let row = 0; row < rows; row++) {
        let bx = -w / 2 + 0.1;
        while (bx < w / 2 - 0.15) {
          const bw = 0.07 + r() * 0.07, bh = 0.35 + r() * 0.17;
          const lean = r() < 0.08 ? 0.25 : 0;
          add(s, new THREE.BoxGeometry(bw, bh, 0.32), std(bc[Math.floor(r() * bc.length)], 0.8), [bx + bw / 2, 0.12 + row * 0.6 + bh / 2, 0.12], [0, 0, lean], null, false);
          bx += bw + 0.008 + lean * 0.2;
        }
      }
    };
    for (let i = -2; i <= 2; i++) shelf(i * 2.5, -4.2, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) shelf(s * 6, -1.8 + i * 2.6, -s * Math.PI / 2);
    // نافذة مقوّسة يدخل منها ضوء القمر
    add(g, new THREE.PlaneGeometry(1.4, 2.4), new THREE.MeshBasicMaterial({ color: '#6a8ac8' }), [0, 3.4, -4.44], null, null, false);
    add(g, new THREE.CircleGeometry(0.7, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#7a9ad8' }), [0, 4.6, -4.44], null, null, false);
    // مكتب قراءة بمصباح أخضر وكرة أرضية وسلّم
    add(g, new THREE.BoxGeometry(1.6, 0.08, 0.8), std('#5a3820', 0.5), [-3.2, 0.8, -1.8]);
    for (const [x, z] of [[-3.9, -2.1], [-2.5, -2.1], [-3.9, -1.5], [-2.5, -1.5]]) add(g, new THREE.BoxGeometry(0.08, 0.8, 0.08), std('#4a2e1a'), [x, 0.4, z]);
    add(g, new THREE.CylinderGeometry(0.02, 0.06, 0.4, 8), std('#c9a24a', 0.3, { metalness: 0.8 }), [-3.5, 1.04, -1.9]);
    add(g, new THREE.CylinderGeometry(0.06, 0.22, 0.14, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#1f6a3a', emissive: '#1f6a3a', emissiveIntensity: 0.3, side: THREE.DoubleSide }), [-3.5, 1.28, -1.85]);
    pointLight(g, '#ffd38a', 3.2, [-3.5, 1.15, -1.8], 5, true);
    add(g, new THREE.BoxGeometry(0.45, 0.06, 0.32), std('#e8dcc0', 0.9), [-2.9, 0.86, -1.7], [0, 0.3, 0], null, false);
    const globe = add(g, new THREE.SphereGeometry(0.32, 24, 16), std('#3a7ab8', 0.5), [3.4, 1.15, -1.9]);
    add(g, new THREE.TorusGeometry(0.36, 0.015, 6, 32), std('#c9a24a', 0.3, { metalness: 0.8 }), [3.4, 1.15, -1.9], [0, Math.PI / 2, 0.4]);
    add(g, new THREE.CylinderGeometry(0.05, 0.2, 0.8, 12), std('#4a2e1a'), [3.4, 0.4, -1.9]);
    const lad = new THREE.Group(); lad.position.set(1.6, 0, -3.7); lad.rotation.x = -0.18; g.add(lad);
    for (const x of [-0.25, 0.25]) add(lad, new THREE.BoxGeometry(0.06, 3.6, 0.06), std('#7a5434'), [x, 1.8, 0]);
    for (let i = 0; i < 9; i++) add(lad, new THREE.BoxGeometry(0.5, 0.04, 0.05), std('#7a5434'), [0, 0.3 + i * 0.38, 0], null, null, false);
    // ذرات غبار في الضوء
    const dustM = new THREE.MeshBasicMaterial({ color: '#ffe8b0', transparent: true, opacity: 0.6 });
    const dust = [];
    for (let i = 0; i < 50; i++) dust.push({ m: add(g, new THREE.SphereGeometry(0.01, 4, 3), dustM, [0, 0, 0], null, null, false), x: (r() - 0.5) * 6, y: r() * 3.5, z: -3.5 + r() * 3, ph: r() * 10 });
    for (const x of [-4, 4]) { add(g, new THREE.SphereGeometry(0.12, 10, 8), glow('#ffb35c', 1.6), [x, 3.2, -0.5], null, null, false); pointLight(g, '#ffb35c', 1.8, [x, 3.1, -0.5], 6); }
    const key = sunLight(g, '#9ab8ff', 0.75, [0, 8, -10], 9);
    g.add(new THREE.HemisphereLight('#ffd8a8', '#2a1a10', 0.35));
    return { env: 0.2, exposure: 0.95, bloom: 0.3, grade: [1.06, 0.98, 0.9], key, tick: (t) => { globe.rotation.y = t * 0.15; for (const d of dust) d.m.position.set(d.x + Math.sin(t * 0.2 + d.ph) * 0.3, d.y + Math.sin(t * 0.13 + d.ph * 2) * 0.2, d.z); } };
  },
};
