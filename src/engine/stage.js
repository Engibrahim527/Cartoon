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
    sat: { value: 1.08 }, contrast: { value: 1 }, sepia: { value: 0 }, posterize: { value: 0 }, ink: { value: 0 }, flicker: { value: 0 },
    lift: { value: new THREE.Vector3(0, 0, 0) }, texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform vec3 grade; uniform float vignette; uniform float grain; uniform float bars; uniform float aspect;
    uniform float sat; uniform float contrast; uniform float sepia; uniform float posterize; uniform float ink; uniform float flicker; uniform vec3 lift; uniform vec2 texel;
    varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*43.1) * 43758.5453); }
    float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    float L(vec2 o){ return lum(texture2D(tDiffuse, vUv + o * texel).rgb); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb *= grade;
      if (ink > 0.) {
        // خطوط حبر كرتونية (سوبل على الإضاءة)
        float gx = -L(vec2(-1.,-1.)) - 2.*L(vec2(-1.,0.)) - L(vec2(-1.,1.)) + L(vec2(1.,-1.)) + 2.*L(vec2(1.,0.)) + L(vec2(1.,1.));
        float gy = -L(vec2(-1.,-1.)) - 2.*L(vec2(0.,-1.)) - L(vec2(1.,-1.)) + L(vec2(-1.,1.)) + 2.*L(vec2(0.,1.)) + L(vec2(1.,1.));
        float e = smoothstep(.18, .5, length(vec2(gx, gy)));
        c.rgb *= 1. - e * ink;
      }
      if (posterize > 0.) c.rgb = floor(c.rgb * posterize + .5) / posterize;
      float l = lum(c.rgb);
      c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb = (c.rgb - .5) * contrast + .5 + lift;
      if (sepia > 0.) c.rgb = mix(c.rgb, vec3(l * 1.07, l * .88, l * .66) * 1.05, sepia);
      vec2 d = vUv - .5; d.x *= aspect * .6;
      c.rgb *= 1. - vignette * smoothstep(.25, .85, length(d));
      c.rgb += (rnd(vUv) - .5) * grain;
      if (flicker > 0.) {
        float ft = floor(time * 12.);
        c.rgb *= 1. + (fract(sin(ft * 91.7) * 4375.5) - .5) * flicker;
        float x = fract(sin(ft * 13.1) * 917.3);
        if (fract(sin(ft * 3.7) * 71.3) > .55 && abs(vUv.x - x) < texel.x * 1.2) c.rgb *= .55;
      }
      if (bars > 0.) { float h = bars; if (vUv.y < h || vUv.y > 1. - h) c.rgb = vec3(0.); }
      gl_FragColor = vec4(max(c.rgb, 0.), c.a);
    }`,
};

// طوابع سينمائية جاهزة تُطبَّق فوق الإضاءة (لكل مشهد)
export const LOOKS = {
  none: {},
  bright: { sat: 1.42, contrast: 1.12, vignette: 0.2, gain: [1.02, 1.0, 0.97], lift: [-0.015, -0.015, -0.01] },
  vintage: { sat: 0.5, sepia: 0.78, contrast: 1.12, vignette: 0.62, grain: 0.11, flicker: 0.1 },
  noir: { sat: 0, contrast: 1.38, vignette: 0.58, grain: 0.08, lift: [-0.02, -0.02, -0.02] },
  memory: { sat: 0.75, sepia: 0.35, contrast: 0.94, vignette: 0.55, lift: [0.04, 0.025, 0.0], bloom: 0.35 },
  dream: { sat: 1.12, contrast: 0.9, vignette: 0.42, lift: [0.05, 0.02, 0.07], gain: [1.02, 0.97, 1.06], bloom: 0.55 },
  horror: { sat: 0.42, contrast: 1.22, vignette: 0.72, gain: [0.86, 1.0, 0.93], grain: 0.07, lift: [-0.03, -0.01, -0.02] },
  comic: { sat: 1.35, contrast: 1.08, posterize: 7, ink: 0.85, vignette: 0.15, grain: 0 },
};

const TMP = new THREE.Color();
export const LIGHTING = {
  default: { sun: 1, lamp: 1, exposure: 1, bloom: 0, grade: [1, 1, 1], env: 1 },
  morning: { sun: 0.95, lamp: 0.6, exposure: 0.97, bloom: -0.1, grade: [0.97, 1.0, 1.06], env: 1.0, tint: [0.85, 0.92, 1.0], tintAmt: 0.35 },
  noon: { sun: 1.08, lamp: 0.5, exposure: 1.0, bloom: -0.2, grade: [1.03, 1.02, 0.96], env: 1.1, tint: [1, 0.98, 0.94], tintAmt: 0.3 },
  golden: { sun: 0.95, lamp: 1.0, exposure: 0.95, bloom: 0.1, grade: [1.12, 0.98, 0.82], env: 0.9, tint: [1.0, 0.62, 0.3], tintAmt: 0.6 },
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
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.4, 0.4, 1.5);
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
    const pr = this.renderer.getPixelRatio();
    this.grade.uniforms.texel.value.set(1 / (w * pr), 1 / (h * pr));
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
    this._lookGain = null; this._lookBloom = 0;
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
    this._lookGain = null; this._lookBloom = 0;
    this.setLook(this.look || 'none');
  }

  // طابع الصورة: تشبّع، تباين، سيبيا، خطوط حبر... ويضاف وهج الطابع إلى وهج الإضاءة
  setLook(id = 'none') {
    const K = LOOKS[id] || LOOKS.none, u = this.grade.uniforms;
    u.sat.value = K.sat ?? 1.08; u.contrast.value = K.contrast ?? 1; u.sepia.value = K.sepia ?? 0;
    u.posterize.value = K.posterize ?? 0; u.ink.value = K.ink ?? 0; u.flicker.value = K.flicker ?? 0;
    u.vignette.value = K.vignette ?? 0.35; u.grain.value = K.grain ?? 0.035;
    u.lift.value.set(...(K.lift || [0, 0, 0]));
    if (this._lookGain) u.grade.value.divide(this._lookGain);
    this._lookGain = new THREE.Vector3(...(K.gain || [1, 1, 1]));
    u.grade.value.multiply(this._lookGain);
    if (this._lookBloom) this.bloom.strength -= this._lookBloom;
    this._lookBloom = K.bloom || 0;
    this.bloom.strength += this._lookBloom;
    this.look = id;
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
