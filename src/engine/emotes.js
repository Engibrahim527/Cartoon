// رموز كرتونية فوق الرأس (أسلوب الأنمي والكرتون): علامة تعجّب، غضب، عرق، دموع، قلوب، استفهام، لمعان، خجل، نوم.
// مرسومة بالمسارات (لا تعتمد على خط الإيموجي) ومتحركة كدالة في الزمن.
import * as THREE from 'three';

// طبقة تُرسم فوق الصورة بعد المعالجة (فلا يطمسها عمق الميدان)
export const OVERLAY_LAYER = 5;

export const EMOTES = [
  { id: 'auto', label: '✨ تلقائي حسب الانفعال' },
  { id: 'none', label: 'بلا رمز' },
  { id: 'exclaim', label: '❗ تعجّب' },
  { id: 'question', label: '❓ استفهام' },
  { id: 'anger', label: '💢 غضب' },
  { id: 'sweat', label: '💧 عرق' },
  { id: 'tears', label: '😢 دموع' },
  { id: 'hearts', label: '💕 قلوب' },
  { id: 'sparkle', label: '✨ لمعان' },
  { id: 'blush', label: '☺ خجل' },
  { id: 'idea', label: '💡 فكرة' },
  { id: 'sleep', label: '💤 نوم' },
  { id: 'music', label: '🎵 غناء' },
];
const AUTO = { surprised: 'exclaim', angry: 'anger', scared: 'sweat', sad: 'tears', thinking: 'question', shy: 'blush', laugh: 'sparkle' };
export const autoEmote = (emotion, action) => (action === 'heart' ? 'hearts' : action === 'think' ? 'question' : AUTO[emotion] || null);

