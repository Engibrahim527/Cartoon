// الأصوات: صوت المتصفح (مجاني)، ElevenLabs (احترافي بمفتاح المستخدم)، أو ملف صوتي مرفوع لكل سطر.
import { idbGet, idbSet } from '../data/storage.js';
import { estimateDuration, buildVisemeTrack } from './lipsync.js';
import { nativeTtsReady, nativeTTS, nativeVoiceCount } from '../native.js';

let ctx = null;
let recordDest = null;
export function audioCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    recordDest = ctx.createMediaStreamDestination();
    // مصدر صامت دائم حتى يبقى مسار الصوت في التسجيل نشطاً حتى بلا حوار مسموع
    const silent = ctx.createConstantSource(); const g = ctx.createGain(); g.gain.value = 0;
    silent.connect(g); g.connect(recordDest); silent.start();
  }
  return ctx;
}
export function recordStream() { audioCtx(); return recordDest.stream; }

// ---------- صوت المتصفح ----------
let voicesCache = [];
function loadVoices() { voicesCache = window.speechSynthesis ? speechSynthesis.getVoices() : []; return voicesCache; }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
export function arabicVoices() { return (voicesCache.length ? voicesCache : loadVoices()).filter((v) => v.lang && v.lang.toLowerCase().startsWith('ar')); }
export function hasBrowserArabic() { return arabicVoices().length > 0; }

