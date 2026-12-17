// استوديو حكايا — الواجهة الرئيسية
import { startTour, shouldTour } from './ui/tour.js';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/amiri/700.css';
import './styles.css';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Stage } from './engine/stage.js';
import { Director } from './engine/director.js';
import { EMOTIONS, ACTIONS, SHOTS, SETS, LIGHTINGS, LOOK_LIST, TRANSITIONS, SFX, label } from './data/constants.js';
import { PRESET_CHARACTERS } from './data/characters.js';
import { TEMPLATES, templateProject } from './data/templates.js';
import {
  loadProject, saveProject, sampleProject, newScene, newLine, uid, listFilms, loadFilm, deleteFilm, setFilmThumb,
  loadCustomCharacters, saveCustomCharacters, allCharacters, parseScreenplay, screenplayText, BUILTIN_CHARACTERS,
} from './data/project.js';
import { loadJSON, saveJSON, idbSet, idbGet } from './data/storage.js';
import { prepareLine, playBuffer, stopAllAudio, speakBrowser, audioCtx, hasBrowserArabic } from './audio/voice.js';
import { h, $, select, openModal, toast, confirmDialog } from './ui/dom.js';
import { portraitAsync } from './ui/portraits.js';
import { importModelFile } from './ui/modelImport.js';
import { openCharacterEditor } from './ui/characterEditor.js';
import { Recorder, download, drawTransition } from './export/recorder.js';
import { composePoster, POSTER_SIZES, POSTER_STYLES } from './export/poster.js';
import { offlineSupported, encodeMovie, mixAudio } from './export/offline.js';
import { prepareCards, drawIntro, drawCredits, INTRO_DUR, creditsDur } from './export/cards.js';
import { MOODS, sceneSoundtrack, duckCurve, cardMusic } from './audio/music.js';
import { STORIES, storyProject } from './data/stories.js';
import { WEATHERS } from './engine/weather.js';
import { PROPS } from './engine/props.js';
import { EMOTES } from './engine/emotes.js';
import { listMotions, ensureMotions, saveMotion, deleteMotion, renameMotion, isMotion, motionId, motionMeta, MOTION_PREFIX } from './anim/motion.js';
import { AI_MODELS, AUDIENCES, GENRES, writeStory } from './ai/storyWriter.js';
import { shareable, encodeFilm, decodeFilm, filmLink, sharedCode } from './data/share.js';
import { isApp, nativeShareText, nativeKeepAwake, onNativeBack, onNativeOpenProject, nativeImmersive, nativeTtsStatus, nativeTtsSettings, nativeTtsWait, nativeTtsReady } from './native.js';

// ---------------- الحالة ----------------
const settings = { claudeKey: '', claudeModel: 'claude-opus-5-5', elevenKey: '', elevenModel: 'eleven_multilingual_v2', browserVoice: true, quality: 'high', cinemaBars: true, subtitles: true, exportRes: 1080, ...loadJSON('hakaya.settings', {}) };
let project = loadProject();
let characters = allCharacters();
let sceneIdx = 0;
let mediaCache = new Map();
let loadedKey = null; // مفتاح المشهد المحمّل (ديكور + طاقم)
let timelineDirty = true;
let libFilter = '';
let sequence = null; // تشغيل عدة مشاهد متتالية
let recorder = null;
let stopAt = null;
let offline = false; // أثناء التصدير إطاراً بإطار تتوقف الحلقة الحية
const timers = new Set();

const stage = new Stage($('#stage'));
const director = new Director(stage);
const controls = new OrbitControls(stage.camera, stage.canvas);
controls.enabled = false;
controls.enableDamping = true;
stage.setQuality(settings.quality);
stage.cinemaBars = settings.cinemaBars;

const scene = () => project.scenes[sceneIdx];
// الراوي: صوت بلا جسد يظهر في الترجمة ولا يقف على المسرح
const NARRATOR = { id: 'narrator', name: 'الراوي', kind: 'narrator', colors: { primary: '#5b6472' }, voice: { pitch: 0.92, rate: 0.95 } };
const charById = (id) => (id === 'narrator' ? { ...NARRATOR, voice: { ...NARRATOR.voice, ...(settings.narratorVoice || {}) } } : characters.find((c) => c.id === id));
// حفظ تلقائي مع سجلّ تراجع/إعادة (تُدمج التعديلات المتتابعة السريعة في خطوة واحدة)
const undoStack = [], redoStack = [];
let lastSaved = JSON.stringify(project), lastPush = 0;
let viewing = null; // وضع المشاهدة لفيلم وصل برابط: لا يُحفظ شيء حتى يختار المشاهد فتحه في الاستوديو
const persist = () => {
  if (viewing) return;
  const now = JSON.stringify(project);
  if (now === lastSaved) return;
  if (Date.now() - lastPush > 800) { undoStack.push(lastSaved); if (undoStack.length > 100) undoStack.shift(); }
  lastPush = Date.now(); redoStack.length = 0; lastSaved = now;
  saveProject(project); updateUndoButtons();
};
function restore(from, to, msg) {
  if (!from.length) return toast(msg[1]);
  to.push(lastSaved); lastSaved = from.pop(); lastPush = 0;
  project = JSON.parse(lastSaved); sceneIdx = Math.min(sceneIdx, project.scenes.length - 1);
  saveProject(project); pause(); timelineDirty = true; ensureSceneLoaded(true); renderAll(); updateUndoButtons(); toast(msg[0], 1200);
}
const undo = () => restore(undoStack, redoStack, ['↶ تراجع', 'لا يوجد ما يُتراجع عنه']);
const redo = () => restore(redoStack, undoStack, ['↷ إعادة', 'لا يوجد ما يُعاد']);
function updateUndoButtons() { const u = $('#btnUndo'), r = $('#btnRedo'); if (u) { u.disabled = !undoStack.length; r.disabled = !redoStack.length; } }
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------------- تحميل المشهد والخط الزمني ----------------
let loadPromise = Promise.resolve();
function ensureSceneLoaded(force = false) {
  const sc = scene();
  const key = JSON.stringify([sc.id, sc.set, sc.cast, sc.cast.map((id) => charById(id))]);
  if (force || key !== loadedKey) {
    loadedKey = key;
    timelineDirty = true;
    const hasModels = sc.cast.some((id) => charById(id)?.kind === 'model');
    if (hasModels) busy('جارٍ تحميل الشخصيات…');
    loadPromise = director.loadScene(sc, characters).then((ok) => {
      if (ok) { timelineDirty = true; if (!director.manualCamera) director.forceCut = true; }
      if (hasModels) busy(false);
    }).catch((e) => { console.error(e); busy(false); toast('⚠ تعذّر تحميل المشهد: ' + e.message, 6000); });
  }
  return loadPromise;
}
director.onLoadError = (def, err) => toast(`⚠ تعذّر تحميل «${def.name}»: ${err.message}`, 7000);

