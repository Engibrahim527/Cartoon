// "الممثل": يحرّك الشخصية — تنفّس، رمش، نظر، انفعالات، حركات، مشي، وحركة الشفاه.
import * as THREE from 'three';
import { makeProp } from './props.js';
import { Emote } from './emotes.js';
import { isMotion, motionId, getMotion, sampleQuat, sampleVec, clipTime } from '../anim/motion.js';

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// قيم الوجه والقوام لكل انفعال
// brow: ميل الحاجب (+ الطرف الداخلي للأعلى = قلق/حزن، - = غضب)، browUp: رفع الحاجب
// lid: انفتاح الجفن (1 طبيعي)، smile: ابتسامة، jaw: فتح الفم الأساسي، lean: انحناء الجذع، headX: ميل الرأس
const EMO = {
  neutral: { brow: 0, browUp: 0, lid: 1, smile: 0.1, jaw: 0, lean: 0, headX: 0, headZ: 0, energy: 1 },
  happy: { brow: 0.1, browUp: 0.25, lid: 0.85, smile: 0.9, jaw: 0.08, lean: -0.04, headX: -0.05, headZ: 0.06, energy: 1.25 },
  laugh: { brow: 0.2, browUp: 0.35, lid: 0.45, smile: 1, jaw: 0.35, lean: -0.08, headX: -0.15, headZ: 0.08, energy: 1.6 },
  sad: { brow: 0.75, browUp: 0.1, lid: 0.6, smile: -0.7, jaw: 0, lean: 0.12, headX: 0.22, headZ: -0.05, energy: 0.6 },
  angry: { brow: -0.8, browUp: -0.25, lid: 0.7, smile: -0.5, jaw: 0.05, lean: 0.1, headX: 0.12, headZ: 0, energy: 1.3 },
  surprised: { brow: 0.2, browUp: 0.85, lid: 1.3, smile: 0, jaw: 0.45, lean: -0.1, headX: -0.08, headZ: 0, energy: 1.2 },
  scared: { brow: 0.8, browUp: 0.6, lid: 1.25, smile: -0.4, jaw: 0.2, lean: 0.08, headX: 0.05, headZ: 0, energy: 1.5 },
  thinking: { brow: -0.2, browUp: 0.3, lid: 0.75, smile: -0.1, jaw: 0, lean: 0, headX: -0.05, headZ: 0.15, energy: 0.7, browAsym: 0.5 },
  proud: { brow: 0, browUp: 0.15, lid: 0.8, smile: 0.6, jaw: 0, lean: -0.12, headX: -0.18, headZ: 0, energy: 1 },
  shy: { brow: 0.4, browUp: 0.1, lid: 0.7, smile: 0.45, jaw: 0, lean: 0.06, headX: 0.2, headZ: 0.15, energy: 0.7 },
};
const EMO_KEYS = Object.keys(EMO.neutral).concat('browAsym');

// أوضاع الذراعين للحركات. لكل ذراع: ux (رفع أمامي، سالب = للأمام)، uz (إبعاد للخارج)، uy (لف)، lx (ثني المرفق)
// "main" هو الذراع المستخدم في الحركات بيد واحدة.
const REST = { ux: 0.05, uz: 0.12, uy: 0, lx: -0.15, lz: 0 };
const HOLD = { ux: -0.4, uz: 0.16, uy: 0.15, lx: -1.25, lz: 0 };
const TWO_HANDED = new Set(['clap', 'cheer', 'cross', 'shrug', 'hips', 'bow', 'jump', 'think']);
const PV = new THREE.Vector3();
const SIT_THIGH = 1.45;
const MQ = new THREE.Quaternion(), MQ2 = new THREE.Quaternion(), MV = new THREE.Vector3();

