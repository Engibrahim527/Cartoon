// مشاركة الفيلم كرابط: يُضغط المشروع كاملاً (deflate) داخل الرابط نفسه — بلا خادم ولا حساب
const b64u = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

// نسخة قابلة للمشاركة: بلا تسجيلات ولا ملفات محلية، ومع الشخصيات المخصّصة المستخدمة فقط
export function shareable(project, customChars) {
  const p = structuredClone(project);
  delete p.fid;
  const used = new Set();
  const lost = { audio: 0, music: 0, models: [] };
  for (const sc of p.scenes) {
    if (sc.musicFile) { delete sc.musicFile; lost.music++; }
    sc.cast.forEach((id) => used.add(id));
    for (const l of sc.lines) {
      used.add(l.char);
      if (l.audioKey) { delete l.audioKey; lost.audio++; }
      for (const k of Object.keys(l)) if (k.startsWith('_')) delete l[k];
    }
  }
  const chars = [];
  for (const c of customChars) {
    if (!used.has(c.id)) continue;
    if (c.model) { lost.models.push(c.name); continue; }
    chars.push(c);
  }
  if (chars.length) p.characters = chars;
  return { data: p, lost };
}

export async function encodeFilm(data) {
  const raw = new TextEncoder().encode(JSON.stringify(data));
  if (typeof CompressionStream === 'undefined') return 'j' + b64u(raw);
  return 'z' + b64u(await pipe(raw, new CompressionStream('deflate-raw')));
}

export async function decodeFilm(str) {
  const kind = str[0], bytes = unb64u(str.slice(1));
  const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  const data = JSON.parse(new TextDecoder().decode(raw));
  if (!Array.isArray(data?.scenes) || !data.scenes.length) throw new Error('bad film');
  return data;
}

// داخل تطبيق أندرويد يُشار إلى نسخة الويب العامة ليفتحها أي أحد (ويفتحها التطبيق نفسه إن كان مثبّتاً)
export const PUBLIC_URL = 'https://engibrahim527.github.io/Cartoon/';
export const filmLink = (code) => `${window.HakayaNative ? PUBLIC_URL : location.origin + location.pathname}#film=${code}`;
export const sharedCode = () => (location.hash.startsWith('#film=') ? location.hash.slice(6) : null);
