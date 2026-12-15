// الأشياء التي تحملها الشخصيات: تُبنى بالكود، ونقطة الأصل عند موضع قبضة اليد.
import * as THREE from 'three';

export const PROPS = [
  { id: 'none', label: '— لا شيء —' },
  { id: 'finjan', label: '☕ فنجان قهوة' },
  { id: 'dallah', label: '🫖 دلّة قهوة' },
  { id: 'book', label: '📖 كتاب' },
  { id: 'map', label: '🗺 خريطة' },
  { id: 'letter', label: '✉ رسالة' },
  { id: 'lantern', label: '🏮 فانوس' },
  { id: 'phone', label: '📱 هاتف' },
  { id: 'sword', label: '🗡 سيف' },
  { id: 'flower', label: '🌹 وردة' },
  { id: 'gift', label: '🎁 هدية' },
  { id: 'ball', label: '⚽ كرة' },
  { id: 'apple', label: '🍎 تفاحة' },
  { id: 'key', label: '🔑 مفتاح' },
  { id: 'magnifier', label: '🔍 عدسة مكبّرة' },
  { id: 'chest', label: '🧰 صندوق كنز' },
  { id: 'trophy', label: '🏆 كأس' },
  { id: 'umbrella', label: '☂ مظلة' },
];

const mats = {};
const M = (c, r = 0.5, m = 0, e) => (mats[c + r + m + (e || '')] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 0.6 } : {}) }));
const gold = () => M('#d4a64a', 0.3, 0.8);

