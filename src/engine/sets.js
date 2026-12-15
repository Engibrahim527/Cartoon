// الديكورات (المشاهد): تُبنى إجرائياً بالكود، لكل منها إضاءتها وسماؤها وضبابها.
import * as THREE from 'three';
import { BUILDERS2 } from './sets2.js';
import { BUILDERS3 } from './sets3.js';

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}
const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
function add(parent, geo, mat, pos = [0, 0, 0], rot, scale, shadows = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  m.castShadow = shadows; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function skyDome(top, bottom, horizon = bottom, exp = 0.8) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) }, horizon: { value: new THREE.Color(horizon) }, exp: { value: exp } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 horizon; uniform float exp; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0. ? mix(horizon, top, pow(h, exp)) : mix(horizon, bottom, pow(-h, .5)); gl_FragColor = vec4(c,1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), mat);
  m.renderOrder = -1;
  return m;
}
function sunLight(group, color, intensity, pos, area = 8) {
  const d = new THREE.DirectionalLight(color, intensity);
  d.position.set(...pos);
  d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048);
  const c = d.shadow.camera; c.left = -area; c.right = area; c.top = area; c.bottom = -area; c.near = 0.5; c.far = 60;
  d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02; d.shadow.radius = 4;
  group.add(d); group.add(d.target);
  return d;
}
function pointLight(group, color, intensity, pos, dist = 8, shadow = false) {
  const p = new THREE.PointLight(color, intensity, dist, 2);
  p.position.set(...pos);
  if (shadow) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; }
  group.add(p);
  return p;
}
function lantern(group, pos, color = '#ffb35c', intensity = 3) {
  const g = new THREE.Group(); g.position.set(...pos); group.add(g);
  add(g, new THREE.CylinderGeometry(0.09, 0.12, 0.28, 8), std('#3a2a1a', 0.4, { metalness: 0.7 }), [0, 0, 0], null, null, false);
  add(g, new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3) }), [0, 0, 0], null, null, false);
  add(g, new THREE.ConeGeometry(0.13, 0.12, 8), std('#2a1e12', 0.4, { metalness: 0.7 }), [0, 0.2, 0], null, null, false);
  const l = pointLight(g, color, intensity, [0, 0, 0], 6);
  return l;
}
function palm(group, pos, h = 4) {
  const g = new THREE.Group(); g.position.set(...pos); group.add(g);
  const trunkM = std('#7a5a3a', 0.9);
  for (let i = 0; i < 10; i++) add(g, new THREE.CylinderGeometry(0.12 - i * 0.004, 0.14 - i * 0.004, h / 10, 8), trunkM, [Math.sin(i * 0.25) * 0.1, (i + 0.5) * h / 10, 0]);
  const leafM = std('#3f6b2a', 0.7, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = add(g, new THREE.PlaneGeometry(0.35, 1.8, 1, 6), leafM, [Math.cos(a) * 0.7, h + 0.05, Math.sin(a) * 0.7]);
    leaf.rotation.set(-0.9, -a + Math.PI / 2, 0, 'YXZ');
    leaf.rotation.order = 'YXZ'; leaf.rotation.y = -a - Math.PI / 2; leaf.rotation.x = -1.1;
    const p = leaf.geometry.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, -Math.pow(p.getY(j) + 0.9, 2) * 0.18);
    leaf.geometry.computeVertexNormals();
  }
}
function tree(group, pos, s = 1, color = '#4f7f35') {
  const g = new THREE.Group(); g.position.set(...pos); g.scale.setScalar(s); group.add(g);
  add(g, new THREE.CylinderGeometry(0.15, 0.22, 2, 8), std('#5e4430', 0.9), [0, 1, 0]);
  const m = std(color, 0.85);
  for (let i = 0; i < 6; i++) add(g, new THREE.IcosahedronGeometry(0.8 + (i % 3) * 0.2, 1), m, [Math.sin(i * 2.1) * 0.6, 2.4 + (i % 3) * 0.4, Math.cos(i * 2.1) * 0.6]);
}
function cushion(group, pos, len, color, rotY = 0) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; group.add(g);
  const tex = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    const cols = ['#1d1d1d', '#e8d6a8', '#a6262a', '#f2f2f2'];
    for (let i = 0; i < 16; i++) { c.fillStyle = cols[i % 4]; c.beginPath(); const x = i * 16 + 8; c.moveTo(x, 12); c.lineTo(x + 8, 32); c.lineTo(x, 52); c.lineTo(x - 8, 32); c.fill(); }
  }, [len, 1]);
  add(g, new THREE.BoxGeometry(len, 0.18, 0.7), std(color, 0.95, { map: tex }), [0, 0.09, 0]);
  add(g, new THREE.BoxGeometry(len, 0.45, 0.18), std(color, 0.95, { map: tex }), [0, 0.35, -0.3]);
}
function sky(group, scene, top, bottom, horizon, fog, near = 12, far = 60) {
  group.add(skyDome(top, bottom, horizon));
  scene.fog = new THREE.Fog(fog, near, far);
}

