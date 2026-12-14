// محرر الشخصيات: تعديل الشكل والملابس والصوت مع معاينة ثلاثية الأبعاد حية.
import { h, select, openModal, toast } from './dom.js';
import { LivePreview } from './portraits.js';
import { HAIR_STYLES, HEADWEAR, BEARDS, OUTFITS, BUILDS, AGES, EMOTIONS } from '../data/constants.js';
import { SKIN_TONES, HAIR_COLORS } from '../data/characters.js';
import { uid } from '../data/project.js';
import { listElevenVoices } from '../audio/voice.js';

export function openCharacterEditor(original, { settings, onSave, onDelete, isCustom }) {
  const def = structuredClone(original);
  def.voice = { pitch: 1, rate: 1, eleven: '', ...def.voice };
  const canvas = h('canvas');
  const preview = h('div', { class: 'preview' }, canvas);
  let live;
  const refresh = () => live && live.set(def);
  const bind = (path, conv = (v) => v) => (v) => { setPath(def, path, conv(v)); refresh(); };

  const field = (label, input) => h('label', { class: 'field' }, label, input);
  const sel = (label, list, path) => field(label, select(list, getPath(def, path), bind(path)));
  const color = (label, path, swatches) => {
    const inp = h('input', { type: 'color', value: getPath(def, path), oninput: (e) => { bind(path)(e.target.value); mark(); } });
    const sw = swatches ? h('div', { class: 'swatches' }, swatches.map((c) => h('span', { style: `background:${c}`, 'data-c': c, onclick: () => { inp.value = c; bind(path)(c); mark(); } }))) : null;
    const mark = () => sw && [...sw.children].forEach((s) => s.classList.toggle('on', s.dataset.c === getPath(def, path)));
    mark();
    return field(label, h('div', {}, sw, inp));
  };
  const range = (label, path, min, max, step) => field(label, h('input', { type: 'range', min, max, step, value: getPath(def, path), oninput: (e) => bind(path, Number)(e.target.value) }));

  const voiceSel = h('select', { onchange: (e) => { def.voice.eleven = e.target.value; } }, h('option', { value: '' }, '— بدون (صوت المتصفح) —'));
  const voiceInput = h('input', { placeholder: 'أو الصق معرّف الصوت (Voice ID)', value: def.voice.eleven, oninput: (e) => (def.voice.eleven = e.target.value.trim()) });
  if (settings.elevenKey) {
    listElevenVoices(settings.elevenKey).then((vs) => {
      vs.forEach((v) => voiceSel.append(h('option', { value: v.id, selected: v.id === def.voice.eleven }, `${v.name}${v.labels?.gender ? ' · ' + (v.labels.gender === 'female' ? 'أنثى' : 'ذكر') : ''}`)));
    }).catch((e) => toast(e.message));
  }

  const emoBar = h('div', { class: 'row-gap', style: 'flex-wrap:wrap;margin-top:8px' },
    EMOTIONS.map((e) => h('button', { class: 'btn small', onclick: () => { live.emo = e.id; live.p.setEmotion(e.id); } }, e.label)),
    h('button', { class: 'btn small', onclick: () => { live.mode = live.mode === 'face' ? 'full' : 'face'; } }, '🔍 وجه/جسم'));

  const voiceFields = [
    h('div', { class: 'section-title' }, 'الصوت'),
    h('div', { class: 'grid2' }, range('طبقة الصوت (المتصفح)', 'voice.pitch', 0.5, 2, 0.01), range('سرعة الكلام', 'voice.rate', 0.6, 1.5, 0.01)),
    field('صوت ElevenLabs الاحترافي', h('div', {}, settings.elevenKey ? voiceSel : h('div', { class: 'help' }, 'أضف مفتاح ElevenLabs من الإعدادات لتظهر قائمة الأصوات.'), voiceInput)),
  ];
  const isModel = def.kind === 'model';
  const m = def.model || {};
  const modelForm = () => h('div', {},
    h('div', { class: 'grid2' },
      field('الاسم', h('input', { value: def.name, oninput: (e) => (def.name = e.target.value) })),
      sel('الجنس (لاختيار الصوت)', [{ id: 'm', label: 'ذكر' }, { id: 'f', label: 'أنثى' }], 'gender'),
    ),
    field('نبذة عن الشخصية', h('input', { value: def.bio || '', oninput: (e) => (def.bio = e.target.value) })),
    range('الطول (متر)', 'modelHeight', 0.9, 2.1, 0.01),
    h('div', { class: 'section-title' }, 'النموذج الاحترافي'),
    h('div', { class: 'help model-info' },
      h('div', {}, `الصيغة: ${(m.format || '').toUpperCase()}${m.file ? ' · الملف: ' + m.file : ''}`),
      m.title ? h('div', {}, 'اسم النموذج: ' + m.title) : null,
      m.authors ? h('div', {}, 'المؤلف: ' + m.authors) : null,
      m.license ? h('div', {}, 'الترخيص: ' + m.license) : null,
      m.expressions?.length ? h('div', {}, 'تعابير الوجه المتوفرة: ' + m.expressions.join('، ')) : h('div', {}, 'لا توجد تعابير وجه (Blend Shapes): سيتحرك الجسم والرأس فقط.'),
      h('div', {}, 'تأكد من أن ترخيص النموذج يسمح باستخدامه في عملك قبل النشر.')),
    ...voiceFields,
  );
  const form = isModel ? modelForm() : h('div', {},
    h('div', { class: 'grid2' },
      field('الاسم', h('input', { value: def.name, oninput: (e) => (def.name = e.target.value) })),
      sel('العمر', AGES, 'age'),
    ),
    field('نبذة عن الشخصية', h('input', { value: def.bio || '', oninput: (e) => (def.bio = e.target.value) })),
    h('div', { class: 'grid2' },
      sel('الجنس', [{ id: 'm', label: 'ذكر' }, { id: 'f', label: 'أنثى' }], 'gender'),
      sel('البنية', BUILDS, 'build'),
    ),
    range('الطول', 'height', 0.8, 1.2, 0.01),
    color('لون البشرة', 'skin', SKIN_TONES),
    h('div', { class: 'section-title' }, 'الشعر والرأس'),
    h('div', { class: 'grid2' }, sel('تسريحة الشعر', HAIR_STYLES, 'hair.style'), sel('غطاء الرأس', HEADWEAR, 'headwear')),
    color('لون الشعر', 'hair.color', HAIR_COLORS),
    h('div', { class: 'grid2' }, sel('اللحية', BEARDS, 'beard'), color('لون غطاء الرأس', 'headwearColor')),
    h('div', { class: 'grid2' }, color('لون العينين', 'eyes'), sel('نظارة', [{ id: 'no', label: 'بدون' }, { id: 'yes', label: 'نعم' }], 'glassesSel')),
    h('div', { class: 'section-title' }, 'الملابس'),
    sel('نوع اللباس', OUTFITS, 'outfit'),
    h('div', { class: 'grid2' }, color('اللون الرئيسي', 'colors.primary'), color('اللون الثانوي', 'colors.secondary')),
    color('لون التفاصيل', 'colors.accent'),
    ...voiceFields,
  );
  if (isModel) def.modelHeight ??= 1.7;
  def.glassesSel = def.glasses ? 'yes' : 'no';
  const save = (asNew) => {
    const out = structuredClone(def);
    if (!isModel) out.glasses = out.glassesSel === 'yes';
    delete out.glassesSel;
    if (asNew) { out.id = 'c_' + uid(); out.name = out.name + ' (نسخة)'; }
    onSave(out);
    close();
    toast(`تم حفظ الشخصية «${out.name}»`);
  };
  const body = h('div', {},
    h('h2', {}, (isModel ? 'شخصية احترافية مستوردة: ' : 'محرر الشخصية: ') + def.name),
    h('div', { class: 'editor' }, h('div', {}, preview, emoBar), form),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: () => save(false) }, '💾 حفظ'),
      h('button', { class: 'btn', onclick: () => save(true) }, '⎘ حفظ كشخصية جديدة'),
      isCustom ? h('button', { class: 'btn danger', onclick: () => { onDelete(def.id); close(); } }, isCustom === 'override' ? '↺ استعادة الأصل' : '🗑 حذف') : null,
    ));
  const close = openModal(body, { wide: true, onClose: () => live && live.destroy() });
  live = new LivePreview(canvas);
  const syncGlasses = () => { def.glasses = def.glassesSel === 'yes'; };
  form.addEventListener('change', () => { syncGlasses(); refresh(); });
  syncGlasses();
  refresh();
}

function getPath(o, p) { return p.split('.').reduce((a, k) => (a ? a[k] : undefined), o); }
function setPath(o, p, v) { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => (a[k] ??= {}), o)[last] = v; }
