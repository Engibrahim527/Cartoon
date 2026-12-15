// موسيقى تصويرية ومؤثرات صوتية تُولَّد بالكامل بالكود (بدون ملفات خارجية ولا حقوق نشر):
// مقامات عربية بأرباع الصوت، عود وقانون وناي وإيقاع دربكة، أجواء لكل ديكور، ومؤثرات للحركات.
import { autoEmote } from '../engine/emotes.js';

export const MOODS = [
  { id: 'auto', label: 'تلقائي حسب المشهد' },
  { id: 'none', label: 'بدون موسيقى' },
  { id: 'warm', label: 'دافئ (مقام راست)' },
  { id: 'adventure', label: 'مغامرة (مقام حجاز)' },
  { id: 'mystery', label: 'غموض وتشويق (مقام كرد)' },
  { id: 'sad', label: 'حزين (مقام بياتي)' },
  { id: 'comic', label: 'كوميدي (مقام عجم)' },
  { id: 'calm', label: 'هادئ وحالم' },
  { id: 'epic', label: 'ملحمي (حجاز كبير)' },
  { id: 'festive', label: 'احتفالي (إيقاع سريع)' },
];

// درجات المقامات بأنصاف النغمات (3.5 = ثلاثة أرباع)
const MAQAM = {
  rast: [0, 2, 3.5, 5, 7, 9, 10.5],
  bayati: [0, 1.5, 3, 5, 7, 8, 10],
  hijaz: [0, 1, 4, 5, 7, 8, 10],
  kurd: [0, 1, 3, 5, 7, 8, 10],
  ajam: [0, 2, 4, 5, 7, 9, 11],
  nahawand: [0, 2, 3, 5, 7, 8, 11],
  saba: [0, 1.5, 3, 4, 7, 8, 10],
};
// الإيقاعات على ثُمنات: D دُم، T تَك، k تَك خفيفة
const RHYTHM = {
  maqsum: 'DT.TD.T.',
  baladi: 'DD.TD.T.',
  saidi: 'DT.DD.T.',
  ayoub: 'D.kTD.kT',
  wahda: 'D...T...',
  malfuf: 'D..T..T.',
  none: '........',
};
const STYLE = {
  warm:      { maqam: 'rast', root: 50, bpm: 84, rhythm: 'maqsum', lead: 'oud', pad: 0.5, arp: 'qanun', drums: 0.55, density: 0.55 },
  adventure: { maqam: 'hijaz', root: 50, bpm: 112, rhythm: 'saidi', lead: 'oud', pad: 0.6, arp: 'ostinato', drums: 0.8, density: 0.7 },
  mystery:   { maqam: 'kurd', root: 45, bpm: 76, rhythm: 'wahda', lead: 'ney', pad: 0.8, arp: 'pulse', drums: 0.35, density: 0.35 },
  sad:       { maqam: 'bayati', root: 50, bpm: 62, rhythm: 'none', lead: 'ney', pad: 0.7, arp: 'qanun', drums: 0, density: 0.4 },
  comic:     { maqam: 'ajam', root: 55, bpm: 126, rhythm: 'malfuf', lead: 'pizz', pad: 0.2, arp: 'bounce', drums: 0.6, density: 0.75 },
  calm:      { maqam: 'rast', root: 53, bpm: 66, rhythm: 'none', lead: 'ney', pad: 0.75, arp: 'qanun', drums: 0, density: 0.3 },
  epic:      { maqam: 'hijaz', root: 43, bpm: 92, rhythm: 'ayoub', lead: 'brass', pad: 1, arp: 'ostinato', drums: 1, density: 0.6 },
  festive:   { maqam: 'ajam', root: 52, bpm: 132, rhythm: 'baladi', lead: 'oud', pad: 0.3, arp: 'qanun', drums: 0.9, density: 0.85 },
};