// تنفيذ متوازٍ بحدّ أقصى للطلبات المتزامنة، مع الحفاظ على الترتيب
async function pool(items, limit, fn) {
  const out = new Array(items.length); let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
async function prepareTimeline({ generate = false } = {}) {
  await ensureSceneLoaded();
  const sc = scene();
  director.emotesOn = project.emotes !== false;
  await ensureMotions(sc.lines.filter((l) => isMotion(l.action)).map((l) => motionId(l.action)));
  if (isApp) await nativeTtsWait();
  const media = await pool(sc.lines, generate ? 2 : 6, async (line) => {
    const ch = charById(line.char) || PRESET_CHARACTERS[0];
    const k = mediaKey(line, ch);
    let m = mediaCache.get(k);
    if (!m || (generate && m.mode === 'browser' && ch.voice?.eleven) || (m.mode === 'browser' && nativeTtsReady())) {
      try { m = await prepareLine(line, ch, settings, { generate }); }
      catch (e) { toast('⚠ ' + e.message, 6000); m = await prepareLine(line, ch, { ...settings, elevenKey: '' }); }
      mediaCache.set(k, m);
    }
    line._mode = m.mode;
    return m;
  });
  director.buildTimeline(media);
  director.soundtrack = sceneSoundtrack(audioCtx(), sc, director.timeline, director.duration);
  if (sc.musicFile) { const b = await customMusic(sc.musicFile.key, director.duration); if (b) director.soundtrack.music = b; }
  timelineDirty = false;
  renderLineBadges();
}

// موسيقى يرفعها المستخدم: تُكرَّر لتغطي المشهد مع دخول وخروج ناعمين
const musicDecoded = new Map();
async function customMusic(key, dur) {
  try {
    let src = musicDecoded.get(key);
    if (!src) { const bytes = await idbGet(key); if (!bytes) return null; src = await audioCtx().decodeAudioData(bytes.slice(0)); musicDecoded.set(key, src); }
    const sr = src.sampleRate, n = Math.max(1, Math.ceil(dur * sr));
    const out = audioCtx().createBuffer(src.numberOfChannels, n, sr);
    for (let c = 0; c < src.numberOfChannels; c++) {
      const a = src.getChannelData(c), o = out.getChannelData(c);
      for (let i = 0; i < n; i++) o[i] = a[i % a.length];
      const fi = Math.min(n, sr * 0.4), fo = Math.min(n, sr * 2);
      for (let i = 0; i < fi; i++) o[i] *= i / fi;
      for (let i = 0; i < fo; i++) o[n - 1 - i] *= i / fo;
    }
    return out;
  } catch (e) { console.error(e); toast('⚠ تعذّرت قراءة ملف الموسيقى'); return null; }
}

// الموسيقى والأجواء والمؤثرات كمقاطع تبدأ مع المشهد
function soundtrackClips(sc, d) {
  const st = d.soundtrack; if (!st) return [];
  const vol = sc.musicVol ?? 0.55;
  const out = [];
  if (st.music) out.push({ buffer: st.music, gain: vol, curve: duckCurve(d.timeline, 1, 0.38) });
  if (st.ambience) out.push({ buffer: st.ambience, gain: 0.55 });
  if (st.sfx) out.push({ buffer: st.sfx, gain: 0.9 });
  return out;
}

// ---------------- التشغيل ----------------
let clock = null; // {ctxStart, t0}
async function play(from = director.time) {
  audioCtx().resume();
  if (timelineDirty) { busy('جارٍ تجهيز المشهد…'); await prepareTimeline(); busy(false); }
  if (from >= director.duration - 0.05) from = 0;
  stopAudio();
  director.seek(from);
  director.playing = true;
  clock = { ctxStart: audioCtx().currentTime, t0: from };
  for (const e of director.timeline) {
    const m = e.media;
    if (m.buffer && e.end > from) playBuffer(m.buffer, Math.max(0, e.start - from), Math.max(0, from - e.start));
  }
  for (const c of soundtrackClips(scene(), director)) if (from < c.buffer.duration) playBuffer(c.buffer, 0, from, c);
  $('#btnToggle').textContent = '❚❚';
}
function pause() {
  director.playing = false; clock = null; stopAudio(); stopAt = null;
  $('#btnToggle').textContent = '▶';
}
function stop() { pause(); sequence = null; director.seek(0); updateTransport(); }
function stopAudio() { stopAllAudio(); for (const t of timers) clearTimeout(t); timers.clear(); }

director.onLineStart = (e) => {
  if (e.media.mode !== 'browser' || !director.playing) return;
  const delay = Math.max(0, e.start - director.time);
  const t = setTimeout(() => { timers.delete(t); if (director.playing) speakBrowser(e.line.text, charById(e.line.char)?.voice || {}, e.line.emotion); }, delay * 1000);
  timers.add(t);
};
director.onEnd = () => { clock = null; $('#btnToggle').textContent = '▶'; if (sequence) nextInSequence(); };

// تشغيل مشاهد متتالية (الفيلم كاملاً) مع تسجيل اختياري
async function runSequence(indices, rec = null) {
  sequence = { indices, pos: 0, rec };
  await startSequenceScene();
}
async function startSequenceScene() {
  const sq = sequence;
  sceneIdx = sq.indices[sq.pos];
  renderAll();
  busy(`جارٍ تجهيز «${scene().name}»…`);
  await ensureSceneLoaded(true);
  await prepareTimeline();
  busy(false);
  if (sequence !== sq) return;
  await play(0);
}
function nextInSequence() {
  const sq = sequence;
  sq.pos++;
  if (sq.pos >= sq.indices.length) { sequence = null; if (sq.rec) finishRecording(); if (viewing) setTimeout(() => { if (viewing) { nativeImmersive(false); viewerCard('end'); } }, 600); return; }
  fadeOut = 1;
  setTimeout(() => sequence === sq && startSequenceScene(), 350);
}

// معاينة الانتقالات بين المشاهد أثناء تشغيل الفيلم كاملاً
const fxCanvas = document.createElement('canvas'); fxCanvas.className = 'fx-layer';
document.getElementById('frame').append(fxCanvas);
let fxShown = false;
function drawPreviewTransition() {
  let a = 0, kind = 'fade';
  const sq = sequence;
  if (sq && !recorder && director.duration) {
    const t = director.time, d = director.duration;
    const prev = sq.pos > 0 ? project.scenes[sq.indices[sq.pos - 1]] : null;
    const inK = prev?.transition || 'fade', outK = project.scenes[sceneIdx]?.transition || 'fade';
    const last = sq.pos >= sq.indices.length - 1;
    const tin = inK === 'iris' ? 0.8 : 0.6, tout = outK === 'iris' ? 0.8 : 0.5;
    if (!director.playing && t < 0.05 && sq.pos > 0) { a = 1; kind = inK; }
    else if (t < tin && sq.pos > 0) { a = 1 - t / tin; kind = inK; }
    else if (t > d - tout && !last) { a = Math.min(1, (t - (d - tout)) / tout); kind = outK; }
    else if (t >= d - 0.01 && !last) { a = 1; kind = outK; }
  }
  if (a <= 0.001 || kind === 'cut') { if (fxShown) { fxCanvas.getContext('2d').clearRect(0, 0, fxCanvas.width, fxCanvas.height); fxShown = false; } return; }
  const r = fxCanvas.getBoundingClientRect();
  const W = Math.round(r.width), H = Math.round(r.height);
  if (fxCanvas.width !== W || fxCanvas.height !== H) { fxCanvas.width = W; fxCanvas.height = H; }
  const ctx = fxCanvas.getContext('2d'); ctx.clearRect(0, 0, W, H);
  drawTransition(ctx, W, H, kind, a); fxShown = true;
}

// ---------------- الحلقة الرئيسية ----------------
let last = performance.now();
let fadeOut = 0;
function loop(now) {
  if (offline) { last = now; requestAnimationFrame(loop); return; }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (director.playing && clock) {
    // الزمن مأخوذ من ساعة الصوت لضمان تزامن الشفاه مع الصوت
    const target = clock.t0 + (audioCtx().currentTime - clock.ctxStart);
    director.update(Math.max(0, target - director.time), dt);
    if (stopAt !== null && director.time >= stopAt) pause();
  } else director.update(0, dt); // الشخصيات تتنفس وترمش حتى في وضع الإيقاف
  if (controls.enabled) controls.update();
  stage.render(director.time + (director.idle || 0), stage.quality === 'high' ? director.camState.focus : 0);
  updateOverlay();
  drawPreviewTransition();
  if (recorder) {
    recorder.fade = fadeOut > 0 ? fadeOut : director.time < 0.6 ? 1 - director.time / 0.6 : 0;
    recorder.fadeKind = project.scenes[sceneIdx]?.transition || 'fade';
    fadeOut = Math.max(0, fadeOut - dt * 2.5);
    recorder.frame();
    const p = $('#recProgress'); if (p && sequence) p.style.width = `${((sequence.pos + director.time / director.duration) / sequence.indices.length) * 100}%`;
  }
  updateTransport();
  requestAnimationFrame(loop);
}

function updateOverlay() {
  const t = director.time;
  const cur = director.timeline.find((e) => t >= e.start - 0.05 && t <= e.end + 0.3);
  const sub = $('#subtitle');
  const text = cur && settings.subtitles ? cur.line.text : '';
  const who = cur ? charById(cur.line.char)?.name || '' : '';
  if (sub.dataset.v !== text) {
    sub.dataset.v = text; sub.textContent = '';
    const narr = cur?.line.char === 'narrator';
    sub.classList.toggle('narr', !!narr);
    // كل كلمة في عنصر مستقل لتلوينها تدريجياً مع النطق (ترجمة متدرّجة)
    sub._words = [];
    if (text) {
      if (!narr) sub.append(h('span', { class: 'who' }, who + ':'), ' ');
      let acc = 0;
      for (const part of text.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { sub.append(part); acc += part.length; continue; }
        const w = h('span', { class: 'w' }, part); acc += part.length; w._at = acc / text.length; sub._words.push(w); sub.append(w);
      }
    }
  }
  const kar = settings.karaoke !== false && cur ? Math.max(0, Math.min(1, (t - cur.start) / Math.max(0.3, cur.end - cur.start))) : 1;
  sub.classList.toggle('karaoke', settings.karaoke !== false);
  for (const w of sub._words || []) { const on = w._at <= kar + 0.02 || w === sub._words[0] && kar > 0; if (w._on !== on) { w._on = on; w.classList.toggle('said', on); } }
  const titleOn = director.timeline.length && t < 2.0 && (director.playing || recorder);
  $('#sceneTitle').textContent = scene().name;
  $('#sceneTitle').classList.toggle('show', !!titleOn);
  if (recorder) {
    recorder.subtitle = text ? (cur.line.char === 'narrator' ? `« ${text} »` : `${who}: ${text}`) : null;
    recorder.subProgress = settings.karaoke !== false && text ? (cur.line.char === 'narrator' ? 2 : who.length + 2 + kar * text.length) / recorder.subtitle.length : null;
    recorder.title = scene().name;
    recorder.titleAlpha = t < 2.0 ? Math.min(1, t / 0.5, (2.0 - t) / 0.5) : 0;
  }
  document.querySelectorAll('.line').forEach((el) => el.classList.toggle('playing', !!cur && el.dataset.id === cur.line.id));
  const info = $('#lineInfo');
  const msg = cur ? `🎬 ${cur.shotType === 'custom' ? '📷 زاوية مخصّصة' : label(SHOTS, cur.shotType)} · ${who} · ${label(EMOTIONS, cur.line.emotion)}${cur.line.action !== 'none' ? ' · ' + actionLabel(cur.line.action) : ''}` : director.playing ? '🎬 لقطة تأسيسية' : 'اضغط ▶ لتشغيل المشهد، أو اختر سطراً لمعاينته.';
  if (info.textContent !== msg) info.textContent = msg;
}
// ---------------- الخط الزمني المرئي ----------------
let tlKey = '';
function renderTimeline() {
  const tl = $('#timeline'), track = $('.tl-track', tl), d = director.duration || 0;
  const key = d.toFixed(2) + '|' + director.timeline.map((e) => e.line.id + e.line.char + e.start.toFixed(2)).join(',');
  if (key === tlKey) return;
  tlKey = key; track.innerHTML = '';
  if (!d) return;
  // الزمن يسير من اليمين إلى اليسار كاتجاه القراءة العربية
  for (const e of director.timeline) {
    const c = charById(e.line.char);
    const col = c?.colors?.primary || '#888';
    const blk = h('div', { class: 'tl-block', title: `${c?.name || ''}: ${e.line.text}`, style: `right:${(e.start / d) * 100}%;width:${Math.max(0.4, ((e.end - e.start) / d) * 100)}%;background:${col}` },
      h('span', {}, c?.name || ''));
    blk.ondblclick = (ev) => { ev.stopPropagation(); const el = document.querySelector(`.line[data-id="${e.line.id}"] textarea`); if (el) { document.querySelector(".mobile-nav [data-pane=\"script\"], nav [data-pane=\"script\"]")?.click(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus(); } };
    track.append(blk);
    if (e.line.action !== 'none') track.append(h('div', { class: 'tl-mark', title: actionLabel(e.line.action), style: `right:${(e.start / d) * 100}%` }));
  }
}
$('#timeline').addEventListener('pointerdown', async (ev) => {
  const r = $('#timeline').getBoundingClientRect();
  if (timelineDirty) await prepareTimeline();
  const t = ((r.right - ev.clientX) / r.width) * director.duration;
  const was = director.playing; pause(); director.seek(Math.max(0, t)); if (was) play(director.time);
});
function updateTransport() {
  renderTimeline();
  const dd = director.duration || 0;
  $('.tl-head').style.right = dd ? `${(director.time / dd) * 100}%` : '0';
  const d = director.duration || 0;
  const s = $('#scrub');
  if (document.activeElement !== s) s.value = d ? Math.round((director.time / d) * 1000) : 0;
  const lbl = `${fmt(director.time)} / ${fmt(d)}`;
  if ($('#timeLabel').textContent !== lbl) $('#timeLabel').textContent = lbl;
}
function busy(msg) {
  const b = $('#busy');
  if (!msg) return b.classList.add('hidden');
  b.classList.remove('hidden'); $('span', b).textContent = msg;
}

function musicFileRow(sc) {
  const fileIn = h('input', { type: 'file', accept: 'audio/*,.mp3,.m4a,.wav,.ogg', class: 'hidden', onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 25e6) return toast('الملف كبير جداً (الحد ٢٥ ميغابايت)');
    const key = 'music:' + uid();
    await idbSet(key, await f.arrayBuffer());
    sc.musicFile = { key, name: f.name.replace(/\.[^.]+$/, '') };
    persist(); timelineDirty = true; renderScenes(); toast('🎵 ستُعزف موسيقاك في هذا المشهد');
  } });
  return h('div', { class: 'row-gap music-file' },
    sc.musicFile
      ? [h('span', { class: 'chip' }, '🎵 ', sc.musicFile.name), h('button', { class: 'btn small', title: 'العودة للموسيقى المؤلَّفة', onclick: () => { delete sc.musicFile; persist(); timelineDirty = true; renderScenes(); } }, '✕')]
      : h('button', { class: 'btn small', onclick: () => fileIn.click() }, '🎵 ارفع موسيقاك الخاصة'),
    fileIn,
    sc.musicFile ? null : h('span', { class: 'help' }, 'MP3 أو WAV؛ تتكرر لتغطي المشهد'));
}

