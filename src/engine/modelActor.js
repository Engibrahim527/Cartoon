// شخصيات مستوردة احترافية (VRM من VRoid وغيره، أو GLB بهيكل عظمي مثل Mixamo وReady Player Me وBlender)
// تُحرَّك بنفس نظام "الممثل": انفعالات، حركات، مشي، نظر، رمش، وحركة شفاه.
import * as THREE from 'three';
import { sampleQuat, sampleVec } from '../anim/motion.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, VRMHumanoid } from '@pixiv/three-vrm';
import { Performer, damp } from './animator.js';
import { idbGet } from '../data/storage.js';

const bytesCache = new Map();
export async function modelBytes(def) {
  const m = def.model;
  const key = m.key || m.url;
  if (bytesCache.has(key)) return bytesCache.get(key);
  let buf;
  if (m.key) buf = await idbGet(m.key);
  else { const r = await fetch(m.url); if (!r.ok) throw new Error('تعذّر تحميل النموذج: ' + m.url); buf = await r.arrayBuffer(); }
  if (!buf) throw new Error('ملف النموذج غير موجود على هذا الجهاز');
  bytesCache.set(key, buf);
  return buf;
}

// تحميل نموذج من بايتات. يعيد {scene, vrm, humanoid, morphs, info}
export async function parseModel(buffer) {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await new Promise((res, rej) => loader.parse(buffer.slice(0), '', res, rej));
  const vrm = gltf.userData.vrm || null;
  let scene = gltf.scene, humanoid;
  if (vrm) {
    VRMUtils.removeUnnecessaryVertices(scene);
    if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(scene);
    VRMUtils.rotateVRM0(vrm);
    scene = vrm.scene;
    humanoid = vrm.humanoid;
  } else {
    const bones = findHumanBones(scene);
    if (!bones.hips || !bones.head || !bones.leftUpperArm || !bones.rightUpperArm) {
      throw new Error('لم أجد هيكلاً عظمياً بشرياً في هذا الملف (تحتاج عظام Hips وHead والذراعين)');
    }
    // اكتشاف اتجاه الوجه: الذراع اليسرى يجب أن تكون على +x عندما يواجه النموذج +z
    scene.updateMatrixWorld(true);
    const lx = bones.leftUpperArm.getWorldPosition(new THREE.Vector3()).x;
    const rx = bones.rightUpperArm.getWorldPosition(new THREE.Vector3()).x;
    if (lx < rx) {
      const wrap = new THREE.Group();
      wrap.add(scene); scene.rotation.y += Math.PI;
      scene = wrap;
      scene.updateMatrixWorld(true);
    }
    humanoid = new VRMHumanoid(Object.fromEntries(Object.entries(bones).map(([k, node]) => [k, { node }])), { autoUpdateHumanBones: true });
    scene.add(humanoid.normalizedHumanBonesRoot);
  }
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  const morphs = vrm ? null : collectMorphs(scene);
  const meta = vrm?.meta || {};
  return {
    scene, vrm, humanoid, morphs, animations: gltf.animations,
    info: {
      format: vrm ? 'vrm' : 'glb',
      name: meta.name || meta.title || '',
      authors: meta.authors ? meta.authors.join('، ') : meta.author || '',
      license: meta.licenseUrl || meta.licenseName || '',
      commercial: meta.commercialUsage || meta.commercialUssageName || '',
      expressions: vrm ? Object.keys(vrm.expressionManager?.expressionMap || {}) : Object.keys(morphs.found),
    },
  };
}