const SR = 44100;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; }
function seedOf(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// اختيار المزاج تلقائياً من انفعالات المشهد وحركاته
export function autoMood(scene) {
  const c = {};
  for (const l of scene.lines) c[l.emotion] = (c[l.emotion] || 0) + 1;
  const n = scene.lines.length || 1;
  const f = (k) => (c[k] || 0) / n;
  if (f('sad') > 0.3) return 'sad';
  if (f('scared') + f('angry') > 0.3) return 'mystery';
  if (f('laugh') + f('shy') > 0.3) return 'comic';
  if (scene.lines.some((l) => l.action === 'cheer' || l.action === 'jump') && f('happy') > 0.3) return 'festive';
  if (f('surprised') + f('proud') > 0.3) return 'adventure';
  if (scene.set === 'desert' || scene.set === 'rooftop') return 'calm';
  return 'warm';
}

// ---------- الآلات (تُركَّب مباشرة في مصفوفات العينات لسرعة التصيير) ----------
function addPluck(L, R, t, freq, dur, amp, pan, bright = 0.5) {
  // عود/قانون: خوارزمية كاربلس-سترونغ
  const start = Math.floor(t * SR), n = Math.floor(dur * SR);
  const period = Math.max(2, Math.round(SR / freq));
  const buf = new Float32Array(period);
  for (let i = 0; i < period; i++) buf[i] = Math.random() * 2 - 1;
  const decay = 0.994 + bright * 0.005;
  let idx = 0, prev = 0;
  const gl = amp * (1 - pan) * 0.5, gr = amp * (1 + pan) * 0.5;
  for (let i = 0; i < n && start + i < L.length; i++) {
    const cur = buf[idx];
    const nxt = buf[(idx + 1) % period];
    const v = (cur + nxt) * 0.5 * decay;
    buf[idx] = v * (0.6 + bright * 0.4) + prev * (0.4 - bright * 0.4);
    prev = v;
    idx = (idx + 1) % period;
    const env = i < 40 ? i / 40 : 1;
    const fade = i > n - 600 ? (n - i) / 600 : 1;
    const s = cur * env * fade;
    L[start + i] += s * gl; R[start + i] += s * gr;
  }
}
function addTone(L, R, t, freq, dur, amp, pan, kind = 'ney', vib = 0.004) {
  // ناي/نحاس/وتر مقروص: موجات مع غلاف ونبض
  const start = Math.floor(t * SR), n = Math.floor(dur * SR);
  const att = kind === 'pizz' ? 0.005 : kind === 'brass' ? 0.06 : 0.12;
  const rel = kind === 'pizz' ? dur * 0.9 : Math.min(0.25, dur * 0.4);
  const gl = amp * (1 - pan) * 0.5, gr = amp * (1 + pan) * 0.5;
  let ph = 0, ph2 = 0;
  for (let i = 0; i < n && start + i < L.length; i++) {
    const tt = i / SR;
    const f = freq * (1 + vib * Math.sin(2 * Math.PI * 5.2 * tt) * Math.min(1, tt * 2));
    ph += f / SR; ph2 += (f * 2.003) / SR;
    let env = tt < att ? tt / att : 1;
    if (kind === 'pizz') env *= Math.exp(-tt * 9);
    else if (tt > dur - rel) env *= Math.max(0, (dur - tt) / rel);
    let s;
    if (kind === 'ney') s = Math.sin(2 * Math.PI * ph) * 0.8 + Math.sin(2 * Math.PI * ph2) * 0.12 + (Math.random() - 0.5) * 0.06;
    else if (kind === 'brass') { const saw = 2 * (ph % 1) - 1; s = saw * 0.5 + Math.sin(2 * Math.PI * ph) * 0.5; }
    else s = Math.sin(2 * Math.PI * ph) * 0.7 + Math.sin(2 * Math.PI * ph2) * 0.3;
    L[start + i] += s * env * gl; R[start + i] += s * env * gr;
  }
}
function addPad(L, R, t, freqs, dur, amp) {
  // وسادة صوتية دافئة: أوتار متعددة مزاحة قليلاً
  const start = Math.floor(t * SR), n = Math.floor(dur * SR);
  const voices = [];
  for (const f of freqs) for (const d of [-0.004, 0.0, 0.005]) voices.push({ f: f * (1 + d), ph: Math.random(), pan: d * 120 });
  let lp = 0, lpR = 0;
  const att = Math.min(1.2, dur * 0.3);
  for (let i = 0; i < n && start + i < L.length; i++) {
    const tt = i / SR;
    let sl = 0, sr = 0;
    for (const v of voices) {
      v.ph += v.f / SR;
      const s = 2 * (v.ph % 1) - 1;
      sl += s * (1 - v.pan); sr += s * (1 + v.pan);
    }
    // مرشح تمرير منخفض بسيط
    lp += (sl - lp) * 0.035; lpR += (sr - lpR) * 0.035;
    let env = tt < att ? tt / att : 1;
    if (tt > dur - att) env *= Math.max(0, (dur - tt) / att);
    const g = amp * env / voices.length;
    L[start + i] += lp * g; R[start + i] += lpR * g;
  }
}
function addDrum(L, R, t, type, amp) {
  const start = Math.floor(t * SR);
  const n = Math.floor((type === 'D' ? 0.35 : 0.12) * SR);
  let ph = 0, hp = 0, prev = 0;
  for (let i = 0; i < n && start + i < L.length; i++) {
    const tt = i / SR;
    let s;
    if (type === 'D') {
      const f = 70 + 90 * Math.exp(-tt * 30);
      ph += f / SR;
      s = Math.sin(2 * Math.PI * ph) * Math.exp(-tt * 9) + (Math.random() - 0.5) * 0.25 * Math.exp(-tt * 60);
    } else {
      const nz = Math.random() * 2 - 1;
      hp = 0.85 * (hp + nz - prev); prev = nz;
      ph += 1250 / SR;
      s = (hp * 0.7 + Math.sin(2 * Math.PI * ph) * 0.4) * Math.exp(-tt * (type === 'k' ? 70 : 45)) * (type === 'k' ? 0.5 : 1);
    }
    L[start + i] += s * amp * 0.9; R[start + i] += s * amp;
  }
}
function addNoise(L, R, t0, dur, amp, { lp = 0.05, lfo = 0.1, lfoDepth = 0.5, pan = 0 } = {}) {
  const start = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let y = 0;
  const gl = (1 - pan) * 0.5, gr = (1 + pan) * 0.5;
  const ph0 = Math.random() * 6;
  for (let i = 0; i < n && start + i < L.length; i++) {
    y += ((Math.random() * 2 - 1) - y) * lp;
    const m = 1 - lfoDepth + lfoDepth * (0.5 + 0.5 * Math.sin(ph0 + 2 * Math.PI * lfo * (i / SR)));
    const e = Math.min(1, i / (SR * 0.5), (n - i) / (SR * 0.5));
    const s = y * m * amp * e;
    L[start + i] += s * gl; R[start + i] += s * gr;
  }
}
function addChirp(L, R, t, f0, f1, dur, amp, pan) {
  const start = Math.floor(t * SR), n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && start + i < L.length; i++) {
    const k = i / n;
    ph += (f0 + (f1 - f0) * k) / SR;
    const s = Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * k) * amp;
    L[start + i] += s * (1 - pan) * 0.5; R[start + i] += s * (1 + pan) * 0.5;
  }
}

