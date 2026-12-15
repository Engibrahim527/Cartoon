// قوالب «قصة سريعة»: تعمل بلا إنترنت ولا مفتاح. تختار القالب والشخصيات، فيُبنى فيلم كامل بأسمائهم.
// صيغة السطر: الدور|الانفعال|الحركة|اللقطة|النص|الشيء المحمول|المؤثر  — والأدوار A وB وC، أو narrator للراوي.
// في النص: {A} و{B} و{C} تُستبدل بأسماء الشخصيات.
import { toProject } from '../ai/storyWriter.js';

const S = (name, set, music, lines, opts = {}) => ({ name, set, music, ...opts, lines: lines.trim().split('\n').map((r) => r.trim()) });

export const TEMPLATES = [
  {
    id: 'lost', icon: '🔑', title: 'المفتاح الضائع', roles: 3, desc: 'مفتاح البيت يختفي قبل الخروج، والبحث يكشف مفاجأة مضحكة.',
    scenes: [
      S('المشهد ١: أين المفتاح؟', 'livingroom', 'comic', `
        narrator|neutral|none|wide|صباح يوم مشمس، والجميع مستعدّ للخروج... إلا شيئاً واحداً.
        A|scared|facepalm|crash|يا إلهي! أين مفتاح البيت؟ كان هنا قبل لحظة!||dun
        B|thinking|think|auto|اهدأ يا {A}. متى رأيته آخر مرة؟
        A|thinking|think|close|أظن... عندما أطعمت القطة؟ أو عندما شربت الشاي؟
        B|neutral|point|auto|لنبحث معاً. أنت في المطبخ، وأنا قرب الكنبة.
        A|sad|shrug|medium|لقد بحثت في كل مكان مرتين!`),
      S('المشهد ٢: المفاجأة', 'kitchen', 'comic', `
        C|happy|walk_in|wide|صباح الخير! لماذا تبدوان قلقين هكذا؟|key|
        A|angry|hips|close|نبحث عن المفتاح منذ ساعة يا {C}!
        C|surprised|show|crash|هذا المفتاح؟ وجدته في الثلاجة بجانب الحليب!|key|boing
        B|laugh|clap|two|في الثلاجة؟! يا {A}، أنت تحتاج كوب شاي آخر!
        A|shy|facepalm|close|لا تخبروا أحداً بهذه القصة أرجوكم!||trombone
        C|happy|give|medium|خذه، وضعه هذه المرة في مكانه الصحيح!|key`),
    ],
  },
  {
    id: 'surprise', icon: '🎂', title: 'حفلة المفاجأة', roles: 3, desc: 'صديقان يخطّطان لحفلة سرّية، والضيف يكاد يكشف كل شيء.',
    scenes: [
      S('المشهد ١: الخطة', 'garden', 'adventure', `
        A|happy|wave|medium|يا {B}! غداً عيد ميلاد {C}، لنصنع له حفلة مفاجئة!
        B|surprised|none|close|فكرة رائعة! لكنه ذكي، سيكتشف كل شيء.
        A|thinking|think|auto|لن يكتشف إن أبقينا السرّ بيننا. أنا أجهّز الهدية، وأنت الكعكة.
        B|happy|nod|auto|اتفقنا! ونطفئ الأنوار، وحين يدخل نصرخ: مفاجأة!
        C|neutral|walk_in|wide|ماذا تهمسان هنا؟ هل تخفيان شيئاً عني؟
        A|scared|step_back|close|نحن؟ لا لا! كنا نتحدث عن... الطقس!||whistle`),
      S('المشهد ٢: مفاجأة!', 'livingroom', 'festive', `
        narrator|neutral|none|wide|في المساء، أطفأ الصديقان الأنوار، وانتظرا خلف الكنبة...
        C|thinking|walk_in|wide|لماذا البيت مظلم؟ هل يوجد أحد هنا؟
        A|laugh|jump|crash|مفاجأة! كل عام وأنت بخير يا {C}!|gift|tada
        B|happy|give|medium|وهذه هديتنا، اخترناها بكل حب.|gift
        C|shy|heart|close|لا أصدّق! ظننتكما نسيتما عيد ميلادي!
        B|laugh|cheer|low|ننسى صديقنا؟ مستحيل!||applause`, { weather: 'confetti', lighting: 'night' }),
    ],
  },
  {
    id: 'honesty', icon: '⚽', title: 'النافذة المكسورة', roles: 3, desc: 'كرة طائشة تكسر نافذة الجار، والصدق هو الطريق الوحيد.',
    scenes: [
      S('المشهد ١: الحادث', 'oldtown', 'comic', `
        A|happy|none|medium|مرّر الكرة يا {B}! سأسدّد أقوى ضربة في التاريخ!|ball
        B|laugh|cheer|auto|هيا! أرني ماذا لديك!
        A|surprised|point|crash|أوه لا! الكرة طارت نحو نافذة العم {C}!|none|crash
        B|scared|step_back|close|سمعت صوت الزجاج! لنهرب قبل أن يرانا!
        A|thinking|think|close|لا يا {B}. الهروب لن يصلح النافذة. سنخبره بالحقيقة.`),
      S('المشهد ٢: الاعتراف', 'oldtown', 'warm', `
        C|angry|walk_in|wide|من كسر نافذتي؟ من صاحب هذه الكرة؟|ball
        A|shy|come_forward|close|أنا يا عم {C}. أعتذر، لم أقصد. وسأدفع ثمن الزجاج من مصروفي.
        C|surprised|none|close|تعترف بنفسك؟ قليل من الأولاد يفعلون ذلك.
        B|shy|approach|auto|وأنا أيضاً كنت ألعب معه. سنصلحها معاً.
        C|happy|give|medium|الصدق أغلى من الزجاج يا أبنائي. خذا كرتكما، والعبا في الساحة.|ball
        A|happy|nod|two|شكراً يا عم! ودرس اليوم لن ننساه أبداً.`, { lighting: 'golden' }),
    ],
  },
  {
    id: 'treasure', icon: '🗺', title: 'خريطة البحر', roles: 2, desc: 'خريطة قديمة في المكتبة تقود إلى كنز تحت البحر.',
    scenes: [
      S('المشهد ١: الاكتشاف', 'library', 'mystery', `
        narrator|neutral|none|wide|في زاوية المكتبة القديمة، كان كتاب مغبرّ ينتظر من يفتحه.
        A|surprised|show|crash|{B}! انظر ماذا وجدت بين صفحات هذا الكتاب!|map|magic
        B|thinking|approach|close|خريطة؟ عليها علامة حمراء... في وسط البحر!
        A|proud|point|auto|إنه كنز! كتب عليها: «لمن يملك الشجاعة».|map
        B|happy|nod|two|إذن ماذا ننتظر؟ إلى البحر!`),
      S('المشهد ٢: تحت الماء', 'underwater', 'adventure', `
        A|surprised|none|wide|ما أجمل هذا العالم! أسماك ملوّنة في كل مكان!
        B|thinking|point|auto|الخريطة تقول: بين المرجان الأحمر... هناك!
        A|scared|step_back|close|ماذا لو كان الصندوق فارغاً؟||heartbeat
        B|laugh|show|crash|ليس فارغاً! إنه مليء... بالكتب والقصص!|book|tada
        A|happy|cheer|low|أعظم كنز في العالم: حكايات لم يقرأها أحد!`),
    ],
  },
  {
    id: 'snowday', icon: '⛄', title: 'يوم الثلج', roles: 3, desc: 'أول ثلج في القرية، ومسابقة رجل الثلج تتحول إلى درس في التعاون.',
    scenes: [
      S('المشهد ١: المسابقة', 'snow', 'festive', `
        A|laugh|jump|wide|الثلج! الثلج! أول ثلج هذا الشتاء!
        B|proud|hips|auto|لنتسابق! من يبني أكبر رجل ثلج يفوز!
        C|neutral|walk_in|wide|ولماذا لا نبنيه معاً؟ سيكون أكبر بكثير.
        A|thinking|think|close|معاً؟ لكن حينها... من سيفوز؟
        C|happy|talk|medium|سنفوز كلنا! تعالوا، أنا أدحرج الكرة الكبيرة.`, { weather: 'snow' }),
      S('المشهد ٢: العملاق الأبيض', 'snow', 'warm', `
        narrator|neutral|none|wide|وبعد ساعة من الضحك والتعب، وقف أمامهم أكبر رجل ثلج في القرية.
        B|surprised|none|crash|يا للروعة! إنه أطول من الكوخ تقريباً!||tada
        A|happy|clap|auto|لو عمل كل واحد وحده، لما صنعنا نصفه.
        C|proud|nod|close|هذا هو سرّ التعاون يا أصدقائي.
        B|laugh|cheer|low|والآن... من يريد شاياً ساخناً؟|finjan|applause`, { weather: 'snow', lighting: 'golden' }),
    ],
  },
  {
    id: 'cooking', icon: '🍲', title: 'الطبّاخ الصغير', roles: 2, desc: 'محاولة أولى لطبخ وجبة للعائلة تنتهي بفوضى لذيذة.',
    scenes: [
      S('المشهد ١: الوصفة', 'kitchen', 'comic', `
        A|proud|hips|medium|اليوم سأطبخ العشاء للعائلة كلها! أنا الطبّاخ الماهر!
        B|thinking|none|close|أنت؟ آخر مرة احترق الخبز في المحمصة!
        A|angry|point|auto|كانت مرة واحدة! اليوم معي كتاب الوصفات.|book
        B|laugh|clap|two|حسناً أيها الطبّاخ، أنا مساعدك. ماذا نحتاج؟
        A|thinking|think|close|ملح... سكر... أم سكر ثم ملح؟ الكتاب لا يقول!|book`),
      S('المشهد ٢: التذوّق', 'kitchen', 'comic', `
        narrator|neutral|none|wide|وبعد ساعة من التقطيع والخلط والغناء...
        A|proud|show|crash|تفضّل! حساء الطبّاخ الماهر!|finjan|tada
        B|surprised|drink|close|ممم... إنه... حلو جداً! هل وضعت السكر بدل الملح؟|finjan
        A|shy|facepalm|close|قلت لك الكتاب لا يقول!||trombone
        B|laugh|clap|two|لا بأس! سمّيناه أول حساء حلو في التاريخ!
        A|happy|cheer|low|وغداً نطبخ الحلوى بالملح!`),
    ],
  },
];

// بناء مشروع من قالب: roles = { A: id, B: id, C: id }
export function templateProject(id, roles, characters) {
  const tp = TEMPLATES.find((t) => t.id === id);
  const nameOf = (k) => characters.find((c) => c.id === roles[k])?.name || k;
  const fill = (txt) => txt.replace(/\{([ABC])\}/g, (_, k) => nameOf(k));
  const scenes = tp.scenes.map((sc) => {
    const lines = sc.lines.map((r) => {
      const [role, emotion, action, shot, text, prop, sfx] = r.split('|');
      return { char: role === 'narrator' ? 'narrator' : roles[role], emotion, action, shot, text: fill(text), ...(prop ? { prop } : {}), ...(sfx ? { sfx } : {}) };
    });
    return { ...sc, name: sc.name, lines, cast: [...new Set(lines.map((l) => l.char))].filter((c) => c !== 'narrator') };
  });
  return { ...toProject({ title: tp.title, logline: tp.desc, scenes }, characters), version: 1 };
}
