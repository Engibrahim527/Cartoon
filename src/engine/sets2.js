// ديكورات إضافية: سوق شعبي، شاطئ عند الغروب، قاعة قصر، غابة ليلية، سفينة فضاء، بيت عصري.
import * as THREE from 'three';

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}
const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const glow = (color, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
function add(parent, geo, mat, pos = [0, 0, 0], rot, scale, shadows = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale);
  m.castShadow = shadows; m.receiveShadow = true; parent.add(m); return m;
}
function skyDome(top, bottom, horizon, exp = 0.8, sun = null) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) }, horizon: { value: new THREE.Color(horizon) }, exp: { value: exp },
      sunDir: { value: new THREE.Vector3(...(sun || [0, -1, 0])).normalize() }, sunOn: { value: sun ? 1 : 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 horizon; uniform float exp; uniform vec3 sunDir; uniform float sunOn; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0. ? mix(horizon, top, pow(h, exp)) : mix(horizon, bottom, pow(-h, .5));
        float s = max(dot(normalize(vP), sunDir), 0.); c += sunOn * (pow(s, 600.) * vec3(4., 3., 2.) + pow(s, 12.) * vec3(.5, .25, .1));
        gl_FragColor = vec4(c,1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), mat); m.renderOrder = -1; return m;
}
function sunLight(group, color, intensity, pos, area = 8) {
  const d = new THREE.DirectionalLight(color, intensity); d.position.set(...pos); d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048);
  const c = d.shadow.camera; c.left = -area; c.right = area; c.top = area; c.bottom = -area; c.near = 0.5; c.far = 60;
  d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02; group.add(d); group.add(d.target); return d;
}
function pointLight(group, color, intensity, pos, dist = 8, shadow = false) {
  const p = new THREE.PointLight(color, intensity, dist, 2); p.position.set(...pos);
  if (shadow) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; }
  group.add(p); return p;
}
function stars(group, n = 600, r = 70) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, y = Math.random() * 0.9 + 0.05; const k = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * k * r, y * r, Math.sin(a) * k * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.25, fog: false, sizeAttenuation: true }));
  group.add(p); return p;
}
function lamp(group, pos, color = '#ffb35c', intensity = 2.5, dist = 6) {
  const g = new THREE.Group(); g.position.set(...pos); group.add(g);
  add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.6), std('#222'), [0, 0.3, 0], null, null, false);
  add(g, new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2, roughness: 0.5 }), [0, 0, 0], null, null, false);
  pointLight(g, color, intensity, [0, -0.1, 0], dist);
}
function palm(group, pos, h = 4, lean = 0) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.z = lean; group.add(g);
  const trunkM = std('#7a5a3a', 0.9);
  for (let i = 0; i < 10; i++) add(g, new THREE.CylinderGeometry(0.12 - i * 0.004, 0.14 - i * 0.004, h / 10, 8), trunkM, [Math.sin(i * 0.25) * 0.1, (i + 0.5) * h / 10, 0]);
  const leafM = std('#3f6b2a', 0.7, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = add(g, new THREE.PlaneGeometry(0.35, 1.8, 1, 6), leafM, [Math.cos(a) * 0.7, h + 0.05, Math.sin(a) * 0.7]);
    leaf.rotation.order = 'YXZ'; leaf.rotation.y = -a - Math.PI / 2; leaf.rotation.x = -1.1;
    const p = leaf.geometry.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, -Math.pow(p.getY(j) + 0.9, 2) * 0.18);
    leaf.geometry.computeVertexNormals();
  }
}
function pineTree(group, pos, s = 1, col = '#1f3a2a') {
  const g = new THREE.Group(); g.position.set(...pos); g.scale.setScalar(s); group.add(g);
  add(g, new THREE.CylinderGeometry(0.12, 0.18, 1.2, 8), std('#3a2a1e', 0.95), [0, 0.6, 0]);
  for (let i = 0; i < 4; i++) add(g, new THREE.ConeGeometry(1.1 - i * 0.22, 1.3, 9), std(col, 0.9), [0, 1.4 + i * 0.75, 0]);
}
function rug(c, w, h, a, b, d) {
  c.fillStyle = a; c.fillRect(0, 0, w, h);
  c.strokeStyle = b; c.lineWidth = w * 0.03; c.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  c.fillStyle = d;
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { c.save(); c.translate(w * (0.17 + x * 0.133), h * (0.17 + y * 0.133)); c.rotate(Math.PI / 4); c.fillRect(-w * 0.03, -w * 0.03, w * 0.06, w * 0.06); c.restore(); }
}