function addBurst(L, R, t, dur, amp, lp = 0.3, decay = 8, pan = 0) {
  // دفقة ضجيج قصيرة بغلاف أسّي (تصفيق، تحطّم، فرقعة)
  const start = Math.floor(t * SR), n = Math.floor(dur * SR);
  let y = 0;
  for (let i = 0; i < n && start + i < L.length; i++) {
    y += ((Math.random() * 2 - 1) - y) * lp;
    const s = y * amp * Math.exp(-(i / SR) * decay) * Math.min(1, i / 30);
    L[start + i] += s * (1 - pan) * 0.5; R[start + i] += s * (1 + pan) * 0.5;
  }
}
function addBell(L, R, t, freq, dur, amp, pan = 0) {
  // جرس: جزئيات غير متناسقة بتخامد
  const start = Math.floor(t * SR), n = Math.floor(dur * SR);
  const parts = [[1, 1], [2.76, 0.4], [5.4, 0.2], [8.9, 0.08]];
  for (let i = 0; i < n && start + i < L.length; i++) {
    const tt = i / SR; let s = 0;
    for (const [m, g] of parts) s += Math.sin(2 * Math.PI * freq * m * tt) * g * Math.exp(-tt * (2.5 + m));
    s *= amp * Math.min(1, i / 40);
    L[start + i] += s * (1 - pan) * 0.5; R[start + i] += s * (1 + pan) * 0.5;
  }
}
export function lineSfx(L, R, id, t) {
  const r = rng(seedOf(id + Math.round(t * 10)));
  switch (id) {
    case 'knock': for (let k = 0; k < 3; k++) { addDrum(L, R, t + k * 0.22, 'D', 0.32); addBurst(L, R, t + k * 0.22, 0.06, 0.25, 0.5, 60); } break;
    case 'doorbell': addBell(L, R, t, 659, 1.2, 0.22); addBell(L, R, t + 0.55, 523, 1.6, 0.22); break;
    case 'phone': for (let k = 0; k < 2; k++) for (let j = 0; j < 14; j++) addChirp(L, R, t + k * 1.1 + j * 0.05, j % 2 ? 1400 : 1750, j % 2 ? 1400 : 1750, 0.05, 0.22, 0.3); break;
    case 'applause': for (let k = 0; k < 140; k++) addBurst(L, R, t + r() * 2.6, 0.05, 0.12 + r() * 0.1, 0.6 + r() * 0.3, 70, r() * 1.6 - 0.8); break;
    case 'boing': { const start = Math.floor(t * SR), n = Math.floor(0.6 * SR); let ph = 0;
      for (let i = 0; i < n && start + i < L.length; i++) { const tt = i / SR; ph += (180 + 220 * tt / 0.6 + 60 * Math.sin(2 * Math.PI * 14 * tt)) / SR; const s = Math.sin(2 * Math.PI * ph) * Math.exp(-tt * 4) * 0.25; L[start + i] += s; R[start + i] += s; } break; }
    case 'magic': for (let k = 0; k < 10; k++) addBell(L, R, t + k * 0.07, 1046 * Math.pow(2, k / 7), 0.6, 0.09, k % 2 ? 0.5 : -0.5); break;
    case 'drumroll': for (let k = 0; k < 40; k++) addDrum(L, R, t + k * 0.05, 'T', 0.06 + 0.12 * k / 40); addDrum(L, R, t + 2.05, 'D', 0.4); addBurst(L, R, t + 2.05, 0.9, 0.12, 0.8, 4); break;
    case 'dun': [[0, 147, 0.35], [0.4, 139, 0.35], [0.8, 131, 1.6]].forEach(([d, f, len]) => { addTone(L, R, t + d, f, len, 0.18, 0, 'brass', 0.002); addTone(L, R, t + d, f / 2, len, 0.14, 0, 'brass', 0.002); addPad(L, R, t + d, [f, f * 1.19], len, 0.18); }); addDrum(L, R, t + 0.8, 'D', 0.35); break;
    case 'trombone': [[0, 233, 0.35], [0.4, 220, 0.35], [0.8, 208, 0.35], [1.2, 196, 1.2]].forEach(([d, f, len], k) => addTone(L, R, t + d, f, len, 0.4, 0, 'brass', k === 3 ? 0.025 : 0.004)); break;
    case 'tada': addTone(L, R, t, 523, 0.14, 0.3, 0, 'brass'); addTone(L, R, t + 0.15, 784, 0.9, 0.3, 0, 'brass'); addTone(L, R, t + 0.15, 659, 0.9, 0.22, 0, 'brass'); addTone(L, R, t + 0.15, 1046, 0.9, 0.16, 0, 'brass'); addBurst(L, R, t + 0.15, 0.6, 0.1, 0.9, 6); break;
    case 'crash': addBurst(L, R, t, 1.4, 0.5, 0.7, 3.5); addDrum(L, R, t, 'D', 0.5); for (let k = 0; k < 12; k++) addBell(L, R, t + 0.05 + r() * 0.6, 1800 + r() * 2500, 0.4, 0.03, r() * 2 - 1); break;
    case 'slip': addChirp(L, R, t, 1600, 300, 0.45, 0.16, 0); addDrum(L, R, t + 0.55, 'D', 0.4); break;
    case 'pop': addBurst(L, R, t, 0.08, 0.6, 0.9, 50); addChirp(L, R, t, 900, 300, 0.06, 0.15, 0); break;
    case 'whistle': addChirp(L, R, t, 900, 2200, 0.32, 0.25, 0); addChirp(L, R, t + 0.4, 2200, 700, 0.6, 0.25, 0); break;
    case 'clock': for (let k = 0; k < 6; k++) addBell(L, R, t + k * 0.5, k % 2 ? 2400 : 2000, 0.08, 0.12, k % 2 ? 0.3 : -0.3); break;
    case 'birds': for (let k = 0; k < 7; k++) { const tt = t + r() * 2.2, f = 2600 + r() * 1800; addChirp(L, R, tt, f, f * 1.3, 0.08, 0.12, r() * 2 - 1); addChirp(L, R, tt + 0.1, f * 1.2, f, 0.07, 0.1, r() * 2 - 1); } break;
    case 'wind': addNoise(L, R, t, 2.5, 1.2, { lp: 0.03, lfo: 0.6, lfoDepth: 0.8 }); break;
    case 'heartbeat': for (let k = 0; k < 4; k++) { addDrum(L, R, t + k * 0.8, 'D', 0.4); addDrum(L, R, t + k * 0.8 + 0.22, 'D', 0.28); } break;
  }
}