// مقعد بسيط يظهر تحت الشخصية الجالسة: وسادة عربية، كرسي خشبي صغير، أو جذع شجرة
const SEAT_MATS = {};
const seatMat = (c, r = 0.7) => (SEAT_MATS[c + r] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r }));
export function makeSeat(style, top, T) {
  const g = new THREE.Group();
  const add = (geo, mat, y, x = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const R = Math.max(0.16, T * 0.55);
  if (style === 'log') {
    const m = add(new THREE.CylinderGeometry(R * 0.75, R * 0.8, R * 2.2, 14), seatMat('#5a3b22', 0.95), top - R * 0.75);
    m.rotation.z = Math.PI / 2; m.scale.y = 1;
    add(new THREE.CircleGeometry(R * 0.7, 14), seatMat('#b08a5a', 0.9), top - R * 0.75, R * 1.101).rotation.y = Math.PI / 2;
  } else if (style === 'stool') {
    add(new THREE.CylinderGeometry(R, R, 0.05, 20), seatMat('#7a5232', 0.6), top - 0.025);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(new THREE.CylinderGeometry(0.022, 0.026, top - 0.05, 8), seatMat('#5c3b22', 0.6), (top - 0.05) / 2, Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7); }
  } else {
    // وسادة أرضية مطرّزة
    add(new THREE.CylinderGeometry(R * 1.1, R * 1.15, top, 24), seatMat('#8e2a2a', 0.85), top / 2);
    add(new THREE.TorusGeometry(R * 1.1, 0.012, 6, 32), seatMat('#d4a64a', 0.35), top - 0.01).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(R * 1.15, 0.012, 6, 32), seatMat('#d4a64a', 0.35), 0.03).rotation.x = Math.PI / 2;
  }
  return g;
}
function armPose(action, isMain, t, k) {
  const w = Math.sin(t * 9);
  switch (action) {
    case 'talk': return { ux: -0.35 + Math.sin(t * 3 + (isMain ? 0 : 2)) * 0.12, uz: 0.3, uy: 0.2, lx: -1.25 + Math.sin(t * 4.2 + (isMain ? 1 : 0)) * 0.25, lz: 0.3 };
    case 'wave': return isMain ? { ux: -0.2, uz: 2.5 + w * 0.15, uy: 0, lx: -0.5, lz: w * 0.45 } : REST;
    case 'point': return isMain ? { ux: -1.45, uz: 0.15, uy: 0, lx: -0.05, lz: 0 } : REST;
    case 'shrug': return { ux: -0.25, uz: 0.45, uy: -0.4, lx: -1.35, lz: 0.6 };
    case 'think': return isMain ? { ux: -0.35, uz: -0.35, uy: 0.2, lx: -2.35, lz: 0 } : { ux: -0.35, uz: -0.3, uy: 0, lx: -1.5, lz: 0 };
    case 'cross': return { ux: -0.55, uz: 0.22, uy: 0, lx: -1.75, lz: -1.15 };
    case 'hips': return { ux: 0.25, uz: 0.75, uy: 0, lx: -0.35, lz: -1.75 };
    case 'clap': { const c = Math.max(0, Math.sin(t * 14)); return { ux: -1.0, uz: -0.18 + c * 0.32, uy: 0, lx: -0.8, lz: 0 }; }
    case 'facepalm': return isMain ? { ux: -0.75, uz: -0.42, uy: 0, lx: -2.3, lz: 0 } : REST;
    case 'cheer': return { ux: -0.3, uz: 2.6 + Math.sin(t * 7) * 0.12, uy: 0, lx: -0.3, lz: 0 };
    case 'bow': return { ux: -0.3, uz: -0.25, uy: 0, lx: -1.0, lz: 0 };
    case 'jump': return { ux: -0.2, uz: 2.0 * k, uy: 0, lx: -0.4, lz: 0 };
    case 'heart': return isMain ? { ux: -0.35, uz: -0.5, uy: 0, lx: -1.95, lz: 0 } : REST;
    // اليد غير الرئيسية هي التي تحمل الأشياء
    case 'show': return isMain ? REST : { ux: -1.15, uz: 0.05, uy: 0.35, lx: -0.75, lz: 0 };
    case 'give': return isMain ? REST : { ux: -1.25, uz: -0.05, uy: 0.25, lx: -0.2, lz: 0 };
    case 'drink': return isMain ? REST : { ux: -0.55, uz: -0.35, uy: 0.2, lx: -2.25, lz: 0 };
    default: return REST;
  }
}