// ---------------- مواقع الشخصيات (خريطة من الأعلى) ----------------
function blockingMap(sc) {
  const X0 = -3.6, X1 = 3.6, Z0 = -2.4, Z1 = 2.4;
  const cv = h('canvas', { class: 'blocking', title: 'اسحب الشخصيات لتحديد مواقعها؛ الكاميرا في الأسفل' });
  const wrap = h('div', { class: 'blocking-wrap' }, cv,
    h('div', { class: 'row-gap' },
      h('span', { class: 'help' }, 'اسحب أي شخصية. الجمهور والكاميرا في الأسفل.'),
      h('button', { class: 'btn small', onclick: () => { delete sc.blocking; persist(); timelineDirty = true; live(); draw(); } }, '↺ ترتيب تلقائي')));
  const spots = () => sc.cast.map((id, i) => ({ id, ...(sc.blocking?.[id] || Director.defaultSpot(i, sc.cast.length)) }));
  const toPx = (x, z) => [((x - X0) / (X1 - X0)) * cv.width, ((z - Z0) / (Z1 - Z0)) * cv.height];
  const toW = (px, py) => [X0 + (px / cv.width) * (X1 - X0), Z0 + (py / cv.height) * (Z1 - Z0)];
  const R = 15 * (devicePixelRatio || 1);
  function draw() {
    const dpr = devicePixelRatio || 1, w = Math.round((cv.clientWidth || 260) * dpr), hh = Math.round(w * 0.56);
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
    const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, w, hh);
    const g = ctx.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, '#20232c'); g.addColorStop(1, '#2b2f3a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let x = Math.ceil(X0); x <= X1; x++) { const [px] = toPx(x, 0); ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, hh); ctx.stroke(); }
    for (let z = Math.ceil(Z0); z <= Z1; z++) { const [, py] = toPx(0, z); ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke(); }
    // الكاميرا ومجال رؤيتها
    const [cxp, cyp] = toPx(0, Z1);
    ctx.fillStyle = 'rgba(243,197,108,.08)'; ctx.beginPath(); ctx.moveTo(cxp, cyp); ctx.lineTo(0, 0); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
    ctx.font = `${12 * dpr}px Cairo, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(243,197,108,.8)'; ctx.fillText('🎥 الكاميرا', cxp, cyp - 6 * dpr);
    for (const sp of spots()) {
      const c = charById(sp.id); if (!c) continue;
      const [px, py] = toPx(sp.x, sp.z);
      ctx.fillStyle = c.colors?.primary || '#888'; ctx.strokeStyle = sc.blocking?.[sp.id] ? '#f3c56c' : 'rgba(255,255,255,.7)'; ctx.lineWidth = 2 * dpr;
      ctx.beginPath(); ctx.arc(px, py, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `700 ${11 * dpr}px Cairo, sans-serif`; ctx.fillText(c.name, px, py + R + 13 * dpr);
      ctx.font = `700 ${13 * dpr}px Cairo, sans-serif`; ctx.fillText(c.name[0], px, py + 5 * dpr);
    }
  }
  const live = () => { if (director.scene === sc) { director.applyBlocking(); director.seek(director.time); } };
  let drag = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)]; };
  cv.addEventListener('pointerdown', (e) => {
    const [px, py] = pos(e);
    const hit = spots().find((sp) => { const [x, y] = toPx(sp.x, sp.z); return Math.hypot(px - x, py - y) < R * 1.4; });
    if (!hit) return;
    drag = hit.id; cv.setPointerCapture(e.pointerId); pause(); e.preventDefault();
    // تثبيت الآخرين في مواقعهم الحالية حتى لا يقفزوا عند تحريك واحد
    sc.blocking = Object.fromEntries(spots().map((sp) => [sp.id, { x: +sp.x.toFixed(2), z: +sp.z.toFixed(2) }]));
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    let [x, z] = toW(...pos(e));
    x = Math.max(X0 + 0.3, Math.min(X1 - 0.3, x)); z = Math.max(Z0 + 0.3, Math.min(Z1 - 0.5, z));
    sc.blocking[drag] = { x: +x.toFixed(2), z: +z.toFixed(2) };
    draw(); live();
  });
  const end = () => { if (!drag) return; drag = null; persist(); timelineDirty = true; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  requestAnimationFrame(draw);
  return wrap;
}

// ---------------- لوحة المشاهد ----------------
function renderScenes() {
  const root = $('#tab-scenes');
  root.innerHTML = '';
  project.scenes.forEach((sc, i) => {
    root.append(h('div', { class: 'scene-item' + (i === sceneIdx ? ' active' : ''), onclick: () => selectScene(i) },
      h('div', { class: 'name' }, h('span', {}, sc.name), h('span', { class: 'meta' }, `${sc.lines.length} سطر`)),
      h('div', { class: 'meta' }, `${label(SETS, sc.set)} · ${sc.cast.length} شخصيات`)));
  });
  root.append(h('button', { class: 'btn wide', onclick: addScene }, '＋ مشهد جديد'),
    h('button', { class: 'btn wide ai', onclick: openStoryWriter }, '✨ اكتب قصة كاملة بالذكاء الاصطناعي'));

  const sc = scene();
  root.append(
    h('div', { class: 'section-title' }, 'إعدادات المشهد الحالي'),
    h('label', { class: 'field' }, 'اسم المشهد', h('input', { value: sc.name, onchange: (e) => { sc.name = e.target.value; persist(); renderScenes(); } })),
    h('label', { class: 'field' }, 'الديكور', select(SETS, sc.set, (v) => { sc.set = v; persist(); ensureSceneLoaded(); renderScenes(); })),
    h('label', { class: 'field' }, '🎞 طابع الصورة', select(LOOK_LIST, sc.look || 'none', (v) => { if (v === 'none') delete sc.look; else sc.look = v; persist(); if (director.scene === sc) stage.setLook(v); })),
    h('label', { class: 'field' }, 'الإضاءة ووقت اليوم', select(LIGHTINGS, sc.lighting || 'default', (v) => { sc.lighting = v; persist(); const w = stage.weather.mode; stage.weather.clear(); stage.setLighting(v); stage.weather.set(w); })),
    h('label', { class: 'field' }, 'الانتقال إلى المشهد التالي', select(TRANSITIONS, sc.transition || 'fade', (v) => { sc.transition = v; persist(); })),
    h('label', { class: 'field' }, 'الطقس والأجواء', select(WEATHERS, sc.weather || 'none', (v) => { sc.weather = v; persist(); timelineDirty = true; stage.weather.set(v); })),
    h('div', { class: 'section-title' }, 'الموسيقى والصوت'),
    h('label', { class: 'field' }, 'الموسيقى التصويرية', select(MOODS, sc.music || 'auto', (v) => { sc.music = v; persist(); timelineDirty = true; }, sc.musicFile ? { disabled: true } : {})),
    musicFileRow(sc),
    h('label', { class: 'field' }, 'مستوى الموسيقى', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: sc.musicVol ?? 0.55, onchange: (e) => { sc.musicVol = +e.target.value; persist(); } })),
    h('div', { class: 'row-gap', style: 'flex-wrap:wrap' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!sc.seated, onchange: (e) => { sc.seated = e.target.checked; persist(); timelineDirty = true; prepareTimeline().then(() => director.seek(director.time)); } }), ' الشخصيات جالسة'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: project.emotes !== false, onchange: (e) => { project.emotes = e.target.checked; persist(); timelineDirty = true; } }), ' رموز كرتونية (❗💢💧)'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: sc.ambience !== false, onchange: (e) => { sc.ambience = e.target.checked; persist(); timelineDirty = true; } }), ' أصوات المكان'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: sc.sfx !== false, onchange: (e) => { sc.sfx = e.target.checked; persist(); timelineDirty = true; } }), ' مؤثرات الحركات')),
    h('div', { class: 'section-title' }, 'مواقع الشخصيات على المسرح'),
    blockingMap(sc),
    h('div', { class: 'section-title' }, 'طاقم المشهد'),
    h('div', { class: 'cast' }, sc.cast.map((id, i) => {
      const c = charById(id); if (!c) return null;
      return h('span', { class: 'cast-chip' }, avatarImg(c), c.name,
        h('button', { title: 'تحريك يميناً', onclick: () => moveCast(i, -1) }, '→'),
        h('button', { title: 'تحريك يساراً', onclick: () => moveCast(i, 1) }, '←'),
        h('button', { title: 'إزالة', onclick: () => { sc.cast.splice(i, 1); persist(); ensureSceneLoaded(); renderAll(); } }, '✕'));
    })),
    h('div', { class: 'help' }, 'أضف شخصيات من تبويب «الشخصيات». ترتيب الطاقم هنا هو ترتيب وقوفهم على المسرح.'),
    h('div', { class: 'actions' },
      h('button', { class: 'btn small', onclick: duplicateScene }, '⎘ نسخ المشهد'),
      project.scenes.length > 1 ? h('button', { class: 'btn small danger', onclick: deleteScene }, '🗑 حذف المشهد') : null,
      h('button', { class: 'btn small', disabled: sceneIdx === 0, onclick: () => moveScene(-1) }, '▲'),
      h('button', { class: 'btn small', disabled: sceneIdx === project.scenes.length - 1, onclick: () => moveScene(1) }, '▼')),
  );
}
function moveCast(i, d) {
  const c = scene().cast, j = i + d;
  if (j < 0 || j >= c.length) return;
  [c[i], c[j]] = [c[j], c[i]]; persist(); ensureSceneLoaded(); renderScenes();
}
function selectScene(i) { pause(); sceneIdx = i; ensureSceneLoaded(); director.seek(0); renderAll(); }
function addScene() {
  const prev = scene();
  project.scenes.push(newScene(`المشهد ${project.scenes.length + 1}`, prev?.set || 'majlis', [...(prev?.cast || [])]));
  persist(); selectScene(project.scenes.length - 1);
}
function duplicateScene() {
  const c = structuredClone(scene()); c.id = uid(); c.name += ' (نسخة)'; c.lines.forEach((l) => (l.id = uid()));
  project.scenes.splice(sceneIdx + 1, 0, c); persist(); selectScene(sceneIdx + 1);
}
async function deleteScene() {
  if (!(await confirmDialog(`حذف «${scene().name}» نهائياً؟`, 'حذف'))) return;
  project.scenes.splice(sceneIdx, 1); persist(); selectScene(Math.max(0, sceneIdx - 1));
}
function moveScene(d) {
  const s = project.scenes, j = sceneIdx + d;
  [s[sceneIdx], s[j]] = [s[j], s[sceneIdx]]; sceneIdx = j; persist(); renderScenes();
}

// ---------------- مكتبة الشخصيات ----------------
function renderLibrary() {
  const root = $('#tab-library');
  root.innerHTML = '';
  $('#charCount').textContent = characters.length;
  const search = h('input', { class: 'search', placeholder: '🔍 ابحث عن شخصية…', value: libFilter, oninput: (e) => { libFilter = e.target.value; fillGrid(); } });
  const grid = h('div', { class: 'lib-grid' });
  root.append(search,
    h('div', { class: 'row-gap', style: 'margin:0 0 10px' },
      h('button', { class: 'btn', style: 'flex:1', onclick: createCharacter }, '＋ شخصية جديدة'),
      h('button', { class: 'btn', style: 'flex:1', onclick: openMotions }, '🎞 الحركات'),
      h('button', { class: 'btn', style: 'flex:1', title: 'استيراد شخصية احترافية: VRM (من VRoid Studio وغيره) أو GLB بهيكل عظمي (Mixamo، Ready Player Me، Blender)', onclick: importCharacter }, '⬆ استيراد VRM / GLB')),
    grid);
  const fillGrid = () => {
    grid.innerHTML = '';
    const sc = scene();
    const list = characters.filter((c) => !libFilter || (c.name + c.bio).includes(libFilter));
    let i = 0;
    for (const c of list) {
      const img = h('img', { alt: c.name });
      const inScene = sc.cast.includes(c.id);
      grid.append(h('div', { class: 'char-card' },
        img, inScene ? h('span', { class: 'in-scene' }, 'في المشهد') : null,
        c.kind === 'model' ? h('span', { class: 'pro-badge' }, (c.model?.format || 'model').toUpperCase()) : null,
        h('div', { class: 'nm' }, c.name), h('div', { class: 'bio' }, c.bio || ''),
        h('div', { class: 'acts' },
          h('button', { class: 'btn small', onclick: () => toggleCast(c.id) }, inScene ? '− إخراج' : '＋ للمشهد'),
          h('button', { class: 'btn small', onclick: () => editCharacter(c) }, '✎ تعديل'))));
      // رسم الصور تدريجياً حتى لا تتجمد الواجهة
      setTimeout(() => { portraitAsync(c).then((u) => (img.src = u)).catch(() => {}); }, 30 * i++);
    }
  };
  fillGrid();
}
function toggleCast(id) {
  const c = scene().cast;
  const i = c.indexOf(id);
  if (i >= 0) c.splice(i, 1);
  else { if (c.length >= 8) return toast('الحد الأقصى 8 شخصيات في المشهد الواحد'); c.push(id); }
  persist(); ensureSceneLoaded(); renderAll();
}
function editCharacter(c) {
  const custom = loadCustomCharacters();
  const isPreset = BUILTIN_CHARACTERS.some((p) => p.id === c.id);
  const isCustom = custom.some((x) => x.id === c.id) ? (isPreset ? 'override' : 'custom') : false;
  openCharacterEditor(c, {
    settings, isCustom,
    onSave: (def) => {
      const list = loadCustomCharacters().filter((x) => x.id !== def.id);
      list.push(def); saveCustomCharacters(list);
      characters = allCharacters(); mediaCache.clear(); ensureSceneLoaded(true); renderAll();
    },
    onDelete: (id) => {
      const gone = loadCustomCharacters().find((x) => x.id === id);
      if (gone?.model?.key && !BUILTIN_CHARACTERS.some((b) => b.id === id)) idbSet(gone.model.key, null);
      saveCustomCharacters(loadCustomCharacters().filter((x) => x.id !== id));
      characters = allCharacters();
      if (!charById(id)) project.scenes.forEach((s) => (s.cast = s.cast.filter((x) => x !== id)));
      persist(); ensureSceneLoaded(true); renderAll();
    },
  });
}
function avatarImg(c, cls) {
  const img = h('img', { alt: '', class: cls });
  portraitAsync(c).then((u) => (img.src = u)).catch(() => {});
  return img;
}
async function importCharacter() {
  const def = await importModelFile({ busy, toast });
  if (!def) return;
  const list = loadCustomCharacters(); list.push(def); saveCustomCharacters(list);
  characters = allCharacters();
  libFilter = ''; renderAll();
  editCharacter(charById(def.id));
}
function createCharacter() {
  editCharacter({ ...structuredClone(PRESET_CHARACTERS[Math.floor(Math.random() * PRESET_CHARACTERS.length)]), id: 'c_' + uid(), name: 'شخصية جديدة', bio: '' });
}

// ---------------- محرر الحوار ----------------
function renderLines() {
  const root = $('#lines');
  root.innerHTML = '';
  const sc = scene();
  if (!sc.lines.length) root.append(h('div', { class: 'help', style: 'padding:20px;text-align:center' }, 'لا توجد أسطر بعد. أضف سطراً، أو اضغط «✍ كتابة كنص» لكتابة الحوار كاملاً دفعة واحدة.'));
  const castChars = () => {
    const ids = new Set([...sc.cast, ...sc.lines.map((l) => l.char)]);
    ids.delete('narrator');
    return [...[...ids].map(charById).filter(Boolean).map((c) => ({ id: c.id, label: c.name })), { id: 'narrator', label: '🎙 الراوي' }];
  };
  sc.lines.forEach((line, i) => {
    const c = charById(line.char);
    const change = (k) => (v) => { line[k] = v; persist(); timelineDirty = true; if (k === 'char') { if (v !== 'narrator' && !sc.cast.includes(v)) { sc.cast.push(v); ensureSceneLoaded(); renderScenes(); } renderLines(); } };
    const fileIn = h('input', { type: 'file', accept: 'audio/*', class: 'hidden', onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const key = 'upload:' + uid();
      await idbSet(key, await f.arrayBuffer());
      line.audioKey = key; persist(); timelineDirty = true; renderLines(); toast('تم إرفاق التسجيل الصوتي بالسطر');
    } });
    root.append(h('div', { class: 'line', 'data-id': line.id },
      h('div', {}, c?.kind === 'narrator' ? h('div', { class: 'av narrator-av' }, '🎙') : c ? avatarImg(c, 'av') : h('div', { class: 'av' }), h('div', { class: 'num' }, i + 1)),
      h('div', {},
        h('div', { class: 'controls' },
          select(castChars(), line.char, change('char'), { title: 'الشخصية' }),
          select(EMOTIONS, line.emotion, change('emotion'), { title: 'الانفعال' }),
          select(actionList(), line.action, change('action'), { title: 'الحركة' }),
          select(EMOTES, line.emote || 'auto', (v) => { if (v === 'auto') delete line.emote; else line.emote = v; persist(); timelineDirty = true; }, { title: 'رمز كرتوني فوق الرأس' }),
          select([{ id: '', label: '🤲 يحمل: كما هو' }, ...PROPS.map((p) => ({ id: p.id, label: p.id === 'none' ? '🤲 يترك ما في يده' : p.label }))], line.prop || '', (v) => { if (v) line.prop = v; else delete line.prop; persist(); timelineDirty = true; }, { title: 'ما تحمله الشخصية من هذا السطر فصاعداً' }),
          select(line.cam?.from ? [...SHOTS, { id: 'custom', label: '📷 زاوية مخصّصة' }] : SHOTS, line.shot, change('shot'), { title: 'اللقطة' }),
          select(SFX, line.sfx || '', (v) => { if (v) line.sfx = v; else delete line.sfx; persist(); timelineDirty = true; }, { title: 'مؤثر صوتي مع بداية السطر', class: 'span2' })),
        h('textarea', { dir: 'rtl', placeholder: 'اكتب الحوار هنا…', oninput: (e) => { line.text = e.target.value; persist(); timelineDirty = true; } }, line.text),
        h('div', { class: 'tools' },
          h('button', { title: 'معاينة هذا السطر', onclick: () => previewLine(i) }, '▶ معاينة'),
          h('button', { title: 'سجّل صوتك لهذا السطر بالميكروفون', onclick: () => openRecorder(line) }, '🎙 سجّل'),
          h('button', { title: 'إرفاق ملف تسجيل صوتي جاهز', onclick: () => fileIn.click() }, '📎 ملف'),
          line.audioKey ? h('button', { title: 'إزالة التسجيل', onclick: () => { delete line.audioKey; persist(); timelineDirty = true; renderLines(); } }, '✕ التسجيل') : null,
          h('button', { title: 'نقل للأعلى', disabled: i === 0, onclick: () => moveLine(i, -1) }, '▲'),
          h('button', { title: 'نقل للأسفل', disabled: i === sc.lines.length - 1, onclick: () => moveLine(i, 1) }, '▼'),
          h('button', { title: 'إدراج سطر بعده', onclick: () => addLine(i + 1) }, '＋'),
          h('button', { title: 'حذف', onclick: () => { sc.lines.splice(i, 1); persist(); timelineDirty = true; renderLines(); renderScenes(); } }, '🗑'),
          h('span', { class: 'badge', 'data-badge': line.id }, ''),
          fileIn)),
    ));
  });
  renderLineBadges();
}
// استوديو تسجيل الصوت: ملقّن بنص السطر، عدّ تنازلي، مقياس مستوى حيّ، استماع قبل الحفظ
function openRecorder(line) {
  pause();
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return toast('متصفحك لا يدعم التسجيل من الميكروفون — استخدم «📎 ملف»');
  const c = charById(line.char);
  let stream = null, rec = null, chunks = [], blob = null, raf = 0, ctx = null, t0 = 0, state = 'idle';
  const meter = h('canvas', { class: 'rec-meter', width: 600, height: 70 });
  const timer = h('div', { class: 'rec-timer' }, '0:00');
  const status = h('div', { class: 'help' }, 'اضغط «⏺ ابدأ» ثم اقرأ النص بصوت الشخصية. سيبدأ التسجيل بعد عدّ ٣-٢-١.');
  const audio = h('audio', { controls: true, class: 'hidden' });
  const btnRec = h('button', { class: 'btn primary rec-btn' }, '⏺ ابدأ');
  const btnSave = h('button', { class: 'btn primary', disabled: true }, '✔ استخدم هذا التسجيل');
  const stopAll = () => { cancelAnimationFrame(raf); try { rec && rec.state !== 'inactive' && rec.stop(); } catch {} stream && stream.getTracks().forEach((t) => t.stop()); ctx && ctx.close().catch(() => {}); stream = null; ctx = null; };
  const draw = (an) => {
    const g = meter.getContext('2d'), d = new Uint8Array(an.fftSize);
    const loop = () => {
      an.getByteTimeDomainData(d);
      let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v - 128) / 128);
      g.fillStyle = '#0d1020'; g.fillRect(0, 0, 600, 70);
      g.strokeStyle = pk > 0.92 ? '#ff5d5d' : '#ffc94a'; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < d.length; i += 4) { const x = (i / d.length) * 600, y = 35 + ((d[i] - 128) / 128) * 33; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      g.fillStyle = pk > 0.92 ? '#ff5d5d' : '#4ade80'; g.fillRect(0, 64, 600 * Math.min(1, pk * 1.2), 6);
      if (state === 'rec') { const s = (performance.now() - t0) / 1000; timer.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; if (s > 60) finish(); }
      raf = requestAnimationFrame(loop);
    };
    loop();
  };
  const finish = () => { if (state !== 'rec') return; state = 'done'; rec.stop(); btnRec.textContent = '⏺ أعد التسجيل'; btnRec.classList.remove('on'); };
  const start = async () => {
    if (state === 'rec') return finish();
    if (state === 'count') return;
    try { stream = stream || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { return toast('لم يُسمح باستخدام الميكروفون — اسمح به من إعدادات المتصفح'); }
    if (!ctx) { ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an); draw(an); }
    state = 'count'; blob = null; btnSave.disabled = true; audio.classList.add('hidden');
    for (const n of ['٣', '٢', '١']) { status.textContent = n + '…'; status.classList.add('rec-count'); await new Promise((r) => setTimeout(r, 700)); }
    status.classList.remove('rec-count');
    status.textContent = '🔴 يسجّل الآن — اضغط «⏹ إيقاف» عند الانتهاء';
    chunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      audio.src = URL.createObjectURL(blob); audio.classList.remove('hidden');
      btnSave.disabled = false;
      status.textContent = 'استمع للتسجيل، ثم احفظه أو أعد المحاولة.';
    };
    rec.start(); t0 = performance.now(); state = 'rec';
    btnRec.textContent = '⏹ إيقاف'; btnRec.classList.add('on');
  };
  btnRec.onclick = start;
  btnSave.onclick = async () => {
    if (!blob) return;
    const key = 'upload:' + uid();
    await idbSet(key, await blob.arrayBuffer());
    line.audioKey = key; persist(); timelineDirty = true;
    close(); renderLines(); toast('🎙 صار صوتك هو صوت هذا السطر');
  };
  const close = openModal(h('div', { class: 'rec-modal' },
    h('h2', {}, '🎙 تسجيل صوت السطر'),
    h('div', { class: 'rec-who' }, c ? (c.kind === 'narrator' ? h('div', { class: 'av narrator-av' }, '🎙') : avatarImg(c, 'av')) : null, h('b', {}, c?.name || 'الراوي'), h('span', { class: 'chip' }, (EMOTIONS.find((e) => e.id === line.emotion) || {}).label || '')),
    h('div', { class: 'rec-prompt', dir: 'rtl' }, line.text || '(السطر فارغ — اكتب الحوار أولاً أو سجّل ما تشاء)'),
    meter, h('div', { class: 'row-gap rec-row' }, btnRec, timer), status, audio,
    h('div', { class: 'actions' }, btnSave),
    h('div', { class: 'help' }, 'نصيحة: اقترب من الميكروفون في غرفة هادئة. يُحفظ التسجيل في هذا المتصفح، وتتحرّك شفاه الشخصية على صوتك تلقائياً.'),
  ), { onClose: stopAll });
}
function renderLineBadges() {
  for (const line of scene().lines) {
    const b = document.querySelector(`[data-badge="${line.id}"]`);
    if (!b) continue;
    const m = line.audioKey ? 'upload' : line._mode;
    b.textContent = { upload: '🎤 تسجيل', native: '🗣 صوت الجهاز', eleven: '🔊 ElevenLabs', browser: '🗣 صوت المتصفح', silent: '🔇 بلا صوت' }[m] || '…';
    b.classList.toggle('ok', m === 'upload' || m === 'eleven' || m === 'native');
  }
}
function moveLine(i, d) { const l = scene().lines; [l[i], l[i + d]] = [l[i + d], l[i]]; persist(); timelineDirty = true; renderLines(); }
function addLine(at) {
  const sc = scene();
  const prev = sc.lines[at - 1];
  // المتكلم التالي تلقائياً: شخص غير المتكلم السابق
  const next = sc.cast.find((id) => id !== prev?.char) || sc.cast[0] || characters[0].id;
  if (!sc.cast.includes(next)) sc.cast.push(next);
  sc.lines.splice(at ?? sc.lines.length, 0, newLine(next, ''));
  persist(); timelineDirty = true; ensureSceneLoaded(); renderLines(); renderScenes();
  setTimeout(() => { const ta = document.querySelectorAll('.line textarea')[at ?? sc.lines.length - 1]; ta && ta.focus(); }, 0);
}
async function previewLine(i) {
  if (timelineDirty) { busy('جارٍ التجهيز…'); await prepareTimeline(); busy(false); }
  const e = director.timeline[i];
  if (!e) return;
  await play(Math.max(0, e.walkStart - 0.3));
  stopAt = e.end + 0.4;
}

// ---------------- السيناريو النصي ----------------
function openScreenplay() {
  const sc = scene();
  const ta = h('textarea', { class: 'big', dir: 'rtl' }, screenplayText(sc, [...characters, NARRATOR]));
  const names = characters.map((c) => c.name).join('، ');
  const apply = (append) => {
    const { lines, unknown } = parseScreenplay(ta.value, [...characters, NARRATOR]);
    if (!lines.length) return toast('لم أجد أسطراً بالصيغة المطلوبة');
    if (append) sc.lines.push(...lines); else sc.lines = lines;
    for (const l of lines) if (!sc.cast.includes(l.char)) sc.cast.push(l.char);
    persist(); timelineDirty = true; ensureSceneLoaded(); renderAll(); close();
    toast(`تمت إضافة ${lines.length} سطر${unknown.length ? ` · أسماء غير معروفة: ${unknown.join('، ')}` : ''}`, 5000);
  };
  const close = openModal(h('div', {},
    h('h2', {}, '✍ كتابة السيناريو كنص'),
    h('div', { class: 'help' },
      'اكتب كل سطر بالصيغة: ', h('code', {}, 'الاسم (انفعال، حركة، لقطة): النص'), h('br'),
      'مثال: ', h('code', {}, 'سامي (سعيد، يلوّح): مرحباً يا جدي!'), ' — ', h('code', {}, 'ليلى (متفاجئ، يشير، لقطة قريبة): انظروا هناك!'), h('br'),
      'الانفعالات: ', EMOTIONS.map((e) => e.label).join('، '), h('br'),
      'الحركات: ', ACTIONS.filter((a) => a.id !== 'none').map((a) => a.label).join('، '), h('br'),
      'الشخصيات المتاحة: ', names),
    ta,
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: () => apply(false) }, 'استبدال حوار المشهد'),
      h('button', { class: 'btn', onclick: () => apply(true) }, 'إضافة في النهاية'))), { wide: true });
}

// ---------------- توليد الأصوات ----------------
async function generateAll() {
  if (!settings.elevenKey) { toast('أضف مفتاح ElevenLabs من ⚙ الإعدادات أولاً'); return openSettings(); }
  const missing = scene().lines.filter((l) => !charById(l.char)?.voice?.eleven).map((l) => charById(l.char)?.name);
  if (missing.length) toast(`شخصيات بلا صوت ElevenLabs: ${[...new Set(missing)].join('، ')} — حدّده من محرر الشخصية`, 6000);
  busy('جارٍ توليد الأصوات عبر ElevenLabs…');
  try { await prepareTimeline({ generate: true }); toast('تم توليد الأصوات وحفظها على جهازك'); }
  finally { busy(false); }
}

// ---------------- الحركات المسجّلة ----------------
const actionList = () => [...ACTIONS, ...listMotions().map((m) => ({ id: MOTION_PREFIX + m.id, label: '🎞 ' + m.name }))];
const actionLabel = (id) => (isMotion(id) ? '🎞 ' + (motionMeta(motionId(id))?.name || 'حركة محذوفة') : label(ACTIONS, id));
function openMotions() {
  const fileIn = h('input', { type: 'file', accept: '.vrma,.fbx,.glb,.gltf', multiple: true, class: 'hidden', onchange: async (e) => {
    const files = [...e.target.files]; if (!files.length) return;
    busy('جارٍ تحويل الحركة…');
    try {
      const { importMotionFile } = await import('./anim/motionImport.js');
      let n = 0;
      for (const f of files) for (const c of await importMotionFile(f)) { await saveMotion(c); n++; }
      toast(`تمت إضافة ${n} حركة`);
    } catch (err) { console.error(err); toast('⚠ ' + (err.message || err), 6000); }
    busy(false); close(); openMotions(); renderLines();
  } });
  const list = listMotions();
  const close = openModal(h('div', {},
    h('h2', {}, '🎞 الحركات المسجّلة'),
    h('div', { class: 'help' },
      'استورد حركات جسم كاملة مسجّلة (رقص، قتال، جري، جلوس، سقوط…) وطبّقها على أي شخصية من قائمة «الحركة» في سطر الحوار.', h('br'),
      '• ', h('b', {}, 'Mixamo'), ': اختر الحركة ثم Download بصيغة FBX (With Skin أو Without Skin). ', h('br'),
      '• ', h('b', {}, 'VRMA'), ': حركات VRM Animation من VRoid Hub وBooth وغيرها. ', h('br'),
      '• ', h('b', {}, 'GLB'), ': أي ملف فيه حركات لهيكل بشري في وضع T أو A.'),
    list.length ? h('div', { class: 'motion-list' }, list.map((m) => h('div', { class: 'motion-item' },
      h('input', { value: m.name, onchange: (e) => { renameMotion(m.id, { name: e.target.value }); renderLines(); } }),
      h('span', { class: 'meta' }, `${m.dur.toFixed(1)} ث · ${m.src.toUpperCase()}`),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: m.loop, onchange: (e) => { renameMotion(m.id, { loop: e.target.checked }); timelineDirty = true; } }), ' تكرار'),
      h('select', { title: 'تطبيق على سطر', onchange: (e) => e.target.value !== '' && useMotion(m.id, +e.target.value) },
        h('option', { value: '' }, '➜ تطبيق على سطر…'),
        scene().lines.map((l, i) => h('option', { value: i }, `${i + 1}. ${(charById(l.char)?.name || '')}: ${(l.text || '').slice(0, 24)}`))),
      h('button', { class: 'btn small', title: 'حذف', onclick: async () => { await deleteMotion(m.id); close(); openMotions(); renderLines(); } }, '🗑')))) : h('p', { class: 'help' }, 'لا توجد حركات بعد.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => fileIn.click() }, '⬆ استيراد حركة (FBX / VRMA / GLB)'), fileIn)), { wide: true });
  function useMotion(id, i) {
    const ln = scene().lines[i];
    if (!ln) return;
    ln.action = MOTION_PREFIX + id; persist(); timelineDirty = true; renderLines(); close();
    toast('تم تعيين الحركة للسطر ' + (i + 1));
  }
}

// ---------------- مكتبة القصص الجاهزة ----------------
function openStoryLibrary() {
  const load = async (st) => {
    close();
    if (project.scenes.some((sc) => sc.lines.length) && !(await confirmDialog(`فتح «${st.title}» كفيلم جديد؟ فيلمك الحالي يبقى محفوظاً في «🎬 أفلامي».`))) return;
    mediaCache.clear(); switchProject(storyProject(st.id, characters)); toast('📖 ' + st.title);
  };
  const close = openModal(h('div', {},
    h('h2', {}, '📚 مكتبة القصص'),
    h('div', { class: 'help' }, 'أفلام قصيرة جاهزة للمشاهدة والتعديل والتصدير. استخدمها نقطة انطلاق لقصصك.'),
    h('div', { class: 'story-grid' },
      [{ id: 'sample', icon: '🗺', title: 'كنز الجد', audience: 'العائلة كلها', logline: 'الجد يكشف لأحفاده سرّ خريطة قديمة مخبأة في البيت.' }, ...STORIES].map((st) =>
        h('button', { class: 'story-card', onclick: () => st.id === 'sample' ? (close(), confirmDialog('فتح «كنز الجد» كفيلم جديد؟ فيلمك الحالي يبقى محفوظاً في «🎬 أفلامي».').then((ok) => { if (ok) { project = sampleProject(); sceneIdx = 0; persist(); ensureSceneLoaded(true); renderAll(); } })) : load(st) },
          h('span', { class: 'icon' }, st.icon), h('b', {}, st.title), h('span', { class: 'aud' }, st.audience), h('span', { class: 'log' }, st.logline)))),
    h('div', { class: 'actions' }, h('button', { class: 'btn ai', onclick: () => { close(); openStoryWriter(); } }, '✨ أو اكتب قصة جديدة بالذكاء الاصطناعي'))), { wide: true });
}

// ---------------- قصة سريعة من قالب (بلا إنترنت) ----------------
function openTemplates() {
  let pick = TEMPLATES[0];
  const pool = characters.filter((c) => c.kind !== 'narrator');
  const shuffled = pool.filter((c) => c.gender !== 'f' && !c.model).sort(() => Math.random() - 0.5);
  const roles = { A: shuffled[0]?.id, B: shuffled[1]?.id, C: shuffled[2]?.id };
  const roleBox = h('div', { class: 'tpl-roles' });
  const drawRoles = () => {
    roleBox.innerHTML = '';
    const names = ['البطل', 'الصديق', 'الشخصية الثالثة'];
    ['A', 'B', 'C'].slice(0, pick.roles).forEach((k, i) => roleBox.append(h('label', { class: 'field' }, `${names[i]} (${k})`,
      select(pool.map((c) => ({ id: c.id, label: c.name })), roles[k], (v) => { roles[k] = v; }))));
  };
  const cards = TEMPLATES.map((t) => h('button', { class: 'story-card' + (t === pick ? ' on' : ''), onclick: (e) => { pick = t; cards.forEach((c) => c.classList.remove('on')); e.currentTarget.classList.add('on'); drawRoles(); } },
    h('span', { class: 'icon' }, t.icon), h('b', {}, t.title), h('span', { class: 'aud' }, `${t.roles} شخصيات · ${t.scenes.length} مشاهد`), h('span', { class: 'log' }, t.desc)));
  drawRoles();
  const close = openModal(h('div', {},
    h('h2', {}, '🎲 قصة سريعة من قالب'),
    h('div', { class: 'help' }, 'اختر قالباً ووزّع الأدوار على شخصياتك المفضّلة، فيُبنى فيلم كامل بأسمائهم: حوار وانفعالات وحركات ولقطات ومؤثرات. يعمل بلا إنترنت وبلا مفاتيح.'),
    h('div', { class: 'story-grid' }, cards),
    h('div', { class: 'section-title' }, 'توزيع الأدوار'),
    roleBox,
    h('div', { class: 'help' }, 'الحوار مكتوب بصيغة المذكّر؛ إن اخترت شخصيات مؤنثة فعدّل الأفعال بعد إنشاء الفيلم (مثلاً «أنتِ» بدل «أنت»).'),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: () => {
        const used = ['A', 'B', 'C'].slice(0, pick.roles).map((k) => roles[k]);
        if (new Set(used).size < used.length) return toast('اختر شخصية مختلفة لكل دور');
        close(); mediaCache.clear(); switchProject(templateProject(pick.id, roles, characters)); toast(`🎬 ${pick.title} — اضغط ▶ للمشاهدة`, 4000);
      } }, '🎬 اصنع الفيلم'),
      h('button', { class: 'btn ai', onclick: () => { close(); settings.claudeKey ? openStoryWriter() : openSettings(); } }, settings.claudeKey ? '✨ أو اكتب بالذكاء الاصطناعي' : '⚙ أضف مفتاح Claude لكتابة قصص جديدة'))), { wide: true });
}

// ---------------- كاتب القصص بالذكاء الاصطناعي ----------------
const aiPrefs = { idea: '', genre: 'adventure', audience: 'family', scenes: 3, lines: 8, mode: 'new', cast: [], ...loadJSON('hakaya.ai', {}) };
function openStoryWriter() {
  if (!settings.claudeKey) { toast('كاتب القصص بالذكاء يحتاج مفتاح Claude API من ⚙ الإعدادات. وإلى ذلك الحين: اصنع قصة سريعة من قالب!', 6000); return openTemplates(); }
  const o = { ...aiPrefs, cast: aiPrefs.cast.filter((id) => characters.some((c) => c.id === id)) };
  const field = (lbl, el, help) => h('label', { class: 'field' }, lbl, el, help ? h('span', { class: 'help' }, help) : null);
  const num = (key, min, max) => h('input', { type: 'number', min, max, value: o[key], onchange: (e) => (o[key] = Math.max(min, Math.min(max, Math.round(+e.target.value || min)))) });
  const chips = h('div', { class: 'chips' }, characters.map((c) => {
    const b = h('button', { class: 'chip' + (o.cast.includes(c.id) ? ' on' : ''), type: 'button', onclick: () => {
      o.cast = o.cast.includes(c.id) ? o.cast.filter((x) => x !== c.id) : [...o.cast, c.id];
      b.classList.toggle('on');
    } }, c.name);
    return b;
  }));
  const IDEAS = ['طفلان يجدان صندوقاً قديماً على شاطئ البحر فيه رسالة من بحّار', 'روبوت صغير في سفينة فضاء يتعلم معنى الصداقة', 'سباق طريف في السوق الشعبي قبل العيد', 'الجد يحكي لأحفاده عن الكرم في ليلة بالصحراء', 'سرّ اختفاء الكعك من مطبخ البيت'];
  const ta = h('textarea', { dir: 'rtl', rows: 4, placeholder: 'مثال: ' + IDEAS[Math.floor(Math.random() * IDEAS.length)], oninput: (e) => (o.idea = e.target.value) }, o.idea);
  const close = openModal(h('div', {},
    h('h2', {}, '✨ كاتب القصص بالذكاء الاصطناعي'),
    h('div', { class: 'help' }, 'اكتب فكرتك بسطر أو سطرين، وسيكتب Claude فيلماً كاملاً: مشاهد وديكورات وموسيقى وحواراً بانفعالات وحركات ولقطات، جاهزاً للتشغيل والتعديل.'),
    field('فكرة القصة', ta, 'اتركها فارغة ليختار Claude فكرة أصيلة بنفسه.'),
    h('div', { class: 'grid2' },
      field('النوع', select(GENRES, o.genre, (v) => (o.genre = v))),
      field('الجمهور', select(AUDIENCES, o.audience, (v) => (o.audience = v))),
      field('عدد المشاهد', num('scenes', 1, 8)),
      field('أسطر كل مشهد', num('lines', 3, 16))),
    field('الشخصيات', chips, 'اختر شخصيات بعينها، أو اتركها كلها غير محددة ليختار Claude الأنسب.'),
    field('أين تُوضع القصة؟', select([{ id: 'new', label: 'فيلم جديد (يستبدل المشروع الحالي)' }, { id: 'append', label: 'تكملة الفيلم الحالي (مشاهد جديدة بعده)' }], o.mode, (v) => (o.mode = v))),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: async () => {
      Object.assign(aiPrefs, o); saveJSON('hakaya.ai', aiPrefs);
      if (o.mode === 'new' && project.scenes.some((sc) => sc.lines.length) && !(await confirmDialog('ستُفتح القصة الجديدة كفيلم جديد، وفيلمك الحالي يبقى محفوظاً في «🎬 أفلامي».'))) return;
      close(); runStoryWriter(o);
    } }, '✨ اكتب القصة'))));
}

async function runStoryWriter(o) {
  const ac = new AbortController();
  const status = h('div', { class: 'help' }, 'يفكّر Claude في القصة ويبني الشخصيات والأحداث…');
  const bar = h('div', { style: 'width:4%' });
  const close = openModal(h('div', {},
    h('h2', {}, '✨ جارٍ كتابة القصة…'),
    h('div', { class: 'progress indeterminate' }, bar), status,
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => ac.abort() }, 'إلغاء'))), { onClose: () => ac.abort() });
  const pool = o.cast.length >= 2 ? characters.filter((c) => o.cast.includes(c.id)) : characters;
  const target = o.scenes * o.lines;
  try {
    const story = await writeStory({
      apiKey: settings.claudeKey, model: settings.claudeModel, characters: pool, signal: ac.signal,
      idea: o.idea.trim(), genre: o.genre, audience: o.audience, scenes: o.scenes, linesPerScene: o.lines,
      existing: o.mode === 'append' ? project.scenes.map((sc) => `${sc.name}\n${screenplayText(sc, [...characters, NARRATOR])}`).join('\n\n') : '',
      onProgress: ({ lines, scenes }) => {
        bar.parentElement.classList.remove('indeterminate');
        bar.style.width = Math.min(98, 6 + (lines / target) * 92) + '%';
        status.textContent = `يكتب الآن… المشهد ${Math.max(1, scenes)} من ${o.scenes} · ${lines} سطر حوار`;
      },
    });
    if (o.mode === 'append') { const at = project.scenes.length; project.scenes.push(...story.scenes); sceneIdx = at; }
    else { project = { title: story.title, logline: story.logline, scenes: story.scenes, version: 1 }; sceneIdx = 0; }
    persist(); mediaCache.clear(); timelineDirty = true; ensureSceneLoaded(true); renderAll(); close();
    const n = story.scenes.reduce((k, sc) => k + sc.lines.length, 0);
    openModal(h('div', {},
      h('h2', {}, '🎬 ' + story.title),
      story.logline ? h('p', { class: 'logline' }, story.logline) : null,
      h('div', { class: 'help' }, `${story.scenes.length} مشاهد · ${n} سطر حوار. راجع الحوار وعدّل ما تشاء، ثم شغّل الفيلم.`),
      h('ol', { class: 'story-scenes' }, story.scenes.map((sc) => h('li', {}, h('b', {}, sc.name), ' — ', label(SETS, sc.set), ' · ', sc.cast.map((id) => charById(id)?.name).join('، ')))),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => { $('.modal-close').click(); runSequence(project.scenes.map((_, i) => i).slice(o.mode === 'append' ? project.scenes.length - story.scenes.length : 0)); } }, '▶ شاهد الفيلم'))));
  } catch (e) {
    close();
    if (!ac.signal.aborted) toast('⚠ ' + (e.message || e), 7000); else toast('أُلغيت الكتابة');
    console.error(e);
  }
}

// ---------------- الإعدادات ----------------
function openSettings() {
  const s = structuredClone(settings);
  const field = (lbl, el, help) => h('label', { class: 'field' }, lbl, el, help ? h('span', { class: 'help' }, help) : null);
  const close = openModal(h('div', {},
    h('h2', {}, '⚙ الإعدادات'),
    h('div', { class: 'section-title' }, 'الذكاء الاصطناعي'),
    field('مفتاح Claude API', h('input', { type: 'password', value: s.claudeKey, placeholder: 'sk-ant-…', oninput: (e) => (s.claudeKey = e.target.value.trim()) }),
      'لكتابة القصص والسيناريوهات تلقائياً. احصل عليه من console.anthropic.com. يُحفظ على جهازك فقط ويُرسل مباشرة إلى Anthropic.'),
    field('نموذج الكتابة', select(AI_MODELS, s.claudeModel, (v) => (s.claudeModel = v))),
    h('div', { class: 'section-title' }, 'الأصوات'),
    isApp ? h('div', { class: 'app-voice' },
      h('span', {}, { ready: '🗣 صوت الجهاز العربي يعمل: تتكلّم الشخصيات بأصوات مختلفة، ويدخل الصوت في الفيديو المصدَّر.', 'no-arabic': '⚠ لا يوجد صوت عربي مثبّت في جهازك — ثبّته مجاناً من إعدادات النطق.', none: '⚠ لا يوجد محرّك نطق في جهازك.', init: '… جارٍ تشغيل محرّك النطق' }[nativeTtsStatus()] || ''),
      h('button', { class: 'btn small', onclick: nativeTtsSettings }, '⚙ إعدادات أصوات الجهاز')) : null,
    field('مفتاح ElevenLabs API', h('input', { type: 'password', value: s.elevenKey, placeholder: 'sk_…', oninput: (e) => (s.elevenKey = e.target.value.trim()) }),
      'يُحفظ على جهازك فقط ويُرسل مباشرة إلى ElevenLabs. يمنح أصواتاً عربية احترافية وتزامن شفاه دقيقاً وإمكانية تسجيل الصوت في الفيديو المصدَّر.'),
    field('نموذج الصوت', select([{ id: 'eleven_multilingual_v2', label: 'Multilingual v2 (ثابت وواضح)' }, { id: 'eleven_v3', label: 'Eleven v3 (أكثر تعبيراً عن المشاعر)' }], s.elevenModel, (v) => (s.elevenModel = v))),
    field('صوت الراوي في ElevenLabs (معرّف الصوت Voice ID)', h('input', { value: s.narratorVoice?.eleven || '', placeholder: 'مثال: pNInz6obpgDQGcFmaJgB', oninput: (e) => (s.narratorVoice = { ...(s.narratorVoice || {}), eleven: e.target.value.trim() || undefined }) }),
      'اختياري: صوت عميق للراوي من مكتبة أصوات ElevenLabs.'),
    field('صوت المتصفح الاحتياطي', select([{ id: 'on', label: 'مفعّل' }, { id: 'off', label: 'معطّل (صامت)' }], s.browserVoice ? 'on' : 'off', (v) => (s.browserVoice = v === 'on')),
      hasBrowserArabic() ? 'متصفحك يدعم صوتاً عربياً.' : 'لم يُعثر على صوت عربي في متصفحك؛ جرّب Chrome أو Edge.'),
    h('div', { class: 'section-title' }, 'الصورة'),
    field('جودة العرض', select([{ id: 'high', label: 'سينمائية (عمق ميدان + ظلال)' }, { id: 'medium', label: 'متوسطة' }, { id: 'low', label: 'سريعة' }], s.quality, (v) => (s.quality = v))),
    field('شرائط السينما', select([{ id: 'on', label: 'مفعّلة' }, { id: 'off', label: 'معطّلة' }], s.cinemaBars ? 'on' : 'off', (v) => (s.cinemaBars = v === 'on'))),
    field('الترجمة على الشاشة', select([{ id: 'on', label: 'مفعّلة' }, { id: 'off', label: 'معطّلة' }], s.subtitles ? 'on' : 'off', (v) => (s.subtitles = v === 'on'))),
    field('تلوين الكلمات مع النطق (ترجمة متدرّجة)', select([{ id: 'on', label: 'مفعّل: تضيء الكلمة حين تُنطق' }, { id: 'off', label: 'معطّل' }], s.karaoke !== false ? 'on' : 'off', (v) => (s.karaoke = v === 'on'))),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => {
      Object.assign(settings, s); saveJSON('hakaya.settings', settings);
      stage.setQuality(settings.quality); stage.cinemaBars = settings.cinemaBars;
      mediaCache.clear(); timelineDirty = true; close(); toast('تم حفظ الإعدادات');
    } }, 'حفظ'))));
}

// ---------------- المشروع ----------------
function importProjectText(text) {
  try {
    const data = JSON.parse(text);
    if (!data.scenes) throw new Error();
    if (viewing) leaveViewer(false);
    if (data.characters) { const list = loadCustomCharacters().filter((c) => !data.characters.some((d) => d.id === c.id)); saveCustomCharacters([...list, ...data.characters]); characters = allCharacters(); }
    delete data.characters; delete data.fid;
    project = data; sceneIdx = 0; lastSaved = ''; persist(); ensureSceneLoaded(true); renderAll(); toast('📂 تم فتح المشروع «' + (data.title || '') + '»');
    return true;
  } catch { toast('ملف غير صالح'); return false; }
}
onNativeOpenProject(importProjectText);
function openProjectMenu() {
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', onchange: async (e) => {
    if (importProjectText(await e.target.files[0].text())) close();
  } });
  const close = openModal(h('div', {},
    h('h2', {}, '📁 المشروع'),
    h('div', { class: 'help' }, 'يُحفظ مشروعك تلقائياً في هذا المتصفح. صدّره كملف لتحتفظ بنسخة أو تنقله لجهاز آخر.'),
    h('div', { class: 'actions' },
      h('button', { class: 'btn accent', onclick: () => { close(); openStoryWriter(); } }, '✨ قصة بالذكاء الاصطناعي'),
      h('button', { class: 'btn primary', onclick: () => download(new Blob([JSON.stringify({ ...project, characters: loadCustomCharacters() }, null, 2)], { type: 'application/json' }), `${project.title || 'hakaya'}.json`) }, '⬇ حفظ المشروع كملف'),
      h('button', { class: 'btn', onclick: () => fileIn.click() }, '⬆ فتح مشروع'),
      h('button', { class: 'btn', onclick: async () => { close(); if (!(await confirmDialog('بدء فيلم جديد؟ فيلمك الحالي يبقى محفوظاً في «🎬 أفلامي».'))) return; project = { title: 'فيلم جديد', scenes: [newScene('المشهد ١', 'majlis', ['sami', 'layla'])] }; sceneIdx = 0; persist(); ensureSceneLoaded(true); renderAll(); } }, '✦ فيلم جديد'),
      h('button', { class: 'btn', onclick: () => { close(); openFilms(); } }, '🎬 أفلامي'),
      h('button', { class: 'btn', onclick: () => { close(); openTemplates(); } }, '🎲 قصة سريعة من قالب'),
      h('button', { class: 'btn', onclick: () => { close(); openStoryLibrary(); } }, '📚 مكتبة القصص'),
      h('button', { class: 'btn', onclick: () => { close(); openStoryboard(); } }, '🎞 لوحة القصة (ستوري بورد)'),
      h('button', { class: 'btn', onclick: () => { close(); openPoster(); } }, '🖼 صورة الغلاف'),
      h('button', { class: 'btn', onclick: () => { close(); runTour(); } }, '🧭 جولة تعريفية'),
      h('button', { class: 'btn accent', onclick: () => { close(); openShare(); } }, '🔗 مشاركة الفيلم برابط'),
      h('button', { class: 'btn', onclick: () => { close(); openShortcuts(); } }, '⌨ اختصارات لوحة المفاتيح'),
      h('button', { class: 'btn', onclick: async () => { close(); if (!(await confirmDialog('فتح القصة التجريبية «كنز الجد»؟ فيلمك الحالي يبقى محفوظاً في «🎬 أفلامي».'))) return; project = sampleProject(); sceneIdx = 0; persist(); ensureSceneLoaded(true); renderAll(); } }, '📖 القصة التجريبية'),
      fileIn)));
}

// ---------------- أفلامي ----------------
function snapThumb() {
  try {
    const c = document.createElement('canvas'); c.width = 320; c.height = 180;
    const src = stage.canvas, sw = src.width, sh = src.height, r = Math.min(sw / 16, sh / 9);
    c.getContext('2d').drawImage(src, (sw - r * 16) / 2, (sh - r * 9) / 2, r * 16, r * 9, 0, 0, 320, 180);
    if (project.fid) setFilmThumb(project.fid, c.toDataURL('image/jpeg', 0.6));
  } catch {}
}
function switchProject(p) {
  persist(); snapThumb();
  project = p; sceneIdx = 0; undoStack.length = 0; redoStack.length = 0; lastSaved = '';
  persist(); timelineDirty = true; ensureSceneLoaded(true); renderAll();
  prepareTimeline().then(() => director.seek(0));
}
function openFilms() {
  pause(); persist(); snapThumb();
  const films = listFilms();
  const when = (t) => new Date(t).toLocaleDateString('ar', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const card = (f) => h('div', { class: 'film-card' + (f.id === project.fid ? ' current' : '') },
    h('button', { class: 'film-thumb', title: 'فتح', onclick: () => { if (f.id === project.fid) return close(); const p = loadFilm(f.id); if (!p) return toast('تعذّر فتح الفيلم'); close(); switchProject(p); toast(`🎬 ${p.title}`); } },
      f.thumb ? h('img', { src: f.thumb, alt: '' }) : h('div', { class: 'film-ph' }, '🎬'),
      f.id === project.fid ? h('span', { class: 'film-badge' }, 'مفتوح الآن') : null),
    h('div', { class: 'film-meta' }, h('b', {}, f.title), h('span', {}, `${f.scenes} مشاهد · ${f.lines} سطر`), h('span', {}, when(f.updated))),
    h('div', { class: 'film-tools' },
      h('button', { class: 'btn small', title: 'نسخة مكرّرة', onclick: () => { const p = loadFilm(f.id); if (!p) return; delete p.fid; p.title += ' (نسخة)'; close(); switchProject(p); toast('أُنشئت نسخة'); } }, '⧉ نسخ'),
      f.id !== project.fid ? h('button', { class: 'btn small', title: 'حذف', onclick: async () => { if (!(await confirmDialog(`حذف «${f.title}» نهائياً؟`))) return openFilms(); deleteFilm(f.id); openFilms(); } }, '🗑') : null));
  const close = openModal(h('div', {},
    h('h2', {}, '🎬 أفلامي'),
    h('div', { class: 'help' }, 'كل أفلامك محفوظة هنا تلقائياً في هذا المتصفح. افتح أي فيلم للمتابعة، أو ابدأ فيلماً جديداً دون أن تفقد شيئاً.'),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: () => { close(); switchProject({ title: 'فيلم جديد', scenes: [newScene('المشهد ١', 'majlis', ['sami', 'layla'])] }); } }, '＋ فيلم جديد'),
      h('button', { class: 'btn', onclick: () => { close(); openStoryLibrary(); } }, '📚 ابدأ من قصة جاهزة'),
      h('button', { class: 'btn', onclick: () => { close(); openTemplates(); } }, '🎲 قصة سريعة من قالب'),
      h('button', { class: 'btn ai', onclick: () => { close(); openStoryWriter(); } }, '✨ اكتب بالذكاء الاصطناعي')),
    h('div', { class: 'film-grid' }, films.map(card))), { wide: true });
}

// ---------------- صورة الغلاف ----------------
// تصيير لقطة المسرح الحالية بدقة عالية وبالأبعاد المطلوبة (بلا أشرطة سينمائية)
function renderStill(W, H) {
  const bars = stage.cinemaBars; stage.cinemaBars = false;
  try {
    stage.resize(W, H); director.forceCut = true;
    for (let k = 0; k < 3; k++) director.update(0, 1 / 30);
    stage.render(director.time + (director.idle || 0), stage.quality === 'high' ? director.camState.focus : 0);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(stage.canvas, 0, 0, W, H);
    return c;
  } finally { stage.cinemaBars = bars; fitCanvasCss(); }
}
function openPoster() {
  pause();
  const o = { size: settings.posterSize || 'youtube', style: settings.posterStyle || 'bold', title: project.title || '', logline: project.logline || '', studio: project.studio || 'استوديو حكايا' };
  const canvas = h('canvas', { class: 'poster-preview' });
  let shot = null, shotSize = null;
  const draw = () => {
    const S = POSTER_SIZES.find((x) => x.id === o.size);
    if (shotSize !== o.size) { shot = renderStill(S.w, S.h); shotSize = o.size; }
    canvas.width = S.w; canvas.height = S.h;
    composePoster(canvas.getContext('2d'), S.w, S.h, shot, o);
  };
  const field = (lbl, el) => h('label', { class: 'field' }, lbl, el);
  const input = (k, ph) => h('input', { value: o[k], placeholder: ph, oninput: (e) => { o[k] = e.target.value; draw(); } });
  const close = openModal(h('div', { class: 'poster-modal' },
    h('h2', {}, '🖼 صورة الغلاف'),
    h('div', { class: 'help' }, 'تُؤخذ الصورة من لقطة المسرح الحالية: أوقف الفيلم عند لحظة معبّرة، أو اختر «🖐 كاميرا حرة» وضع الكاميرا كما تحب، ثم افتح هذه النافذة.'),
    h('div', { class: 'poster-layout' },
      h('div', { class: 'poster-form' },
        field('المقاس', select(POSTER_SIZES, o.size, (v) => { o.size = v; settings.posterSize = v; saveJSON('hakaya.settings', settings); draw(); })),
        field('الأسلوب', select(POSTER_STYLES, o.style, (v) => { o.style = v; settings.posterStyle = v; saveJSON('hakaya.settings', settings); draw(); })),
        field('العنوان', input('title', 'عنوان الفيلم')),
        field('سطر تعريفي (للأسلوب السينمائي)', input('logline', 'جملة تشوّق المشاهد')),
        field('اسم الاستوديو', input('studio', 'استوديو حكايا')),
        h('div', { class: 'actions' },
          h('button', { class: 'btn primary', onclick: () => canvas.toBlob((b) => download(b, `${o.title || 'hakaya'}-${o.size}.png`), 'image/png') }, '⬇ تنزيل PNG'),
          h('button', { class: 'btn', onclick: () => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; const r = Math.max(320 / canvas.width, 180 / canvas.height); c.getContext('2d').drawImage(canvas, (320 - canvas.width * r) / 2, (180 - canvas.height * r) / 2, canvas.width * r, canvas.height * r); persist(); setFilmThumb(project.fid, c.toDataURL('image/jpeg', 0.7)); toast('صارت صورة الفيلم في «أفلامي»'); } }, '🎬 اجعلها صورة الفيلم'))),
      canvas)), { wide: true });
  draw();
  return close;
}

// ---------------- لوحة القصة (Storyboard) ----------------
// لقطة لكل سطر في منتصفه، مع الحوار والانفعال والحركة واللقطة؛ للمراجعة والطباعة كـ PDF.
async function openStoryboard() {
  pause(); sequence = null;
  const startIdx = sceneIdx, startT = director.time;
  const bar = h('div');
  openModal(h('div', {}, h('h2', {}, '🎞 جارٍ رسم لوحة القصة…'), h('div', { class: 'progress' }, bar)));
  $('#modal').onclick = null;
  offline = true;
  const boards = [];
  const totalLines = project.scenes.reduce((a, sc) => a + sc.lines.length, 0) || 1;
  let done = 0;
  try {
    for (let si = 0; si < project.scenes.length; si++) {
      sceneIdx = si; await ensureSceneLoaded(true); await prepareTimeline();
      const frames = [];
      for (const e of director.timeline) {
        director.seek(e.start + (e.end - e.start) * 0.55);
        director.forceCut = true; director.manualCamera = false;
        for (let k = 0; k < 3; k++) director.update(0, 1 / 30);
        stage.render(director.time, stage.quality === 'high' ? director.camState.focus : 0);
        frames.push({ img: stage.canvas.toDataURL('image/jpeg', 0.72), e });
        bar.style.width = `${(++done / totalLines) * 100}%`;
        await new Promise((r) => setTimeout(r, 0));
      }
      boards.push({ sc: project.scenes[si], frames });
    }
  } finally {
    offline = false; sceneIdx = startIdx; await ensureSceneLoaded(true); timelineDirty = true; renderAll();
    $('#camMode').value = 'director';
    prepareTimeline().then(() => director.seek(startT));
  }
  const setName = (id) => label(SETS, id);
  const html = (forPrint) => boards.map(({ sc, frames }, si) => `
    <section class="sb-scene"><h3>${si + 1}. ${esc(sc.name)} <small>${esc(setName(sc.set))}</small></h3><div class="sb-grid">
    ${frames.map(({ img, e }, i) => `<figure><img src="${img}"><figcaption><b>${i + 1}. ${esc(charById(e.line.char)?.name || '')}:</b> ${esc(e.line.text)}
      <span>${e.shotType === 'custom' ? '📷 زاوية مخصّصة' : esc(label(SHOTS, e.shotType))} · ${esc(label(EMOTIONS, e.line.emotion))}${e.line.action !== 'none' ? ' · ' + esc(actionLabel(e.line.action)) : ''} · ${(e.end - e.start).toFixed(1)} ث</span></figcaption></figure>`).join('')}
    </div></section>`).join('');
  const printDoc = () => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(project.title || 'لوحة القصة')}</title><style>
    body{font-family:Cairo,Tahoma,sans-serif;margin:18px;color:#111} h1{text-align:center;margin:0 0 4px} .sub{text-align:center;color:#666;margin-bottom:16px}
    .sb-scene{break-inside:avoid-page;margin-bottom:18px} h3{border-bottom:2px solid #d4a64a;padding-bottom:4px} h3 small{color:#888;font-weight:400}
    .sb-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px} figure{margin:0;break-inside:avoid;border:1px solid #ddd;border-radius:6px;overflow:hidden}
    img{width:100%;display:block} figcaption{padding:6px 8px;font-size:12px;line-height:1.6} figcaption span{display:block;color:#777;font-size:11px}
    </style></head><body><h1>${esc(project.title || '')}</h1><div class="sub">لوحة القصة · ${boards.reduce((a, b) => a + b.frames.length, 0)} لقطة · استوديو حكايا</div>${html(true)}</body></html>`;
  const frame = h('iframe', { style: 'position:fixed;width:0;height:0;border:0;left:-9999px' });
  const close = openModal(h('div', { class: 'storyboard' },
    h('h2', {}, `🎞 لوحة القصة: ${project.title || ''}`),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: () => { document.body.append(frame); frame.srcdoc = printDoc(); frame.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 2000); }; } }, '🖨 طباعة / حفظ PDF'),
      h('button', { class: 'btn', onclick: () => download(new Blob([printDoc()], { type: 'text/html' }), `${project.title || 'hakaya'}-storyboard.html`) }, '⬇ تنزيل كصفحة')),
    (() => { const d = h('div', { class: 'sb-body' }); d.innerHTML = html(false); d.querySelectorAll('figure').forEach((f, i) => { f.style.cursor = 'pointer'; }); return d; })()), { wide: true });
}
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------- التصدير ----------------
const FORMATS = [
  { id: 'landscape', label: '▭ أفقي 16:9 — يوتيوب والتلفاز' },
  { id: 'vertical', label: '▯ عمودي 9:16 — شورتس، تيك توك، ريلز' },
  { id: 'square', label: '□ مربع 1:1 — إنستغرام' },
];
function exportSize(res, format) {
  const s = res === 720 ? 720 : 1080;
  if (format === 'vertical') return [s, Math.round(s * 16 / 9)];
  if (format === 'square') return [s, s];
  return [Math.round(s * 16 / 9), s];
}
function openExport() {
  let scope = 'all', res = settings.exportRes, format = settings.exportFormat || 'landscape';
  const browserLines = project.scenes.flatMap((s) => s.lines).filter((l) => !l.audioKey && !(settings.elevenKey && charById(l.char)?.voice?.eleven));
  const close = openModal(h('div', {},
    h('h2', {}, '⬇ تصدير الفيلم كفيديو'),
    h('label', { class: 'field' }, 'ما الذي تريد تصديره؟', select([{ id: 'all', label: `الفيلم كاملاً (${project.scenes.length} مشاهد)` }, { id: 'scene', label: `المشهد الحالي فقط: ${scene().name}` }], scope, (v) => (scope = v))),
    h('label', { class: 'field' }, 'الشكل', select(FORMATS, format, (v) => (format = v))),
    h('label', { class: 'field' }, 'الدقة', select([{ id: 1080, label: '1080p — Full HD' }, { id: 720, label: '720p — أسرع' }], res, (v) => (res = +v))),
    offlineSupported() ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings.exportCards !== false, onchange: (e) => { settings.exportCards = e.target.checked; saveJSON('hakaya.settings', settings); } }), ' 🎬 شارة بداية بعنوان الفيلم، وشارة نهاية بأسماء الشخصيات وصورها') : null,
    offlineSupported() ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings.exportSrt !== false, onchange: (e) => { settings.exportSrt = e.target.checked; saveJSON('hakaya.settings', settings); } }), ' 📝 ملف ترجمة SRT مع الفيديو (ليوتيوب والترجمة الآلية)') : null,
    offlineSupported() ? h('label', { class: 'field' }, 'اسم الاستوديو أو المؤلف (يظهر في الشارة)', h('input', { value: project.studio || '', placeholder: 'استوديو حكايا', oninput: (e) => { project.studio = e.target.value; persist(); } })) : null,
    browserLines.length ? h('div', { class: 'help', style: 'color:#f3c56c' }, `⚠ ${browserLines.length} سطر تستخدم صوت المتصفح، وهذا الصوت لا يمكن تسجيله داخل الفيديو. لصوت كامل في الفيديو: ولّد الأصوات عبر ElevenLabs أو أرفق تسجيلاتك (🎤).`) : null,
    h('div', { class: 'help' }, offlineSupported()
      ? 'يُصيَّر الفيلم إطاراً بإطار بمعدل 30 إطاراً في الثانية إلى ملف MP4، فيخرج سلساً ومتزامناً حتى على الأجهزة البطيئة. أبقِ الصفحة مفتوحة حتى ينتهي.'
      : 'متصفحك لا يدعم التصدير إطاراً بإطار، لذلك سيُسجَّل الفيلم في الزمن الحقيقي (WebM). استخدم Chrome أو Edge لأفضل نتيجة.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => { close(); settings.exportFormat = format; offlineSupported() ? exportOffline(scope, res, format) : startRecording(scope, res, format); } }, '● بدء التصدير'))));
}
function startRecording(scope, res, format) {
  nativeKeepAwake(true);
  settings.exportRes = res; saveJSON('hakaya.settings', settings);
  pause();
  const [W, H] = exportSize(res, format);
  stage.resize(W, H);
  recorder = new Recorder(stage.canvas, W, H);
  recorder.start();
  const stopBtn = h('button', { class: 'btn danger', onclick: () => { sequence = null; finishRecording(); } }, '■ إيقاف وحفظ ما سُجّل');
  openModal(h('div', {}, h('h2', {}, '● جارٍ تسجيل الفيلم…'), h('div', { class: 'progress' }, h('div', { id: 'recProgress' })), h('div', { class: 'help' }, 'لا تغلق الصفحة.'), h('div', { class: 'actions' }, stopBtn)));
  $('#modal').onclick = null; $('.modal-close').onclick = () => {};
  runSequence(scope === 'all' ? project.scenes.map((_, i) => i) : [sceneIdx], recorder);
}
async function finishRecording() {
  if (!recorder) return;
  const rec = recorder; recorder = null;
  pause(); nativeKeepAwake(false);
  const blob = await rec.stop();
  fitCanvasCss();
  $('#modal').classList.add('hidden');
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  download(blob, `${project.title || 'hakaya'}.${ext}`);
  toast(`تم تصدير الفيلم (${(blob.size / 1e6).toFixed(1)} ميغابايت)`, 5000);
}
async function exportOffline(scope, res, format) {
  nativeKeepAwake(true);
  try { return await exportOfflineRun(scope, res, format); } finally { nativeKeepAwake(false); }
}
async function exportOfflineRun(scope, res, format) {
  settings.exportRes = res; saveJSON('hakaya.settings', settings);
  pause(); sequence = null;
  const indices = scope === 'all' ? project.scenes.map((_, i) => i) : [sceneIdx];
  const [W, H] = exportSize(res, format), fps = 30;
  let cancelled = false;
  const bar = h('div');
  const label = h('div', { class: 'help' }, 'جارٍ تجهيز المشاهد والأصوات…');
  openModal(h('div', {}, h('h2', {}, '🎬 جارٍ تصيير الفيلم…'), h('div', { class: 'progress' }, bar), label,
    h('div', { class: 'actions' }, h('button', { class: 'btn danger', onclick: () => { cancelled = true; } }, '■ إلغاء'))));
  $('#modal').onclick = null; $('.modal-close').onclick = () => {};
  const startIdx = sceneIdx;
  offline = true;
  try {
    // ١) تجهيز كل المشاهد لمعرفة المدد وجمع الأصوات
    const plan = [];
    const cards = settings.exportCards !== false ? await prepareCards(project, charById) : null;
    let total = 0;
    const clips = [], cues = [];
    if (cards) {
      plan.push({ kind: 'intro', offset: 0, duration: INTRO_DUR, frames: Math.ceil(INTRO_DUR * fps) });
      clips.push({ at: 0, buffer: cardMusic(audioCtx(), 'epic', INTRO_DUR + 0.5, 11), gain: 0.8 });
      total = INTRO_DUR;
    }
    for (const idx of indices) {
      sceneIdx = idx; await ensureSceneLoaded(true); await prepareTimeline();
      plan.push({ kind: 'scene', idx, offset: total, duration: director.duration, frames: Math.ceil(director.duration * fps) });
      for (const e of director.timeline) {
        if (e.media.buffer) clips.push({ at: total + e.start, buffer: e.media.buffer });
        cues.push({ a: total + e.start, b: total + e.end + 0.15, text: `${charById(e.line.char)?.name || ''}: ${e.line.text}` });
      }
      for (const c of soundtrackClips(scene(), director)) clips.push({ ...c, at: total });
      total += director.duration;
    }
    if (cards) {
      const cd = creditsDur(cards.cast.length);
      plan.push({ kind: 'credits', offset: total, duration: cd, frames: Math.ceil(cd * fps) });
      clips.push({ at: total, buffer: cardMusic(audioCtx(), 'warm', cd + 0.5, 23), gain: 0.8 });
      total += cd;
    }
    const audio = clips.length ? await mixAudio(clips, total) : null;
    // ٢) التصيير إطاراً بإطار
    stage.resize(W, H);
    const comp = new Recorder(stage.canvas, W, H);
    recorder = comp;
    const totalFrames = plan.reduce((a, p) => a + p.frames, 0);
    let cur = -1, base = 0;
    const renderFrame = async (i) => {
      let k = 0; while (k < plan.length - 1 && i >= plan[k].frames + plan.slice(0, k).reduce((a, p) => a + p.frames, 0)) k++;
      if (plan[k].kind !== 'scene') {
        const f0 = plan.slice(0, k).reduce((a, p) => a + p.frames, 0), tt = (i - f0) / fps;
        (plan[k].kind === 'intro' ? drawIntro : drawCredits)(comp.ctx, W, H, tt, cards);
        return comp.out;
      }
      if (k !== cur) {
        cur = k; base = plan.slice(0, k).reduce((a, p) => a + p.frames, 0);
        sceneIdx = plan[k].idx; await ensureSceneLoaded(true);
        // الوسائط مخزّنة مسبقاً، فالبناء فوري
        director.buildTimeline(project.scenes[sceneIdx].lines.map((l) => mediaFor(l)));
        director.seek(0); director.playing = true; director.forceCut = true;
        renderLines(); renderScenes();
      }
      const f = i - base;
      director.update(f === 0 ? 0 : 1 / fps, 1 / fps);
      const t = director.time, d = plan[k].duration;
      stage.render(t, stage.quality === 'high' ? director.camState.focus : 0);
      updateOverlay();
      const inK = (k > 0 && plan[k - 1].kind === 'scene' ? project.scenes[plan[k - 1].idx].transition : null) || 'fade';
      const outK = project.scenes[plan[k].idx].transition || 'fade';
      const lastScene = !plan.slice(k + 1).some((p) => p.kind === 'scene');
      const tin = inK === 'iris' ? 0.8 : 0.6, tout = outK === 'iris' ? 0.8 : 0.5;
      if (t < tin && inK !== 'cut') { comp.fade = 1 - t / tin; comp.fadeKind = inK; }
      else if (t > d - tout && (outK !== 'cut' || lastScene)) { comp.fade = Math.min(1, (t - (d - tout)) / tout); comp.fadeKind = lastScene && outK === 'cut' ? 'fade' : outK; }
      else comp.fade = 0;
      comp.frame();
      return comp.out;
    };
    const { blob, video, audio: ac } = await encodeMovie({
      W, H, fps, totalFrames, renderFrame, audio,
      onProgress: (p) => { bar.style.width = `${p * 100}%`; label.textContent = `${Math.round(p * 100)}٪ · الإطار ${Math.round(p * totalFrames)} من ${totalFrames}`; },
      isCancelled: () => cancelled,
    });
    if (!cancelled) {
      download(blob, `${project.title || 'hakaya'}.mp4`);
      if (settings.exportSrt !== false) setTimeout(() => download(new Blob([toSrt(cues)], { type: 'text/plain;charset=utf-8' }), `${project.title || 'hakaya'}.srt`), 800);
      toast(`تم تصدير الفيلم MP4 (${(blob.size / 1e6).toFixed(1)} ميغابايت · ${video}${ac ? ' + ' + ac : ''})`, 6000);
    } else toast('أُلغي التصدير');
  } catch (e) {
    console.error(e); toast('⚠ فشل التصدير: ' + e.message, 7000);
  } finally {
    recorder = null; offline = false; director.playing = false;
    $('#modal').classList.add('hidden');
    sceneIdx = startIdx; fitCanvasCss(); ensureSceneLoaded(true); timelineDirty = true; renderAll();
    prepareTimeline().then(() => director.seek(0));
  }
}
// ملف ترجمة SRT للرفع على يوتيوب (يمكن ترجمته آلياً لكل اللغات)
function toSrt(cues) {
  const ts = (t) => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  return cues.map((c, i) => `${i + 1}\n${ts(c.a)} --> ${ts(c.b)}\n${c.text}\n`).join('\n');
}
function mediaFor(line) {
  const ch = charById(line.char) || PRESET_CHARACTERS[0];
  return mediaCache.get(mediaKey(line, ch));
}
const mediaKey = (line, ch) => JSON.stringify([line.text, line.emotion, line.audioKey || '', ch.voice, settings.elevenKey ? 1 : 0, settings.elevenModel, settings.browserVoice]);