// ---------- التأليف ----------
function compose(L, R, mood, dur, seed) {
  const st = STYLE[mood] || STYLE.warm;
  const r = rng(seed);
  const scale = MAQAM[st.maqam];
  const beat = 60 / st.bpm, eighth = beat / 2, bar = beat * 4;
  const deg = (d, oct = 0) => {
    const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7;
    return st.root + 12 * (o + oct) + scale[i];
  };
  // الخلفية: درون على القرار والخامسة، وتنقّل بين الأجناس كل أربع حانات
  const progression = [0, 0, 3, 4, 0, 5, 3, 0];
  const nBars = Math.ceil(dur / bar) + 1;
  for (let b = 0; b < nBars; b += 2) {
    const d = progression[(b / 2) % progression.length];
    if (st.pad) addPad(L, R, b * bar, [mtof(deg(d, -1)), mtof(deg(d + 4, -1)), mtof(deg(d + 2, 0))], bar * 2 + 0.6, 0.13 * st.pad);
    // باص على القرار
    addTone(L, R, b * bar, mtof(deg(d, -2)), bar * 2, 0.12, 0, 'ney', 0);
  }
  // الإيقاع
  const pat = RHYTHM[st.rhythm];
  if (st.drums > 0) {
    for (let t = bar * 2, k = 0; t < dur; t += eighth, k++) {
      const ch = pat[k % 8];
      if (ch !== '.') addDrum(L, R, t + (r() - 0.5) * 0.008, ch, 0.32 * st.drums * (0.85 + r() * 0.3));
      else if (st.drums > 0.7 && r() < 0.25) addDrum(L, R, t, 'k', 0.12 * st.drums);
    }
  }
  // مرافقة: قانون متموّج أو نبض
  for (let t = bar, k = 0; t < dur; t += eighth, k++) {
    const b = Math.floor(t / bar);
    const d = progression[Math.floor(b / 2) % progression.length];
    if (st.arp === 'qanun' && k % 2 === 0) addPluck(L, R, t, mtof(deg(d + [0, 2, 4, 7, 4, 2][k / 2 % 6], 1)), 1.2, 0.18, 0.35, 0.8);
    else if (st.arp === 'ostinato') addPluck(L, R, t, mtof(deg(d + (k % 4 === 3 ? 1 : 0), 0)), 0.5, 0.16, -0.3, 0.3);
    else if (st.arp === 'pulse' && k % 4 === 0) addTone(L, R, t, mtof(deg(d, 0)), eighth * 1.8, 0.07, 0.2, 'pizz');
    else if (st.arp === 'bounce' && k % 2 === 0) addTone(L, R, t, mtof(deg(d + (k % 4 ? 4 : 0), k % 4 ? 0 : -1)), eighth, 0.15, -0.2, 'pizz');
  }
  // اللحن: جمل من أربع حانات (أ أ' ب أ) بخطوات متقاربة كما في التقاسيم
  const phrase = () => {
    const notes = [];
    let d = Math.floor(r() * 3), t = 0;
    while (t < bar * 2 - 0.01) {
      const lenOpts = st.density > 0.6 ? [0.5, 0.5, 1, 1, 1.5] : [1, 1, 2, 1.5, 3];
      const len = lenOpts[Math.floor(r() * lenOpts.length)] * eighth * (st.lead === 'ney' ? 2 : 1);
      if (r() > 0.15 + (1 - st.density) * 0.3) notes.push({ t, d, len });
      d += [-1, -1, 1, 1, 0, 2, -2][Math.floor(r() * 7)];
      d = Math.max(-2, Math.min(9, d));
      t += len;
    }
    // القفلة على القرار
    notes.push({ t: bar * 2, d: 0, len: beat * 2 });
    return notes;
  };
  const A = phrase(), B = phrase();
  const form = [A, A, B, A];
  let fi = 0;
  for (let t0 = bar * 2; t0 < dur - bar; t0 += bar * 2.5, fi++) {
    const ph = form[fi % 4];
    const varShift = fi % 4 === 1 ? (r() < 0.5 ? 1 : 0) : 0;
    for (const nt of ph) {
      const f = mtof(deg(nt.d + varShift, st.lead === 'brass' ? 0 : 1));
      const at = t0 + nt.t;
      if (at > dur - 0.3) break;
      if (st.lead === 'oud') addPluck(L, R, at, f, Math.max(0.6, nt.len * 2), 0.3, -0.15, 0.45);
      else addTone(L, R, at, f, nt.len * 1.05, st.lead === 'brass' ? 0.12 : st.lead === 'pizz' ? 0.22 : 0.14, -0.1, st.lead);
    }
  }
}