export { EMO, ease, lerp, damp };

export class Performer {
  constructor(root) {
    this.root = root;
    this.rig = root.userData.rig;
    this.def = this.rig.def;
    this.seed = Math.random() * 100;
    this.emotion = 'neutral';
    this.emo = { ...EMO.neutral, browAsym: 0 };
    this.action = null; // {id, start, dur}
    this.speech = null; // {start, dur, track:[{t,open,wide,round}], amp:()=>number}
    this.lookTarget = null; // Vector3 في الفضاء العالمي
    this.walk = null; // {from:Vector3, to:Vector3, start, dur, faceAfter}
    this.baseYaw = 0;
    this.nextBlink = 1 + Math.random() * 3;
    this.blink = 0;
    this.mouth = { open: 0, wide: 0, round: 0 };
    this.armState = [{ ...REST }, { ...REST }];
    this.head = { x: 0, y: 0, z: 0 };
    this.saccade = { x: 0, y: 0, next: 0 };
    this.posture = { from: 0, to: 0, start: -1 };
  }

  // ---- الجلوس: وضعية مستمرة تتغير بأحداث sit/stand ----
  // ---- الرموز الكرتونية فوق الرأس ----
  clearEmotes() { this.emoteEvents = []; }
  emoteAt(t, kind, dur) { if (kind) (this.emoteEvents ||= []).push({ t, kind, dur }); }
  headRadius() { return this.rig.hs * this.rig.scale; }
  updateEmote(t) {
    let ev = null;
    for (const e of this.emoteEvents || []) if (t >= e.t && t < e.t + e.dur) ev = e;
    if (!ev) { if (this.emoteObj) this.emoteObj.group.visible = false; return; }
    if (!this.emoteObj || this.emoteObj.kind !== ev.kind) {
      this.emoteObj?.dispose();
      this.emoteObj = new Emote(ev.kind); this.root.add(this.emoteObj.group);
    }
    const ws = this.root.getWorldScale(MV).x || 1;
    const c = this.root.worldToLocal(this.headWorld(PV)), r = this.headRadius() / ws;
    this.emoteObj.update(t - ev.t, ev.dur, { x: c.x, y: c.y + r * 0.6, z: c.z, size: r * 2, fx: c.x, fy: c.y - r * 0.15, fz: c.z + r * 0.95 });
  }