export function speakBrowser(text, voice, emotion) {
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  const vs = arabicVoices();
  if (vs.length) u.voice = vs[Math.abs(hash(voice.name || '')) % vs.length];
  u.lang = 'ar-SA';
  const emoPitch = { happy: 1.08, laugh: 1.12, sad: 0.9, angry: 0.95, surprised: 1.15, scared: 1.1 }[emotion] || 1;
  const emoRate = { sad: 0.88, angry: 1.08, scared: 1.12, thinking: 0.9 }[emotion] || 1;
  u.pitch = Math.min(2, (voice.pitch || 1) * emoPitch);
  u.rate = (voice.rate || 1) * emoRate;
  speechSynthesis.speak(u);
}
export function stopBrowser() { if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---------- ElevenLabs ----------
const EMO_TAG = { happy: '[happy]', laugh: '[laughs]', sad: '[sad]', angry: '[angry]', surprised: '[surprised]', scared: '[nervous]', thinking: '[thoughtful]', proud: '[confident]', shy: '[shy]' };
const EMO_STYLE = { neutral: 0.15, happy: 0.45, laugh: 0.6, sad: 0.5, angry: 0.7, surprised: 0.6, scared: 0.6, thinking: 0.25, proud: 0.4, shy: 0.35 };

export async function listElevenVoices(apiKey) {
  const r = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': apiKey } });
  if (!r.ok) throw new Error('تعذّر جلب الأصوات: ' + r.status);
  return (await r.json()).voices.map((v) => ({ id: v.voice_id, name: v.name, labels: v.labels }));
}

async function elevenTTS(text, voiceId, emotion, settings) {
  const model = settings.elevenModel || 'eleven_multilingual_v2';
  const body = {
    text: model === 'eleven_v3' && EMO_TAG[emotion] ? `${EMO_TAG[emotion]} ${text}` : text,
    model_id: model,
    voice_settings: { stability: model === 'eleven_v3' ? 0.5 : 0.4, similarity_boost: 0.8, style: EMO_STYLE[emotion] ?? 0.2, use_speaker_boost: true },
  };
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': settings.elevenKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('ElevenLabs: ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return await r.arrayBuffer();
}

// ---------- تجهيز صوت السطر ----------
export function lineAudioKey(line, character, settings) {
  return 'tts:' + hash([line.text, line.emotion, character.voice?.eleven || '', settings.elevenModel || ''].join('|'));
}

// يعيد {duration, track, buffer?, env?, mode}
export async function prepareLine(line, character, settings, { generate = false } = {}) {
  const voice = character.voice || {};
  let bytes = null, mode = 'browser';
  if (line.audioKey) { bytes = await idbGet(line.audioKey); if (bytes) mode = 'upload'; }
  if (!bytes && settings.elevenKey && voice.eleven) {
    const key = lineAudioKey(line, character, settings);
    bytes = await idbGet(key);
    if (!bytes && generate) { bytes = await elevenTTS(line.text, voice.eleven, line.emotion, settings); await idbSet(key, bytes); }
    if (bytes) mode = 'eleven';
  }
  if (!bytes && settings.browserVoice !== false && (line.text || '').trim() && nativeTtsReady()) {
    // داخل تطبيق أندرويد: صوت الجهاز يُولَّد ملفاً حقيقياً (يُسمع في الفيديو المصدَّر وتطابقه الشفاه بدقة)
    const emoPitch = { happy: 1.08, laugh: 1.12, sad: 0.9, angry: 0.95, surprised: 1.15, scared: 1.1 }[line.emotion] || 1;
    const emoRate = { sad: 0.88, angry: 1.08, scared: 1.12, thinking: 0.9 }[line.emotion] || 1;
    const o = { pitch: Math.min(2, (voice.pitch || 1) * emoPitch), rate: (voice.rate || 1) * emoRate, voice: Math.abs(parseInt(hash(character.name || character.id || ''), 36)) % Math.max(1, nativeVoiceCount()) };
    const key = 'ntts:' + hash([line.text, o.pitch, o.rate, o.voice].join('|'));
    bytes = await idbGet(key);
    if (!bytes) { try { bytes = await nativeTTS(line.text, o); await idbSet(key, bytes); } catch (e) { console.warn(e); bytes = null; } }
    if (bytes) mode = 'native';
  }
  if (bytes) {
    const buffer = await audioCtx().decodeAudioData(bytes.slice(0));
    const env = envelope(buffer);
    return { mode, buffer, env, duration: buffer.duration, track: buildVisemeTrack(line.text, buffer.duration) };
  }
  const duration = estimateDuration(line.text, voice.rate || 1);
  return { mode: settings.browserVoice === false ? 'silent' : 'browser', duration, track: buildVisemeTrack(line.text, duration) };
}

// غلاف شدة الصوت (60 قيمة/ثانية) لتقوية حركة الفم مع الصوت الحقيقي
function envelope(buffer) {
  const data = buffer.getChannelData(0), sr = buffer.sampleRate, step = Math.floor(sr / 60);
  const out = new Float32Array(Math.ceil(data.length / step));
  let max = 1e-4;
  for (let i = 0; i < out.length; i++) {
    let s = 0; const a = i * step, b = Math.min(data.length, a + step);
    for (let j = a; j < b; j++) s += data[j] * data[j];
    out[i] = Math.sqrt(s / Math.max(1, b - a)); max = Math.max(max, out[i]);
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i] / (max * 0.7));
  return out;
}
export const envAt = (env, t) => (env ? env[Math.max(0, Math.min(env.length - 1, Math.floor(t * 60)))] : 0);

const playing = new Set();
// curve: نقاط [زمن المقطع، الكسب] لأتمتة مستوى الصوت (مثل خفض الموسيقى أثناء الكلام)
export function playBuffer(buffer, when = 0, offset = 0, { gain = 1, curve = null } = {}) {
  const c = audioCtx();
  const src = c.createBufferSource();
  src.buffer = buffer;
  const g = c.createGain(); g.gain.value = gain;
  if (curve) {
    const t0 = c.currentTime + Math.max(0, when) - offset; // زمن السياق الموافق لبداية المقطع
    let last = curve[0][1];
    for (const [t, v] of curve) if (t <= offset) last = v;
    g.gain.setValueAtTime(last * gain, c.currentTime);
    for (const [t, v] of curve) if (t > offset) g.gain.linearRampToValueAtTime(v * gain, t0 + t);
  }
  src.connect(g); g.connect(c.destination); g.connect(recordDest);
  src.start(c.currentTime + Math.max(0, when), offset);
  playing.add(src);
  src.onended = () => playing.delete(src);
  return src;
}
export function stopAllAudio() { for (const s of playing) { try { s.stop(); } catch {} } playing.clear(); stopBrowser(); }

export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