function ambience(L, R, set, dur, seed) {
  const r = rng(seed ^ 0x9e3779b9);
  switch (set) {
    case 'desert':
      addNoise(L, R, 0, dur, 0.22, { lp: 0.02, lfo: 0.07, lfoDepth: 0.8, pan: -0.3 });
      addNoise(L, R, 0, dur, 0.15, { lp: 0.05, lfo: 0.11, lfoDepth: 0.7, pan: 0.4 });
      break;
    case 'garden':
      addNoise(L, R, 0, dur, 0.06, { lp: 0.03, lfo: 0.1, lfoDepth: 0.6 });
      for (let t = 0.5; t < dur; t += 0.8 + r() * 2.5) {
        const f = 2800 + r() * 2200, pan = r() * 2 - 1;
        const n = 2 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) addChirp(L, R, t + k * 0.09, f, f * (1.1 + r() * 0.4), 0.06, 0.05, pan);
      }
      break;
    case 'beach':
      addNoise(L, R, 0, dur, 0.3, { lp: 0.04, lfo: 0.11, lfoDepth: 0.95, pan: -0.2 });
      addNoise(L, R, 0, dur, 0.18, { lp: 0.08, lfo: 0.09, lfoDepth: 0.9, pan: 0.3 });
      for (let t = 1; t < dur; t += 3 + r() * 5) addChirp(L, R, t, 1800, 1500, 0.25, 0.03, r() * 2 - 1); // نوارس
      break;
    case 'forest':
      for (let t = 0.1; t < dur; t += 0.28 + r() * 0.15) for (let k = 0; k < 4; k++) addChirp(L, R, t + k * 0.035, 3900, 3850, 0.025, 0.018, -0.4);
      for (let t = 0.2; t < dur; t += 0.05 + r() * 0.4) addDrum(L, R, t, 'k', 0.02 + r() * 0.04); // طقطقة النار
      addNoise(L, R, 0, dur, 0.05, { lp: 0.02, lfo: 0.1, lfoDepth: 0.5 });
      break;
    case 'underwater':
      addNoise(L, R, 0, dur, 0.16, { lp: 0.012, lfo: 0.08, lfoDepth: 0.7 });
      for (let t = 0.3; t < dur; t += 0.4 + r() * 1.6) { const f = 300 + r() * 500; addChirp(L, R, t, f, f * 2.2, 0.05, 0.03, r() * 2 - 1); } // فقاعات
      break;
    case 'snow':
      addNoise(L, R, 0, dur, 0.12, { lp: 0.02, lfo: 0.06, lfoDepth: 0.85, pan: -0.2 });
      break;
    case 'kitchen':
      addNoise(L, R, 0, dur, 0.03, { lp: 0.3, lfo: 0.2, lfoDepth: 0.3 }); // غليان خفيف
      for (let t = 2; t < dur; t += 0.5) addChirp(L, R, t, 2600, 2600, 0.01, 0.008, 0.5); // ساعة الحائط
      break;
    case 'library':
      for (let t = 1; t < dur; t += 1) addChirp(L, R, t, 1900, 1900, 0.012, 0.012, -0.4); // ساعة قديمة
      for (let t = 4; t < dur; t += 6 + r() * 8) addNoise(L, R, t, 0.6, 0.05, { lp: 0.4, lfo: 4, lfoDepth: 0.8, pan: 0.5 }); // تقليب صفحات
      break;
    case 'spaceship':
      addTone(L, R, 0, 55, dur, 0.05, 0, 'ney', 0); addTone(L, R, 0, 110.5, dur, 0.025, 0.2, 'ney', 0);
      addNoise(L, R, 0, dur, 0.04, { lp: 0.03, lfo: 0.05, lfoDepth: 0.3 });
      for (let t = 2; t < dur; t += 4 + r() * 6) addChirp(L, R, t, 1200, 1600, 0.08, 0.02, 0.6);
      break;
    case 'souq':
    case 'oldtown':
      // همهمة سوق بعيدة
      for (let k = 0; k < 4; k++) addNoise(L, R, 0, dur, 0.05, { lp: 0.08 + k * 0.03, lfo: 1.5 + k * 0.7, lfoDepth: 0.9, pan: k / 2 - 0.75 });
      break;
    case 'rooftop':
      addNoise(L, R, 0, dur, 0.05, { lp: 0.015, lfo: 0.05, lfoDepth: 0.4 });
      for (let t = 0.2; t < dur; t += 0.33 + r() * 0.1) for (let k = 0; k < 3; k++) addChirp(L, R, t + k * 0.04, 4300, 4250, 0.03, 0.02, 0.5);
      break;
    case 'classroom': {
      addNoise(L, R, 0, dur, 0.03, { lp: 0.02, lfo: 0.2, lfoDepth: 0.3 });
      for (let t = 0; t < dur; t += 1) addDrum(L, R, t, 'k', 0.015);
      break;
    }
    default: // المجلس وغيره: هدوء الغرفة مع طقطقة جمر خفيفة
      addNoise(L, R, 0, dur, 0.03, { lp: 0.02, lfo: 0.15, lfoDepth: 0.3 });
      for (let t = 0.3; t < dur; t += 0.2 + r() * 1.2) addDrum(L, R, t, 'k', 0.01 + r() * 0.015);
  }
}