// ---------- مطابقة عظام GLB بأسماء شائعة (Mixamo, Ready Player Me, Blender Rigify, Unity) ----------
const BONE_RULES = [
  ['hips', /^(hips|pelvis|root_?hips|bip01pelvis)$/],
  ['spine', /^(spine|spine0?1?|spine_?01|abdomen|torso)$/],
  ['chest', /^(spine1|spine_?02|spine2?chest|chest|upperbody)$/],
  ['upperChest', /^(spine2|spine_?03|upperchest)$/],
  ['neck', /^(neck|neck0?1|neck_?01)$/],
  ['head', /^(head)$/],
  ['leftEye', /^(lefteye|eye_?l|l_?eye|eyeleft)$/],
  ['rightEye', /^(righteye|eye_?r|r_?eye|eyeright)$/],
  ['leftShoulder', /^(leftshoulder|shoulder_?l|l_?shoulder|clavicle_?l|l_?clavicle|lclavicle)$/],
  ['rightShoulder', /^(rightshoulder|shoulder_?r|r_?shoulder|clavicle_?r|r_?clavicle|rclavicle)$/],
  ['leftUpperArm', /^(leftarm|leftupperarm|upperarm_?l|l_?upperarm|arm_?l|lupperarm)$/],
  ['rightUpperArm', /^(rightarm|rightupperarm|upperarm_?r|r_?upperarm|arm_?r|rupperarm)$/],
  ['leftLowerArm', /^(leftforearm|leftlowerarm|lowerarm_?l|l_?forearm|forearm_?l|lforearm)$/],
  ['rightLowerArm', /^(rightforearm|rightlowerarm|lowerarm_?r|r_?forearm|forearm_?r|rforearm)$/],
  ['leftHand', /^(lefthand|hand_?l|l_?hand|lhand)$/],
  ['rightHand', /^(righthand|hand_?r|r_?hand|rhand)$/],
  ['leftUpperLeg', /^(leftupleg|leftupperleg|thigh_?l|l_?thigh|upperleg_?l|lthigh)$/],
  ['rightUpperLeg', /^(rightupleg|rightupperleg|thigh_?r|r_?thigh|upperleg_?r|rthigh)$/],
  ['leftLowerLeg', /^(leftleg|leftlowerleg|calf_?l|l_?calf|shin_?l|lowerleg_?l|lcalf)$/],
  ['rightLowerLeg', /^(rightleg|rightlowerleg|calf_?r|r_?calf|shin_?r|lowerleg_?r|rcalf)$/],
  ['leftFoot', /^(leftfoot|foot_?l|l_?foot|lfoot)$/],
  ['rightFoot', /^(rightfoot|foot_?r|r_?foot|rfoot)$/],
];
const clean = (n) => n.toLowerCase().replace(/^(mixamorig\d*|armature|bip0?1|def|character|cc_base)[:_\-. ]*/g, '').replace(/[\s:.\-]/g, '').replace(/^_+/, '');
export function findHumanBones(root) {
  const out = {};
  root.traverse((o) => {
    if (!o.isBone && o.type !== 'Object3D') return;
    const n = clean(o.name);
    for (const [k, re] of BONE_RULES) if (!out[k] && re.test(n)) { out[k] = o; break; }
  });
  if (!out.spine && out.chest) { out.spine = out.chest; delete out.chest; }
  return out;
}

const MORPH_CHANNELS = {
  open: ['jawOpen', 'viseme_aa', 'mouthOpen', 'aa', 'a', 'mouth_open', 'v_aa', 'mouth_a'],
  round: ['viseme_O', 'viseme_U', 'mouthFunnel', 'mouthPucker', 'ou', 'oh', 'o', 'u', 'mouth_o', 'mouth_u'],
  wide: ['viseme_E', 'viseme_I', 'mouthStretchLeft', 'mouthStretchRight', 'ee', 'ih', 'e', 'i', 'mouth_e', 'mouth_i'],
  closed: ['viseme_PP', 'mouthClose'],
  smile: ['mouthSmile', 'mouthSmileLeft', 'mouthSmileRight', 'happy', 'smile', 'joy'],
  frown: ['mouthFrownLeft', 'mouthFrownRight', 'sad', 'frown'],
  blink: ['eyesClosed', 'eyeBlinkLeft', 'eyeBlinkRight', 'blink', 'eye_close', 'eyeblink_l', 'eyeblink_r', 'eyes_closed'],
  browUp: ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'brow_up'],
  browDown: ['browDownLeft', 'browDownRight', 'angry', 'brow_down'],
  wideEyes: ['eyeWideLeft', 'eyeWideRight', 'surprised'],
};
function collectMorphs(root) {
  const lookup = {};
  for (const ch in MORPH_CHANNELS) lookup[ch] = [];
  const found = {};
  root.traverse((o) => {
    if (!o.isMesh || !o.morphTargetDictionary) return;
    const dict = Object.fromEntries(Object.entries(o.morphTargetDictionary).map(([k, v]) => [k.toLowerCase(), v]));
    for (const [ch, names] of Object.entries(MORPH_CHANNELS)) {
      for (const nm of names) {
        const idx = dict[nm.toLowerCase()];
        if (idx !== undefined) { lookup[ch].push({ mesh: o, idx }); found[ch] = true; break; }
      }
    }
  });
  return { lookup, found };
}

// ---------- الممثل للنماذج المستوردة ----------
const EMO_TO_VRM = {
  neutral: {}, happy: { happy: 0.8 }, laugh: { happy: 1 }, sad: { sad: 0.85 }, angry: { angry: 0.85 },
  surprised: { surprised: 0.9 }, scared: { surprised: 0.5, sad: 0.5 }, thinking: { relaxed: 0.35 },
  proud: { happy: 0.45, relaxed: 0.3 }, shy: { happy: 0.3, relaxed: 0.4 },
};
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();
const V = new THREE.Vector3();

