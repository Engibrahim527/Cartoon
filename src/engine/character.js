// بناء شخصية ثلاثية الأبعاد بارامترية بأسلوب سينمائي (رأس كبير، عيون معبّرة) مع هيكل مفاصل قابل للتحريك.
import * as THREE from 'three';

const AGE = {
  child: { scale: 0.62, head: 1.28, legs: 0.85, eye: 1.2 },
  teen: { scale: 0.84, head: 1.1, legs: 0.97, eye: 1.08 },
  adult: { scale: 1.0, head: 1.0, legs: 1.0, eye: 1.0 },
  elder: { scale: 0.96, head: 1.0, legs: 0.96, eye: 0.92 },
};
const BUILD = {
  slim: { w: 0.86, belly: 0.9 }, average: { w: 1, belly: 1 }, broad: { w: 1.16, belly: 1.05 }, round: { w: 1.12, belly: 1.32 },
};

const matCache = new Map();
function skinMat(color) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color('#ff9a7a'), sheenRoughness: 0.6, clearcoat: 0.08 });
}
function cloth(color, rough = 0.85) {
  if (typeof color === 'string' && color.toLowerCase() === '#ffffff') color = '#ece8df';
  const key = color + rough;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshPhysicalMaterial({ color, roughness: rough, sheen: 0.6, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.2), sheenRoughness: 0.8 }));
  return matCache.get(key);
}
function hairMat(color) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.25), sheenRoughness: 0.35 });
}
const shiny = (color, rough = 0.15) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.05 });

function mesh(geo, mat, parent, pos, scale, rot) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  if (pos) m.position.set(...pos);
  if (scale) m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  parent.add(m);
  return m;
}
const sph = (r = 1, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 20);
const joint = (parent, pos) => { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; };

// ذراع أو ساق: مفصل علوي -> مفصل سفلي -> نهاية
function limb(parent, pos, upperLen, lowerLen, r, matUp, matLow) {
  const upper = joint(parent, pos);
  mesh(cap(r, upperLen), matUp, upper, [0, -upperLen / 2, 0]);
  const lower = joint(upper, [0, -upperLen, 0]);
  mesh(cap(r * 0.88, lowerLen), matLow, lower, [0, -lowerLen / 2, 0]);
  const end = joint(lower, [0, -lowerLen - r * 0.4, 0]);
  return { upper, lower, end };
}

