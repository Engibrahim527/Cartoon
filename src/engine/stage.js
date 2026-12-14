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
    if (this.setGroup) {
      this.scene.remove(this.setGroup);
      this.setGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const info = buildSet(id, this.scene);
    this.setGroup = info.group;
    this.scene.add(info.group);
    this.setInfo = info;
    this.scene.environmentIntensity = info.env ?? 0.4;
    this.renderer.toneMappingExposure = info.exposure ?? 1;
    this.bloom.strength = info.bloom ?? 0.4;
    this.grade.uniforms.grade.value.set(...(info.grade || [1, 1, 1]));
  }

  render(t, focusDist) {
    if (this.setInfo?.tick) this.setInfo.tick(t);
    this.grade.uniforms.time.value = t % 100;
    this.grade.uniforms.bars.value = this.cinemaBars && this.camera.aspect > 1.3 ? 0.06 : 0;
    if (focusDist) {
      this.bokeh.uniforms.focus.value = focusDist;
      // فتحة عدسة أكبر في اللقطات القريبة
      this.bokeh.uniforms.aperture.value = THREE.MathUtils.clamp(0.012 / focusDist, 0.0008, 0.008);
    }
    this.composer.render();
  }
}
