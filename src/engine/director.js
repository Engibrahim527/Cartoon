// المخرج: يضع الممثلين في المشهد، يبني الخط الزمني للحوار، يختار اللقطات ويحرك الكاميرا.
import * as THREE from 'three';
import { isMotion, motionId, getMotion } from '../anim/motion.js';
import { autoEmote } from './emotes.js';
import { createActor, createActorFallback } from './actors.js';
import { envAt } from '../audio/voice.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const INTRO = 2.2; // لقطة تأسيسية في بداية المشهد

export const CRASH_T = 0.35;
export class Director {
  constructor(stage) {
    this.stage = stage;
    this.performers = new Map();
    this.timeline = [];
    this.time = 0;
    this.playing = false;
    this.duration = 0;
    this.onLine = null;
    this.camState = { pos: V3(0, 1.5, 6), target: V3(0, 1.1, 0), fov: 35, focus: 5 };
    this.freeCam = null;
  }

  // ---------- تجهيز المشهد ----------
  async loadScene(scene, characters) {
    const token = (this._loadToken = (this._loadToken || 0) + 1);
    const cast = scene.cast.filter((id) => characters.find((c) => c.id === id));
    const built = await Promise.all(cast.map(async (id) => {
      const def = characters.find((c) => c.id === id);
      try { return await createActor(def); }
      catch (err) { console.error(err); this.onLoadError?.(def, err); return createActorFallback(def); }
    }));
    if (token !== this._loadToken) { built.forEach((p) => p.dispose?.()); return false; }
    this.scene = scene;
    this.stage.loadSet(scene.set);
    this.stage.look = scene.look || 'none';
    this.stage.setLighting(scene.lighting || 'default');
    this.stage.weather.set(scene.weather || 'none');
    for (const p of this.performers.values()) { this.stage.actors.remove(p.root); p.dispose?.(); }
    this.performers.clear();
    cast.forEach((id, i) => { this.stage.actors.add(built[i].root); this.performers.set(id, built[i]); });
    this.applyBlocking();
    this.placeSeats();
    this.resetPose();
    return true;
  }

  // مواقع الوقوف: قوس تلقائي، أو مواقع حدّدها المستخدم في «مواقع الشخصيات»
  static defaultSpot(i, n) {
    const spacing = n > 4 ? 0.95 : 1.15;
    const x = (i - (n - 1) / 2) * spacing;
    return { x, z: -Math.abs(x) * 0.35 + 0.3 };
  }
  applyBlocking() {
    const b = this.scene?.blocking || {};
    const ids = [...this.performers.keys()], n = ids.length;
    const spots = ids.map((id, i) => (b[id] ? { x: b[id].x, z: b[id].z } : Director.defaultSpot(i, n)));
    const custom = ids.some((id) => b[id]);
    const cx = spots.reduce((a, p) => a + p.x, 0) / (n || 1), cz = spots.reduce((a, p) => a + p.z, 0) / (n || 1);
    ids.forEach((id, i) => {
      const p = this.performers.get(id), { x, z } = spots[i];
      p.root.position.set(x, 0, z);
      p.home = p.root.position.clone();
      // يقفون متجهين نحو نقطة أمام المجموعة؛ أو حيث حدّد المستخدم
      p.homeYaw = b[id]?.yaw != null ? b[id].yaw : custom ? Math.atan2((cx - x) * 0.9, 2.2 + (cz - z)) : Math.atan2(-x * 0.9, 2.2);
      p.setYaw(p.homeYaw);
    });
  }

  resetPose() {
    for (const [pid, p] of this.performers) {
      p.root.position.copy(p.home); p.setYaw(p.homeYaw); p.root.visible = true;
      p.walk = null; p.action = null; p.speech = null; p.setEmotion('neutral'); p.lookTarget = null;
      p.setSeated(this.scene?.seated ? 1 : 0);
      p.planPos = p.home.clone();
      p.clearEmotes(); p.clearProps(); p.holdAt(-1, this.scene?.props?.[pid] || null);
    }
  }