const texCache = {};
function tex(kind) {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.lineJoin = g.lineCap = 'round';
  const outline = (fill, stroke = '#1a1a1a', w = 7) => { g.lineWidth = w; g.strokeStyle = stroke; g.stroke(); g.fillStyle = fill; g.fill(); };
  switch (kind) {
    case 'exclaim': case 'question': case 'sleep': case 'music': {
      const ch = { exclaim: '!', question: '?', sleep: 'Z', music: '♪' }[kind];
      g.font = `900 ${kind === 'sleep' ? 80 : 110}px Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 12; g.strokeStyle = '#1a1a1a'; g.strokeText(ch, 64, 68);
      g.fillStyle = { exclaim: '#ffd23f', question: '#7cc8ff', sleep: '#c9d4ff', music: '#ff7eb6' }[kind]; g.fillText(ch, 64, 68);
      break;
    }
    case 'anger':
      g.strokeStyle = '#e0242b'; g.lineWidth = 13;
      for (let i = 0; i < 4; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(10, 14); g.quadraticCurveTo(16, 34, 40, 36); g.stroke(); g.restore(); }
      break;
    case 'sweat': case 'tear':
      g.beginPath(); g.moveTo(64, 14); g.bezierCurveTo(70, 40, 98, 62, 98, 84); g.arc(64, 84, 34, 0, Math.PI); g.bezierCurveTo(30, 62, 58, 40, 64, 14);
      outline(kind === 'sweat' ? '#9fd8ff' : '#7fc4ff', '#2d6fa8', 6);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(52, 82, 7, 12, 0.4, 0, 7); g.fill();
      break;
    case 'heart':
      g.beginPath(); g.moveTo(64, 108); g.bezierCurveTo(10, 70, 14, 20, 46, 22); g.bezierCurveTo(58, 22, 64, 34, 64, 40);
      g.bezierCurveTo(64, 34, 70, 22, 82, 22); g.bezierCurveTo(114, 20, 118, 70, 64, 108);
      outline('#ff4d7a', '#9e1f45', 6);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(42, 42, 8, 12, -0.6, 0, 7); g.fill();
      break;
    case 'sparkle':
      g.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? 14 : 56, a = i * Math.PI / 4 - Math.PI / 2; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      g.closePath(); outline('#fff3a6', '#d99a00', 5);
      break;
    case 'blush':
      g.fillStyle = 'rgba(255,90,120,.55)'; g.beginPath(); g.ellipse(64, 64, 56, 30, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(220,40,80,.8)'; g.lineWidth = 6;
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(64 + i * 22 - 8, 76); g.lineTo(64 + i * 22 + 8, 52); g.stroke(); }
      break;
    case 'idea': {
      g.beginPath(); g.arc(64, 52, 34, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(80, 96); g.lineTo(48, 96); g.closePath(); outline('#fff27a', '#1a1a1a', 6);
      g.fillStyle = '#9aa3ad'; g.fillRect(48, 98, 32, 16); g.strokeRect(48, 98, 32, 16);
      g.strokeStyle = '#ffd23f'; g.lineWidth = 6;
      for (const a of [-2.6, -1.57, -0.5]) { g.beginPath(); g.moveTo(64 + Math.cos(a) * 44, 52 + Math.sin(a) * 44); g.lineTo(64 + Math.cos(a) * 58, 52 + Math.sin(a) * 58); g.stroke(); }
      break;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (texCache[kind] = t);
}
const sprite = (kind) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(kind), depthTest: false, depthWrite: false, transparent: true })); s.renderOrder = 999; s.layers.set(OVERLAY_LAYER); return s; };
const pop = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2)); // تجاوز مرن

// يبني الرمز ويحدّثه؛ anchor: موضع أعلى الرأس بإحداثيات الجذر، size: حجم الرأس
export class Emote {
  constructor(kind) {
    this.kind = kind;
    this.group = new THREE.Group();
    this.group.name = 'emote:' + kind;
    const n = { hearts: 3, sleep: 3, music: 2, sparkle: 3, tears: 2 }[kind] || 1;
    const tk = kind === 'hearts' ? 'heart' : kind === 'tears' ? 'tear' : kind;
    this.parts = Array.from({ length: n }, () => { const s = sprite(tk); this.group.add(s); return s; });
  }
  // t: الزمن منذ البداية، dur: المدة، head: {x,y,z,size, face: موضع الوجه}
  update(t, dur, head) {
    const out = Math.min(1, Math.max(0, (dur - t) / 0.35));
    const k = pop(t / 0.35) * out;
    const S = head.size, K = this.kind;
    this.group.visible = k > 0.01;
    if (!this.group.visible) return;
    this.parts.forEach((s, i) => {
      let x = head.x, y = head.y + S * 0.4, z = head.z, sc = S * 0.85, op = 1;
      if (K === 'exclaim' || K === 'question' || K === 'idea') { x += S * 0.45; y += S * 0.15 + Math.sin(t * 6) * S * 0.03; sc *= K === 'idea' ? 0.9 : 0.8; }
      else if (K === 'anger') { x += S * 0.42; y += S * 0.05; sc *= 0.6 * (1 + 0.12 * Math.sin(t * 14)); }
      else if (K === 'sweat') { x -= S * 0.48; y += -S * 0.05 - ((t * 0.6) % 1) * S * 0.15; sc *= 0.45; }
      else if (K === 'tears') { const ph = (t * 1.1 + i * 0.5) % 1; x = head.fx + (i ? 1 : -1) * S * 0.22; y = head.fy - ph * S * 0.6; z = head.fz; sc *= 0.32; op = 1 - ph; }
      else if (K === 'blush') { x = head.fx; y = head.fy + S * 0.02; z = head.fz + S * 0.02; sc *= 0.75; op = 0.85; }
      else if (K === 'hearts' || K === 'music' || K === 'sleep') { const ph = (t * 0.55 + i / this.parts.length) % 1; x += S * (0.3 + Math.sin(ph * 6 + i) * 0.12); y += ph * S * 0.8; sc *= (K === 'sleep' ? 0.35 + i * 0.12 : 0.45) * (0.6 + ph * 0.6); op = Math.min(1, (1 - ph) * 2.5); }
      else if (K === 'sparkle') { const a = i * 2.1 + t * 1.2; x += Math.cos(a) * S * 0.55; y += Math.sin(a * 1.3) * S * 0.2; sc *= 0.35 * (0.6 + 0.4 * Math.abs(Math.sin(t * 5 + i * 2))); }
      s.position.set(x, y, z); s.scale.setScalar(sc * k); s.material.opacity = op * Math.min(1, k * 1.5);
    });
  }
  dispose() { this.group.parent?.remove(this.group); this.parts.forEach((s) => s.material.dispose()); }
}