function fitCanvasCss() {
  const f = $('#frame'), p = $('#viewport');
  let w = p.clientWidth, hh = p.clientHeight;
  if (w / hh > 16 / 9) w = hh * 16 / 9; else hh = w * 9 / 16;
  f.style.width = Math.floor(w) + 'px'; f.style.height = Math.floor(hh) + 'px';
  if (!recorder) stage.resize();
}

// ---------------- ربط الأزرار ----------------
function renderAll() { renderScenes(); renderLibrary(); renderLines(); $('#projectTitle').value = project.title || ''; }
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab-body').forEach((x) => x.classList.toggle('hidden', x.id !== 'tab-' + b.dataset.tab));
}));
document.querySelectorAll('#mobileNav button').forEach((b) => b.addEventListener('click', () => {
  const pane = b.dataset.pane;
  document.body.dataset.pane = pane;
  document.querySelectorAll('#mobileNav button').forEach((x) => x.classList.toggle('active', x === b));
  if (pane !== 'script') document.querySelector(`.tabs button[data-tab=${pane}]`).click();
}));
$('#projectTitle').addEventListener('input', (e) => { project.title = e.target.value; persist(); });
$('#btnPlay').onclick = () => { sequence = null; play(0); };
$('#btnPlayAll').onclick = () => runSequence(project.scenes.map((_, i) => i));
$('#btnToggle').onclick = () => (director.playing ? pause() : play());
$('#btnStop').onclick = stop;
$('#btnExport').onclick = openExport;
$('#btnSettings').onclick = openSettings;
$('#btnProject').onclick = openProjectMenu;
$('#btnScreenplay').onclick = openScreenplay;
$('#btnAI').onclick = openStoryWriter;
$('#btnUndo').onclick = undo;
$('#btnRedo').onclick = redo;
updateUndoButtons();
$('#btnGenAll').onclick = generateAll;
$('#btnAddLine').onclick = () => addLine(scene().lines.length);
$('#scrub').addEventListener('input', async (e) => {
  if (timelineDirty) await prepareTimeline();
  const t = (e.target.value / 1000) * director.duration;
  const was = director.playing;
  pause(); director.seek(t);
  if (was) play(t);
});
$('#camMode').onchange = (e) => {
  const free = e.target.value === 'free';
  director.manualCamera = free; controls.enabled = free;
  $('#btnCamFrom').classList.toggle('hidden', !free); $('#btnCamTo').classList.toggle('hidden', !free);
  if (free) { const cur = director.camState; controls.target.copy(cur.target); toast('اسحب للدوران، والعجلة للتقريب، وزر الفأرة الأيمن للتحريك'); }
};
function saveCamAngle(end) {
  const cur = director.current() || director.timeline.reduce((b, e) => (e.start <= director.time ? e : b), null);
  if (!cur) return toast('شغّل المشهد أو حرّك المؤشر إلى السطر المطلوب أولاً');
  const cam = stage.camera, r = (v) => +v.toFixed(3);
  const pose = { pos: cam.position.toArray().map(r), target: controls.target.toArray().map(r), fov: r(cam.fov) };
  const L = cur.line;
  if (end) { if (!L.cam?.from) return toast('احفظ زاوية البداية أولاً'); L.cam.to = pose; }
  else L.cam = { from: pose };
  L.shot = 'custom'; persist(); timelineDirty = true; renderLines();
  toast(end ? `🎬 ستتحرك الكاميرا بنعومة خلال السطر ${cur.index + 1}` : `📷 حُفظت الزاوية للسطر ${cur.index + 1} — اختر «كاميرا المخرج» للمعاينة`, 3500);
}
$('#btnCamFrom').onclick = () => saveCamAngle(false);
$('#btnCamTo').onclick = () => saveCamAngle(true);
window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.target.matches('input, textarea') && (e.code === 'KeyZ' || e.code === 'KeyY')) {
    e.preventDefault(); (e.code === 'KeyY' || e.shiftKey) ? redo() : undo(); return;
  }
  if (mod && e.code === 'KeyS') { e.preventDefault(); persist(); toast('💾 حُفظ الفيلم في «🎬 أفلامي»'); return; }
  if (mod && e.code === 'KeyE') { e.preventDefault(); $('#btnExport').click(); return; }
  if (e.target.matches('input, textarea, select') || mod || e.altKey) return;
  if (!$('#modal').classList.contains('hidden')) { if (e.code === 'Escape') $('#modal .modal-close').click(); return; }
  if (viewing && !['Space', 'KeyK', 'KeyF'].includes(e.code)) return;
  const act = SHORTCUTS.find((k) => k.codes.includes(e.code) && !!k.shift === e.shiftKey) || SHORTCUTS.find((k) => k.codes.includes(e.code) && k.shift == null);
  if (!act) return;
  e.preventDefault(); act.run();
});
function jump(t) { const was = director.playing; pause(); director.seek(Math.min(Math.max(0, t), Math.max(0, director.duration - 0.01))); updateTransport(); if (was) play(director.time); }
function lineAt(dir) {
  const tl = director.timeline, t = director.time;
  const i = tl.findIndex((e) => t < e.end - 0.01);
  const cur = i < 0 ? tl.length - 1 : i;
  if (dir < 0 && tl[cur] && t - tl[cur].start > 0.4) return tl[cur].start;
  const n = tl[Math.min(tl.length - 1, Math.max(0, cur + dir))];
  return n ? n.start : 0;
}
// اختصارات لوحة المفاتيح (تظهر كلها في نافذة «?»)
const SHORTCUTS = [
  { keys: ['Space', 'K'], codes: ['Space', 'KeyK'], label: 'تشغيل / إيقاف مؤقت', run: () => (director.playing ? pause() : play()) },
  { keys: ['→', 'L'], codes: ['ArrowRight', 'KeyL'], shift: false, label: 'تقديم ثانية', run: () => jump(director.time + 1) },
  { keys: ['←', 'J'], codes: ['ArrowLeft', 'KeyJ'], shift: false, label: 'ترجيع ثانية', run: () => jump(director.time - 1) },
  { keys: ['Shift', '→'], codes: ['ArrowRight', 'KeyL'], shift: true, label: 'السطر التالي', run: () => jump(lineAt(1)) },
  { keys: ['Shift', '←'], codes: ['ArrowLeft', 'KeyJ'], shift: true, label: 'السطر السابق (أو بدايته)', run: () => jump(lineAt(-1)) },
  { keys: ['Home'], codes: ['Home'], label: 'بداية المشهد', run: () => jump(0) },
  { keys: ['End'], codes: ['End'], label: 'نهاية المشهد', run: () => jump(director.duration) },
  { keys: ['PageDown'], codes: ['PageDown', 'BracketRight'], label: 'المشهد التالي', run: () => sceneIdx < project.scenes.length - 1 && selectScene(sceneIdx + 1) },
  { keys: ['PageUp'], codes: ['PageUp', 'BracketLeft'], label: 'المشهد السابق', run: () => sceneIdx > 0 && selectScene(sceneIdx - 1) },
  { keys: ['P'], codes: ['KeyP'], label: 'تشغيل الفيلم كاملاً', run: () => $('#btnPlayAll').click() },
  { keys: ['F'], codes: ['KeyF'], label: 'ملء الشاشة للمسرح', run: () => (document.fullscreenElement ? document.exitFullscreen() : $('#viewport').requestFullscreen?.().catch(() => {})) },
  { keys: ['N'], codes: ['KeyN'], label: 'سطر حوار جديد', run: () => addLine(scene().lines.length) },
  { keys: ['R'], codes: ['KeyR'], label: 'سجّل صوت السطر الجاري', run: () => { const e = director.timeline.find((x) => director.time < x.end - 0.01) || director.timeline.at(-1); e && openRecorder(e.line); } },
  { keys: ['B'], codes: ['KeyB'], label: 'لوحة القصة المصوّرة', run: () => openStoryboard() },
  { keys: ['Ctrl', 'S'], codes: [], label: 'حفظ الفيلم', run: () => {} },
  { keys: ['Ctrl', 'E'], codes: [], label: 'تصدير فيديو', run: () => {} },
  { keys: ['Ctrl', 'Z'], codes: [], label: 'تراجع (Ctrl+Y إعادة)', run: () => {} },
  { keys: ['?'], codes: ['Slash'], label: 'هذه القائمة', run: () => openShortcuts() },
];
function openShortcuts() {
  pause();
  openModal(h('div', { class: 'keys-modal' },
    h('h2', {}, '⌨ اختصارات لوحة المفاتيح'),
    h('div', { class: 'help' }, 'تعمل الاختصارات عندما لا تكتب داخل خانة نصّية. استعملها كالمونتير المحترف: J / K / L للتنقّل والتشغيل.'),
    h('div', { class: 'keys-grid' }, ...SHORTCUTS.map((k) => h('div', { class: 'key-row' },
      h('span', { class: 'kbds' }, ...k.keys.flatMap((x, i) => [i ? h('i', {}, /^(Ctrl|Shift)$/.test(k.keys[0]) ? '+' : '/') : null, h('kbd', {}, x)]).filter(Boolean)),
      h('span', {}, k.label)))),
  ));
}
window.addEventListener('resize', () => !recorder && fitCanvasCss());

