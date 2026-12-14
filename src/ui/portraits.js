// صور مصغّرة للشخصيات تُرسم من النموذج الثلاثي الأبعاد نفسه، ومعاينة دوّارة لمحرر الشخصيات.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCharacter } from '../engine/character.js';
import { Performer } from '../engine/animator.js';
import { createActor, isModel } from '../engine/actors.js';

let r = null, scene, cam, env;
const cache = new Map();

function studio(renderer) {
  const s = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  s.environment = env || (env = pm.fromScene(new RoomEnvironment(), 0.04).texture);
  s.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(-2, 3, 3); s.add(key);
  const rim = new THREE.DirectionalLight('#9ec8ff', 2.2); rim.position.set(2, 2, -3); s.add(rim);
  s.add(new THREE.HemisphereLight('#ffe9cc', '#302820', 0.7));
  return s;
}

function ensureRenderer() {
  if (!r) {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(256, 256);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    scene = studio(r);
    cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  }
}

// صورة شخصية مبنية بالكود (فورية)
export function portrait(def) {
  const key = JSON.stringify(def);
  if (cache.has(key)) return cache.get(key);
  ensureRenderer();
  const p = new Performer(buildCharacter(def));
  const url = shoot(p, true);
  cache.set(key, url);
  return url;
}

// صورة لأي شخصية، بما فيها النماذج المستوردة (غير متزامنة)
const pending = new Map();
export async function portraitAsync(def) {
  if (!isModel(def)) return portrait(def);
  const key = JSON.stringify([def.model, def.modelHeight]);
  if (cache.has(key)) return cache.get(key);
  if (!pending.has(key)) pending.set(key, (async () => {
    ensureRenderer();
    const p = await createActor(def);
    const url = shoot(p, false);
    p.dispose?.();
    cache.set(key, url);
    return url;
  })().finally(() => pending.delete(key)));
  return pending.get(key);
}

function shoot(p, procedural) {
  const ch = p.root;
  p.setEmotion('happy');
  for (let i = 0; i < 40; i++) p.update(i / 30, 1 / 30);
  if (procedural) p.rig.lids.forEach((l) => (l.rotation.x = -1.1));
  scene.add(ch);
  ch.updateMatrixWorld(true);
  const head = p.headWorld();
  cam.position.set(head.x + 0.25, head.y + 0.02, head.z + 1.25 * Math.max(0.75, p.rig.scale));
  cam.lookAt(head.x, head.y - 0.1 * p.rig.scale, head.z);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(ch);
  if (procedural) dispose(ch);
  return url;
}

function dispose(o) { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }

// معاينة حيّة في محرر الشخصيات
export class LivePreview {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = studio(this.r);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), new THREE.MeshStandardMaterial({ color: '#2a2620', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; this.scene.add(floor);
    this.cam = new THREE.PerspectiveCamera(30, 3 / 4, 0.05, 20);
    this.t = 0; this.emo = 'happy'; this.mode = 'full';
    this.loop = this.loop.bind(this);
    this.alive = true;
    requestAnimationFrame(this.loop);
  }
  async set(def) {
    const token = (this.token = (this.token || 0) + 1);
    let p;
    if (isModel(def)) {
      // لا نعيد تحميل النموذج إلا إذا تغيّر الملف أو الطول
      const key = JSON.stringify(def.model);
      if (key === this.modelKey && this.p) {
        // تغيير الطول فقط: نعيد التحجيم بدل إعادة التحميل
        const k = (def.modelHeight || 1.7) / this.loadedHeight;
        this.p.inner.scale.setScalar(k);
        this.p.rig.headHeight = this.baseHead * k;
        return;
      }
      p = await createActor(def);
      if (token !== this.token || !this.alive) { p.dispose?.(); return; }
      this.modelKey = key;
      this.loadedHeight = def.modelHeight || 1.7;
      this.baseHead = p.rig.headHeight;
    } else { p = new Performer(buildCharacter(def)); this.modelKey = null; }
    this.clear();
    this.p = p; this.ch = p.root;
    this.p.setEmotion(this.emo);
    this.scene.add(this.ch);
  }
  clear() {
    if (!this.ch) return;
    this.scene.remove(this.ch);
    if (this.p?.dispose) this.p.dispose(); else dispose(this.ch);
    this.ch = null; this.p = null;
  }
  loop() {
    if (!this.alive) return;
    const c = this.r.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== w || c.height !== h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    this.t += 1 / 60;
    if (this.p) {
      this.p.lookTarget = this.cam.position.clone();
      this.p.update(this.t, 1 / 60);
      this.ch.rotation.y = Math.sin(this.t * 0.4) * 0.5;
      const hh = this.p.rig.headHeight;
      if (this.mode === 'face') { this.cam.position.set(0, hh - 0.12 * this.p.rig.scale, 1.0); this.cam.lookAt(0, hh - 0.17 * this.p.rig.scale, 0); }
      else { this.cam.position.set(0, hh * 0.6, hh * 2.1 + 0.6); this.cam.lookAt(0, hh * 0.5, 0); }
    }
    this.r.render(this.scene, this.cam);
    requestAnimationFrame(this.loop);
  }
  destroy() { this.alive = false; this.clear(); this.r.dispose(); }
}