  // ---- الأشياء المحمولة: سلسلة أحداث زمنية تُعاد بناؤها عند التقديم والتأخير ----
  clearProps() { this.propEvents = []; }
  holdAt(t, id) { (this.propEvents ||= []).push({ t, id: id && id !== 'none' ? id : null }); this.propEvents.sort((a, b) => a.t - b.t); }
  propAt(t) { let id = null; for (const e of this.propEvents || []) if (e.t <= t) id = e.id; return id; }
  handWorld(i, out) { return this.rig.arms[i].hand.getWorldPosition(out); }
  updateProp(t) {
    const id = this.propAt(t);
    if (id !== this.propId) {
      if (this.propObj) { this.root.remove(this.propObj); this.propObj = null; }
      this.propId = id;
      if (id) { this.propObj = makeProp(id); if (this.propObj) this.root.add(this.propObj); }
    }
    if (!this.propObj) return;
    this.root.updateMatrixWorld(true);
    this.handWorld(1, PV);
    this.propObj.position.copy(this.root.worldToLocal(PV));
    const ws = this.root.getWorldScale(MV).x || 1;
    this.propObj.scale.setScalar((this.propScale ?? 1) / ws);
  }
  sitAt(t, v) { this.posture = { from: this.sitValue(t), to: v, start: t }; }
  setSeated(v) { this.posture = { from: v, to: v, start: -1 }; }
  sitValue(t) { const p = this.posture; return lerp(p.from, p.to, ease((t - p.start) / 0.9)); }
  legJoints() { const l = this.rig.legs[0]; return [l.upper, l.lower, l.end]; }
  // أطوال الساق وارتفاع الورك بوحدات الجذر (تُحسب مرة واحدة من وضع الراحة)
  legGeom() {
    if (this._legGeom) return this._legGeom;
    this.root.updateMatrixWorld(true);
    const [a, b, c] = this.legJoints().map((o) => o.getWorldPosition(new THREE.Vector3()));
    const k = 1 / this.root.getWorldScale(new THREE.Vector3()).y;
    const rootY = this.root.getWorldPosition(new THREE.Vector3()).y;
    const T = a.distanceTo(b) * k, L = b.distanceTo(c) * k;
    return (this._legGeom = { T, L, hipH: (a.y - rootY) * k, drop: T * (1 - Math.cos(SIT_THIGH)) });
  }
  setSeat(style) {
    if (this.seat) { this.root.remove(this.seat); this.seat.traverse((o) => o.geometry?.dispose()); this.seat = null; }
    if (!style) return;
    const g = this.legGeom();
    const top = Math.max(0.12, g.hipH - g.drop - g.T * 0.16);
    this.seat = makeSeat(style, top, g.T);
    this.seat.position.z = g.T * 0.22;
    this.root.add(this.seat);
  }

  setEmotion(id) { this.emotion = EMO[id] ? id : 'neutral'; }
  playAction(id, start, dur = 2.5) { this.action = id && id !== 'none' ? { id, start, dur } : null; }
  speak(track, start, dur, amp) { this.speech = { track, start, dur, amp }; }
  stopSpeaking() { this.speech = null; }
  walkTo(to, start, dur, faceYaw, from) {
    this.walk = { from: (from || this.root.position).clone(), to: to.clone(), start, dur, faceYaw };
  }
  setYaw(y) { this.baseYaw = y; this.root.rotation.y = y; }
  headWorld(out = new THREE.Vector3()) { return this.rig.head.getWorldPosition(out).add(new THREE.Vector3(0, this.rig.hs * 1.0 * this.rig.scale, 0)); }

