// المسرح: المُصيّر، المعالجة اللاحقة السينمائية (عمق ميدان، توهّج، تدرج لوني، حبيبات، شرائط سينما).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildSet } from './sets.js';
import { Weather } from './weather.js';
import { OVERLAY_LAYER } from './emotes.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, grade: { value: new THREE.Vector3(1, 1, 1) },
    vignette: { value: 0.35 }, grain: { value: 0.035 }, bars: { value: 0.0 }, aspect: { value: 16 / 9 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform vec3 grade; uniform float vignette; uniform float grain; uniform float bars; uniform float aspect; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*43.1) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb *= grade;
      float l = dot(c.rgb, vec3(.299,.587,.114));
      c.rgb = mix(vec3(l), c.rgb, 1.08);
      vec2 d = vUv - .5; d.x *= aspect * .6;
      c.rgb *= 1. - vignette * smoothstep(.25, .85, length(d));
      c.rgb += (rnd(vUv) - .5) * grain;
      if (bars > 0.) { float h = bars; if (vUv.y < h || vUv.y > 1. - h) c.rgb = vec3(0.); }
      gl_FragColor = c;
    }`,
};

const TMP = new THREE.Color();
export const LIGHTING = {
  default: { sun: 1, lamp: 1, exposure: 1, bloom: 0, grade: [1, 1, 1], env: 1 },
  morning: { sun: 0.95, lamp: 0.6, exposure: 0.97, bloom: -0.1, grade: [0.97, 1.0, 1.06], env: 1.0, tint: [0.85, 0.92, 1.0], tintAmt: 0.35 },
  noon: { sun: 1.08, lamp: 0.5, exposure: 1.0, bloom: -0.2, grade: [1.03, 1.02, 0.96], env: 1.1, tint: [1, 0.98, 0.94], tintAmt: 0.3 },
  golden: { sun: 0.95, lamp: 1.0, exposure: 1.0, bloom: 0.25, grade: [1.12, 0.98, 0.82], env: 0.9, tint: [1.0, 0.62, 0.3], tintAmt: 0.6 },
  night: { sun: 0.28, lamp: 1.35, exposure: 0.85, bloom: 0.35, grade: [0.78, 0.86, 1.12], env: 0.35, tint: [0.45, 0.55, 1.0], tintAmt: 0.7 },
  dramatic: { sun: 0.55, lamp: 1.6, exposure: 0.95, bloom: 0.2, grade: [1.08, 0.94, 0.9], env: 0.45, tint: [1, 0.8, 0.7], tintAmt: 0.3 },
};

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 200);
    this.camera.position.set(0, 1.4, 6);
    const pm = new THREE.PMREMGenerator(r);
    this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 3, aperture: 0.0025, maxblur: 0.008 });
    this.composer.addPass(this.bokeh);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.4, 0.4, 0.97);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.quality = 'high';
    this.cinemaBars = true;
    this.setInfo = null;
    this.setGroup = null;
    this.actors = new THREE.Group();
    this.scene.add(this.actors);
    this.weather = new Weather(this);
    this.resize();
      }

  setQuality(q) {
    this.quality = q;
    this.renderer.setPixelRatio(q === 'low' ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = q !== 'low';
    this.bokeh.enabled = q === 'high';
    this.resize();
  }

  // أبعاد ثابتة 16:9 داخل الحاوية
  resize(forceW, forceH) {
    const parent = this.canvas.parentElement;
    let w = forceW || parent.clientWidth, h = forceH || parent.clientHeight;
    if (!forceW) { if (w / h > 16 / 9) w = h * 16 / 9; else h = w * 9 / 16; }
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.grade.uniforms.aspect.value = w / h;
    this.size = { w, h };
  }

  loadSet(id) {
    this.weather.clear();
    this._fogColor = null;
    if (this.setGroup) {
      this.scene.remove(this.setGroup);
      this.setGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const info = buildSet(id, this.scene);
    this.setGroup = info.group;
    this.scene.add(info.group);
    this.setInfo = info;
    this.scene.environmentIntensity = info.env ?? 0.4;
    this.renderer.toneMappingExposure = this.baseExposure = info.exposure ?? 1;
    this.bloom.strength = info.bloom ?? 0.4;
    this.grade.uniforms.grade.value.set(...(info.grade || [1, 1, 1]));
    this._lights = [];
    info.group.traverse((o) => { if (o.isLight) this._lights.push({ o, i: o.intensity, c: o.color.clone() }); });
    this.lighting = 'default';
  }

  // إضاءة حسب وقت اليوم فوق تصميم الديكور الأصلي: تُعدّل الأضواء والتعريض وتدرّج الألوان
  setLighting(mode = 'default') {
    if (!this.setInfo) return;
    const L = LIGHTING[mode] || LIGHTING.default;
    const info = this.setInfo;
    for (const { o, i, c } of this._lights) {
      const sun = o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight;
      o.intensity = i * (sun ? L.sun : L.lamp);
      o.color.copy(c);
      if (sun && L.tint) o.color.lerp(TMP.setRGB(...L.tint), L.tintAmt);
    }
    this.renderer.toneMappingExposure = this.baseExposure = (info.exposure ?? 1) * L.exposure;
    this.bloom.strength = Math.max(0, (info.bloom ?? 0.4) + L.bloom);
    const g = info.grade || [1, 1, 1];
    this.grade.uniforms.grade.value.set(g[0] * L.grade[0], g[1] * L.grade[1], g[2] * L.grade[2]);
    this.scene.environmentIntensity = (info.env ?? 0.4) * L.env;
    if (this.scene.fog?.color && !this._fogColor) this._fogColor = this.scene.fog.color.clone();
    if (this.scene.fog && this._fogColor) this.scene.fog.color.copy(this._fogColor).multiply(TMP.setRGB(...L.grade).multiplyScalar(L.sun > 0.5 ? 1 : 0.5));
    this.lighting = mode;
  }

  render(t, focusDist) {
    if (this.setInfo?.tick) this.setInfo.tick(t);
    this.weather.update(t);
    if (this.baseExposure) this.renderer.toneMappingExposure = this.baseExposure * (1 + this.weather.flash * 1.8);
    this.grade.uniforms.time.value = t % 100;
    this.grade.uniforms.bars.value = this.cinemaBars && this.camera.aspect > 1.3 ? 0.06 : 0;
    if (focusDist) {
      this.bokeh.uniforms.focus.value = focusDist;
      // فتحة عدسة أكبر في اللقطات القريبة
      this.bokeh.uniforms.aperture.value = THREE.MathUtils.clamp(0.012 / focusDist, 0.0008, 0.008);
    }
    this.composer.render();
    // الطبقة العلوية: الرموز الكرتونية تُرسم حادّة فوق الصورة النهائية
    const r = this.renderer, cam = this.camera;
    const ac = r.autoClear, su = r.shadowMap.autoUpdate, tm = r.toneMapping;
    r.autoClear = false; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping;
    cam.layers.set(OVERLAY_LAYER);
    r.setRenderTarget(null); r.clearDepth(); r.render(this.scene, cam);
    cam.layers.set(0);
    r.autoClear = ac; r.shadowMap.autoUpdate = su; r.toneMapping = tm;
  }
}