// ---------- المشاهد ----------
const BUILDERS = {
  majlis(g, scene) {
    sky(g, scene, '#2b1d14', '#1a120c', '#3a281b', '#2a1d14', 10, 40);
    const rug = canvasTex(1024, 1024, (c, w, h) => {
      c.fillStyle = '#7a1e22'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#d9b26a'; c.lineWidth = 18; c.strokeRect(40, 40, w - 80, h - 80);
      c.strokeStyle = '#1f2a4a'; c.lineWidth = 30; c.strokeRect(90, 90, w - 180, h - 180);
      c.fillStyle = '#d9b26a';
      for (let i = 0; i < 8; i++) { c.save(); c.translate(w / 2, h / 2); c.rotate(i * Math.PI / 4); c.beginPath(); c.ellipse(0, 170, 40, 120, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
      c.fillStyle = '#1f2a4a'; c.beginPath(); c.arc(w / 2, h / 2, 110, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e9d9b0'; c.beginPath(); c.arc(w / 2, h / 2, 50, 0, Math.PI * 2); c.fill();
    });
    add(g, new THREE.PlaneGeometry(30, 30), std('#6b4e36', 0.7), [0, -0.001, 0], [-Math.PI / 2, 0, 0]);
    add(g, new THREE.PlaneGeometry(5, 4), std('#ffffff', 0.95, { map: rug }), [0, 0.003, 0.2], [-Math.PI / 2, 0, 0]);
    const wallM = std('#e3cfa8', 0.9);
    const back = new THREE.Group(); g.add(back); back.position.z = -3.2;
    add(back, new THREE.BoxGeometry(14, 5, 0.3), wallM, [0, 2.5, -0.15]);
    // أقواس وزخارف
    for (let i = -2; i <= 2; i++) {
      const arch = new THREE.Shape();
      arch.moveTo(-0.55, 0); arch.lineTo(-0.55, 1.6); arch.absarc(0, 1.6, 0.55, Math.PI, 0, true); arch.lineTo(0.55, 0);
      add(back, new THREE.ShapeGeometry(arch), std(i === 0 ? '#2a3d5a' : '#c8b088', 0.9), [i * 2.2, 0.7, 0.02]);
      if (i !== 0) lantern(back, [i * 2.2, 2.75, 0.3], '#ffb35c', 2.2);
    }
    const win = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffdca0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a3020'; c.lineWidth = 10; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(w / 2, h / 2, 20 + i * 18, 0, Math.PI * 2); c.stroke(); } for (let a = 0; a < 8; a++) { c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(a * Math.PI / 4) * 200, h / 2 + Math.sin(a * Math.PI / 4) * 200); c.stroke(); } });
    add(back, new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ map: win }), [0, 3.4, 0.03]);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.3, 5, 10), wallM, [s * 5.5, 2.5, 0]);
    cushion(g, [0, 0, -2.75], 8, '#a6262a');
    cushion(g, [-4.9, 0, -0.5], 4, '#1f2a4a', Math.PI / 2);
    cushion(g, [4.9, 0, -0.5], 4, '#1f2a4a', -Math.PI / 2);
    // صينية القهوة والدلة
    const brass = std('#c9a24a', 0.25, { metalness: 1 });
    const tray = new THREE.Group(); tray.position.set(1.9, 0, 1.4); g.add(tray);
    add(tray, new THREE.CylinderGeometry(0.4, 0.4, 0.03, 32), brass, [0, 0.12, 0]);
    add(tray, new THREE.CylinderGeometry(0.05, 0.08, 0.11, 12), brass, [0, 0.05, 0]);
    add(tray, new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.12, 0.05], [0.07, 0.18], [0.05, 0.22], [0.09, 0.3], [0, 0.32]].map((p) => new THREE.Vector2(...p)), 24), brass, [0, 0.135, 0]);
    for (let i = 0; i < 4; i++) add(tray, new THREE.CylinderGeometry(0.04, 0.03, 0.05, 12), std('#f4f1ea', 0.3), [Math.cos(i * 1.6) * 0.25, 0.16, Math.sin(i * 1.6) * 0.25]);
    const key = sunLight(g, '#ffd2a0', 1.4, [-4, 6, 5]);
    pointLight(g, '#ff9a4a', 4, [0, 2.6, 1.5], 9, true);
    g.add(new THREE.HemisphereLight('#ffd7a8', '#3a2418', 0.5));
    return { env: 0.3, exposure: 0.9, bloom: 0.3, grade: [1.04, 0.98, 0.9], key };
  },

  oldtown(g, scene) {
    sky(g, scene, '#3b4a7a', '#c98a5a', '#ff9e5e', '#e09a6a', 14, 55);
    const ground = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#b8936a'; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = `hsl(30,${25 + Math.random() * 10}%,${42 + Math.random() * 10}%)`; c.fillRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28); } }, [8, 8]);
    add(g, new THREE.PlaneGeometry(60, 60), std('#ffffff', 0.9, { map: ground }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    const houseCols = ['#d8b88c', '#cfa77a', '#e2c59a', '#c99b6c'];
    const wood = std('#5a3a22', 0.7);
    const mkHouse = (x, z, w, h, d, col, rotY = 0) => {
      const hg = new THREE.Group(); hg.position.set(x, 0, z); hg.rotation.y = rotY; g.add(hg);
      add(hg, new THREE.BoxGeometry(w, h, d), std(col, 0.95), [0, h / 2, 0]);
      add(hg, new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), std(new THREE.Color(col).multiplyScalar(0.85), 0.9), [0, h, 0]);
      for (let i = 0; i < Math.floor(w / 1.2); i++) {
        const wx = -w / 2 + 0.8 + i * 1.2;
        add(hg, new THREE.BoxGeometry(0.7, 1.0, 0.25), wood, [wx, h - 1.2, d / 2 + 0.1]);
        add(hg, new THREE.PlaneGeometry(0.5, 0.8), new THREE.MeshBasicMaterial({ color: '#ffb766' }), [wx, h - 1.2, d / 2 + 0.235]);
      }
      add(hg, new THREE.BoxGeometry(0.9, 1.9, 0.1), wood, [w / 2 - 0.8, 0.95, d / 2 + 0.02]);
    };
    mkHouse(-4.5, -4.5, 4, 4.5, 3, houseCols[0]); mkHouse(0, -5.5, 4.5, 5.5, 3, houseCols[1]); mkHouse(4.8, -4.5, 4.5, 4, 3, houseCols[2]);
    mkHouse(-8, 0, 3, 5, 4, houseCols[3], Math.PI / 2); mkHouse(8, 0, 3, 4.5, 4, houseCols[0], -Math.PI / 2);
    mkHouse(-10, -12, 6, 7, 4, houseCols[2]); mkHouse(9, -13, 6, 8, 4, houseCols[1]);
    palm(g, [-2.6, 0, -2.6], 4.2); palm(g, [3.2, 0, -2.4], 3.6);
    lantern(g, [-1.5, 2.6, -3.85], '#ffb35c', 3); lantern(g, [2.5, 2.4, -2.85], '#ffb35c', 3);
    const key = sunLight(g, '#ffb070', 3.2, [-8, 4.5, 3]);
    g.add(new THREE.HemisphereLight('#9fb0e0', '#8a5a3a', 0.6));
    const rim = new THREE.DirectionalLight('#ffcf9a', 1.2); rim.position.set(5, 3, -6); g.add(rim);
    return { env: 0.4, exposure: 1.0, bloom: 0.45, grade: [1.06, 0.97, 0.9], key };
  },

  desert(g, scene) {
    sky(g, scene, '#060a1e', '#1a1a2e', '#2a3560', '#141a35', 18, 70);
    const geo = new THREE.PlaneGeometry(120, 120, 160, 160);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y);
      const h = (Math.sin(x * 0.12 + Math.sin(y * 0.07) * 2) * 1.4 + Math.sin(y * 0.15 + x * 0.05) * 0.9) * Math.min(1, Math.max(0, (d - 7) / 10));
      p.setZ(i, h);
    }
    geo.computeVertexNormals();
    add(g, geo, std('#c4996a', 0.95), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    // خيمة بدوية
    const tentM = std('#2a201a', 0.95, { side: THREE.DoubleSide });
    const tent = new THREE.Group(); tent.position.set(0, 0, -4.2); g.add(tent);
    const tg = new THREE.PlaneGeometry(8, 3.2, 20, 6);
    const tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin((tp.getX(i) / 8 + 0.5) * Math.PI * 3) * 0.2);
    tg.computeVertexNormals();
    add(tent, tg, tentM, [0, 2.2, 0], [-1.25, 0, 0]);
    add(tent, new THREE.PlaneGeometry(8, 2.4), tentM, [0, 1.2, -1.3]);
    const stripe = std('#b33a2a', 0.9); add(tent, new THREE.BoxGeometry(8, 0.12, 0.02), stripe, [0, 1.6, -1.28]);
    for (const x of [-3.8, 0, 3.8]) add(tent, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), std('#5a3a22'), [x, 1.3, 0.2]);
    cushion(tent, [0, 0, -0.9], 6, '#a6262a');
    // نار المخيم
    const fire = new THREE.Group(); fire.position.set(0.3, 0, 1.6); g.add(fire);
    for (let i = 0; i < 6; i++) add(fire, new THREE.CylinderGeometry(0.04, 0.05, 0.6, 6), std('#3a2414'), [Math.cos(i) * 0.12, 0.08, Math.sin(i) * 0.12], [Math.PI / 2 - 0.3, i, 0]);
    for (let i = 0; i < 8; i++) add(fire, new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe0a0' }), [Math.cos(i * 0.8) * 0.2, 0.05, Math.sin(i * 0.8) * 0.2], null, null, false).material.color.set('#5a5048');
    const flame = add(fire, new THREE.ConeGeometry(0.16, 0.5, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a3a').multiplyScalar(4), transparent: true, opacity: 0.9 }), [0, 0.32, 0], null, null, false);
    const fl = pointLight(fire, '#ff8a3a', 14, [0, 0.6, 0], 12, true);
    // نجوم وقمر
    const starGeo = new THREE.BufferGeometry();
    const sp = [];
    for (let i = 0; i < 1500; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.3; sp.push(Math.cos(th) * Math.sin(ph) * 70, Math.cos(ph) * 70, Math.sin(th) * Math.sin(ph) * 70); }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    g.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.25, fog: false })));
    add(g, new THREE.SphereGeometry(2.2, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff4d8', fog: false }), [-18, 22, -50], null, null, false);
    const key = sunLight(g, '#8aa4ff', 1.1, [-10, 14, -8], 10);
    g.add(new THREE.HemisphereLight('#3a4a8a', '#2a1a10', 0.5));
    return { env: 0.15, exposure: 1.1, bloom: 0.8, grade: [0.95, 0.98, 1.08], key, tick: (t) => { fl.intensity = 12 + Math.sin(t * 17) * 2 + Math.sin(t * 7.3) * 2; flame.scale.set(1 + Math.sin(t * 13) * 0.1, 1 + Math.sin(t * 9) * 0.2, 1); } };
  },

  classroom(g, scene) {
    sky(g, scene, '#bcd8f0', '#e8e0d0', '#e8f0f8', '#d8dde0', 14, 50);
    const floor = canvasTex(512, 512, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#d9cfc0' : '#c9bca8'; c.fillRect(x * 64, y * 64, 64, 64); } }, [6, 6]);
    add(g, new THREE.PlaneGeometry(20, 20), std('#ffffff', 0.6, { map: floor }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    const wallM = std('#f0e6cf', 0.95);
    add(g, new THREE.BoxGeometry(14, 4.5, 0.3), wallM, [0, 2.25, -3.5]);
    add(g, new THREE.BoxGeometry(14, 1, 0.32), std('#7aa38a', 0.9), [0, 0.5, -3.49]);
    const board = canvasTex(1024, 400, (c, w, h) => {
      c.fillStyle = '#24463a'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.9)'; c.font = 'bold 72px Cairo, sans-serif'; c.textAlign = 'center'; c.direction = 'rtl';
      c.fillText('مرحباً بكم في الحكاية', w / 2, 150); c.font = '48px Cairo, sans-serif'; c.fillText('العلم نور ✦ ١ + ٢ = ٣', w / 2, 270);
    });
    add(g, new THREE.BoxGeometry(4.2, 1.7, 0.06), std('#6a4a2a'), [0, 2.2, -3.32]);
    add(g, new THREE.PlaneGeometry(4, 1.55), std('#ffffff', 0.9, { map: board }), [0, 2.2, -3.28]);
    for (const s of [-1, 1]) {
      add(g, new THREE.BoxGeometry(0.3, 4.5, 10), wallM, [s * 6, 2.25, 0]);
    }
    for (let i = 0; i < 3; i++) add(g, new THREE.PlaneGeometry(1.6, 1.8), new THREE.MeshBasicMaterial({ color: '#dff0ff' }), [-5.84, 2.3, -1.8 + i * 2.4], [0, Math.PI / 2, 0]);
    const deskM = std('#b98a5a', 0.6), legM = std('#3a3a3a', 0.4, { metalness: 0.6 });
    for (const [x, z] of [[-3.6, 1.6], [3.6, 1.6], [-3.6, -1], [3.6, -1]]) {
      add(g, new THREE.BoxGeometry(1.3, 0.05, 0.7), deskM, [x, 0.75, z]);
      for (const dx of [-0.6, 0.6]) for (const dz of [-0.3, 0.3]) add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.75), legM, [x + dx, 0.375, z + dz]);
    }
    add(g, new THREE.SphereGeometry(0.3, 32, 16), std('#3a7ac4', 0.4), [4.6, 1.15, -2.6]);
    const key = sunLight(g, '#fff2dc', 1.8, [-8, 6, 2]);
    g.add(new THREE.HemisphereLight('#ffffff', '#b8a890', 0.5));
    return { env: 0.35, exposure: 0.85, bloom: 0.12, grade: [1.0, 1.0, 0.98], key };
  },

  garden(g, scene) {
    sky(g, scene, '#4f8fd6', '#8fb860', '#cfe6f5', '#cfe2ec', 20, 70);
    const grass = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#5f8f3a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `hsl(${85 + Math.random() * 25},45%,${28 + Math.random() * 18}%)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 5); } }, [20, 20]);
    add(g, new THREE.PlaneGeometry(120, 120), std('#ffffff', 0.95, { map: grass }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    add(g, new THREE.CircleGeometry(2.2, 40), std('#cdbb98', 0.9), [0, 0.005, 0.3], [-Math.PI / 2, 0, 0]);
    const stone = std('#d9d2c4', 0.7);
    const fountain = new THREE.Group(); fountain.position.set(-3.5, 0, -3); g.add(fountain);
    add(fountain, new THREE.CylinderGeometry(1.2, 1.3, 0.5, 32), stone, [0, 0.25, 0]);
    add(fountain, new THREE.CylinderGeometry(1.05, 1.05, 0.05, 32), std('#5aa0c8', 0.05, { metalness: 0.2 }), [0, 0.46, 0]);
    add(fountain, new THREE.CylinderGeometry(0.12, 0.18, 1.2, 12), stone, [0, 0.9, 0]);
    add(fountain, new THREE.CylinderGeometry(0.5, 0.2, 0.2, 24), stone, [0, 1.5, 0]);
    tree(g, [4, 0, -4], 1.3); tree(g, [-7, 0, -8], 1.6, '#3f7030'); tree(g, [8, 0, -9], 1.8, '#5a8a3a'); tree(g, [-11, 0, -3], 1.4);
    palm(g, [6.5, 0, -1.5], 4.5);
    const flowerCols = ['#e84a6a', '#ffd23f', '#ffffff', '#b05ae0', '#ff8a3a'];
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 6;
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 2;
      if (z > 2) continue;
      add(g, new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: flowerCols[i % 5], roughness: 0.6 }), [x, 0.18, z], null, null, false);
      add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.18), std('#3a6a2a'), [x, 0.09, z], null, null, false);
    }
    const bench = new THREE.Group(); bench.position.set(2.8, 0, -2.2); bench.rotation.y = -0.5; g.add(bench);
    add(bench, new THREE.BoxGeometry(1.6, 0.06, 0.45), std('#8a5a32'), [0, 0.45, 0]);
    add(bench, new THREE.BoxGeometry(1.6, 0.4, 0.05), std('#8a5a32'), [0, 0.75, -0.2]);
    for (const x of [-0.7, 0.7]) add(bench, new THREE.BoxGeometry(0.06, 0.45, 0.4), std('#2a2a2a', 0.4, { metalness: 0.6 }), [x, 0.22, 0]);
    const key = sunLight(g, '#fff0d0', 3.4, [-6, 10, 6], 10);
    g.add(new THREE.HemisphereLight('#bfe0ff', '#5a7a3a', 0.8));
    return { env: 0.5, exposure: 1.0, bloom: 0.25, grade: [1.02, 1.02, 0.98], key };
  },

  rooftop(g, scene) {
    sky(g, scene, '#0a0d24', '#1a1030', '#4a2a5a', '#1c1430', 16, 80);
    add(g, new THREE.PlaneGeometry(12, 10), std('#4a4448', 0.85), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    add(g, new THREE.BoxGeometry(12, 0.9, 0.2), std('#5a5458'), [0, 0.45, -4.9]);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.2, 0.9, 10), std('#5a5458'), [s * 6, 0.45, 0]);
    // أفق المدينة مع نوافذ مضيئة
    const winTex = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#14141c'; c.fillRect(0, 0, w, h); for (let y = 0; y < 32; y++) for (let x = 0; x < 8; x++) if (Math.random() > 0.55) { c.fillStyle = Math.random() > 0.3 ? '#ffd28a' : '#9ad0ff'; c.fillRect(x * 16 + 4, y * 8 + 2, 8, 4); } });
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() - 0.5) * 90, z = -18 - Math.random() * 30, h = 6 + Math.random() * 26, w = 3 + Math.random() * 5;
      const tex = winTex.clone(); tex.repeat.set(w / 4, h / 8); tex.needsUpdate = true;
      add(g, new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: '#2a2a35', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.9, map: tex }), [x, h / 2 - 8, z], null, null, false);
    }
    // برج مميز
    add(g, new THREE.CylinderGeometry(0.3, 2.5, 45, 4), new THREE.MeshStandardMaterial({ color: '#3a3a48', emissive: '#6a8aff', emissiveIntensity: 0.15 }), [14, 14, -40], null, null, false);
    // أضواء معلقة
    const bulbs = [];
    for (let i = 0; i < 14; i++) {
      const x = -5 + i * (10 / 13), y = 2.6 - Math.sin((i / 13) * Math.PI) * 0.5;
      bulbs.push(add(g, new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(4) }), [x, y, -2.5], null, null, false));
    }
    pointLight(g, '#ffb35c', 5, [-2, 2.3, -2], 8); pointLight(g, '#ffb35c', 5, [2.5, 2.3, -2], 8);
    add(g, new THREE.SphereGeometry(1.6, 32, 16), new THREE.MeshBasicMaterial({ color: '#f4f0ff', fog: false }), [-14, 20, -50], null, null, false);
    const key = sunLight(g, '#9ab0ff', 1.4, [-8, 10, -6]);
    const fill = new THREE.DirectionalLight('#ff7ac0', 0.6); fill.position.set(6, 3, 6); g.add(fill);
    g.add(new THREE.HemisphereLight('#4a5aa0', '#2a1a2a', 0.5));
    return { env: 0.2, exposure: 1.05, bloom: 0.9, grade: [0.98, 0.95, 1.08], key };
  },
};

export function buildSet(id, scene) {
  const group = new THREE.Group();
  group.name = 'set:' + id;
  const info = (BUILDERS[id] || BUILDERS2[id] || BUILDERS3[id] || BUILDERS.majlis)(group, scene);
  return { group, ...info };
}