export function buildCharacter(def) {
  const age = AGE[def.age] || AGE.adult;
  const build = BUILD[def.build] || BUILD.average;
  const female = def.gender === 'f';
  const skin = skinMat(def.skin);
  const { primary, secondary, accent } = def.colors;
  const root = new THREE.Group();
  root.name = def.id;
  const body = joint(root, [0, 0, 0]);
  const s = age.scale * (def.height || 1);
  body.scale.setScalar(s);

  const legLen = 0.42 * age.legs;
  const hipY = legLen * 2 + 0.08;
  const hips = joint(body, [0, hipY, 0]);
  const W = build.w * (female ? 0.92 : 1);

  const longGarment = ['thobe', 'abaya', 'dress'].includes(def.outfit);
  const topMat = cloth(def.outfit === 'labcoat' ? '#f6f6f4' : primary);
  const pantsMat = cloth(def.outfit === 'school' || def.outfit === 'casual' || def.outfit === 'jacket' ? secondary : def.outfit === 'suit' ? primary : '#3a3a3a');
  const shoeMat = cloth(def.outfit === 'thobe' ? '#5a3d2b' : '#2a2a2e', 0.5);

  // الساقان
  const legs = [];
  for (const side of [-1, 1]) {
    const l = limb(hips, [side * 0.1 * W, 0, 0], legLen, legLen, 0.065 * W, longGarment ? skin : pantsMat, longGarment ? skin : pantsMat);
    mesh(cap(0.06, 0.12), shoeMat, l.end, [0, 0.0, 0.05], [1.1 * W, 0.8, 1.1], [Math.PI / 2, 0, 0]);
    legs.push(l);
  }

  // الجذع
  const spine = joint(hips, [0, 0.02, 0]);
  const chest = joint(spine, [0, 0.26, 0]);
  const torsoH = 0.5;
  mesh(cap(0.17 * W * build.belly, 0.16), topMat, spine, [0, 0.1, 0.0], [1.15, 1, 0.85 * build.belly]);
  mesh(cap(0.19 * W, 0.12), topMat, chest, [0, 0.07, 0], [1.2, 1, 0.82]);

  // الثوب/العباءة/الفستان: تنورة مخروطية تتبع الوركين
  if (longGarment) {
    const len = hipY + 0.06;
    const geo = new THREE.CylinderGeometry(0.2 * W * build.belly, (def.outfit === 'dress' ? 0.36 : 0.3) * W, len, 32, 1, true);
    const skirtMat = cloth(def.outfit === 'dress' ? primary : primary).clone();
    skirtMat.side = THREE.DoubleSide;
    mesh(geo, skirtMat, hips, [0, -len / 2 + 0.12, 0]);
    if (def.outfit === 'abaya') mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 24), cloth(accent, 0.4), chest, [0, 0.12, 0.15], [1, 1.6, 1], [0.2, 0, 0]);
    if (def.outfit === 'thobe') { // ياقة وأزرار
      mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.05, 20), topMat, chest, [0, 0.21, 0]);
      for (let i = 0; i < 3; i++) mesh(sph(0.009), cloth(accent, 0.3), chest, [0, 0.14 - i * 0.05, 0.15]);
    }
  }
  if (def.outfit === 'suit') {
    mesh(new THREE.ConeGeometry(0.05, 0.22, 4), cloth(secondary, 0.5), chest, [0, 0.1, 0.152], [1, 1, 0.2], [Math.PI, 0, 0]);
    mesh(new THREE.ConeGeometry(0.022, 0.2, 4), cloth(accent, 0.4), chest, [0, 0.07, 0.165], [1, 1, 0.3], [Math.PI, Math.PI / 4, 0]);
  }
  if (def.outfit === 'labcoat' || def.outfit === 'jacket') {
    const coatMat = cloth(def.outfit === 'labcoat' ? '#f6f6f4' : primary, 0.75);
    mesh(cap(0.2 * W, 0.42), coatMat, spine, [0, 0.05, -0.01], [1.2, 1, 0.9]);
    mesh(new THREE.BoxGeometry(0.06, 0.4, 0.02), cloth(def.outfit === 'labcoat' ? secondary : accent), chest, [0, -0.06, 0.17]);
  }
  if (def.outfit === 'school') mesh(new THREE.ConeGeometry(0.03, 0.16, 4), cloth(accent, 0.4), chest, [0, 0.08, 0.16], [1, 1, 0.3], [Math.PI, Math.PI / 4, 0]);

  // الذراعان
  const arms = [];
  const armLen = 0.27 * (age.scale < 0.7 ? 0.95 : 1);
  const sleeve = def.outfit === 'labcoat' ? cloth('#f6f6f4') : topMat;
  for (const side of [-1, 1]) {
    const shoulder = joint(chest, [side * 0.24 * W, 0.17, 0]);
    mesh(sph(0.075 * Math.sqrt(W)), sleeve, chest, [side * 0.21 * W, 0.15, 0], [1.1, 0.9, 1]);
    const a = limb(shoulder, [0, 0, 0], armLen, armLen * 0.95, 0.05 * Math.sqrt(W), sleeve, sleeve);
    const hand = mesh(sph(0.055), skin, a.end, [0, 0.01, 0], [0.9, 1.1, 0.55]);
    mesh(cap(0.018, 0.04), skin, a.end, [side * -0.045, 0.03, 0.02], null, [0, 0, side * 0.7]); // الإبهام
    a.upper.rotation.z = side * 0.12;
    arms.push({ ...a, hand, side });
  }

  // الرقبة والرأس
  const neck = joint(chest, [0, 0.24, 0]);
  mesh(cap(0.055, 0.06), skin, neck, [0, 0.04, 0]);
  const head = joint(neck, [0, 0.1, 0]);
  const hs = 0.165 * age.head; // نصف قطر الرأس
  // رأس من قطعة واحدة: كرة مشوّهة (خدود ممتلئة وفك وذقن) لتجنب الدرزات
  const headGeo = sph(hs, 64, 48);
  const hp = headGeo.attributes.position;
  const cheek = build.w > 1.1 ? 1.1 : 1;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const ny = y / hs;
    if (ny < 0.1) {
      const k = Math.min(1, (0.1 - ny) / 1.1);
      x *= 1 + 0.06 * cheek * Math.sin(k * Math.PI) - 0.22 * k * k;
      z *= 1 + 0.12 * Math.sin(k * Math.PI) * (z > 0 ? 1 : 0.3);
      if (z > 0) z += hs * 0.06 * Math.sin(k * Math.PI);
    }
    hp.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  mesh(headGeo, skin, head, [0, hs * 0.95, 0], [1, 1.1, 1.02]);
  // نقيس سطح الوجه بإسقاط شعاع لوضع العيون والفم والأنف عليه تماماً
  const probe = new THREE.Mesh(headGeo); probe.position.set(0, hs * 0.95, 0); probe.scale.set(1, 1.1, 1.02); probe.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const faceZ = (x, y) => { ray.set(new THREE.Vector3(x, y, hs * 5), new THREE.Vector3(0, 0, -1)); const h = ray.intersectObject(probe)[0]; return h ? h.point.z : hs; };
  // الأذنان
  for (const side of [-1, 1]) mesh(sph(hs * 0.2), skin, head, [side * hs * 0.98, hs * 0.92, 0], [0.45, 1, 0.75]);
  // الأنف
  mesh(sph(hs * 0.13), skin, head, [0, hs * 0.86, faceZ(0, hs * 0.86) + hs * 0.02], [1, 1.05, 1.1]);

  // العيون
  const eyeR = hs * 0.2 * age.eye;
  const eyes = [];
  const lids = [];
  const brows = [];
  const white = new THREE.MeshPhysicalMaterial({ color: '#fbfaf7', roughness: 0.2, clearcoat: 1 });
  const irisMat = shiny(def.eyes, 0.25);
  const pupilMat = shiny('#0a0a0a', 0.1);
  const lidMat = skinMat(new THREE.Color(def.skin).multiplyScalar(0.94));
  const browMat = hairMat(def.hair.style === 'bald' && def.beard === 'none' ? '#3a2a20' : def.hair.color);
  for (const side of [-1, 1]) {
    const socket = joint(head, [side * hs * 0.36, hs * 1.08, faceZ(side * hs * 0.36, hs * 1.08) - eyeR * 0.45]);
    mesh(sph(eyeR), white, socket, [0, 0, 0], [1, 1.1, 0.7]);
    const pivot = joint(socket, [0, 0, 0]);
    mesh(sph(eyeR * 0.6), irisMat, pivot, [0, 0, eyeR * 0.48], [1, 1, 0.4]);
    mesh(sph(eyeR * 0.32), pupilMat, pivot, [0, 0, eyeR * 0.62], [1, 1, 0.3]);
    mesh(sph(eyeR * 0.12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), pivot, [eyeR * 0.2, eyeR * 0.22, eyeR * 0.72]);
    eyes.push(pivot);
    // الجفن العلوي: نصف كرة تدور للأسفل عند الرمش
    const lidPivot = joint(socket, [0, 0, 0]);
    const lidGeo = new THREE.SphereGeometry(eyeR * 1.08, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const lid = mesh(lidGeo, lidMat, lidPivot, [0, 0, 0], [1, 1.12, 0.78]);
    lid.rotation.x = -0.9; // مفتوح
    lids.push(lid);
    const brow = joint(head, [side * hs * 0.36, hs * 1.08 + eyeR * 1.35, faceZ(side * hs * 0.36, hs * 1.08 + eyeR * 1.35) + hs * 0.01]);
    mesh(cap(eyeR * 0.22, eyeR * 1.1), browMat, brow, [0, 0, 0], [1, 1, 0.6], [0, 0, Math.PI / 2]);
    brows.push(brow);
  }
  if (def.glasses) {
    const frame = shiny('#1d1d1f', 0.3);
    for (const side of [-1, 1]) mesh(new THREE.TorusGeometry(eyeR * 1.35, eyeR * 0.12, 8, 28), frame, head, [side * hs * 0.36, hs * 1.08, faceZ(side * hs * 0.36, hs * 1.08) + eyeR * 0.95]);
    mesh(cap(eyeR * 0.08, hs * 0.18), frame, head, [0, hs * 1.12, faceZ(0, hs * 1.12) + eyeR * 0.9], null, [0, 0, Math.PI / 2]);
  }

  // الفم: تجويف داكن + شفتان، يتحكم فيه نظام مخارج الحروف
  const mouth = joint(head, [0, hs * 0.58, faceZ(0, hs * 0.58) - hs * 0.05]);
  const mouthIn = mesh(sph(hs * 0.2), new THREE.MeshStandardMaterial({ color: '#4a1414', roughness: 0.9 }), mouth, [0, 0, 0], [1, 0.12, 0.4]);
  const teeth = mesh(sph(hs * 0.16), new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.4 }), mouth, [0, hs * 0.035, hs * 0.03], [1, 0.25, 0.35]);
  const lipMat = skinMat(new THREE.Color(def.skin).lerp(new THREE.Color(female ? '#c4505a' : '#a0584a'), female ? 0.45 : 0.25));
  const upperLip = mesh(cap(hs * 0.035, hs * 0.26), lipMat, mouth, [0, hs * 0.03, hs * 0.04], null, [0, 0, Math.PI / 2]);
  const lowerLip = mesh(cap(hs * 0.04, hs * 0.22), lipMat, mouth, [0, -hs * 0.03, hs * 0.04], null, [0, 0, Math.PI / 2]);
  const corners = [-1, 1].map((side) => mesh(sph(hs * 0.03), lipMat, mouth, [side * hs * 0.17, 0, hs * 0.02]));

  // الشعر
  const hairM = hairMat(def.hair.color);
  const hairG = joint(head, [0, hs * 0.95, 0]);
  const hideHair = ['hijab', 'ghutra', 'turban'].includes(def.headwear);
  if (!hideHair) buildHair(def.hair.style, hairG, hairM, hs, def.headwear !== 'none');
  buildBeard(def.beard, head, hairMat(def.age === 'elder' && def.beard !== 'none' ? '#d8d4ce' : def.hair.color), hs);
  buildHeadwear(def, head, hs, chest);

  // ربط الهيكل
  root.userData.rig = {
    body, hips, spine, chest, neck, head, legs, arms, eyes, lids, brows, mouth: { group: mouth, mouthIn, teeth, upperLip, lowerLip, corners },
    hs, scale: s, eyeR, headHeight: (hipY + 0.28 + 0.24 + 0.1 + hs * 1.2) * s, def,
  };
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