// أصوات الطقس (مطر، رعد متزامن مع البرق المرئي، رياح)
const whash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
function thunder(L, R, t, amp) {
  const start = Math.floor(t * SR), n = Math.floor(3.2 * SR);
  let y = 0, y2 = 0;
  for (let i = 0; i < n && start + i < L.length; i++) {
    y += ((Math.random() * 2 - 1) - y) * 0.012; y2 += (y - y2) * 0.05;
    const tt = i / SR, env = Math.min(1, tt / 0.03) * Math.exp(-tt * 1.3) * (1 + 0.6 * Math.sin(tt * 9) * Math.exp(-tt * 2));
    const s = (y * 0.6 + y2 * 2.2) * amp * env * 6;
    L[start + i] += s; R[start + i] += s * 0.9;
  }
}
function weatherAmb(L, R, w, dur) {
  if (w === 'rain' || w === 'storm') {
    const a = w === 'storm' ? 0.32 : 0.2;
    addNoise(L, R, 0, dur, a, { lp: 0.35, lfo: 0.13, lfoDepth: 0.25, pan: -0.25 });
    addNoise(L, R, 0, dur, a, { lp: 0.28, lfo: 0.09, lfoDepth: 0.25, pan: 0.25 });
    addNoise(L, R, 0, dur, a * 0.6, { lp: 0.04, lfo: 0.07, lfoDepth: 0.4 });
    if (w === 'storm') for (let k = 0; k * 6.5 < dur; k++) { const at = k * 6.5 + 1 + whash(k, 9) * 4 + 0.35 + whash(k, 10) * 0.6; if (at < dur) thunder(L, R, at, 0.5); }
  } else if (w === 'sand') {
    addNoise(L, R, 0, dur, 0.4, { lp: 0.06, lfo: 0.23, lfoDepth: 0.85, pan: -0.4 });
    addNoise(L, R, 0, dur, 0.3, { lp: 0.15, lfo: 0.31, lfoDepth: 0.8, pan: 0.4 });
  } else if (w === 'snow') {
    addNoise(L, R, 0, dur, 0.12, { lp: 0.015, lfo: 0.06, lfoDepth: 0.7 });
  }
}

