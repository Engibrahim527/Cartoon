// تحويل النص العربي إلى مسار "مخارج حروف" (visemes) لتحريك الشفاه.
// كل حرف يُصنَّف إلى شكل فم: open (فتح)، wide (اتساع)، round (استدارة).

const V = {
  A: { open: 0.85, wide: 0.15, round: 0 }, // ا آ ى ع ح ه ء + فتحة
  E: { open: 0.45, wide: 0.65, round: 0 }, // ي + كسرة
  O: { open: 0.55, wide: -0.4, round: 0.9 }, // و + ضمة
  M: { open: 0.0, wide: 0, round: 0.1 }, // ب م (انطباق الشفتين)
  F: { open: 0.12, wide: 0.2, round: 0 }, // ف
  S: { open: 0.22, wide: 0.5, round: 0 }, // س ص ز ش ث ذ ظ ت د ط ن ل ر ض
  K: { open: 0.35, wide: 0.1, round: 0 }, // ك ق غ خ ج
  REST: { open: 0, wide: 0, round: 0 },
};
const MAP = {};
const set = (chars, v) => { for (const c of chars) MAP[c] = v; };
set('اآأإىعحهءةئ', 'A');
set('ي', 'E');
set('وؤ', 'O');
set('بم', 'M');
set('ف', 'F');
set('سصزشثذظتدطنلرض', 'S');
set('كقغخج', 'K');
const HARAKAT = { 'َ': 'A', 'ِ': 'E', 'ُ': 'O', 'ً': 'A', 'ٍ': 'E', 'ٌ': 'O' };

// تقدير مدة نطق السطر بالثواني (للصوت المولّد من المتصفح أو عند عدم وجود صوت)
export function estimateDuration(text, rate = 1) {
  const clean = text.replace(/[ً-ْ]/g, '');
  const letters = (clean.match(/[؀-ۿa-zA-Z0-9]/g) || []).length;
  const pauses = (text.match(/[،,.!؟?؛:…]/g) || []).length;
  return Math.max(1.2, (letters / 12.5 + pauses * 0.28) / rate + 0.3);
}

// يبني مسار إطارات {t, open, wide, round} موزعة على المدة
export function buildVisemeTrack(text, duration) {
  const units = [];
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (HARAKAT[ch]) { if (units.length) units[units.length - 1].v = HARAKAT[ch]; continue; }
    if (/[ً-ْـ]/.test(ch)) continue;
    if (/\s/.test(ch)) { units.push({ v: 'REST', w: 0.5 }); continue; }
    if (/[،,.!؟?؛:…]/.test(ch)) { units.push({ v: 'REST', w: 2.6 }); continue; }
    const v = MAP[ch] || (/[a-z]/i.test(ch) ? latin(ch) : /[0-9٠-٩]/.test(ch) ? 'A' : null);
    if (!v) continue;
    // حروف المد تأخذ وقتاً أطول
    units.push({ v, w: 'اوي'.includes(ch) ? 1.5 : 1 });
  }
  const lead = 0.06, tail = 0.12;
  const total = units.reduce((a, u) => a + u.w, 0) || 1;
  const span = Math.max(0.2, duration - lead - tail);
  const track = [{ t: 0, ...V.REST }];
  let t = lead;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const d = (u.w / total) * span;
    const base = V[u.v];
    // تنويع طبيعي بسيط حتى لا تبدو الحركة آلية
    const jitter = u.v === 'REST' ? 0 : (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.18 - 0.09;
    // بين الكلمات لا نغلق الفم تماماً إلا عند الوقفات
    const shape = u.v === 'REST' && u.w < 1 ? { open: 0.12, wide: 0, round: 0 } : base;
    track.push({ t: t + d * 0.35, open: Math.max(0, shape.open + jitter), wide: shape.wide, round: shape.round });
    t += d;
  }
  track.push({ t: duration - 0.05, ...V.REST });
  return track;
}

function latin(c) {
  c = c.toLowerCase();
  if ('aeh'.includes(c)) return 'A';
  if ('iy'.includes(c)) return 'E';
  if ('ouw'.includes(c)) return 'O';
  if ('bmp'.includes(c)) return 'M';
  if ('fv'.includes(c)) return 'F';
  if ('kgqc'.includes(c)) return 'K';
  return 'S';
}
