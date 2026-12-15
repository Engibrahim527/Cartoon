// الطقس والجسيمات: مطر، عاصفة رعدية، ثلج، عاصفة رملية، يراعات، أوراق متساقطة، غبار في الضوء، فقاعات.
// كل الحركة دالة مباشرة في الزمن t (بلا حالة)، فالمعاينة والتصدير إطاراً بإطار يعطيان النتيجة نفسها.
import * as THREE from 'three';

export const WEATHERS = [
  { id: 'none', label: 'بلا طقس' },
  { id: 'rain', label: '🌧 مطر' },
  { id: 'storm', label: '⛈ عاصفة رعدية' },
  { id: 'snow', label: '❄ ثلج' },
  { id: 'sand', label: '🌪 عاصفة رملية' },
  { id: 'fireflies', label: '✨ يراعات مضيئة' },
  { id: 'leaves', label: '🍂 أوراق متساقطة' },
  { id: 'petals', label: '🌸 بتلات ورد' },
  { id: 'dust', label: '🔆 غبار في الضوء' },
  { id: 'bubbles', label: '🫧 فقاعات' },
  { id: 'confetti', label: '🎉 قصاصات احتفال' },
];

const BOX = { x: 16, y: 8, z: 11 };
const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const wrap = (v, size) => ((v % size) + size) % size - size / 2;

function spriteTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  if (kind === 'leaf') {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 26, 13, 0.6, 0, Math.PI * 2); g.fill();
  } else if (kind === 'ring') {
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(24, 24, 7, 0, Math.PI * 2); g.fill();
  } else if (kind === 'square') {
    g.fillStyle = '#fff'; g.fillRect(14, 22, 36, 20);
  } else {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const CFG = {
  rain: { n: 1800, streak: 0.4, vy: -9, vx: -0.8, color: 0xb8c8dc, opacity: 0.6 },
  storm: { n: 2400, streak: 0.5, vy: -13, vx: -3, color: 0xa9bcd4, opacity: 0.5, lightning: true },
  snow: { n: 1800, size: 0.15, vy: -0.7, sway: 0.5, color: 0xffffff, opacity: 1, tex: 'soft' },
  sand: { n: 3200, size: 0.09, vy: -0.15, vx: 5.5, sway: 0.6, color: 0xc28a4e, opacity: 0.85, tex: 'soft', haze: 0xc9a36a },
  fireflies: { n: 110, size: 0.11, vy: 0.05, sway: 0.7, color: 0xfff07a, opacity: 1, tex: 'soft', additive: true, blink: true, low: true },
  leaves: { n: 420, size: 0.3, vy: -0.6, vx: 0.4, sway: 1.1, colors: [0xc8641e, 0xe0a030, 0x9a3a18, 0xb8862a], opacity: 1, tex: 'leaf' },
  petals: { n: 500, size: 0.2, vy: -0.45, vx: 0.3, sway: 0.9, colors: [0xffb6c8, 0xff8fb0, 0xffd9e2], opacity: 1, tex: 'leaf' },
  dust: { n: 500, size: 0.05, vy: 0.02, sway: 0.25, color: 0xfff1d0, opacity: 0.55, tex: 'soft', additive: true, low: true },
  bubbles: { n: 140, size: 0.16, vy: 0.45, sway: 0.4, color: 0xd8f0ff, opacity: 0.8, tex: 'ring', low: true },
  confetti: { n: 600, size: 0.14, vy: -0.9, sway: 1.4, colors: [0xff4d6d, 0xffd23f, 0x3bceac, 0x5f7bff, 0xff8c42, 0xb15eff], opacity: 1, tex: 'square' },
};

export class Weather {
  constructor(stage) {
    this.stage = stage;
    this.group = new THREE.Group();
    this.group.name = 'weather';
    stage.scene.add(this.group);
    this.mode = 'none';
    this.flash = 0;
  }

  set(mode = 'none') {
    if (mode === this.mode) return;
    this.clear();
    this.mode = CFG[mode] ? mode : 'none';
    const cfg = CFG[this.mode];
    if (!cfg) return;
    const n = cfg.n;
    this.base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.base[i * 3] = hash(i, 1) * BOX.x;
      this.base[i * 3 + 1] = hash(i, 2) * BOX.y;
      this.base[i * 3 + 2] = hash(i, 3) * BOX.z;
    }
    if (cfg.streak) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      const m = new THREE.LineBasicMaterial({ color: cfg.color, transparent: true, opacity: cfg.opacity, depthWrite: false, fog: true });
      this.obj = new THREE.LineSegments(g, m);
    } else {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const vc = !!cfg.colors;
      if (vc) {
        const col = new Float32Array(n * 3), c = new THREE.Color();
        for (let i = 0; i < n; i++) { c.setHex(cfg.colors[i % cfg.colors.length]); col.set([c.r, c.g, c.b], i * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      const m = new THREE.PointsMaterial({
        size: cfg.size, map: spriteTex(cfg.tex), color: vc ? 0xffffff : cfg.color, vertexColors: vc,
        transparent: true, opacity: cfg.opacity, depthWrite: false, sizeAttenuation: true, alphaTest: cfg.tex === 'leaf' || cfg.tex === 'square' ? 0.3 : 0,
        blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      this.obj = new THREE.Points(g, m);
    }
    this.obj.frustumCulled = false;
    this.group.add(this.obj);
    if (cfg.haze && this.stage.scene.fog) {
      this._fog = { color: this.stage.scene.fog.color.clone(), near: this.stage.scene.fog.near, far: this.stage.scene.fog.far, density: this.stage.scene.fog.density };
      this.stage.scene.fog.color.lerp(new THREE.Color(cfg.haze), 0.6);
      if (this.stage.scene.fog.isFog) { this.stage.scene.fog.near *= 0.4; this.stage.scene.fog.far *= 0.45; }
      else this.stage.scene.fog.density *= 2.2;
    } else if (cfg.haze) {
      this.stage.scene.fog = new THREE.Fog(cfg.haze, 4, 22); this._fog = 'added';
    }
  }

  clear() {
    if (this.obj) { this.group.remove(this.obj); this.obj.geometry.dispose(); this.obj.material.map?.dispose(); this.obj.material.dispose(); this.obj = null; }
    const f = this.stage.scene.fog;
    if (this._fog === 'added') this.stage.scene.fog = null;
    else if (this._fog && f) { f.color.copy(this._fog.color); if (f.isFog) { f.near = this._fog.near; f.far = this._fog.far; } else f.density = this._fog.density; }
    this._fog = null;
    this.mode = 'none';
    this.flash = 0;
  }

  // يُستدعى كل إطار قبل التصيير
  update(t) {
    const cfg = CFG[this.mode];
    if (!cfg || !this.obj) { this.flash = 0; return; }
    const cam = this.stage.camera.position;
    // الصندوق يتبع الكاميرا أفقياً ليبقى الطقس حولها أينما كانت
    const ox = cam.x, oz = cam.z - 5.2, oy = BOX.y / 2 - 0.3;
    const pos = this.obj.geometry.attributes.position.array, b = this.base, n = cfg.n;
    if (cfg.streak) {
      const sx = cfg.vx / -cfg.vy * cfg.streak, sy = cfg.streak;
      for (let i = 0; i < n; i++) {
        const x = wrap(b[i * 3] + cfg.vx * t - ox, BOX.x) + ox;
        const y = wrap(b[i * 3 + 1] + cfg.vy * t * (0.85 + hash(i, 4) * 0.3), BOX.y) + oy;
        const z = wrap(b[i * 3 + 2] - oz, BOX.z) + oz;
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x - sx; pos[i * 6 + 4] = y + sy; pos[i * 6 + 5] = z;
      }
    } else {
      const sw = cfg.sway || 0, vx = cfg.vx || 0;
      const hy = cfg.low ? 2.4 : BOX.y, oyy = cfg.low ? 1.25 : oy;
      for (let i = 0; i < n; i++) {
        const ph = hash(i, 5) * 6.28, sp = 0.6 + hash(i, 6) * 0.8;
        let x = b[i * 3] + vx * t * sp + Math.sin(t * 0.7 * sp + ph) * sw;
        let y = (cfg.low ? hash(i, 2) * hy : b[i * 3 + 1]) + cfg.vy * t * sp + Math.sin(t * 1.3 + ph) * sw * 0.3;
        let z = b[i * 3 + 2] + Math.cos(t * 0.6 * sp + ph) * sw;
        pos[i * 3] = wrap(x - ox, BOX.x) + ox;
        pos[i * 3 + 1] = wrap(y, hy) + oyy;
        pos[i * 3 + 2] = wrap(z - oz, BOX.z) + oz;
        if (cfg.blink && pos[i * 3 + 1] < 0.05) pos[i * 3 + 1] = 0.05;
      }
      if (cfg.blink) this.obj.material.opacity = 0.75 + 0.25 * Math.sin(t * 3.1);
    }
    this.obj.geometry.attributes.position.needsUpdate = true;
    // البرق: ومضات مزدوجة في أوقات شبه عشوائية لكنها ثابتة لكل زمن
    if (cfg.lightning) {
      const period = 6.5, k = Math.floor(t / period), local = t - k * period, at = 1 + hash(k, 9) * 4;
      const d = local - at;
      this.flash = d > 0 && d < 0.45 ? (d < 0.08 ? 1 : d < 0.16 ? 0.25 : d < 0.24 ? 0.85 : Math.max(0, 1 - (d - 0.24) / 0.2) * 0.5) : 0;
    } else this.flash = 0;
  }
}
