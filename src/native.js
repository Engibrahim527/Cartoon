// جسر تطبيق أندرويد (Kotlin): يعمل فقط داخل التطبيق الأصلي، وفي المتصفح يبقى كل شيء كما هو
export const native = typeof window !== 'undefined' ? window.HakayaNative || null : null;
export const isApp = !!native;
const pending = new Map();
let seq = 0;
const b64ToBuf = (b64) => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
const bufToB64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

const hooks = { back: () => false, openProject: () => {} };
if (typeof window !== 'undefined') window.__hakayaNative = {
  resolve(id, data) { const p = pending.get(id); if (p) { pending.delete(id); p.ok(data); } },
  reject(id, msg) { const p = pending.get(id); if (p) { pending.delete(id); p.fail(new Error(msg)); } },
  back() { try { return !!hooks.back(); } catch { return false; } },
  openProject(text) { hooks.openProject(text); },
};
export function onNativeBack(fn) { hooks.back = fn; }
export function onNativeOpenProject(fn) { hooks.openProject = fn; }
export const nativeImmersive = (on) => { try { native && native.setImmersive(!!on); } catch {} };
export const nativeTtsStatus = () => { try { return native ? native.ttsStatus() : 'web'; } catch { return 'web'; } };
export const nativeTtsSettings = () => { try { native.ttsSettings(); } catch {} };
const call = (fn) => new Promise((ok, fail) => { const id = 'n' + ++seq; pending.set(id, { ok, fail }); fn(id); });

// صوت عربي من محرّك النطق في الجهاز، يُحفظ ملفاً حقيقياً فيدخل في الفيديو المصدَّر
export const nativeTtsReady = () => { try { return !!native && native.ttsReady(); } catch { return false; } };
export async function nativeTTS(text, { pitch = 1, rate = 1, voice = 0 } = {}) {
  const b64 = await call((id) => native.tts(id, text, pitch, rate, voice));
  return b64ToBuf(b64);
}
export const nativeVoiceCount = () => { try { return native.ttsVoiceCount(); } catch { return 0; } };

// حفظ ملف في «التنزيلات» على شكل قطع (للفيديوهات الكبيرة)
export async function nativeSave(blob, name) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const h = native.saveBegin(name, blob.type || 'application/octet-stream');
  const CH = 512 * 1024;
  for (let i = 0; i < bytes.length; i += CH) native.saveChunk(h, bufToB64(bytes.subarray(i, i + CH)));
  return native.saveEnd(h);
}
export const nativeShareText = (text) => native.shareText(text);
export const nativeOpenUrl = (url) => native.openUrl(url);
export const nativeKeepAwake = (on) => { try { native.keepAwake(!!on); } catch {} };
// محرّك النطق يحتاج لحظة عند فتح التطبيق: ننتظره (حتى ٤ ثوانٍ) بدل أن يبدأ المشهد صامتاً
export async function nativeTtsWait(ms = 4000) {
  const t0 = performance.now();
  while (native && nativeTtsStatus() === 'init' && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 100));
}
