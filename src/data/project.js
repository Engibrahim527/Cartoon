// نموذج المشروع: مشاهد، طاقم كل مشهد، وأسطر الحوار. مع محلّل سيناريو نصي.
import { EMOTIONS, ACTIONS, SHOTS } from './constants.js';
import { loadJSON, saveJSON } from './storage.js';
import { PRESET_CHARACTERS, MODEL_PRESETS } from './characters.js';
export const BUILTIN_CHARACTERS = [...PRESET_CHARACTERS, ...MODEL_PRESETS];

export const uid = () => Math.random().toString(36).slice(2, 9);

export function newLine(char, text = '', o = {}) {
  return { id: uid(), char, text, emotion: 'neutral', action: 'none', shot: 'auto', pause: 0.35, ...o };
}
export function newScene(name = 'مشهد جديد', set = 'majlis', cast = []) {
  return { id: uid(), name, set, cast, lines: [], timeOfDay: 1 };
}

export function sampleProject() {
  const s1 = newScene('المشهد ١: سرّ الخريطة', 'majlis', ['abu_salem', 'sami', 'layla']);
  s1.lines = [
    newLine('abu_salem', 'تعالوا يا أحبائي، اجلسوا قريباً مني. عندي لكم حكاية لم أخبر بها أحداً من قبل.', { emotion: 'happy', action: 'wave' }),
    newLine('sami', 'حكاية جديدة يا جدي؟ هل فيها مغامرة؟', { emotion: 'surprised', action: 'none' }),
    newLine('abu_salem', 'فيها مغامرة، وفيها كنز، وفيها خريطة قديمة رسمها جدّي بيده.', { emotion: 'proud', action: 'talk' }),
    newLine('layla', 'خريطة حقيقية؟ أين هي الآن؟', { emotion: 'surprised', action: 'point' }),
    newLine('abu_salem', 'هذا هو السر... الخريطة مخبأة هنا، في هذا البيت.', { emotion: 'thinking', action: 'think', shot: 'dolly' }),
    newLine('sami', 'إذن سنجدها! أعدك يا جدي، سنجدها قبل غروب الشمس!', { emotion: 'happy', action: 'cheer' }),
  ];
  const s2 = newScene('المشهد ٢: في الحارة', 'oldtown', ['sami', 'layla', 'saeed']);
  s2.lines = [
    newLine('saeed', 'أهلاً أهلاً! إلى أين أنتما مسرعان هكذا؟', { emotion: 'happy', action: 'wave' }),
    newLine('layla', 'نبحث عن علامة قديمة يا عم سعيد، نجمة منقوشة على باب خشبي.', { emotion: 'neutral', action: 'talk' }),
    newLine('saeed', 'نجمة على باب؟ همم... رأيتها في صغري، عند بيت النخلتين.', { emotion: 'thinking', action: 'think' }),
    newLine('sami', 'شكراً يا عم سعيد! هيا يا ليلى!', { emotion: 'happy', action: 'walk_out' }),
  ];
  return { title: 'كنز الجد', scenes: [s1, s2], version: 1 };
}

export function loadProject() { return loadJSON('hakaya.project', null) || sampleProject(); }
export function saveProject(p) {
  if (!p.fid) p.fid = uid();
  saveJSON('hakaya.project', p);
  // «أفلامي»: كل فيلم محفوظ في خانته، فلا يضيع شيء عند فتح فيلم آخر
  saveJSON('hakaya.film.' + p.fid, p);
  const list = listFilms().filter((f) => f.id !== p.fid);
  const old = listFilms().find((f) => f.id === p.fid);
  list.unshift({ id: p.fid, title: p.title || 'بلا عنوان', updated: Date.now(), scenes: p.scenes.length, lines: p.scenes.reduce((a, s) => a + s.lines.length, 0), thumb: old?.thumb || null });
  saveJSON('hakaya.films', list);
}
export function listFilms() { return loadJSON('hakaya.films', []); }
export function loadFilm(id) { return loadJSON('hakaya.film.' + id, null); }
export function deleteFilm(id) { localStorage.removeItem('hakaya.film.' + id); saveJSON('hakaya.films', listFilms().filter((f) => f.id !== id)); }
export function setFilmThumb(id, thumb) { const list = listFilms(); const f = list.find((x) => x.id === id); if (f) { f.thumb = thumb; saveJSON('hakaya.films', list); } }
export function loadCustomCharacters() { return loadJSON('hakaya.characters', []); }
export function saveCustomCharacters(list) { saveJSON('hakaya.characters', list); }
export function allCharacters() {
  const custom = loadCustomCharacters();
  const ids = new Set(custom.map((c) => c.id));
  return [...BUILTIN_CHARACTERS.filter((c) => !ids.has(c.id)), ...custom];
}

// ---------- محلّل السيناريو ----------
// الصيغة: الاسم (انفعال، حركة، لقطة): النص
// مثال:   سامي (سعيد، يلوّح): مرحباً يا جدي!
export function parseScreenplay(text, characters) {
  const lines = [];
  const unknown = new Set();
  const byName = new Map(characters.map((c) => [normalize(c.name), c.id]));
  const findIn = (list, word) => list.find((x) => normalize(x.label).includes(normalize(word)) || normalize(word).includes(normalize(x.label)));
  for (const raw of text.split(/\n+/)) {
    const m = raw.trim().match(/^([^:：(（]+?)\s*(?:[(（]([^)）]*)[)）])?\s*[:：]\s*(.+)$/);
    if (!m) continue;
    const name = normalize(m[1]);
    let char = byName.get(name);
    if (!char) for (const [n, id] of byName) if (n.includes(name) || name.includes(n)) { char = id; break; }
    if (!char) { unknown.add(m[1].trim()); continue; }
    const line = newLine(char, m[3].trim());
    for (const tag of (m[2] || '').split(/[،,]/).map((x) => x.trim()).filter(Boolean)) {
      const e = findIn(EMOTIONS, tag); if (e) { line.emotion = e.id; continue; }
      const a = findIn(ACTIONS.filter((x) => x.id !== 'none'), tag); if (a) { line.action = a.id; continue; }
      const s = findIn(SHOTS, tag); if (s) line.shot = s.id;
    }
    lines.push(line);
  }
  return { lines, unknown: [...unknown] };
}
const normalize = (s) => s.trim().replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ً-ْـ]/g, '').replace(/^ال/, '').replace(/\s+/g, ' ');

export function screenplayText(scene, characters) {
  const name = (id) => characters.find((c) => c.id === id)?.name || id;
  const lab = (list, id) => list.find((x) => x.id === id)?.label;
  return scene.lines.map((l) => {
    const tags = [l.emotion !== 'neutral' && lab(EMOTIONS, l.emotion), l.action !== 'none' && lab(ACTIONS, l.action), l.shot !== 'auto' && lab(SHOTS, l.shot)].filter(Boolean);
    return `${name(l.char)}${tags.length ? ` (${tags.join('، ')})` : ''}: ${l.text}`;
  }).join('\n');
}