function buildHair(style, g, m, hs, hat) {
  const cap1 = (sc, pos = [0, 0.04 * hs, -0.03 * hs], low = 0.62) => {
    // قبعة شعر واحدة: تنزل على الجانبين والخلف، وترتفع عند الجبهة لتكشف الوجه
    const r = hs * 1.06;
    const geo = new THREE.SphereGeometry(r, 56, 28, 0, Math.PI * 2, 0, Math.PI * low);
    const gp = geo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
      const horiz = Math.hypot(x, z);
      if (horiz < 1e-6) continue;
      const front = z / horiz; // 1 = أمام الوجه
      const k = THREE.MathUtils.smoothstep(front, 0.05, 0.8);
      const maxTheta = Math.PI * (low - (low - 0.3) * k);
      const theta = Math.acos(THREE.MathUtils.clamp(y / r, -1, 1));
      if (theta > maxTheta) {
        const st = Math.sin(maxTheta);
        gp.setXYZ(i, (x / horiz) * r * st, r * Math.cos(maxTheta), (z / horiz) * r * st);
      }
    }
    geo.computeVertexNormals();
    const sh = new THREE.Group(); sh.position.set(...pos); sh.scale.set(sc[0], sc[1] * 1.12, sc[2]); g.add(sh);
    const mm = m.clone(); mm.side = THREE.DoubleSide;
    mesh(geo, mm, sh);
  };
  const fringe = (tilt = 0) => {
    mesh(sph(hs * 0.62), m, g, [hs * 0.18 * tilt, hs * 0.52, hs * 0.72], [1.25, 0.42, 0.55], [0.5, 0, -0.3 * tilt]);
    mesh(sph(hs * 0.5), m, g, [-hs * 0.32 * (tilt || 1), hs * 0.5, hs * 0.66], [1.1, 0.42, 0.6], [0.4, 0, 0.3]);
  };
  switch (style) {
    case 'bald': if (!hat) mesh(new THREE.SphereGeometry(hs * 1.03, 32, 16, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.3), m, g, [0, 0, -0.02 * hs], [1, 1.05, 1]); break;
    case 'short': cap1([1, 0.92, 1.04]); break;
    case 'side': cap1([1.02, 0.95, 1.05]); mesh(sph(hs * 0.6), m, g, [hs * 0.25, hs * 0.72, hs * 0.5], [1.4, 0.45, 0.9], [0.3, 0, -0.35]); break;
    case 'spiky': cap1([1, 0.95, 1.03]); for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const a = (i / (5 - r) - 0.5) * (1.8 - r * 0.3); mesh(new THREE.ConeGeometry(hs * 0.24, hs * 0.55, 10), m, g, [Math.sin(a) * hs * 0.75, hs * (0.78 + r * 0.12), hs * (0.45 - r * 0.42)], null, [0.9 - r * 0.6, 0, -a * 0.7]); } break;
    case 'curly': fringe(0); for (let i = 0; i < 26; i++) { const t = i / 26 * Math.PI * 2, p = 0.3 + (i % 4) * 0.18; mesh(sph(hs * 0.3), m, g, [Math.cos(t) * hs * 0.95 * Math.sin(p + 0.5), hs * (0.25 + Math.cos(p) * 0.6), Math.sin(t) * hs * 0.95 * Math.sin(p + 0.5) - hs * 0.05]); } cap1([1, 0.95, 1]); break;
    case 'long': cap1([1.04, 0.98, 1.06]); fringe(1); mesh(cap(hs * 0.85, hs * 1.4), m, g, [0, -hs * 0.95, -hs * 0.35], [1.15, 1, 0.55]); for (const s of [-1, 1]) mesh(cap(hs * 0.25, hs * 1.3), m, g, [s * hs * 0.85, -hs * 0.65, hs * 0.1]); break;
    case 'ponytail': cap1([1.03, 0.96, 1.05]); fringe(1); mesh(cap(hs * 0.25, hs * 1.1), m, g, [0, -hs * 0.35, -hs * 1.15], null, [0.45, 0, 0]); mesh(sph(hs * 0.14), new THREE.MeshStandardMaterial({ color: '#e04070' }), g, [0, hs * 0.25, -hs * 1.02]); break;
    case 'bun': cap1([1.03, 0.97, 1.05]); fringe(1); mesh(sph(hs * 0.42), m, g, [0, hs * 0.95, -hs * 0.45]); break;
    case 'braids': cap1([1.03, 0.97, 1.05]); fringe(1); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) mesh(sph(hs * (0.2 - i * 0.015)), m, g, [s * hs * 0.95, -hs * (0.2 + i * 0.3), -hs * 0.05]); break;
  }
}