  // media: مصفوفة لكل سطر {duration, track, buffer?, env?, mode}
  buildTimeline(media) {
    let t = INTRO;
    this.timeline = this.scene.lines.map((line, i) => {
      const m = media[i];
      const walkLead = line.action === 'walk_in' ? 1.8 : 0;
      const start = t + walkLead;
      const entry = { line, index: i, start, end: start + m.duration, media: m, walkStart: t };
      t = entry.end + (line.pause ?? 0.35);
      return entry;
    });
    this.duration = t + 1.0;
    this.placeSeats();
    this.planShots();
    return this.timeline;
  }

  // مقاعد لمن يجلس في هذا المشهد، بطراز يناسب الديكور
  placeSeats() {
    const set = this.scene.set;
    const style = ['forest', 'garden', 'beach', 'snow', 'underwater'].includes(set) ? 'log' : ['majlis', 'desert', 'palace', 'livingroom', 'library'].includes(set) ? 'cushion' : 'stool';
    for (const [id, p] of this.performers) {
      const need = this.scene.seated || this.scene.lines.some((l) => l.char === id && l.action === 'sit');
      const key = need ? style : '';
      if (p._seatKey !== key) { p._seatKey = key; p.setSeat(key || null); }
    }
  }

  // اختيار تلقائي للقطات بأسلوب سينمائي: تأسيسية ← متوسطة ← لقطات عكسية من فوق الكتف ← قريبة للانفعالات القوية
  planShots() {
    let prevSpeaker = null, reacts = 0;
    this.timeline.forEach((e, i) => {
      const L = e.line;
      const listener = this.pickListener(L.char, prevSpeaker);
      e.listener = listener;
      let shot = L.shot;
      if (shot === 'custom' && !L.cam?.from) shot = 'auto';
      if (shot === 'auto' && L.char === 'narrator') shot = i === 0 ? 'wide' : 'wide';
      if (shot === 'auto') {
        const strong = ['angry', 'surprised', 'scared', 'sad'].includes(L.emotion);
        const len = e.end - e.start;
        if (i === 0) shot = 'medium';
        else if (L.action === 'walk_in' || L.action === 'walk_out' || L.action === 'approach' || L.action === 'step_back' || L.action === 'jump' || L.action === 'cheer' || L.action === 'bow') shot = 'wide';
        else if (L.emotion === 'surprised' && i % 2 === 0) shot = 'crash';
        else if (strong && len > 3.5) shot = 'dolly';
        else if (strong) shot = 'close';
        else if (i % 5 === 4) shot = this.performers.size > 2 ? 'wide' : 'two';
        else if (prevSpeaker && prevSpeaker !== L.char && listener) shot = i % 2 ? 'ots' : 'close';
        else shot = len > 5 ? 'orbit' : 'medium';
      }
      if (shot === 'reaction' && (!listener || L.char === 'narrator')) shot = 'medium';
      e.shotType = shot;
      // لقطة ردّ فعل: في الأسطر الطويلة يقطع المونتاج لوجه المستمع لحظات ثم يعود للمتكلم
      e.reaction = null;
      const len = e.end - e.start;
      if (L.shot === 'auto' && listener && L.char !== 'narrator' && len > 4.2 && !['wide', 'crash', 'two'].includes(shot) && (reacts++ % 2 === 0)) {
        e.reaction = [0.5, Math.min(0.82, 0.5 + 1.7 / len)];
      }
      prevSpeaker = L.char;
    });
  }

  pickListener(speaker, prev) {
    if (prev && prev !== speaker && this.performers.has(prev)) return prev;
    const sp = this.performers.get(speaker);
    if (!sp) return null;
    let best = null, bd = 1e9;
    for (const [id, p] of this.performers) if (id !== speaker) { const d = p.home.distanceTo(sp.home); if (d < bd) { bd = d; best = id; } }
    return best;
  }

