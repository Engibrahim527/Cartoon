// استيراد مقاطع الحركة وتحويلها إلى العظام المعيارية (مثل VRM 1.0: وضع T، الوجه نحو +z).
// يدعم: VRMA (VRM Animation)، FBX من Mixamo، وGLB/GLTF يحوي حركات لهيكل بشري.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { VRMAnimationLoaderPlugin } from '@pixiv/three-vrm-animation';
import { findHumanBones } from '../engine/modelActor.js';

const ARMS = { leftUpperArm: 1, leftLowerArm: 1, leftHand: 1, rightUpperArm: -1, rightLowerArm: -1, rightHand: -1 };
const uid = () => Math.random().toString(36).slice(2, 10);

export async function importMotionFile(file) {
  const ext = file.name.toLowerCase().split('.').pop();
  const buf = await file.arrayBuffer();
  const base = file.name.replace(/\.[^.]+$/, '');
  let clips;
  if (ext === 'vrma') clips = await fromVRMA(buf);
  else if (ext === 'fbx') clips = fromSkeleton(new FBXLoader().parse(buf, ''));
  else if (ext === 'glb' || ext === 'gltf') { const g = await new GLTFLoader().parseAsync(buf, ''); g.scene.animations = g.animations; clips = fromSkeleton(g.scene); }
  else throw new Error('صيغة غير مدعومة. استخدم VRMA أو FBX أو GLB');
  if (!clips.length) throw new Error('لم أجد في الملف حركة لهيكل بشري');
  return clips.map((c, i) => ({ ...c, id: uid(), name: clips.length > 1 ? `${base} — ${c.name || i + 1}` : base, src: ext }));
}

async function fromVRMA(buf) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMAnimationLoaderPlugin(p));
  const gltf = await loader.parseAsync(buf, '');
  const anims = gltf.userData.vrmAnimations || [];
  return anims.map((a, i) => {
    const bones = {};
    for (const [name, tr] of a.humanoidTracks.rotation) bones[name] = { t: [...tr.times], q: [...tr.values] };
    let hips = null;
    const ht = a.humanoidTracks.translation.get('hips');
    const h = a.restHipsPosition?.y || 1;
    if (ht) hips = { t: [...ht.times], p: [...ht.values].map((v) => v / h) };
    return { name: `حركة ${i + 1}`, dur: a.duration || Math.max(...Object.values(bones).map((b) => b.t[b.t.length - 1] || 0)), bones, hips };
  });
}

// تحويل عام لأي هيكل بشري في وضع T (Mixamo وغيره): q' = دوران الأب في العالم × q × معكوس دوران العظم في العالم
function fromSkeleton(root) {
  root.updateMatrixWorld(true);
  const found = findHumanBones(root);
  if (!found.hips || !found.leftUpperArm || !found.rightUpperArm) return [];
  const byNode = new Map(Object.entries(found).map(([k, o]) => [o, k]));
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  // اتجاه الوجه: إن كان الذراع الأيسر على يمين المشهد فالنموذج ينظر نحو -z ← ندوّره
  const flip = wp(found.leftUpperArm).x < wp(found.rightUpperArm).x;
  const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), flip ? Math.PI : 0), Ri = R.clone().invert();
  const rootY = wp(root).y;
  const hipsH = Math.max(1e-4, wp(found.hips).y - rootY);
  // تصحيح وضع A: نقيس اتجاه الذراع في وضع الراحة ونحسب الدوران من وضع T إليه
  const corr = {};
  for (const [up, low, s] of [['leftUpperArm', 'leftLowerArm', 1], ['rightUpperArm', 'rightLowerArm', -1]]) {
    if (!found[up] || !found[low]) continue;
    const d = wp(found[low]).sub(wp(found[up])).applyQuaternion(R).normalize();
    corr[s] = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(s, 0, 0), d);
  }
  const anims = root.animations || [];
  const out = [];
  for (const clip of anims) {
    const bones = {};
    let hips = null;
    for (const track of clip.tracks) {
      const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(track.name);
      const node = THREE.PropertyBinding.findNode(root, nodeName);
      const bone = node && byNode.get(node);
      if (!bone) continue;
      if (propertyName === 'quaternion') {
        const P = node.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(R);
        const Wi = node.getWorldQuaternion(new THREE.Quaternion()).premultiply(R).invert();
        const side = ARMS[bone], c = side && corr[side];
        const q = new THREE.Quaternion(), v = [...track.values];
        for (let i = 0; i < v.length; i += 4) {
          q.fromArray(v, i).premultiply(P).multiply(Wi);
          if (c) { if (bone.endsWith('UpperArm')) q.multiply(c); else q.premultiply(c.clone().invert()).multiply(c); }
          q.toArray(v, i);
        }
        bones[bone] = { t: [...track.times], q: v };
      } else if (propertyName === 'position' && bone === 'hips') {
        const parentM = node.parent.matrixWorld;
        const p = new THREE.Vector3(), v = [];
        for (let i = 0; i < track.values.length; i += 3) {
          p.fromArray(track.values, i).applyMatrix4(parentM).applyQuaternion(R);
          v.push(p.x / hipsH, (p.y - rootY) / hipsH, p.z / hipsH);
        }
        hips = { t: [...track.times], p: v };
      }
    }
    if (Object.keys(bones).length >= 6) out.push({ name: clip.name, dur: clip.duration, bones, hips });
  }
  return out;
}
