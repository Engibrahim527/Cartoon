// كاتب القصص بالذكاء الاصطناعي: يحوّل فكرة قصيرة إلى سيناريو كامل (مشاهد، ديكورات، طاقم، حوار
// بانفعالات وحركات ولقطات) عبر Claude، بمفتاح المستخدم نفسه المحفوظ على جهازه فقط.
import { EMOTIONS, ACTIONS, SHOTS, SETS, LIGHTINGS, TRANSITIONS, SFX } from '../data/constants.js';
import { WEATHERS } from '../engine/weather.js';
import { PROPS } from '../engine/props.js';
import { MOODS } from '../audio/music.js';
import { newScene, newLine } from '../data/project.js';

export const AI_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 — الأعلى جودة' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 — أسرع وأرخص' },
];

export const AUDIENCES = [
  { id: 'kids', label: 'أطفال (٥–٩ سنوات)' },
  { id: 'family', label: 'العائلة كلها' },
  { id: 'teens', label: 'يافعون' },
  { id: 'adults', label: 'كبار' },
];

export const GENRES = [
  { id: 'adventure', label: 'مغامرة' },
  { id: 'comedy', label: 'كوميديا' },
  { id: 'educational', label: 'تعليمي وقيمي' },
  { id: 'mystery', label: 'غموض وتشويق' },
  { id: 'drama', label: 'دراما عائلية' },
  { id: 'fantasy', label: 'خيال وفانتازيا' },
  { id: 'religious', label: 'قصص الأنبياء والصحابة (بلا تجسيد)' },
];

const ids = (list) => list.map((x) => x.id);
const describe = (list) => list.map((x) => `${x.id} = ${x.label}`).join('\n');

function schema(charIds) {
  const str = { type: 'string' };
  const line = {
    type: 'object',
    properties: {
      char: { type: 'string', enum: charIds },
      text: str,
      emotion: { type: 'string', enum: ids(EMOTIONS) },
      action: { type: 'string', enum: ids(ACTIONS) },
      shot: { type: 'string', enum: ids(SHOTS) },
      prop: { type: 'string', enum: ['keep', ...ids(PROPS)] },
      sfx: { type: 'string', enum: ['none', ...ids(SFX).filter(Boolean)] },
    },
    required: ['char', 'text', 'emotion', 'action', 'shot', 'prop', 'sfx'],
    additionalProperties: false,
  };
  const scene = {
    type: 'object',
    properties: {
      name: str,
      set: { type: 'string', enum: ids(SETS) },
      music: { type: 'string', enum: ids(MOODS).filter((m) => m !== 'auto') },
      lighting: { type: 'string', enum: ids(LIGHTINGS) },
      weather: { type: 'string', enum: ids(WEATHERS) },
      seated: { type: 'boolean' },
      transition: { type: 'string', enum: ids(TRANSITIONS) },
      cast: { type: 'array', items: { type: 'string', enum: charIds } },
      lines: { type: 'array', items: line },
    },
    required: ['name', 'set', 'music', 'lighting', 'weather', 'seated', 'transition', 'cast', 'lines'],
    additionalProperties: false,
  };
  return {
    type: 'object',
    properties: { title: str, logline: str, scenes: { type: 'array', items: scene } },
    required: ['title', 'logline', 'scenes'],
    additionalProperties: false,
  };
}