// مؤثرات الحركات من الخط الزمني
function effects(L, R, timeline, auto = true) {
  for (const e of timeline) {
    if (e.line.sfx) lineSfx(L, R, e.line.sfx, e.start + 0.05);
    if (!auto) continue;
    const act = e.line.action;
    const em = !e.line.emote || e.line.emote === 'auto' ? autoEmote(e.line.emotion, act) : e.line.emote;
    const t0 = e.start + 0.1;
    if (em === 'exclaim') { addChirp(L, R, t0, 600, 1500, 0.12, 0.1, 0); addChirp(L, R, t0 + 0.1, 1500, 1400, 0.1, 0.06, 0); }
    else if (em === 'question') { addChirp(L, R, t0, 500, 900, 0.15, 0.07, 0); addChirp(L, R, t0 + 0.16, 900, 700, 0.18, 0.06, 0); }
    else if (em === 'anger') { for (let k = 0; k < 3; k++) addDrum(L, R, t0 + k * 0.09, 'T', 0.12); }
    else if (em === 'sparkle') { for (let k = 0; k < 4; k++) addChirp(L, R, t0 + k * 0.07, 2400 + k * 300, 2600 + k * 300, 0.12, 0.035, k % 2 ? 0.4 : -0.4); }
    else if (em === 'idea') { addChirp(L, R, t0, 1046, 1046, 0.18, 0.06, 0); addChirp(L, R, t0 + 0.12, 1568, 1568, 0.3, 0.06, 0); }
    else if (em === 'sweat') addChirp(L, R, t0, 1200, 500, 0.2, 0.05, 0);
    if (e.shotType === 'crash') { addNoise(L, R, e.start + 0.12, 0.26, 0.22, { lp: 0.35, lfo: 2, lfoDepth: 0.6 }); addChirp(L, R, e.start + 0.18, 300, 1400, 0.18, 0.07, 0); addDrum(L, R, e.start + 0.35, 'D', 0.2); }
    const pan = 0;
    if (act === 'approach' || act === 'step_back' || act === 'come_forward') {
      for (let t = e.start + 0.15; t < e.start + 1.4; t += 0.42) addDrum(L, R, t, 'k', 0.16);
    } else if (act === 'walk_in' || act === 'walk_out') {
      const t0 = act === 'walk_in' ? e.walkStart : Math.max(e.start + 0.8, e.end - 0.2);
      const d = act === 'walk_in' ? 1.8 : 2.4;
      for (let t = t0 + 0.2; t < t0 + d - 0.1; t += 0.42) addDrum(L, R, t, 'k', 0.18);
    } else if (act === 'clap') {
      for (let t = e.start + 0.3, k = 0; k < 6; t += 0.45, k++) { addNoise(L, R, t, 0.05, 1.2, { lp: 0.9, lfoDepth: 0, pan }); }
    } else if (act === 'jump') {
      addChirp(L, R, e.start + 0.2, 200, 900, 0.35, 0.12, 0);
      addDrum(L, R, e.start + 0.9, 'D', 0.35);
    } else if (act === 'facepalm') {
      addDrum(L, R, e.start + 0.55, 'T', 0.25);
    } else if (act === 'cheer') {
      addNoise(L, R, e.start, 2, 0.12, { lp: 0.2, lfo: 3, lfoDepth: 0.9 });
    } else if (act === 'heart') {
      addChirp(L, R, e.start + 0.3, 880, 1320, 0.25, 0.08, 0); addChirp(L, R, e.start + 0.55, 1320, 1760, 0.3, 0.08, 0);
    } else if (act === 'bow' || act === 'turn') {
      addNoise(L, R, e.start + 0.2, 0.5, 0.15, { lp: 0.06, lfo: 1, lfoDepth: 0.8 });
    }
  }
}