  // ---------- التشغيل ----------
  seek(t) {
    this.idle = 0;
    this.time = Math.max(0, Math.min(t, this.duration));
    // إعادة بناء الحالة: أوضاع البداية + تطبيق الأحداث حتى الوقت المطلوب
    this.resetPose();
    this.applied = new Set();
    this.applyEvents(this.time, true);
  }

  applyEvents(t, silent) {
    for (const e of this.timeline) {
      if (this.applied.has(e) || t < e.walkStart) continue;
      this.applied.add(e);
      const p = this.performers.get(e.line.char);
      if (!p) { if (!silent && this.onLineStart) this.onLineStart(e, t - e.start); continue; } // الراوي
      p.setEmotion(e.line.emotion);
      const act = e.line.action;
      if (e.line.prop) p.holdAt(e.walkStart, e.line.prop);
      // المستمع يومئ أثناء لقطة ردّ الفعل
      const lp = e.listener && this.performers.get(e.listener);
      if (lp && (e.reaction || e.shotType === 'reaction')) {
        const k0 = e.reaction ? e.reaction[0] : 0.25;
        lp.playAction(e.line.emotion === 'angry' ? 'shake' : 'nod', e.start + (e.end - e.start) * k0 + 0.25, 1.4);
      }
      if (this.emotesOn !== false) {
        const em = !e.line.emote || e.line.emote === 'auto' ? autoEmote(e.line.emotion, act) : e.line.emote === 'none' ? null : e.line.emote;
        if (em) p.emoteAt(e.start + 0.1, em, ['tears', 'blush', 'sweat', 'sleep', 'music'].includes(em) ? Math.max(2, e.end - e.start) : Math.min(2.4, Math.max(1.4, e.end - e.start)));
      }
      if (act === 'give') {
        // التسليم في منتصف مدّ اليد: يختفي من يد المتكلم ويظهر في يد المستمع
        let toId = e.listener !== e.line.char ? e.listener : null;
        if (!toId) { let bd = 1e9; for (const [oid, o] of this.performers) if (o !== p) { const dd = o.home.distanceTo(p.home); if (dd < bd) { bd = dd; toId = oid; } } }
        const to = toId && this.performers.get(toId), id = p.propAt(e.start + 0.5);
        if (to && id) { p.holdAt(e.start + 1.0, null); to.holdAt(e.start + 1.0, id); to.playAction('show', e.start + 0.9, 1.6); }
      }
      if (act === 'approach' || act === 'step_back' || act === 'come_forward') {
        // تنقّل على المسرح نحو المحاور أو بعيداً عنه أو نحو الكاميرا
        let toId = e.listener !== e.line.char ? e.listener : null;
        const other = toId && this.performers.get(toId);
        const from = p.planPos.clone();
        let target;
        if (act === 'come_forward') target = from.clone().add(V3(-from.x * 0.25, 0, 0.9));
        else if (other) {
          const op = other.planPos || other.home, d = V3(from.x - op.x, 0, from.z - op.z);
          const len = Math.max(0.01, d.length()); d.multiplyScalar(1 / len);
          target = act === 'approach' ? op.clone().addScaledVector(d, Math.min(len, 0.85)) : from.clone().addScaledVector(d, 0.9);
        } else target = from.clone().add(V3(0, 0, act === 'approach' ? 0.6 : -0.6));
        target.x = THREE.MathUtils.clamp(target.x, -3.2, 3.2); target.z = THREE.MathUtils.clamp(target.z, -1.5, 2.2);
        const look = other ? (other.planPos || other.home) : V3(target.x * 0.3, 0, 4);
        const yaw = Math.atan2(look.x - target.x, look.z - target.z) * (act === 'come_forward' ? 0.3 : 0.75);
        const dur = THREE.MathUtils.clamp(from.distanceTo(target) / 0.9, 0.8, 2.2);
        if (p.sitValue(e.start) > 0) p.sitAt(e.start - 0.8, 0);
        p.walkTo(target, e.start, dur, yaw, from);
        p.planPos = target;
      } else if (act === 'walk_in') {
        const side = p.home.x >= 0 ? 1 : -1;
        p.root.position.set(p.home.x + side * 4.5, 0, p.home.z + 0.6);
        p.walkTo(p.home, e.walkStart, 1.8, p.homeYaw);
      } else if (act === 'sit' || act === 'stand') {
        p.sitAt(e.start, act === 'sit' ? 1 : 0);
      } else if (act === 'walk_out') {
        const side = p.home.x >= 0 ? 1 : -1;
        const end = Math.max(e.start + 0.8, e.end - 0.2);
        if (p.sitValue(end) > 0) p.sitAt(end - 1, 0);
        p.walkTo(V3(p.home.x + side * 6, 0, p.home.z + 0.4), end, 2.4, undefined, p.planPos);
        p.planPos = V3(p.home.x + side * 6, 0, p.home.z + 0.4);
      } else if (act !== 'none') {
        let dur = Math.max(1.6, Math.min(e.end - e.start + 0.3, act === 'nod' || act === 'shake' || act === 'jump' ? 1.6 : 6));
        if (isMotion(act)) { const c = getMotion(motionId(act)); if (c) dur = c.loop ? Math.max(1.5, e.end - e.start + 0.3) : Math.max(1, c.dur); }
        p.playAction(act, e.start, dur);
      }
      const env = e.media.env;
      const start = e.start;
      p.speak(e.media.track, e.start, e.end - e.start, env ? () => envAt(env, this.time - start) : null);
      if (!silent && this.onLineStart) this.onLineStart(e, t - e.start);
    }
  }