function systemPrompt(characters) {
  const cast = characters.map((c) => `${c.id} = ${c.name}${c.bio ? ` — ${c.bio}` : ''} (${c.gender === 'f' ? 'أنثى' : 'ذكر'}${c.age ? `، ${{ child: 'طفل', teen: 'يافع', adult: 'بالغ', elder: 'مسنّ' }[c.age] || c.age}` : ''})`).join('\n');
  return `أنت كاتب سيناريو محترف لأفلام الرسوم المتحركة العربية ثلاثية الأبعاد، بمستوى استوديوهات عالمية.
تكتب بالعربية الفصحى المبسّطة الحيّة، بجمل قصيرة تصلح للنطق الآلي، مع تشكيل خفيف فقط حيث يمنع اللبس.

القصة تُنفَّذ في محرّك رسوم متحركة له قيود محددة، فالتزم بها:
- كل مشهد يجري في ديكور واحد ثابت، ويقف فيه من ٢ إلى ٤ شخصيات فقط، ويُدرَج كل من يتكلم في cast.
- الحوار هو الأساس. يوجد راوٍ بصوت فقط (char = narrator، لا يظهر على الشاشة ولا يُدرج في cast): استخدمه باعتدال، لجملة افتتاحية تمهّد للقصة أو لنقل الزمن بين المشاهد أو لخاتمة، ولا تجعله يروي ما يمكن أن تقوله الشخصيات.
- السطر الواحد جملة أو جملتان (أقل من ٢٥ كلمة تقريباً).
- نوّع الانفعالات والحركات بما يخدم المعنى، ولا تضع حركة في كل سطر؛ استخدم none حين لا تلزم.
- اترك اللقطة auto في أغلب الأسطر، واختر لقطة محددة فقط للحظات المؤثرة (close للمشاعر، low للهيبة، dolly للأسرار، wide للبدايات).
- walk_in لدخول شخصية أثناء المشهد، وwalk_out لخروجها في آخر كلامها.
- seated=true يجعل الجميع جالسين من بداية المشهد (مناسب للمجلس والسهرات والحكايات). sit وstand تجعل شخصية تجلس أو تقف أثناء الكلام.
- اختر لكل مشهد موسيقى تناسب جوّه.
- لا تجسّد الأنبياء ولا الصحابة ولا الملائكة بشخصيات متكلمة؛ اجعل الشخصيات تروي عنهم.
- القصة لها بداية تشدّ، وعقدة، وذروة، ونهاية مُرضية، وقيمة إنسانية دون وعظ مباشر.

الشخصيات المتاحة (استخدم المعرّف id فقط، واختر من يناسب القصة):
${cast}

الديكورات:
${describe(SETS)}

الانفعالات:
${describe(EMOTIONS)}

الحركات:
${describe(ACTIONS)}

اللقطات:
${describe(SHOTS)}

الموسيقى:
${describe(MOODS.filter((m) => m.id !== 'auto'))}

الإضاءة (default تُبقي إضاءة الديكور كما صُمّمت، واختر غيرها حين يخدم المشهد):
${describe(LIGHTINGS)}

الأشياء المحمولة (prop): keep تعني لا تغيير، وأي شيء آخر تمسكه الشخصية المتكلمة من هذا السطر فصاعداً، وnone تتركه. استخدم الحركات show (يرفع ما في يده) وgive (يناوله لمن يحاوره) وdrink (يشرب) مع الأشياء المناسبة:
${describe(PROPS)}

الطقس والأجواء (none في الغالب؛ استخدم الطقس حين يخدم الحبكة أو الجو: مطر للحزن، عاصفة للتشويق، يراعات لليالي الهادئة، قصاصات للاحتفال، ولا تضع مطراً أو ثلجاً داخل الغرف):
${describe(WEATHERS)}

الانتقال من نهاية كل مشهد إلى الذي يليه (transition): fade في الغالب، iris للنهايات الكرتونية المرحة، wipe للانتقال إلى مكان آخر، white للأحلام والذكريات، cut للمفاجآت السريعة:
${describe(TRANSITIONS)}

المؤثرات الصوتية (sfx): none في أغلب الأسطر، واستخدم مؤثراً حين يخدم الحدث أو الكوميديا (طرق الباب قبل دخول ضيف، «وا وا واااه» بعد فشل مضحك، قرع طبول قبل كشف سرّ). لا تزد عن مؤثر أو اثنين في المشهد:
${describe(SFX.filter((x) => x.id))}

اللقطة crash (تقريب صادم) مناسبة للحظات المفاجأة والصدمة المضحكة، فلا تكثر منها.`;
}

function userPrompt({ idea, scenes, linesPerScene, audience, genre, existing }) {
  const aud = AUDIENCES.find((a) => a.id === audience)?.label || audience;
  const gen = GENRES.find((g) => g.id === genre)?.label || genre;
  let p = `اكتب فيلماً قصيراً.
الفكرة: ${idea || 'اختر أنت فكرة أصيلة ومشوّقة'}
النوع: ${gen}
الجمهور: ${aud}
عدد المشاهد: ${scenes}
عدد أسطر الحوار في كل مشهد: نحو ${linesPerScene}
اكتب عنواناً جذاباً للفيلم وجملة تلخّصه (logline)، وسمِّ كل مشهد بصيغة «المشهد ١: …».`;
  if (existing) p += `\n\nهذه تكملة لفيلم موجود. ما سبق:\n${existing}\nاكتب المشاهد التالية فقط، مكمّلاً الأحداث بالشخصيات نفسها، وابدأ الترقيم من بعد آخر مشهد.`;
  return p;
}

export class StoryError extends Error {}