export function makeProp(id) {
  const g = new THREE.Group();
  g.name = 'prop:' + id;
  const add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...s);
    m.castShadow = true; g.add(m); return m;
  };
  switch (id) {
    case 'finjan':
      add(new THREE.CylinderGeometry(0.03, 0.022, 0.035, 18, 1, true), M('#f4efe6', 0.35), [0, 0.035, 0.03]);
      add(new THREE.CircleGeometry(0.028, 18), M('#5a3415', 0.4), [0, 0.048, 0.03], [-Math.PI / 2, 0, 0]);
      add(new THREE.TorusGeometry(0.03, 0.003, 6, 20), gold(), [0, 0.052, 0.03], [Math.PI / 2, 0, 0]);
      break;
    case 'dallah':
      add(new THREE.CylinderGeometry(0.035, 0.06, 0.12, 20), gold(), [0, 0.02, 0.05]);
      add(new THREE.ConeGeometry(0.045, 0.06, 20), gold(), [0, 0.11, 0.05]);
      add(new THREE.SphereGeometry(0.015, 10, 8), gold(), [0, 0.15, 0.05]);
      add(new THREE.CylinderGeometry(0.008, 0.014, 0.12, 8), gold(), [0, 0.07, 0.12], [0.9, 0, 0]);
      add(new THREE.TorusGeometry(0.035, 0.006, 6, 16, Math.PI), gold(), [0, 0.04, -0.005], [0, Math.PI / 2, Math.PI / 2]);
      break;
    case 'book':
      add(new THREE.BoxGeometry(0.15, 0.2, 0.035), M('#7a2430', 0.6), [0, 0.06, 0.04]);
      add(new THREE.BoxGeometry(0.14, 0.19, 0.03), M('#f3ead6', 0.8), [0.006, 0.06, 0.04]);
      add(new THREE.BoxGeometry(0.06, 0.012, 0.036), gold(), [0, 0.1, 0.04]);
      break;
    case 'map': {
      const paper = add(new THREE.PlaneGeometry(0.26, 0.2), new THREE.MeshStandardMaterial({ map: mapTexture(), roughness: 0.9, side: THREE.DoubleSide }), [0, 0.08, 0.06]);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 10), M('#b08a5a', 0.8), [-0.13, 0.08, 0.06]);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 10), M('#b08a5a', 0.8), [0.13, 0.08, 0.06]);
      paper.rotation.y = 0;
      break;
    }
    case 'letter':
      add(new THREE.BoxGeometry(0.16, 0.1, 0.006), M('#efe3c8', 0.9), [0, 0.05, 0.04]);
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 14), M('#9e1c1c', 0.4), [0, 0.05, 0.045], [Math.PI / 2, 0, 0]);
      break;
    case 'lantern': {
      add(new THREE.TorusGeometry(0.03, 0.004, 6, 16), M('#2b2b2b', 0.4, 0.6), [0, 0.02, 0.03]);
      add(new THREE.CylinderGeometry(0.035, 0.045, 0.03, 8), gold(), [0, -0.02, 0.03]);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 8, 1, true), M('#ffd98f', 0.5, 0, '#6a3305'), [0, -0.1, 0.03]);
      add(new THREE.CylinderGeometry(0.055, 0.04, 0.025, 8), gold(), [0, -0.165, 0.03]);
      const light = new THREE.PointLight('#ffb24a', 0.25, 1.2, 2); light.position.set(0, -0.1, 0.03); g.add(light);
      break;
    }
    case 'phone':
      add(new THREE.BoxGeometry(0.07, 0.14, 0.01), M('#1b1d24', 0.3, 0.4), [0, 0.06, 0.04]);
      add(new THREE.PlaneGeometry(0.062, 0.128), M('#3a7bd5', 0.2, 0, '#2a5bb0'), [0, 0.06, 0.0455]);
      break;
    case 'sword':
      add(new THREE.BoxGeometry(0.035, 0.75, 0.008), M('#d9dde3', 0.15, 0.95), [0, 0.47, 0.03]);
      add(new THREE.ConeGeometry(0.025, 0.07, 4), M('#d9dde3', 0.15, 0.95), [0, 0.88, 0.03], [0, Math.PI / 4, 0], [1, 1, 0.3]);
      add(new THREE.BoxGeometry(0.16, 0.02, 0.03), gold(), [0, 0.09, 0.03]);
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), M('#4a2c18', 0.8), [0, 0.02, 0.03]);
      add(new THREE.SphereGeometry(0.02, 10, 8), gold(), [0, -0.045, 0.03]);
      break;
    case 'flower':
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.25, 6), M('#2f7a34', 0.7), [0, 0.1, 0.03]);
      add(new THREE.SphereGeometry(0.03, 12, 10), M('#c8102e', 0.5), [0, 0.235, 0.03], [0, 0, 0], [1, 1.2, 1]);
      add(new THREE.SphereGeometry(0.02, 8, 6), M('#2f7a34', 0.7), [0.02, 0.15, 0.03], [0, 0, 0.6], [1.6, 0.5, 0.6]);
      break;
    case 'gift':
      add(new THREE.BoxGeometry(0.16, 0.14, 0.16), M('#2f6bd8', 0.5), [0, 0.06, 0.08]);
      add(new THREE.BoxGeometry(0.165, 0.145, 0.03), M('#f3c56c', 0.4), [0, 0.06, 0.08]);
      add(new THREE.BoxGeometry(0.03, 0.145, 0.165), M('#f3c56c', 0.4), [0, 0.06, 0.08]);
      add(new THREE.TorusGeometry(0.03, 0.01, 6, 12), M('#f3c56c', 0.4), [0.02, 0.14, 0.08], [0, 0.6, 0]);
      add(new THREE.TorusGeometry(0.03, 0.01, 6, 12), M('#f3c56c', 0.4), [-0.02, 0.14, 0.08], [0, -0.6, 0]);
      break;
    case 'ball': {
      const tex = ballTexture();
      add(new THREE.SphereGeometry(0.11, 24, 18), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), [0, 0.05, 0.08]);
      break;
    }
    case 'apple':
      add(new THREE.SphereGeometry(0.04, 16, 12), M('#c4161c', 0.35), [0, 0.04, 0.04], [0, 0, 0], [1, 0.9, 1]);
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.025, 5), M('#5a3a1e', 0.8), [0, 0.085, 0.04]);
      add(new THREE.SphereGeometry(0.012, 8, 6), M('#3c8b2f', 0.6), [0.012, 0.085, 0.04], [0, 0, 0.5], [1.6, 0.4, 0.8]);
      break;
    case 'key':
      add(new THREE.TorusGeometry(0.025, 0.007, 8, 18), gold(), [0, 0.03, 0.03]);
      add(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), gold(), [0, 0.1, 0.03]);
      add(new THREE.BoxGeometry(0.025, 0.012, 0.006), gold(), [0.014, 0.14, 0.03]);
      add(new THREE.BoxGeometry(0.018, 0.012, 0.006), gold(), [0.011, 0.12, 0.03]);
      break;
    case 'magnifier':
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), M('#4a2c18', 0.7), [0, 0.03, 0.03]);
      add(new THREE.TorusGeometry(0.05, 0.008, 8, 24), gold(), [0, 0.13, 0.03]);
      add(new THREE.CircleGeometry(0.048, 24), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide }), [0, 0.13, 0.03]);
      break;
    case 'chest':
      add(new THREE.BoxGeometry(0.26, 0.14, 0.18), M('#6b3f1f', 0.7), [0, 0.0, 0.12]);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 16, 1, false, 0, Math.PI), M('#6b3f1f', 0.7), [0, 0.07, 0.12], [0, 0, Math.PI / 2]);
      add(new THREE.BoxGeometry(0.27, 0.025, 0.19), gold(), [0, 0.07, 0.12]);
      add(new THREE.BoxGeometry(0.04, 0.05, 0.01), gold(), [0, 0.05, 0.215]);
      break;
    case 'trophy':
      add(new THREE.CylinderGeometry(0.06, 0.025, 0.09, 20), gold(), [0, 0.12, 0.04]);
      add(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8), gold(), [0, 0.05, 0.04]);
      add(new THREE.BoxGeometry(0.07, 0.025, 0.07), M('#3b2412', 0.6), [0, 0.01, 0.04]);
      add(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), gold(), [0.06, 0.13, 0.04], [0, 0, -Math.PI / 2]);
      add(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), gold(), [-0.06, 0.13, 0.04], [0, 0, Math.PI / 2]);
      break;
    case 'umbrella':
      add(new THREE.CylinderGeometry(0.007, 0.007, 0.75, 8), M('#2a2a2a', 0.5, 0.5), [0, 0.37, 0.02]);
      add(new THREE.ConeGeometry(0.48, 0.18, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.6, side: THREE.DoubleSide }), [0, 0.78, 0.02]);
      add(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), M('#2a2a2a', 0.5, 0.5), [0.03, 0.0, 0.02], [0, 0, Math.PI]);
      break;
    default:
      return null;
  }
  return g;
}