  current() { return this.timeline.find((e) => this.time >= e.walkStart && this.time < e.end + (e.line.pause ?? 0.35)) || null; }

  update(dt, realDt = dt) {
    if (!this.playing) this.idle = (this.idle || 0) + realDt;
    if (this.playing) {
      this.time += dt;
      if (this.time >= this.duration) { this.time = this.duration; this.playing = false; this.onEnd && this.onEnd(); }
      this.applyEvents(this.time, false);
    }
    const t = this.time;
    const cur = this.current();
    // النظرات: الجميع ينظر للمتكلم، والمتكلم ينظر لمستمعه
    const speakerId = cur ? cur.line.char : null;
    const camPos = this.stage.camera.position;
    for (const [id, p] of this.performers) {
      let target = null;
      if (speakerId && id !== speakerId) target = this.performers.get(speakerId)?.headWorld();
      else if (speakerId && cur.listener) target = this.performers.get(cur.listener)?.headWorld();
      // أحياناً ينظر المتكلم للكاميرا في اللقطات القريبة جداً
      if (id === speakerId && cur && cur.shotType === 'extreme') target = camPos.clone();
      p.lookTarget = target || V3(p.root.position.x * 0.3, 1.3, 4);
      p.filmTime = t;
      p.update(t + (this.idle || 0), Math.min(realDt, 0.05) || 1 / 60);
      if (this.onLine && cur !== this.lastCur) { this.lastCur = cur; this.onLine(cur); }
    }
    this.updateCamera(t, cur);
  }