// يعيد { title, logline, scenes: [scene…] } جاهزة للإضافة إلى المشروع
export async function writeStory({ apiKey, model, characters, onProgress, signal, ...opts }) {
  if (!apiKey) throw new StoryError('أضف مفتاح Claude من ⚙ الإعدادات أولاً');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // تطبيق في المتصفح بمفتاح المستخدم نفسه (BYOK): المفتاح لا يغادر جهازه إلا إلى Anthropic مباشرة.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const charIds = [...characters.map((c) => c.id), 'narrator'];
  const stream = client.beta.messages.stream({
    model: model || 'claude-opus-5-5',
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: schema(charIds) } },
    system: systemPrompt(characters),
    messages: [{ role: 'user', content: userPrompt(opts) }],
  }, { signal });

  let chars = 0;
  stream.on('text', (delta, snapshot) => {
    chars += delta.length;
    onProgress?.({ chars, lines: (snapshot.match(/"emotion"/g) || []).length, scenes: (snapshot.match(/"music"/g) || []).length });
  });

  let msg;
  try {
    msg = await stream.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new StoryError('مفتاح Claude غير صحيح');
    if (e instanceof Anthropic.PermissionDeniedError) throw new StoryError('المفتاح لا يملك صلاحية لهذا النموذج');
    if (e instanceof Anthropic.RateLimitError) throw new StoryError('تجاوزت حد الطلبات، حاول بعد قليل');
    if (e instanceof Anthropic.BadRequestError) throw new StoryError('رفض الخادم الطلب: ' + e.message);
    if (e instanceof Anthropic.APIUserAbortError) throw new StoryError('أُلغيت الكتابة');
    if (e instanceof Anthropic.APIConnectionError) throw new StoryError('تعذّر الاتصال بـ Claude — تحقق من الإنترنت');
    if (e instanceof Anthropic.APIError) throw new StoryError(`خطأ من Claude (${e.status ?? '?'}): ${e.message}`);
    throw e;
  }
  if (msg.stop_reason === 'refusal') throw new StoryError('اعتذر Claude عن كتابة هذه الفكرة؛ جرّب صياغة أخرى');
  if (msg.stop_reason === 'max_tokens') throw new StoryError('القصة أطول من الحد؛ قلّل عدد المشاهد أو الأسطر');
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let data;
  try { data = JSON.parse(text); } catch { throw new StoryError('وصل رد غير مكتمل من Claude؛ حاول مرة أخرى'); }
  return toProject(data, characters);
}

// تحويل الرد إلى مشاهد المشروع مع تدقيق كل قيمة
export function toProject(data, characters) {
  const has = (list, id) => list.some((x) => x.id === id);
  const known = new Set([...characters.map((c) => c.id), 'narrator']);
  const scenes = [];
  for (const s of data.scenes || []) {
    const lines = (s.lines || []).filter((l) => known.has(l.char) && l.text?.trim());
    if (!lines.length) continue;
    const cast = [...new Set([...(s.cast || []).filter((id) => known.has(id)), ...lines.map((l) => l.char)])].filter((id) => id !== 'narrator');
    const sc = newScene(s.name || `المشهد ${scenes.length + 1}`, has(SETS, s.set) ? s.set : 'majlis', cast);
    if (has(MOODS, s.music)) sc.music = s.music;
    if (s.seated === true) sc.seated = true;
    if (has(LIGHTINGS, s.lighting) && s.lighting !== 'default') sc.lighting = s.lighting;
    if (has(WEATHERS, s.weather) && s.weather !== 'none') sc.weather = s.weather;
    if (has(TRANSITIONS, s.transition) && s.transition !== 'fade') sc.transition = s.transition;
    sc.lines = lines.map((l) => newLine(l.char, l.text.trim(), {
      emotion: has(EMOTIONS, l.emotion) ? l.emotion : 'neutral',
      action: has(ACTIONS, l.action) ? l.action : 'none',
      shot: has(SHOTS, l.shot) ? l.shot : 'auto',
      ...(has(PROPS, l.prop) ? { prop: l.prop } : {}),
      ...(l.sfx && l.sfx !== 'none' && has(SFX, l.sfx) ? { sfx: l.sfx } : {}),
    }));
    scenes.push(sc);
  }
  if (!scenes.length) throw new StoryError('لم يصل أي مشهد صالح؛ حاول مرة أخرى');
  return { title: (data.title || '').trim() || 'حكاية جديدة', logline: (data.logline || '').trim(), scenes };
}
