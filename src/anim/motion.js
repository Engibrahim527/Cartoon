// الحركات المسجّلة: مكتبة مقاطع حركة بشرية موحّدة (VRMA، Mixamo FBX، GLB) تُطبَّق على أي شخصية.
// كل مقطع مخزّن بصيغة "العظام المعيارية": دوران محلي لكل عظم نسبةً لوضع T بمحاور العالم (مثل VRM 1.0)،
// وموضع الورك مقسوماً على ارتفاعه، فيصلح لكل الأحجام.
import * as THREE from 'three';
import { idbGet, idbSet, loadJSON, saveJSON } from '../data/storage.js';

export const MOTION_PREFIX = 'm:';
export const isMotion = (action) => typeof action === 'string' && action.startsWith(MOTION_PREFIX);
export const motionId = (action) => action.slice(MOTION_PREFIX.length);

const LIST_KEY = 'hakaya.motions';
export const listMotions = () => loadJSON(LIST_KEY, []);
const cache = new Map();

export async function saveMotion(clip) {
  await idbSet('motion:' + clip.id, clip);
  cache.set(clip.id, prep(clip));
  const list = listMotions().filter((m) => m.id !== clip.id);
  list.push({ id: clip.id, name: clip.name, dur: clip.dur, src: clip.src, loop: !!clip.loop });
  saveJSON(LIST_KEY, list);
}
export async function deleteMotion(id) {
  await idbSet('motion:' + id, null);
  cache.delete(id);
  saveJSON(LIST_KEY, listMotions().filter((m) => m.id !== id));
}
export function renameMotion(id, patch) {
  saveJSON(LIST_KEY, listMotions().map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const c = cache.get(id); if (c) Object.assign(c, patch);
}

// تحميل المقاطع المطلوبة قبل التشغيل (العيّنات تُقرأ لاحقاً بشكل متزامن في كل إطار)
export async function ensureMotions(ids) {
  await Promise.all([...new Set(ids)].filter((id) => !cache.has(id)).map(async (id) => {
    const c = await idbGet('motion:' + id);
    if (c) cache.set(id, prep(c));
  }));
}
export const getMotion = (id) => cache.get(id) || null;
export const motionMeta = (id) => listMotions().find((m) => m.id === id) || null;

function prep(c) {
  const meta = listMotions().find((m) => m.id === c.id);
  const bones = {};
  for (const [name, tr] of Object.entries(c.bones)) bones[name] = { t: Float32Array.from(tr.t), q: Float32Array.from(tr.q) };
  const hips = c.hips ? { t: Float32Array.from(c.hips.t), p: Float32Array.from(c.hips.p) } : null;
  return { ...c, ...(meta ? { name: meta.name, loop: meta.loop } : {}), bones, hips };
}

function frame(times, t) {
  let lo = 0, hi = times.length - 1;
  if (t <= times[0]) return [0, 0, 0];
  if (t >= times[hi]) return [hi, hi, 0];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
  return [lo, hi, (t - times[lo]) / (times[hi] - times[lo] || 1)];
}
export function sampleQuat(tr, t, out) {
  const [a, b, f] = frame(tr.t, t);
  const arr = [0, 0, 0, 1];
  THREE.Quaternion.slerpFlat(arr, 0, tr.q, a * 4, tr.q, b * 4, f);
  return out.fromArray(arr);
}
export function sampleVec(tr, t, out) {
  const [a, b, f] = frame(tr.t, t);
  return out.set(
    tr.p[a * 3] + (tr.p[b * 3] - tr.p[a * 3]) * f,
    tr.p[a * 3 + 1] + (tr.p[b * 3 + 1] - tr.p[a * 3 + 1]) * f,
    tr.p[a * 3 + 2] + (tr.p[b * 3 + 2] - tr.p[a * 3 + 2]) * f);
}
// وقت المقطع داخل السطر: يُعاد من البداية إن كان دائرياً، وإلا يثبت على آخر إطار
export const clipTime = (clip, lt) => (clip.loop ? lt % clip.dur : Math.min(lt, clip.dur));