let _map, _ball;
function mapTexture() {
  if (_map) return _map;
  const c = document.createElement('canvas'); c.width = 256; c.height = 200; const g = c.getContext('2d');
  g.fillStyle = '#e8d3a2'; g.fillRect(0, 0, 256, 200);
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 3; g.setLineDash([8, 7]);
  g.beginPath(); g.moveTo(30, 160); g.bezierCurveTo(80, 60, 150, 170, 200, 60); g.stroke();
  g.setLineDash([]); g.strokeStyle = '#b3261e'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(188, 48); g.lineTo(212, 72); g.moveTo(212, 48); g.lineTo(188, 72); g.stroke();
  g.fillStyle = '#6b8f4e'; for (const [x, y, r] of [[60, 50, 22], [120, 120, 18], [210, 150, 26]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  _map = new THREE.CanvasTexture(c); _map.colorSpace = THREE.SRGBColorSpace; return _map;
}
function ballTexture() {
  if (_ball) return _ball;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fafafa'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#111';
  for (let i = 0; i < 8; i++) { const x = (i * 64 + (i % 2) * 32) % 256, y = 30 + (i % 2) * 64; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); } g.fill(); }
  _ball = new THREE.CanvasTexture(c); _ball.colorSpace = THREE.SRGBColorSpace; return _ball;
}