function buildBeard(type, head, m, hs) {
  if (type === 'none') return;
  if (type === 'mustache' || type === 'goatee' || type === 'full' || type === 'short') {
    for (const sd of [-1, 1]) mesh(cap(hs * 0.045, hs * 0.12), m, head, [sd * hs * 0.09, hs * 0.66, hs * 0.97], null, [0, 0, Math.PI / 2 + sd * 0.25]);
  }
  if (type === 'goatee') mesh(sph(hs * 0.13), m, head, [0, hs * 0.38, hs * 0.86], [1, 1.2, 0.6]);
  if (type === 'stubble' || type === 'short' || type === 'full') {
    const sm = m.clone(); sm.side = THREE.DoubleSide;
    if (type === 'stubble') { sm.transparent = true; sm.opacity = 0.3; }
    // قشرة الفك السفلي: من تحت الفم إلى الذقن، مع السوالف
    const full = type === 'full';
    mesh(new THREE.SphereGeometry(hs * 0.86, 36, 16, Math.PI * 0.02, Math.PI * 0.96, Math.PI * 0.6, Math.PI * 0.32), sm, head, [0, hs * 0.66, hs * 0.16], [1.12, full ? 1.25 : 1.05, 1.08]);
    for (const sd of [-1, 1]) mesh(cap(hs * 0.07, hs * 0.35), sm, head, [sd * hs * 0.86, hs * 0.72, hs * 0.18], null, [0, 0, sd * 0.15]);
    if (full) mesh(sph(hs * 0.26), sm, head, [0, hs * 0.18, hs * 0.66], [1.15, 1.1, 0.7]);
  }
}