// ---------------- البدء ----------------
fitCanvasCss();
renderAll();
ensureSceneLoaded(true);
prepareTimeline().then(() => director.seek(0));
fitCanvasCss();
requestAnimationFrame(loop);
if (!isApp && 'serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:' && !location.hostname.endsWith('claudeusercontent.com')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
function runTour() {
  startTour({ showPane: (pane, tab) => {
    const mb = document.querySelector(`.mobile-nav [data-pane="${pane}"]`);
    if (mb && getComputedStyle(document.querySelector('.mobile-nav')).display !== 'none') mb.click();
    else if (tab) document.querySelector(`.tabs button[data-tab=${tab}]`)?.click();
  } });
}
if (sharedCode()) enterViewer(sharedCode());
else if (shouldTour() && !navigator.webdriver) setTimeout(runTour, 1200);
// زر الرجوع في أندرويد: يغلق النافذة المفتوحة، أو يوقف التشغيل، أو يخرج من وضع المشاهدة
onNativeBack(() => {
  if (!$('#modal').classList.contains('hidden')) { $('#modal .modal-close').click(); return true; }
  if (document.querySelector('.tour-card')) { document.querySelector('.tour-card button')?.click(); return true; }
  if (viewing && !viewerUI.classList.contains('hidden')) { leaveViewer(false); return true; }
  if (director.playing || sequence) { sequence = null; pause(); if (viewing) viewerCard('start'); return true; }
  return false;
});
if (isApp) document.body.classList.add('in-app');
window.addEventListener('hashchange', () => { const c = sharedCode(); if (c && !viewing) enterViewer(c); });

// ---------------- مشاركة الفيلم برابط ----------------
async function openShare() {
  pause(); persist();
  const { data, lost } = shareable(project, loadCustomCharacters());
  const url = filmLink(await encodeFilm(data));
  const title = project.title || 'فيلمي';
  const note = [];
  if (lost.audio) note.push(`${lost.audio} تسجيل صوتي خاص`);
  if (lost.music) note.push(`${lost.music} موسيقى مرفوعة`);
  if (lost.models.length) note.push('الشخصيات المستوردة (' + lost.models.join('، ') + ')');
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('📋 نُسخ الرابط'); } catch { inp.select(); document.execCommand('copy'); toast('📋 نُسخ الرابط'); } };
  const inp = h('input', { class: 'share-url', readonly: true, value: url, dir: 'ltr', onfocus: (e) => e.target.select() });
  openModal(h('div', { class: 'share-modal' },
    h('h2', {}, '🔗 شارك فيلمك برابط'),
    h('div', { class: 'help' }, 'الفيلم كله محفوظ داخل الرابط نفسه: من يفتحه يشاهده فوراً على جواله أو حاسوبه بلا تطبيق ولا حساب، ويستطيع أن يفتح نسخة منه في الاستوديو ليصنع نسخته.'),
    inp,
    h('div', { class: 'share-meta' }, `حجم الرابط: ${(url.length / 1024).toFixed(1)} ك.ب · ${project.scenes.length} مشاهد · ${project.scenes.reduce((n, s) => n + s.lines.length, 0)} سطر`),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: copy }, '📋 نسخ الرابط'),
      isApp ? h('button', { class: 'btn accent', onclick: () => nativeShareText(`🎬 «${title}» — شاهد فيلمي الكرتوني:\n${url}`) }, '📤 مشاركة') : navigator.share ? h('button', { class: 'btn accent', onclick: () => navigator.share({ title, text: `🎬 «${title}» — فيلم كرتون صنعته في استوديو حكايا`, url }).catch(() => {}) }, '📤 مشاركة') : null,
      h('a', { class: 'btn', href: 'https://wa.me/?text=' + encodeURIComponent(`🎬 «${title}» — شاهد فيلمي الكرتوني:\n${url}`), target: '_blank', rel: 'noopener' }, '💬 واتساب'),
      h('a', { class: 'btn ghost', href: url, target: '_blank', rel: 'noopener' }, '👁 جرّب الرابط')),
    h('div', { class: 'help' }, '🗣 يُسمع الحوار في الرابط بصوت متصفح المشاهد. ' + (note.length ? `لا يدخل في الرابط: ${note.join('، ')} — لأنها محفوظة في متصفحك فقط. ` : '') + 'لفيلم بأصواتك وموسيقاك كما هي، صدّره فيديو.'),
  ));
}