  // ---------- الكاميرا ----------
  shotPose(type, e, k) {
    if (type === 'custom') {
      // زاوية مخصّصة حفظها المستخدم من الكاميرا الحرة، مع حركة ناعمة من البداية إلى النهاية إن وُجدت
      const c = e.line.cam, a = c.from, b = c.to || c.from, q = smooth(k);
      const P = (v) => V3(v[0], v[1], v[2]);
      return { pos: P(a.pos).lerp(P(b.pos), q), target: P(a.target).lerp(P(b.target), q), fov: a.fov + (b.fov - a.fov) * q };
    }
    const sp = this.performers.get(e.line.char);
    if (!sp) return this.widePose();
    const head = sp.headWorld();
    const eye = head.clone().add(V3(0, -0.02, 0));
    const ls = e.listener ? this.performers.get(e.listener) : null;
    const lHead = ls ? ls.headWorld() : head.clone().add(V3(1, 0, 0));
    // اتجاه الكاميرا: أمام المتكلم مع ميل نحو جهة الجمهور (+z) — قاعدة 180 درجة
    const yaw = sp.root.rotation.y + sp.head.y * 0.6;
    const face = V3(Math.sin(yaw), 0, Math.cos(yaw));
    const toAudience = face.clone().multiplyScalar(0.7).add(V3(0, 0, 0.8)).normalize();
    const scale = sp.rig.scale;
    const out = (dist, h, tgtY = 0, fov = 32, dir = toAudience) => ({ pos: eye.clone().add(dir.clone().multiplyScalar(dist)).add(V3(0, h, 0)), target: eye.clone().add(V3(0, tgtY, 0)), fov });
    switch (type) {
      case 'extreme': return out(0.55 * scale + 0.1, 0.0, 0, 28);
      case 'crash': {
        // تقريب صادم كرتوني: لقطة متوسطة ثم اندفاع سريع نحو الوجه
        const lt = k * Math.max(0.5, e.end - e.start);
        const q = smooth(Math.min(1, Math.max(0, (lt - CRASH_T + 0.16) / 0.16)));
        const d = THREE.MathUtils.lerp(2.1 * scale + 0.3, 0.9 * scale + 0.18, q);
        return out(d, THREE.MathUtils.lerp(0.06, 0.0, q), THREE.MathUtils.lerp(-0.28 * scale, 0, q), THREE.MathUtils.lerp(34, 29, q));
      }
      case 'close': return out(0.95 * scale + 0.15, 0.03, -0.05, 30);
      case 'medium': return out(1.9 * scale + 0.3, 0.05, -0.25 * scale, 33);
      case 'low': { const p = out(1.7 * scale + 0.3, -0.75 * scale, -0.05, 34); return p; }
      case 'high': return out(2.0 * scale + 0.3, 1.1, -0.3, 34);
      case 'dolly': return out(THREE.MathUtils.lerp(2.3, 0.85, smooth(k)) * scale + 0.15, 0.04, THREE.MathUtils.lerp(-0.3, -0.04, smooth(k)), THREE.MathUtils.lerp(34, 29, k));
      case 'orbit': {
        const a = (k - 0.5) * 0.9;
        const d = toAudience.clone().applyAxisAngle(V3(0, 1, 0), a);
        return out(1.5 * scale + 0.25, 0.08, -0.12, 31, d);
      }
      case 'ots': {
        // من خلف كتف المستمع نحو المتكلم
        const dir = head.clone().sub(lHead).setY(0).normalize();
        const side = V3(-dir.z, 0, dir.x);
        if (side.z < 0) side.negate();
        const pos = lHead.clone().add(dir.clone().multiplyScalar(-0.55)).add(side.multiplyScalar(0.32)).add(V3(0, 0.08, 0));
        return { pos, target: eye.clone().add(V3(0, -0.04, 0)), fov: 30 };
      }
      case 'two': {
        const mid = head.clone().add(lHead).multiplyScalar(0.5);
        const sep = head.distanceTo(lHead);
        return { pos: mid.clone().add(V3(0, 0.05, 1.6 + sep * 1.1)), target: mid.clone().add(V3(0, -0.2, 0)), fov: 34 };
      }
      case 'wide': default: return this.widePose();
    }
  }

  widePose() {
    let minX = -1, maxX = 1, maxH = 1.7;
    for (const p of this.performers.values()) { minX = Math.min(minX, p.root.position.x); maxX = Math.max(maxX, p.root.position.x); maxH = Math.max(maxH, p.rig.headHeight); }
    const cx = (minX + maxX) / 2, w = maxX - minX + 1.6;
    const dist = Math.max(3.6, w * 1.55);
    return { pos: V3(cx, maxH * 0.75 + 0.25, dist), target: V3(cx, maxH * 0.55, 0), fov: 35 };
  }