export function createModelActor(inst, def) {
  const { scene, vrm, humanoid } = inst;
  const root = new THREE.Group();
  root.name = def.id;
  const inner = new THREE.Group();
  root.add(inner);
  inner.add(scene);
  humanoid.resetNormalizedPose();
  if (vrm) vrm.update(0); else humanoid.update();
  scene.updateMatrixWorld(true);
  // المقاس: نضبط الطول المطلوب بالمتر
  const box = new THREE.Box3().setFromObject(scene, true);
  const h = Math.max(0.1, box.max.y - box.min.y);
  const target = (def.modelHeight || 1.7);
  const k = target / h;
  scene.scale.setScalar(k);
  scene.position.y = -box.min.y * k;
  scene.updateMatrixWorld(true);
  const bone = (n) => humanoid.getNormalizedBoneNode(n);
  const headNode = bone('head');
  const headPos = headNode.getWorldPosition(new THREE.Vector3());
  const s = target / 1.8;
  // مركز الرأس: بين عظمة الرأس وقمة النموذج (يناسب الرؤوس الكبيرة في الشخصيات الكرتونية)
  const top = box.max.y * k + scene.position.y;
  const headOffset = THREE.MathUtils.clamp((top - headPos.y) * 0.5, 0.05 * s, 0.6 * s);
  root.userData.rig = {
    def, scale: Math.max(s, headOffset / 0.1 * s * 0.5), hs: 0.08, eyeR: 0.02, head: headNode, neck: bone('neck') || headNode,
    headHeight: headPos.y + headOffset, headOffset,
  };
  return new ModelPerformer(root, inner, inst);
}

class ModelPerformer extends Performer {
  handWorld(i, out) {
    const n = this.hum.getRawBoneNode(i === 1 ? 'leftHand' : 'rightHand') || this.hum.getRawBoneNode(i === 1 ? 'leftLowerArm' : 'rightLowerArm');
    return n.getWorldPosition(out);
  }
  constructor(root, inner, inst) {
    super(root);
    this.inner = inner;
    this.inst = inst;
    this.vrm = inst.vrm;
    this.hum = inst.humanoid;
    this.morphs = inst.morphs;
    this.ew = {};
    const b = (n) => this.hum.getNormalizedBoneNode(n);
    this.b = {
      hips: b('hips'), spine: b('spine'), chest: b('chest'), upperChest: b('upperChest'), neck: b('neck'), head: b('head'),
      lEye: b('leftEye'), rEye: b('rightEye'),
      arms: [
        { up: b('rightUpperArm'), low: b('rightLowerArm'), sh: b('rightShoulder'), side: -1 },
        { up: b('leftUpperArm'), low: b('leftLowerArm'), sh: b('leftShoulder'), side: 1 },
      ],
      legs: [{ up: b('rightUpperLeg'), low: b('rightLowerLeg'), foot: b('rightFoot') }, { up: b('leftUpperLeg'), low: b('leftLowerLeg'), foot: b('leftFoot') }],
    };
    this.hipsRest = this.b.hips.position.clone();
    // اتجاه الذراع في وضع الراحة (T أو A) ← نحسب الدوران الذي يجعله متدلياً للأسفل
    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    for (const a of this.b.arms) {
      const raw = this.hum.getRawBoneNode(a.side === 1 ? 'leftUpperArm' : 'rightUpperArm');
      const rawLow = this.hum.getRawBoneNode(a.side === 1 ? 'leftLowerArm' : 'rightLowerArm');
      let dir = new THREE.Vector3(a.side, 0, 0);
      if (raw && rawLow) {
        raw.getWorldPosition(tmp); rawLow.getWorldPosition(tmp2);
        const d = tmp2.sub(tmp);
        // نحوّل الاتجاه إلى إطار الشخصية (بدون دوران الجذر)
        const inv = new THREE.Quaternion(); this.root.getWorldQuaternion(inv).invert();
        d.applyQuaternion(inv);
        if (d.lengthSq() > 1e-8) dir = d.normalize();
      }
      a.down = new THREE.Quaternion().setFromUnitVectors(dir, new THREE.Vector3(0, -1, 0));
      a.downInv = a.down.clone().invert();
    }
    this.lookObj = new THREE.Object3D();
    if (this.vrm?.lookAt) { this.vrm.lookAt.target = this.lookObj; this.vrm.lookAt.autoUpdate = true; }
  }

  headRadius() { return Math.max(0.07, this.rig.headOffset * this.inner.scale.y); }
  headWorld(out = new THREE.Vector3()) { return this.rig.head.getWorldPosition(out).add(new THREE.Vector3(0, this.rig.headOffset * this.inner.scale.y, 0)); }
  legJoints() { const l = this.b.legs[0]; return [l.up, l.low, l.foot || l.low]; }