export const BUILDERS2 = {
  souq(g, scene) {
    g.add(skyDome('#3a2a1c', '#1a120c', '#5a3a22')); scene.fog = new THREE.Fog('#3a2618', 9, 30);
    const tiles = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#b99a72'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a4a'; c.lineWidth = 6; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } }, [8, 8]);
    add(g, new THREE.PlaneGeometry(30, 30), std('#ffffff', 0.85, { map: tiles }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    // سقف مقوّس من الأقمشة
    const fabrics = ['#b8322a', '#e0a63a', '#2a6a8a', '#7a3a8a', '#2a7a4a'];
    for (let i = 0; i < 7; i++) {
      const m = std(fabrics[i % 5], 0.9, { side: THREE.DoubleSide });
      const cloth = add(g, new THREE.CylinderGeometry(4.6, 4.6, 1.4, 24, 1, true, Math.PI * 0.3, Math.PI * 0.4), m, [0, 0.2, -6 + i * 1.4], [Math.PI / 2, 0, Math.PI / 2], null, false);
      cloth.scale.set(1, 1, 0.35); cloth.position.y = 3.2;
    }
    // الدكاكين على الجانبين وفي الخلف
    const stall = (x, z, ry, col) => {
      const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
      add(s, new THREE.BoxGeometry(2.2, 3, 0.2), std('#c9a77a', 0.9), [0, 1.5, -0.8]);
      add(s, new THREE.BoxGeometry(2, 0.8, 0.7), std('#6a4428', 0.8), [0, 0.4, -0.3]);
      // أكياس البهارات
      const spice = ['#d24a1a', '#e8b52a', '#7a4a1a', '#3a7a2a', '#b8282a', '#f0d070'];
      for (let k = 0; k < 5; k++) {
        add(s, new THREE.CylinderGeometry(0.16, 0.19, 0.28, 12), std('#d8c49a', 1), [-0.75 + k * 0.37, 0.94, -0.3]);
        add(s, new THREE.SphereGeometry(0.155, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(spice[(k + Math.abs(x | 0)) % 6], 1), [-0.75 + k * 0.37, 1.07, -0.3]);
      }
      // أقمشة معلقة
      for (let k = 0; k < 3; k++) add(s, new THREE.PlaneGeometry(0.5, 1.3), std(col[k % col.length], 0.9, { side: THREE.DoubleSide }), [-0.7 + k * 0.7, 2.1, -0.68]);
      add(s, new THREE.BoxGeometry(2.3, 0.08, 0.9), std('#8a2a22', 0.9), [0, 2.9, -0.35], [0.25, 0, 0]);
    };
    stall(-2.6, -3.3, 0, ['#c03a2a', '#2a5a8a']); stall(0, -3.6, 0, ['#e0b040', '#6a2a7a']); stall(2.6, -3.3, 0, ['#2a7a5a', '#b8322a']);
    stall(-5.2, -0.6, Math.PI / 2, ['#e09a2a', '#3a3a8a']); stall(5.2, -0.6, -Math.PI / 2, ['#7a2a4a', '#2a8a7a']);
    // فوانيس نحاسية ملونة
    const lc = ['#ff9a3a', '#ff5a3a', '#ffcf5a', '#5ac8ff', '#ff7ab0'];
    for (let i = 0; i < 9; i++) lamp(g, [-4 + i, 2.6 + Math.sin(i) * 0.15, -1.8 + (i % 2) * 0.8], lc[i % 5], 1.3, 4);
    // سلال وجرار
    for (let i = 0; i < 4; i++) add(g, new THREE.LatheGeometry([[0, 0], [0.18, 0], [0.25, 0.2], [0.2, 0.42], [0.1, 0.5], [0.12, 0.56]].map((p) => new THREE.Vector2(...p)), 16), std('#a8582a', 0.7), [-4.3 + i * 0.4 + (i > 1 ? 7.6 : 0), 0, 1.4]);
    const key = sunLight(g, '#ffd2a0', 1.2, [3, 8, 4]);
    g.add(new THREE.HemisphereLight('#ffcf9a', '#4a2a1a', 0.6));
    return { env: 0.3, exposure: 0.95, bloom: 0.45, grade: [1.05, 0.98, 0.9], key };
  },

  beach(g, scene) {
    g.add(skyDome('#3a4a8a', '#2a3a5a', '#ff9a5a', 0.55, [0.2, 0.08, -1])); scene.fog = new THREE.Fog('#d88a6a', 25, 90);
    const sand = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e2c48e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() > 0.5 ? '#d4b47c' : '#efd6a4'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [10, 10]);
    add(g, new THREE.PlaneGeometry(60, 30), std('#ffffff', 0.95, { map: sand }), [0, 0, 6], [-Math.PI / 2, 0, 0]);
    // البحر بأمواج متحركة
    const seaGeo = new THREE.PlaneGeometry(160, 70, 120, 50);
    const seaMat = new THREE.MeshStandardMaterial({ color: '#2a5a7a', roughness: 0.15, metalness: 0.3 });
    const sea = add(g, seaGeo, seaMat, [0, -0.05, -44], [-Math.PI / 2, 0, 0], null, false);
    const base = seaGeo.attributes.position.array.slice();
    // الشمس الغاربة وانعكاسها
    add(g, new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd08a').multiplyScalar(2.2), fog: false }), [14, 6, -78], null, null, false);
    palm(g, [-5, 0, -1.5], 5, 0.12); palm(g, [-6.5, 0, 0.5], 4, -0.08); palm(g, [6, 0, -2.5], 5.5, -0.15);
    // قارب شراعي (سنبوك)
    const boat = new THREE.Group(); boat.position.set(-12, 0, -22); boat.rotation.y = 0.4; g.add(boat);
    add(boat, new THREE.BoxGeometry(4, 0.6, 1.2), std('#6a4428'), [0, 0.2, 0]);
    add(boat, new THREE.CylinderGeometry(0.06, 0.06, 4.5), std('#5a3a22'), [0, 2.4, 0]);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(2.6, 0.3); sail.lineTo(0, 3.8);
    add(boat, new THREE.ShapeGeometry(sail), std('#f2e6cc', 0.9, { side: THREE.DoubleSide }), [-1.2, 0.6, 0.05], null, null, false);
    // مظلة وكرسي
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 2.4), std('#ddd'), [3.2, 1.2, -1.5]);
    add(g, new THREE.ConeGeometry(1.3, 0.5, 8, 1, true), std('#e04a3a', 0.8, { side: THREE.DoubleSide }), [3.2, 2.4, -1.5]);
    add(g, new THREE.BoxGeometry(0.7, 0.08, 1.4), std('#3a7ab0'), [3.6, 0.3, -0.8], [0, 0.3, 0]);
    // أصداف وحجارة
    for (let i = 0; i < 25; i++) add(g, new THREE.SphereGeometry(0.04 + Math.random() * 0.08, 6, 4), std(Math.random() > 0.5 ? '#f4e8d8' : '#9a8a7a', 0.7), [(Math.random() - 0.5) * 12, 0.02, -2 + Math.random() * 5], null, [1, 0.5, 1], false);
    const key = sunLight(g, '#ffb070', 3.2, [8, 4, -12], 10);
    const fill = new THREE.DirectionalLight('#7a9ad8', 0.9); fill.position.set(-4, 6, 8); g.add(fill);
    g.add(new THREE.HemisphereLight('#ffb890', '#5a6a8a', 0.6));
    return { env: 0.4, exposure: 1.0, bloom: 0.5, grade: [1.06, 0.98, 0.92], key, tick: (t) => {
      const p = seaGeo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; p.array[i * 3 + 2] = Math.sin(x * 0.35 + t * 1.3) * 0.12 + Math.sin(y * 0.5 - t * 1.7) * 0.1; }
      p.needsUpdate = true; boat.position.y = Math.sin(t * 1.2) * 0.08; boat.rotation.z = Math.sin(t * 0.9) * 0.04;
    } };
  },

  palace(g, scene) {
    g.add(skyDome('#1a1208', '#0a0604', '#2a1c0c')); scene.fog = new THREE.Fog('#1a1208', 14, 40);
    const marble = canvasTex(512, 512, (c, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? '#e8e0d0' : '#2a2018'; c.fillRect(x * 128, y * 128, 128, 128); } c.strokeStyle = 'rgba(200,170,90,.8)'; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 128); c.lineTo(w, i * 128); c.stroke(); } }, [10, 10]);
    add(g, new THREE.PlaneGeometry(30, 30), std('#ffffff', 0.25, { map: marble, metalness: 0.1 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    const carpet = canvasTex(256, 1024, (c, w, h) => { c.fillStyle = '#8a1218'; c.fillRect(0, 0, w, h); c.fillStyle = '#d4af37'; c.fillRect(0, 0, 16, h); c.fillRect(w - 16, 0, 16, h); for (let y = 60; y < h; y += 120) { c.beginPath(); c.moveTo(w / 2, y - 30); c.lineTo(w / 2 + 30, y); c.lineTo(w / 2, y + 30); c.lineTo(w / 2 - 30, y); c.fill(); } });
    add(g, new THREE.PlaneGeometry(2.6, 14), std('#ffffff', 0.9, { map: carpet }), [0, 0.004, -2], [-Math.PI / 2, 0, 0]);
    const gold = std('#d4af37', 0.25, { metalness: 1 });
    const colM = std('#efe6d2', 0.4);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = s * 4, z = 2 - i * 3;
      add(g, new THREE.CylinderGeometry(0.35, 0.4, 6, 20), colM, [x, 3, z]);
      add(g, new THREE.BoxGeometry(1, 0.3, 1), gold, [x, 6.1, z]); add(g, new THREE.BoxGeometry(1, 0.3, 1), gold, [x, 0.15, z]);
    }
    // جدار خلفي بقوس كبير
    add(g, new THREE.BoxGeometry(14, 8, 0.4), std('#7a2a22', 0.8), [0, 4, -8]);
    const arch = new THREE.Shape(); arch.moveTo(-1.8, 0); arch.lineTo(-1.8, 3.2); arch.absarc(0, 3.2, 1.8, Math.PI, 0, true); arch.lineTo(1.8, 0);
    add(g, new THREE.ShapeGeometry(arch), std('#2a1c4a', 0.6), [0, 0, -7.78]);
    add(g, new THREE.TorusGeometry(1.85, 0.1, 8, 40, Math.PI), gold, [0, 3.2, -7.75]);
    // العرش
    const throne = new THREE.Group(); throne.position.set(0, 0, -6.6); g.add(throne);
    add(throne, new THREE.BoxGeometry(2.4, 0.3, 1.6), gold, [0, 0.15, 0]);
    add(throne, new THREE.BoxGeometry(1.1, 0.6, 0.9), std('#8a1218', 0.7), [0, 0.6, 0]);
    add(throne, new THREE.BoxGeometry(1.2, 2.2, 0.2), gold, [0, 1.6, -0.45]);
    add(throne, new THREE.SphereGeometry(0.2, 12, 8), std('#2a8a5a', 0.1, { metalness: 0.4 }), [0, 2.8, -0.45]);
    // الثريا
    const ch = new THREE.Group(); ch.position.set(0, 5.2, -1.5); g.add(ch);
    add(ch, new THREE.TorusGeometry(0.9, 0.04, 8, 32), gold, [0, 0, 0], [Math.PI / 2, 0, 0], null, false);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(ch, new THREE.SphereGeometry(0.06, 8, 6), glow('#ffd890', 3), [Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9], null, null, false); }
    add(ch, new THREE.CylinderGeometry(0.01, 0.01, 3), gold, [0, 1.5, 0], null, null, false);
    pointLight(g, '#ffd08a', 9, [0, 4.8, -1.5], 14, true);
    // مشاعل الجدار
    for (const x of [-3, 3]) pointLight(g, '#ff9a4a', 3, [x, 2.8, -7.4], 6);
    for (const x of [-3, 3]) add(g, new THREE.ConeGeometry(0.1, 0.25, 8), glow('#ffa040', 4), [x, 2.8, -7.55], null, null, false);
    const key = sunLight(g, '#ffe0b0', 1.1, [-4, 9, 6]);
    g.add(new THREE.HemisphereLight('#ffd8a0', '#3a1a0a', 0.45));
    return { env: 0.45, exposure: 0.95, bloom: 0.45, grade: [1.06, 0.99, 0.9], key };
  },

  forest(g, scene) {
    g.add(skyDome('#050a18', '#05080a', '#14203a')); scene.fog = new THREE.FogExp2('#0a1220', 0.06);
    stars(g, 500);
    add(g, new THREE.PlaneGeometry(60, 60), std('#1e2a1a', 1), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, d = 5 + Math.random() * 14;
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 3;
      if (z > 1 && Math.abs(x) < 6) continue;
      pineTree(g, [x, 0, z], 1.1 + Math.random() * 1.2, Math.random() > 0.5 ? '#1a3424' : '#22402a');
    }
    // نار المخيم
    const fire = new THREE.Group(); fire.position.set(3.3, 0, -1.2); g.add(fire);
    for (let i = 0; i < 6; i++) add(fire, new THREE.CylinderGeometry(0.05, 0.05, 0.7), std('#3a2418', 1), [0, 0.06, 0], [Math.PI / 2, i * Math.PI / 3, 0.15]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(fire, new THREE.DodecahedronGeometry(0.1), std('#4a4a4a', 1), [Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45]); }
    const flames = [];
    for (let i = 0; i < 3; i++) flames.push(add(fire, new THREE.ConeGeometry(0.16 - i * 0.04, 0.5 - i * 0.1, 8), glow(['#ff5a1a', '#ff9a2a', '#ffe07a'][i], 3.5), [0, 0.3, 0], null, null, false));
    const fl = pointLight(fire, '#ff8a3a', 14, [0, 0.6, 0], 12, true);
    // جذوع للجلوس
    for (const [x, z, r] of [[2.6, -2.3, 0.9], [4.6, -0.2, -0.3]]) add(g, new THREE.CylinderGeometry(0.2, 0.22, 1.4, 10), std('#4a3424', 1), [x, 0.2, z], [0, r, Math.PI / 2]);
    // يراعات
    const flies = [];
    for (let i = 0; i < 30; i++) flies.push(add(g, new THREE.SphereGeometry(0.025, 6, 4), glow('#c8ff6a', 4), [(Math.random() - 0.5) * 10, 0.5 + Math.random() * 2, -1 - Math.random() * 5], null, null, false));
    const seeds = flies.map(() => [Math.random() * 6, Math.random() * 6]);
    const base = flies.map((f) => f.position.clone());
    const moon = sunLight(g, '#8aa0ff', 1.1, [-6, 10, 4]);
    g.add(new THREE.HemisphereLight('#4a5a8a', '#0a0a0a', 0.5));
    return { env: 0.12, exposure: 1.1, bloom: 0.9, grade: [0.97, 0.98, 1.08], key: moon, tick: (t) => {
      fl.intensity = 13 + Math.sin(t * 17) * 2 + Math.sin(t * 7.3) * 2;
      flames.forEach((f, i) => f.scale.set(1 + Math.sin(t * (11 + i * 3)) * 0.12, 1 + Math.sin(t * (8 + i * 2)) * 0.22, 1));
      flies.forEach((f, i) => { f.position.set(base[i].x + Math.sin(t * 0.6 + seeds[i][0]) * 0.4, base[i].y + Math.sin(t * 0.8 + seeds[i][1]) * 0.25, base[i].z + Math.cos(t * 0.5 + seeds[i][0]) * 0.3); f.visible = Math.sin(t * 2 + seeds[i][1] * 3) > -0.3; });
    } };
  },

  spaceship(g, scene) {
    g.add(skyDome('#02030a', '#02030a', '#050818')); scene.fog = new THREE.Fog('#05070f', 20, 90);
    stars(g, 900);
    const floor = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#2a3038'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a5260'; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.strokeRect(i * 128 + 4, 4, 120, h - 8); } c.fillStyle = '#5ac8ff'; for (let i = 0; i < 4; i++) c.fillRect(i * 128 + 60, 0, 8, 8); }, [6, 6]);
    add(g, new THREE.PlaneGeometry(14, 12), std('#ffffff', 0.4, { map: floor, metalness: 0.5 }), [0, 0, -1], [-Math.PI / 2, 0, 0]);
    const panel = std('#8a929e', 0.45, { metalness: 0.4 });
    // نافذة بانورامية على كوكب
    const frame = new THREE.Group(); frame.position.z = -5; g.add(frame);
    add(frame, new THREE.BoxGeometry(14, 1.0, 0.4), panel, [0, 0.5, 0]); add(frame, new THREE.BoxGeometry(14, 1.4, 0.4), panel, [0, 4.3, 0]);
    for (let i = -3; i <= 3; i++) add(frame, new THREE.BoxGeometry(0.25, 3, 0.4), panel, [i * 2.1, 2.5, 0]);
    const planetTex = canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a7ad8'); gr.addColorStop(0.5, '#5ac8a8'); gr.addColorStop(1, '#2a4a9a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; c.fillRect(0, Math.random() * h, w, 3 + Math.random() * 8); } });
    const planet = add(g, new THREE.SphereGeometry(12, 48, 32), new THREE.MeshStandardMaterial({ map: planetTex, roughness: 0.8, emissive: '#1a3a6a', emissiveIntensity: 0.3 }), [9, -6, -40], null, null, false);
    add(g, new THREE.RingGeometry(15, 21, 64), new THREE.MeshBasicMaterial({ color: '#c8b48a', side: THREE.DoubleSide, transparent: true, opacity: 0.55 }), [9, -6, -40], [1.3, 0.2, 0], null, false);
    add(g, new THREE.SphereGeometry(1.5, 24, 16), std('#bbb', 1), [-16, 9, -35], null, null, false);
    // جدران جانبية ولوحات تحكم
    for (const s of [-1, 1]) {
      add(g, new THREE.BoxGeometry(0.4, 5, 10), panel, [s * 6.5, 2.5, -1]);
      const cons = new THREE.Group(); cons.position.set(s * 5.2, 0, -2.2); cons.rotation.y = -s * 0.5; g.add(cons);
      add(cons, new THREE.BoxGeometry(1.8, 1, 0.8), std('#3a4250', 0.4, { metalness: 0.6 }), [0, 0.5, 0]);
      add(cons, new THREE.BoxGeometry(1.7, 0.05, 0.7), new THREE.MeshStandardMaterial({ color: '#0a1a2a', emissive: s > 0 ? '#2a9aff' : '#2aff9a', emissiveIntensity: 0.9 }), [0, 1.02, 0], [-0.4, 0, 0]);
    }
    // خطوط ضوئية في السقف
    for (let i = 0; i < 5; i++) add(g, new THREE.BoxGeometry(10, 0.05, 0.12), glow('#9ad8ff', 1.1), [0, 4.6, 2 - i * 1.5], null, null, false);
    for (let i = 0; i < 3; i++) pointLight(g, '#bfe4ff', 2, [-3 + i * 3, 4, 0], 9);
    const key = sunLight(g, '#ffffff', 1.3, [10, 6, 10]);
    g.add(new THREE.HemisphereLight('#a0c8ff', '#202830', 0.35));
    return { env: 0.3, exposure: 0.85, bloom: 0.35, grade: [0.97, 1.0, 1.06], key, tick: (t) => { planet.rotation.y = t * 0.02; } };
  },

  livingroom(g, scene) {
    g.add(skyDome('#cfe4ff', '#e8dccb', '#f4eadb')); scene.fog = new THREE.Fog('#efe4d4', 14, 40);
    const wood = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#a8784a' : '#b8885a'; c.fillRect(0, i * 64, w, 64); c.fillStyle = 'rgba(0,0,0,.08)'; for (let k = 0; k < 30; k++) c.fillRect(Math.random() * w, i * 64 + Math.random() * 64, 60, 1); } }, [6, 6]);
    add(g, new THREE.PlaneGeometry(14, 12), std('#ffffff', 0.6, { map: wood }), [0, 0, -1], [-Math.PI / 2, 0, 0]);
    const rugT = canvasTex(512, 512, (c, w, h) => rug(c, w, h, '#3a5a7a', '#e8d8b0', '#c86a4a'));
    add(g, new THREE.PlaneGeometry(4.5, 3.2), std('#ffffff', 0.95, { map: rugT }), [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
    const wallM = std('#d8c8ae', 0.95);
    add(g, new THREE.BoxGeometry(12, 4, 0.2), wallM, [0, 2, -4]);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.2, 4, 9), wallM, [s * 6, 2, 0.5]);
    // نافذة كبيرة مع ستائر
    add(g, new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bcd8f0') }), [-2.6, 2.1, -3.88], null, null, false);
    for (const x of [-4.3, -0.9]) add(g, new THREE.BoxGeometry(0.5, 2.8, 0.1), std('#b84a3a', 0.95), [x, 2.1, -3.8]);
    // كنبة
    const sofa = new THREE.Group(); sofa.position.set(1.8, 0, -3.2); g.add(sofa);
    const fab = std('#4a6a5a', 0.95);
    add(sofa, new THREE.BoxGeometry(2.8, 0.45, 0.9), fab, [0, 0.25, 0]); add(sofa, new THREE.BoxGeometry(2.8, 0.7, 0.25), fab, [0, 0.7, -0.35]);
    for (const x of [-1.45, 1.45]) add(sofa, new THREE.BoxGeometry(0.25, 0.65, 0.9), fab, [x, 0.4, 0]);
    for (const x of [-0.8, 0.8]) add(sofa, new THREE.BoxGeometry(0.5, 0.4, 0.15), std('#e0b04a', 0.9), [x, 0.7, -0.15], [0.2, 0, 0.1]);
    // طاولة قهوة ونبتة ومكتبة
    add(g, new THREE.CylinderGeometry(0.6, 0.6, 0.06, 24), std('#6a4428', 0.4), [2.6, 0.42, -1.6]);
    add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.4), std('#333', 0.4, { metalness: 0.6 }), [2.6, 0.2, -1.6]);
    add(g, new THREE.CylinderGeometry(0.22, 0.16, 0.45, 16), std('#d8d0c4', 0.5), [-5.2, 0.22, -3.2]);
    for (let i = 0; i < 7; i++) add(g, new THREE.SphereGeometry(0.28, 8, 6), std('#3a7a3a', 0.8), [-5.2 + Math.sin(i) * 0.25, 0.75 + (i % 3) * 0.25, -3.2 + Math.cos(i) * 0.2]);
    const shelf = new THREE.Group(); shelf.position.set(5.6, 0, -1.4); shelf.rotation.y = -Math.PI / 2; g.add(shelf);
    add(shelf, new THREE.BoxGeometry(2.2, 2.6, 0.4), std('#7a5434', 0.6), [0, 1.3, 0]);
    const bc = ['#b83a3a', '#3a6ab8', '#e0b04a', '#3a8a5a', '#7a3a8a'];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) add(shelf, new THREE.BoxGeometry(0.16, 0.5, 0.3), std(bc[(k + r) % 5], 0.7), [-0.85 + k * 0.21, 0.5 + r * 0.8, 0.08], null, null, false);
    // إطار صورة ومصباح
    add(g, new THREE.BoxGeometry(1.2, 0.8, 0.05), std('#c9a24a', 0.3, { metalness: 0.8 }), [2, 2.6, -3.88]);
    add(g, new THREE.PlaneGeometry(1.05, 0.65), std('#5a8ac8', 0.6), [2, 2.6, -3.85], null, null, false);
    add(g, new THREE.CylinderGeometry(0.02, 0.02, 1.6), std('#333'), [4.2, 0.8, -3.3]);
    add(g, new THREE.ConeGeometry(0.3, 0.35, 16, 1, true), std('#f4e8d0', 0.8, { side: THREE.DoubleSide, emissive: '#ffd8a0', emissiveIntensity: 0.25 }), [4.2, 1.7, -3.3]);
    pointLight(g, '#ffd8a0', 3, [4.2, 1.6, -3.1], 6);
    const key = sunLight(g, '#fff4e0', 1.7, [-4, 7, 5], 9);
    g.add(new THREE.HemisphereLight('#fff4e4', '#8a6a4a', 0.45));
    return { env: 0.3, exposure: 0.85, bloom: 0.15, grade: [1.02, 1.0, 0.97], key };
  },
};
export { canvasTex, std, glow, add, skyDome, sunLight, pointLight, stars, lamp, pineTree, rug };