const viewerUI = h('div', { class: 'viewer-card hidden' });
$('#viewport').append(viewerUI);
$('#viewport').addEventListener('click', (e) => { if (viewing && viewerUI.classList.contains('hidden') && !e.target.closest('button')) director.playing ? pause() : play(director.time); });
function viewerCard(kind) {
  const p = project;
  const mins = Math.max(1, Math.round(p.scenes.reduce((n, s) => n + s.lines.reduce((m, l) => m + 1.2 + (l.text || '').length / 13, 0), 0) / 60));
  viewerUI.innerHTML = '';
  viewerUI.append(
    h('div', { class: 'vc-badge' }, '✦ استوديو حكايا'),
    h('h1', {}, kind === 'end' ? 'انتهى الفيلم 🎬' : p.title || 'فيلم كرتون'),
    kind === 'end' ? h('p', {}, `«${p.title || 'فيلم كرتون'}»`) : h('p', {}, `${p.scenes.length} مشاهد · نحو ${mins} دقيقة`),
    h('div', { class: 'vc-actions' },
      h('button', { class: 'btn primary vc-play', onclick: watchShared }, kind === 'end' ? '↻ شاهده مرة أخرى' : '▶ شاهد الفيلم'),
      h('button', { class: 'btn', onclick: () => leaveViewer(true) }, '✂ افتح نسخة في الاستوديو'),
      h('button', { class: 'btn ghost', onclick: () => leaveViewer(false) }, '✨ اصنع فيلمك الخاص')),
  );
  viewerUI.classList.remove('hidden');
}
function watchShared() {
  audioCtx().resume(); nativeImmersive(true);
  viewerUI.classList.add('hidden');
  runSequence(project.scenes.map((_, i) => i));
}
async function enterViewer(code) {
  let data;
  try { data = await decodeFilm(code); } catch { history.replaceState(null, '', location.pathname + location.search); return toast('⚠ رابط الفيلم غير صالح أو ناقص'); }
  const extra = data.characters || []; delete data.characters; delete data.fid;
  pause(); sequence = null;
  viewing = { project, characters, extra };
  characters = [...allCharacters().filter((c) => !extra.some((x) => x.id === c.id)), ...extra];
  for (const sc of data.scenes) {
    sc.cast = sc.cast.filter((id) => charById(id));
    sc.lines = sc.lines.filter((l) => l.char === 'narrator' || charById(l.char));
  }
  data.scenes = data.scenes.filter((sc) => sc.lines.length);
  if (!data.scenes.length) { viewing = null; characters = allCharacters(); return toast('⚠ الفيلم فارغ'); }
  project = data; sceneIdx = 0; timelineDirty = true;
  document.body.classList.add('viewer');
  document.title = `${data.title || 'فيلم'} — استوديو حكايا`;
  renderAll(); fitCanvasCss();
  await ensureSceneLoaded(true); await prepareTimeline();
  director.seek(Math.min(director.duration * 0.35, 4));
  viewerCard('start');
}
function leaveViewer(keep) {
  const v = viewing;
  if (!v) return;
  pause(); sequence = null; viewing = null; nativeImmersive(false);
  if (keep) {
    if (v.extra.length) saveCustomCharacters([...loadCustomCharacters().filter((c) => !v.extra.some((d) => d.id === c.id)), ...v.extra]);
    characters = allCharacters();
    lastSaved = ''; persist();
    toast('✂ صار الفيلم في «🎬 أفلامي» — عدّل فيه كما تشاء', 4000);
  } else { project = v.project; characters = v.characters; }
  history.replaceState(null, '', location.pathname + location.search);
  document.title = 'استوديو حكايا — صناعة أفلام كرتون ثلاثية الأبعاد';
  document.body.classList.remove('viewer'); viewerUI.classList.add('hidden');
  sceneIdx = 0; timelineDirty = true; ensureSceneLoaded(true); renderAll(); fitCanvasCss();
  prepareTimeline().then(() => director.seek(0));
}
window.__hakaya = { director, stage, play, pause, get project() { return project; } };