  // وجه المستمع وهو يتلقّى الكلام: قريبة أو من فوق كتف المتكلم
  reactionPose(e, k) {
    const fake = { line: { char: e.listener }, listener: e.line.char, start: e.start, end: e.end };
    return this.shotPose(e.index % 3 === 2 ? 'ots' : 'close', fake, k);
  }

  updateCamera(t, cur) {
    const cam = this.stage.camera;
    if (this.manualCamera) { const sp = cur && this.performers.get(cur.line.char); this.camState.focus = sp ? sp.headWorld().distanceTo(cam.position) : 4; this.camShot = null; return; }
    let pose, focusTarget, shotKey = cur;
    if (this.freeCam) {
      pose = this.freeCam;
    } else if (!cur || t < INTRO) {
      // لقطة تأسيسية: اقتراب بطيء من بعيد
      const w = this.widePose();
      const k = smooth(Math.min(1, t / (INTRO + 1)));
      pose = { pos: w.pos.clone().add(V3(1.2 * (1 - k), 0.8 * (1 - k), 2.5 * (1 - k))), target: w.target, fov: w.fov };
    } else {
      const k = Math.min(1, (t - cur.start) / Math.max(0.5, cur.end - cur.start));
      const r = cur.reaction;
      if (cur.listener && (cur.shotType === 'reaction' || (r && k >= r[0] && k < r[1]))) {
        pose = this.reactionPose(cur, k);
        focusTarget = this.performers.get(cur.listener)?.headWorld();
        shotKey = cur._rk || (cur._rk = {});
      } else {
        pose = this.shotPose(cur.shotType, cur, k);
        focusTarget = this.performers.get(cur.line.char)?.headWorld();
      }
    }
    // قطع حاد عند تغيّر اللقطة (أسلوب المونتاج السينمائي) مع حركة ناعمة داخل اللقطة
    const cut = shotKey !== this.camShot;
    this.camShot = shotKey;
    const s = this.camState;
    if (cut || this.forceCut || cur?.shotType === 'custom' || cur?.shotType === 'crash') { s.pos.copy(pose.pos); s.target.copy(pose.target); s.fov = pose.fov; this.forceCut = false; }
    else {
      const a = 0.08;
      s.pos.lerp(pose.pos, a); s.target.lerp(pose.target, a); s.fov += (pose.fov - s.fov) * a;
    }
    // اهتزاز يدوي خفيف + ارتجاف عند الصدمة الكرتونية
    let hx = Math.sin(t * 0.9) * 0.006 + Math.sin(t * 2.3) * 0.003, hy = Math.sin(t * 1.1 + 1) * 0.005;
    if (cur && cur.shotType === 'crash' && !this.freeCam) {
      const lt = t - cur.start - CRASH_T;
      if (lt > 0 && lt < 0.6) { const a = 0.035 * (1 - lt / 0.6) ** 2; hx += Math.sin(lt * 71) * a; hy += Math.sin(lt * 53 + 1.3) * a; }
    }
    cam.position.copy(s.pos).add(V3(hx, hy, 0));
    let fov = s.fov;
    if (cam.aspect < 1.3) {
      // إطار عمودي أو مربع: نحافظ على جزء كافٍ من العرض الأفقي للقطة المصممة لـ 16:9
      const keep = cam.aspect < 1 ? 0.58 : 0.85;
      const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * (16 / 9)) * keep;
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hf / 2) / cam.aspect));
    }
    cam.fov = fov; cam.updateProjectionMatrix();
    cam.lookAt(s.target.clone().add(V3(hx * 0.5, hy * 0.5, 0)));
    s.focus = (focusTarget || s.target).distanceTo(cam.position);
  }

  play() { this.playing = true; }
  pause() { this.playing = false; }
}