function toBuffer(ctx, L, R, gain) {
  // ضغط ناعم وتطبيع
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 0 ? Math.min(gain / peak, gain * 3) : 1;
  const buf = ctx.createBuffer(2, L.length, SR);
  const oL = buf.getChannelData(0), oR = buf.getChannelData(1);
  for (let i = 0; i < L.length; i++) { oL[i] = Math.tanh(L[i] * g * 1.2) / 1.2; oR[i] = Math.tanh(R[i] * g * 1.2) / 1.2; }
  return buf;
}

// ---------- الواجهة ----------
const cache = new Map();
// يعيد {music, ambience, sfx} كمخازن صوتية بطول المشهد
export function sceneSoundtrack(ctx, scene, timeline, duration) {
  const mood = !scene.music || scene.music === 'auto' ? autoMood(scene) : scene.music;
  const dur = duration + 1;
  const seed = seedOf(scene.id + mood);
  const n = Math.ceil(dur * SR);
  const out = {};
  const mk = `${mood}|${seed}|${dur.toFixed(1)}`;
  if (mood !== 'none') {
    if (!cache.has(mk)) {
      const L = new Float32Array(n), R = new Float32Array(n);
      compose(L, R, mood, dur, seed);
      // دخول وخروج تدريجي
      const fi = SR * 1.5, fo = SR * 2;
      for (let i = 0; i < n; i++) { const f = Math.min(1, i / fi, (n - i) / fo); L[i] *= f; R[i] *= f; }
      cache.set(mk, toBuffer(ctx, L, R, 0.9));
    }
    out.music = cache.get(mk);
  }
  out.mood = mood;
  const w = scene.weather || 'none';
  const ak = `amb|${scene.set}|${w}|${seed}|${dur.toFixed(1)}`;
  if (scene.ambience !== false) {
    if (!cache.has(ak)) { const L = new Float32Array(n), R = new Float32Array(n); ambience(L, R, scene.set, dur, seed); weatherAmb(L, R, w, dur); cache.set(ak, toBuffer(ctx, L, R, w === 'storm' || w === 'rain' || w === 'sand' ? 0.75 : 0.5)); }
    out.ambience = cache.get(ak);
  }
  if (scene.sfx !== false || timeline.some((e) => e.line.sfx)) {
    const L = new Float32Array(n), R = new Float32Array(n);
    effects(L, R, timeline, scene.sfx !== false);
    out.sfx = toBuffer(ctx, L, R, 0.8);
  }
  if (cache.size > 24) cache.delete(cache.keys().next().value);
  return out;
}

// غلاف خفض الموسيقى أثناء الكلام (Ducking): [[t, gain], ...]
export function duckCurve(timeline, base, duck = 0.35) {
  const pts = [[0, base]];
  for (const e of timeline) {
    pts.push([Math.max(0, e.start - 0.25), base], [e.start, base * duck], [e.end, base * duck], [e.end + 0.5, base]);
  }
  return pts;
}

// موسيقى قصيرة لشارة البداية أو النهاية
export function cardMusic(ctx, mood, dur, seed = 7) {
  const n = Math.ceil(dur * SR), L = new Float32Array(n), R = new Float32Array(n);
  compose(L, R, mood, dur, seed);
  const fi = SR * 0.6, fo = SR * 1.6;
  for (let i = 0; i < n; i++) { const f = Math.min(1, i / fi, (n - i) / fo); L[i] *= f; R[i] *= f; }
  return toBuffer(ctx, L, R, 0.85);
}
