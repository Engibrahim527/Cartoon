// صور مصغّرة للشخصيات تُرسم من النموذج الثلاثي الأبعاد نفسه، ومعاينة دوّارة لمحرر الشخصيات.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCharacter } from '../engine/character.js';
import { Performer } from '../engine/animator.js';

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

export function portrait(def) {
  const key = JSON.stringify(def);
  if (cache.has(key)) return cache.get(key);
  if (!r) {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(256, 256);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    scene = studio(r);
    cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  }
  const ch = buildCharacter(def);
  const p = new Performer(ch);
  p.setEmotion('happy');
  for (let i = 0; i < 40; i++) p.update(i / 30, 1 / 30);
  p.rig.lids.forEach((l) => (l.rotation.x = -1.1));
  scene.add(ch);
  ch.updateMatrixWorld(true);
  const head = p.headWorld();
  cam.position.set(head.x + 0.25, head.y + 0.02, head.z + 1.25 * Math.max(0.75, p.rig.scale));
  cam.lookAt(head.x, head.y - 0.1 * p.rig.scale, head.z);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(ch);
  dispose(ch);
  cache.set(key, url);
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
  set(def) {
    if (this.ch) { this.scene.remove(this.ch); dispose(this.ch); }
    this.ch = buildCharacter(def);
    this.p = new Performer(this.ch);
    this.p.setEmotion(this.emo);
    this.scene.add(this.ch);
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
  destroy() { this.alive = false; if (this.ch) dispose(this.ch); this.r.dispose(); }
}