function shemaghTexture(col) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f6f3ee'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = col;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2 === 0) x.fillRect(i * 16 + 2, j * 16 + 2, 12, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3);
  return t;
}

// غطاء رأس يلتف حول الرأس مع فتحة أمامية للوجه
function wrapWithOpening(m, parent, r, pos, halfOpen, thetaSplit, thetaEnd) {
  mesh(new THREE.SphereGeometry(r, 40, 12, 0, Math.PI * 2, 0, Math.PI * thetaSplit), m, parent, pos);
  mesh(new THREE.SphereGeometry(r, 40, 24, Math.PI / 2 + halfOpen, Math.PI * 2 - halfOpen * 2, Math.PI * thetaSplit, Math.PI * (thetaEnd - thetaSplit)), m, parent, pos);
}

function buildHeadwear(def, head, hs, chest) {
  const col = def.headwearColor;
  const top = hs * 0.95;
  switch (def.headwear) {
    case 'hijab': {
      const m = cloth(col, 0.9); m.side = THREE.DoubleSide;
      wrapWithOpening(m, head, hs * 1.12, [0, top + hs * 0.02, -hs * 0.02], 0.95, 0.3, 0.97);
      mesh(new THREE.CylinderGeometry(hs * 0.95, hs * 1.7, hs * 0.9, 32, 1, true), m, chest, [0, 0.2, 0]);
      break;
    }
    case 'ghutra': {
      const white = col.toLowerCase() === '#ffffff';
      const tex = white ? null : shemaghTexture(col);
      const m = new THREE.MeshPhysicalMaterial({ color: white ? '#fbfbf8' : '#ffffff', map: tex, roughness: 0.85, sheen: 0.6, side: THREE.DoubleSide });
      wrapWithOpening(m, head, hs * 1.12, [0, top + hs * 0.05, -hs * 0.02], 1.05, 0.3, 0.55);
      // القماش المنسدل على الكتفين والظهر
      mesh(new THREE.CylinderGeometry(hs * 1.1, hs * 1.75, hs * 1.7, 40, 1, true, 0.95, Math.PI * 2 - 1.9), m, head, [0, top - hs * 0.8, -hs * 0.06]);
      const agal = cloth('#141414', 0.5);
      for (const dy of [0, hs * 0.1]) mesh(new THREE.TorusGeometry(hs * 0.98, hs * 0.05, 10, 40), agal, head, [0, top + hs * 0.48 + dy, -hs * 0.05], null, [Math.PI / 2 - 0.12, 0, 0]);
      break;
    }
    case 'kufi':
      mesh(new THREE.SphereGeometry(hs * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.36), cloth(col, 0.9), head, [0, top + hs * 0.06, -hs * 0.03]);
      break;
    case 'cap':
      mesh(new THREE.SphereGeometry(hs * 1.08, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), cloth(col, 0.7), head, [0, top + hs * 0.05, -hs * 0.02]);
      mesh(new THREE.CylinderGeometry(hs * 0.7, hs * 0.7, hs * 0.04, 24, 1, false, -Math.PI / 2, Math.PI), cloth(col, 0.7), head, [0, top + hs * 0.45, hs * 0.75], [1, 1, 1.0], [0.2, 0, 0]);
      break;
    case 'turban': {
      const m = cloth(col, 0.85);
      for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(hs * (1.0 - i * 0.13), hs * 0.2, 12, 36), m, head, [0, top + hs * (0.35 + i * 0.17), -hs * 0.04], null, [Math.PI / 2 - 0.1, 0, i * 0.4]);
      mesh(sph(hs * 0.6), m, head, [0, top + hs * 0.85, -hs * 0.04], [1, 0.6, 1]);
      if (def.id === 'sultan') mesh(new THREE.OctahedronGeometry(hs * 0.12), shiny('#2a9a5a', 0.1), head, [0, top + hs * 0.65, hs * 0.98]);
      break;
    }
  }
}