  applyPose(P, t, dt) {
    const B = this.b, e = P.e;
    this.inner.position.y = P.bodyY;
    this.inner.rotation.y = P.turn;
    B.hips.position.set(this.hipsRest.x + P.sway * 0.4, this.hipsRest.y, this.hipsRest.z);
    B.spine.rotation.set(P.spineX * 0.6, 0, P.sway);
    if (B.chest) B.chest.rotation.set(P.chestX + P.spineX * 0.4, 0, 0);
    // الساقان
    B.legs.forEach((l, i) => {
      if (l.up) l.up.rotation.set(P.legs[i].ux, 0, P.legs[i].uz);
      if (l.low) l.low.rotation.set(P.legs[i].lx, 0, 0);
    });
    // الذراعان: نفس زوايا الشخصيات المبنية، محوّلة من وضع "الذراع المتدلية" إلى وضع راحة النموذج
    B.arms.forEach((a, i) => {
      const st = P.arms[i], side = a.side;
      Q.setFromEuler(E.set(st.ux, st.uy * side, st.uz * side));
      a.up.quaternion.copy(Q).multiply(a.down);
      if (a.low) {
        Q2.setFromEuler(E.set(st.lx, 0, st.lz * side));
        a.low.quaternion.copy(a.downInv).multiply(Q2).multiply(a.down);
      }
      if (a.sh) a.sh.rotation.set(0, 0, side * st.shrug * 0.18);
    });
    if (B.neck) B.neck.rotation.set(P.head.x * 0.4, P.head.y * 0.35, P.head.z * 0.4);
    B.head.rotation.set(P.head.x * (B.neck ? 0.6 : 1), P.head.y * (B.neck ? 0.65 : 1), P.head.z * (B.neck ? 0.6 : 1));
    // مقطع حركة مسجّل: يُطبَّق مباشرة على العظام المعيارية
    if (P.motion && P.motion.w > 0) {
      const m = P.motion, w = m.w, flip = this.vrm?.meta?.metaVersion === '0';
      for (const [name, tr] of Object.entries(m.clip.bones)) {
        const node = this.hum.getNormalizedBoneNode(name);
        if (!node) continue;
        sampleQuat(tr, m.t, Q);
        if (flip) { Q.x = -Q.x; Q.z = -Q.z; }
        node.quaternion.slerp(Q, w);
      }
      if (m.clip.hips) {
        const p = sampleVec(m.clip.hips, m.t, V), h = this.hipsRest.y;
        B.hips.position.y += (h * p.y - h) * w;
      }
    }

    // الانفعالات
    const want = EMO_TO_VRM[P.emotion] || {};
    for (const k of ['happy', 'sad', 'angry', 'surprised', 'relaxed']) this.ew[k] = damp(this.ew[k] || 0, want[k] || 0, 5, dt);
    const m = P.mouth;
    const o = THREE.MathUtils.clamp(m.open, 0, 1);
    const vis = {
      aa: o * (1 - m.round * 0.8) * (1 - Math.max(0, m.wide) * 0.4),
      ee: o * Math.max(0, m.wide) * 0.8,
      ih: o * Math.max(0, m.wide) * 0.3,
      ou: o * m.round * 0.85,
      oh: o * m.round * 0.45,
    };
    const blink = THREE.MathUtils.clamp(1 - P.lidOpen, 0, 1);
    if (this.vrm) {
      const em = this.vrm.expressionManager;
      if (em) {
        // "سعيد" في كثير من نماذج VRM يغلق العينين، فنخففه أثناء الكلام
        const talkDamp = P.vis ? 0.6 : 1;
        for (const k in this.ew) em.setValue(k, this.ew[k] * (k === 'happy' ? talkDamp : 1));
        for (const k in vis) em.setValue(k, Math.min(1, vis[k]));
        em.setValue('blink', blink);
      }
      if (P.lookTarget) this.lookObj.position.copy(P.lookTarget);
      else this.root.localToWorld(this.lookObj.position.set(0, this.rig.headHeight, 3));
      this.vrm.update(Math.min(dt || 1 / 60, 0.05));
    } else {
      const set = (ch, v) => { for (const { mesh, idx } of this.morphs.lookup[ch]) mesh.morphTargetInfluences[idx] = THREE.MathUtils.clamp(v, 0, 1); };
      set('open', vis.aa + vis.oh * 0.5); set('round', vis.ou); set('wide', vis.ee);
      set('smile', Math.max(0, e.smile)); set('frown', Math.max(0, -e.smile));
      set('blink', blink);
      set('browUp', Math.max(0, e.browUp + e.brow * 0.5)); set('browDown', Math.max(0, -e.brow));
      set('wideEyes', Math.max(0, P.lidOpen - 1) * 3);
      for (const [eye] of [[B.lEye], [B.rEye]]) if (eye) eye.rotation.set(P.eyeX, P.eyeY, 0);
      this.hum.update();
    }
  }
}