  visemeAt(t) {
    const sp = this.speech;
    if (!sp) return null;
    const lt = t - sp.start;
    if (lt < 0 || lt > sp.dur) return null;
    const tr = sp.track;
    if (!tr.length) return null;
    // بحث ثنائي عن الإطار الحالي ومزج خطي مع التالي
    let lo = 0, hi = tr.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tr[m].t <= lt) lo = m; else hi = m - 1; }
    const a = tr[lo], b = tr[Math.min(lo + 1, tr.length - 1)];
    const f = b.t > a.t ? ease((lt - a.t) / (b.t - a.t)) : 0;
    let open = lerp(a.open, b.open, f), wide = lerp(a.wide, b.wide, f), round = lerp(a.round, b.round, f);
    if (sp.amp) { const amp = sp.amp(); open = open * (0.35 + amp * 1.3); }
    return { open, wide, round };
  }

  update(t, dt) {
    const r = this.rig;
    const target = EMO[this.emotion];
    for (const k of EMO_KEYS) this.emo[k] = damp(this.emo[k] ?? 0, target[k] ?? 0, 5, dt);
    const e = this.emo;
    const s = this.seed;

    // ---- المشي ----
    let walking = 0, walkPhase = 0;
    if (this.walk) {
      const w = this.walk;
      const p = (t - w.start) / w.dur;
      if (p >= 0 && p <= 1) {
        const pos = new THREE.Vector3().lerpVectors(w.from, w.to, p);
        this.root.position.copy(pos);
        const dir = new THREE.Vector3().subVectors(w.to, w.from);
        if (dir.lengthSq() > 1e-4) this.root.rotation.y = damp(this.root.rotation.y, Math.atan2(dir.x, dir.z), 10, dt);
        walking = Math.min(1, Math.min(p, 1 - p) * 8);
        walkPhase = (t - w.start) * 7.5;
      } else if (p > 1) {
        this.root.position.copy(w.to);
        if (w.faceYaw !== undefined) this.baseYaw = w.faceYaw;
        this.walk = null;
      }
    }
    if (!walking) this.root.rotation.y = damp(this.root.rotation.y, this.baseYaw, 6, dt);

    // ---- الحركة الحالية ----
    let act = null, k = 0, lt = 0;
    if (this.action) {
      lt = t - this.action.start;
      if (lt >= 0 && lt <= this.action.dur) {
        act = this.action.id;
        k = ease(Math.min(lt / 0.35, (this.action.dur - lt) / 0.45, 1));
      } else if (lt > this.action.dur) this.action = null;
    }
    // مقطع حركة مسجّل (يستبدل الحركات المبرمجة بنعومة)
    let motion = null;
    if (act && isMotion(act)) {
      const clip = getMotion(motionId(act));
      if (clip) motion = { clip, t: clipTime(clip, lt), w: k };
      act = null;
    }
    const speaking = !!this.visemeAt(t);
    // أثناء الكلام بلا حركة محددة: إيماءات يد خفيفة
    const gestureId = act || (speaking && !motion ? 'talk' : null);
    const gk = act ? k : speaking ? 0.45 : 0;

    // ---- الجذع والتنفّس ----
    const P = { act, k, lt, walking, walkPhase, emotion: this.emotion, e, motion };
    P.breath = Math.sin(t * 1.6 * e.energy + s) * 0.5 + 0.5;
    P.sway = Math.sin(t * 0.5 + s) * 0.015;
    let lean = e.lean;
    if (act === 'bow') lean += 0.55 * k;
    if (act === 'facepalm') lean += 0.15 * k;
    this.spineX = damp(this.spineX || 0, lean * 0.6, 6, dt);
    P.lean = lean; P.spineX = this.spineX; P.chestX = lean * 0.4 + P.breath * 0.02;
    let bodyY = 0;
    if (act === 'jump') { const p = Math.min(1, lt / this.action.dur); bodyY = Math.max(0, Math.sin(p * Math.PI * 2)) * 0.35; }
    if (e.energy > 1.5 && this.emotion === 'laugh') bodyY += Math.abs(Math.sin(t * 12)) * 0.01;
    if (walking) bodyY += Math.abs(Math.sin(walkPhase)) * 0.03 * walking;
    const S = walking ? 0 : this.sitValue(t);
    P.sit = S;
    if (S > 0) bodyY -= this.legGeom().drop * S;
    P.bodyY = bodyY;
    P.turn = act === 'turn' ? Math.PI * k : 0;

    // ---- الساقان ----
    P.legs = [0, 1].map((i) => {
      const side = i === 0 ? 1 : -1;
      const sw = Math.sin(walkPhase + (i ? Math.PI : 0));
      const L = { ux: sw * 0.55 * walking - lean * 0.25, lx: Math.max(0, -Math.cos(walkPhase + (i ? Math.PI : 0))) * 0.9 * walking + lean * 0.2, uz: side * 0.02 };
      if (act === 'jump' && !S) { const kk = bodyY > 0.02 ? 0.5 : 0; L.ux -= kk; L.lx += kk * 1.6; }
      if (S > 0) { L.ux = lerp(L.ux, -SIT_THIGH, S); L.lx = lerp(L.lx, SIT_THIGH, S); L.uz = lerp(L.uz, side * 0.12, S); }
      return L;
    });

    // ---- الذراعان ----
    P.arms = [0, 1].map((i) => {
      const isMain = i === 0;
      const g = gestureId ? armPose(gestureId, isMain, t + (gestureId === 'talk' ? s : 0), gk) : REST;
      const kk = gestureId ? gk : 0;
      const tgt = {
        ux: lerp(REST.ux, g.ux, kk), uz: lerp(REST.uz, g.uz, kk), uy: lerp(0, g.uy, kk), lx: lerp(REST.lx, g.lx, kk), lz: lerp(0, g.lz, kk),
      };
      if (walking) { tgt.ux += Math.sin(walkPhase + (i ? 0 : Math.PI)) * 0.45 * walking; tgt.lx -= 0.3 * walking; }
      // جالساً بلا حركة: اليدان على الفخذين
      if (S > 0) { const f = S * (1 - kk); tgt.ux -= 0.45 * f; tgt.lx -= 0.55 * f; tgt.uz -= 0.04 * f; }
      tgt.uz += P.breath * 0.02;
      // يحمل شيئاً: اليد غير الرئيسية تمسكه أمام الجسم ما لم تكن الحركة باليدين
      if (!isMain && this.propAt(this.filmTime ?? t) && !(gestureId && TWO_HANDED.has(gestureId)) && !(act === 'show' || act === 'give' || act === 'drink')) {
        const f = 1 - (walking ? 0.3 : 0);
        for (const key in HOLD) tgt[key] = lerp(tgt[key], HOLD[key], f);
      }
      const st = this.armState[i];
      const spd = gestureId === 'talk' || gestureId === 'clap' || gestureId === 'wave' ? 18 : 9;
      for (const key in tgt) st[key] = damp(st[key], tgt[key], spd, dt);
      return { ...st, side: i === 0 ? -1 : 1, shrug: (act === 'shrug' ? k : 0) + (this.emotion === 'scared' ? 0.5 : 0) };
    });

    // ---- الرأس والنظر ----
    let hx = e.headX, hy = 0, hz = e.headZ;
    if (this.lookTarget && r.neck) {
      const local = r.neck.parent.worldToLocal(this.lookTarget.clone()).sub(r.neck.position);
      hy = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -1.0, 1.0);
      hx += THREE.MathUtils.clamp(-Math.atan2(local.y - 0.15, Math.hypot(local.x, local.z)) * 0.6, -0.4, 0.4);
    }
    hy += Math.sin(t * 0.37 + s) * 0.04;
    hx += Math.sin(t * 0.51 + s * 2) * 0.025;
    const vis = this.visemeAt(t);
    if (vis) { hx += Math.sin(t * 5.3) * 0.03 * vis.open; hz += Math.sin(t * 2.1 + s) * 0.04; }
    if (act === 'nod') hx += Math.sin(lt * 11) * 0.22 * k;
    if (act === 'shake') hy += Math.sin(lt * 10) * 0.35 * k;
    if (act === 'think') { hz += 0.12 * k; hx -= 0.1 * k; }
    if (act === 'facepalm') hx += 0.35 * k;
    if (act === 'shrug') hz += 0.15 * k;
    if (this.emotion === 'laugh') hx -= Math.abs(Math.sin(t * 6)) * 0.08;
    this.head.x = damp(this.head.x, hx, 8, dt);
    this.head.y = damp(this.head.y, hy, 7, dt);
    this.head.z = damp(this.head.z, hz, 6, dt);
    P.head = this.head;

    // العينان: حركات سريعة صغيرة (saccades)
    if (t > this.saccade.next) {
      this.saccade.x = (Math.random() - 0.5) * 0.18; this.saccade.y = (Math.random() - 0.5) * 0.1;
      this.saccade.next = t + 0.6 + Math.random() * 2.2;
    }
    this.eyeY = damp(this.eyeY || 0, THREE.MathUtils.clamp((hy - this.head.y) * 1.5 + this.saccade.x, -0.45, 0.45), 25, dt);
    this.eyeX = damp(this.eyeX || 0, THREE.MathUtils.clamp(this.saccade.y + (this.emotion === 'sad' || this.emotion === 'shy' ? 0.2 : 0), -0.3, 0.35), 25, dt);
    P.eyeX = this.eyeX; P.eyeY = this.eyeY; P.lookTarget = this.lookTarget;

    // الرمش
    if (t > this.nextBlink) { this.blinkStart = t; this.nextBlink = t + 1.8 + Math.random() * 3.5; }
    const bt = this.blinkStart !== undefined ? (t - this.blinkStart) / 0.16 : 2;
    this.blink = bt < 1 ? Math.sin(bt * Math.PI) : 0;
    let open = THREE.MathUtils.clamp(e.lid * (1 - this.blink), 0, 1.3);
    if (this.emotion === 'laugh') open = Math.min(open, 0.35 + 0.1 * Math.sin(t * 6));
    P.lidOpen = open; P.blink = this.blink; P.vis = vis;

    // ---- الفم ----
    let mo = { open: e.jaw, wide: e.smile * 0.4, round: 0 };
    if (this.emotion === 'laugh') mo.open = 0.35 + Math.abs(Math.sin(t * 8)) * 0.3;
    if (vis) mo = { open: Math.max(vis.open, e.jaw * 0.5), wide: vis.wide + e.smile * 0.2, round: vis.round };
    this.mouth.open = damp(this.mouth.open, mo.open, 22, dt);
    this.mouth.wide = damp(this.mouth.wide, mo.wide, 18, dt);
    this.mouth.round = damp(this.mouth.round, mo.round, 18, dt);
    P.mouth = this.mouth;
    this.applyPose(P, t, dt);
    // الأشياء والرموز تتبع زمن الفيلم لا زمن التنفّس أثناء الإيقاف
    const ft = this.filmTime ?? t;
    this.updateProp(ft);
    this.updateEmote(ft);
  }

  // ---- تطبيق مقطع الحركة على الهيكل المبني بالكود ----
  motionBones() {
    if (this._mb) return this._mb;
    const r = this.rig;
    const down = (side) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(side, 0, 0), new THREE.Vector3(0, -1, 0));
    const arm = (a) => ({ up: a.upper, low: a.lower, down: down(a.side), downInv: down(a.side).invert() });
    const R = r.arms.find((a) => a.side < 0), L = r.arms.find((a) => a.side > 0);
    const legR = r.legs[0], legL = r.legs[1];
    return (this._mb = {
      hips: r.hips, spine: r.spine, chest: r.chest, neck: r.neck, head: r.head, hipsRestY: r.hips.position.y,
      leftUpperLeg: legL.upper, leftLowerLeg: legL.lower, rightUpperLeg: legR.upper, rightLowerLeg: legR.lower,
      armL: arm(L), armR: arm(R),
    });
  }
  applyMotion(P) {
    const m = P.motion; if (!m || m.w <= 0) return;
    const B = this.motionBones(), c = m.clip, w = m.w;
    const s = (name, node) => { const tr = c.bones[name]; if (tr && node) node.quaternion.slerp(sampleQuat(tr, m.t, MQ), w); };
    s('hips', B.hips); s('spine', B.spine); s('neck', B.neck); s('head', B.head);
    if (B.chest) {
      const a = c.bones.chest, b = c.bones.upperChest;
      if (a || b) {
        MQ2.identity(); if (a) MQ2.multiply(sampleQuat(a, m.t, MQ)); if (b) MQ2.multiply(sampleQuat(b, m.t, MQ));
        B.chest.quaternion.slerp(MQ2, w);
      }
    }
    for (const n of ['leftUpperLeg', 'leftLowerLeg', 'rightUpperLeg', 'rightLowerLeg']) s(n, B[n]);
    for (const [side, A] of [['left', B.armL], ['right', B.armR]]) {
      const up = c.bones[side + 'UpperArm'], low = c.bones[side + 'LowerArm'];
      if (up) A.up.quaternion.slerp(sampleQuat(up, m.t, MQ).multiply(A.downInv), w);
      if (low) A.low.quaternion.slerp(MQ2.copy(A.down).multiply(sampleQuat(low, m.t, MQ)).multiply(A.downInv), w);
    }
    if (c.hips) {
      const p = sampleVec(c.hips, m.t, MV), y0 = B.hipsRestY;
      B.hips.position.y += (y0 * p.y - y0) * w;
    }
  }

  // تطبيق الوضعية على هيكل الشخصية المبنية بالكود
  applyPose(P) {
    const r = this.rig, e = P.e;
    r.hips.position.x = P.sway * 0.5;
    r.spine.rotation.z = P.sway;
    r.spine.rotation.x = P.spineX;
    r.chest.rotation.x = P.chestX;
    r.chest.scale.setScalar(1 + P.breath * 0.012);
    r.body.position.y = P.bodyY;
    r.body.rotation.y = P.turn;
    r.legs.forEach((l, i) => { l.upper.rotation.x = P.legs[i].ux; l.lower.rotation.x = P.legs[i].lx; l.upper.rotation.z = P.legs[i].uz; });
    r.arms.forEach((a, i) => {
      const st = P.arms[i], side = a.side;
      a.upper.rotation.set(st.ux, st.uy * side, st.uz * side);
      a.lower.rotation.set(st.lx, 0, st.lz * side);
      a.upper.parent.position.y = 0.17 + st.shrug * 0.05;
    });
    r.neck.rotation.set(P.head.x * 0.4, P.head.y * 0.35, P.head.z * 0.4);
    r.head.rotation.set(P.head.x * 0.6, P.head.y * 0.65, P.head.z * 0.6);
    r.eyes.forEach((p) => { p.rotation.y = P.eyeY; p.rotation.x = P.eyeX; });
    const open = P.lidOpen;
    r.lids.forEach((lid) => { lid.rotation.x = lerp(0.62, -1.25, Math.min(open, 1)) - Math.max(0, open - 1) * 0.6; });
    r.brows.forEach((b, i) => {
      const side = i === 0 ? -1 : 1;
      const asym = (e.browAsym || 0) * (i === 0 ? 1 : -0.4);
      b.rotation.z = -side * e.brow * 0.45;
      b.position.y = r.hs * 1.08 + r.eyeR * 1.35 + (e.browUp + asym * 0.5) * r.eyeR * 0.6 + (P.vis ? P.vis.open * r.eyeR * 0.15 : 0);
    });
    this.applyMouth(e.smile);
    this.applyMotion(P);
  }

  applyMouth(smile) {
    const { group, mouthIn, teeth, upperLip, lowerLip, corners } = this.rig.mouth;
    const hs = this.rig.hs;
    const o = THREE.MathUtils.clamp(this.mouth.open, 0, 1.2), w = this.mouth.wide, rd = this.mouth.round;
    const width = 1 + w * 0.25 - rd * 0.4;
    mouthIn.scale.set(width * (0.85 + o * 0.1), 0.1 + o * 0.95, 0.4);
    mouthIn.position.y = -o * hs * 0.06;
    teeth.visible = o > 0.08;
    teeth.scale.set(width * 0.9, 0.22, 0.35);
    upperLip.position.y = hs * 0.025 + o * hs * 0.025;
    lowerLip.position.y = -hs * 0.03 - o * hs * 0.13;
    upperLip.scale.set(1, width, 1 + rd * 0.6);
    lowerLip.scale.set(1, width * 0.95, 1 + rd * 0.6);
    const cy = smile * hs * 0.045;
    corners.forEach((c, i) => {
      const side = i === 0 ? -1 : 1;
      c.position.set(side * hs * 0.17 * width, cy - o * hs * 0.05, hs * 0.02);
    });
    // تقوّس الشفاه مع الابتسامة/العبوس
    lowerLip.rotation.x = 0; upperLip.rotation.x = 0;
    group.scale.set(1, 1, 1);
    group.rotation.z = 0;
    upperLip.position.z = lowerLip.position.z = hs * 0.04 + rd * hs * 0.03;
    upperLip.position.y += smile * hs * 0.008;
    lowerLip.position.y += smile * hs * 0.02;
  }
}
