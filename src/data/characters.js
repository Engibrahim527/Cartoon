// مكتبة الشخصيات الجاهزة (30 شخصية). كل شخصية وصف بارامتري يبني منه المحرك نموذجاً ثلاثي الأبعاد.
// voice.pitch / voice.rate لصوت المتصفح، و voice.eleven لمعرّف صوت ElevenLabs (يضبطه المستخدم من الإعدادات).

const S = { // درجات بشرة
  fair: '#f3cfb3', light: '#e8b996', wheat: '#d9a47a', tan: '#c08a5e', brown: '#9a6642', deep: '#6e452b',
};
const H = { // ألوان شعر
  black: '#1d1612', dark: '#3a2618', brown: '#6b4428', auburn: '#8a3b1e', blond: '#c89b52', gray: '#9c9a98', white: '#e6e3df', red: '#a8431f',
};

const c = (o) => ({
  gender: 'm', age: 'adult', build: 'average', height: 1, skin: S.wheat,
  hair: { style: 'short', color: H.black }, headwear: 'none', headwearColor: '#ffffff', beard: 'none',
  eyes: '#3b2414', glasses: false, outfit: 'casual',
  colors: { primary: '#2f5d8a', secondary: '#e9e4da', accent: '#c9a24a' },
  voice: { pitch: 1, rate: 1, eleven: '' },
  ...o,
});

export const PRESET_CHARACTERS = [
  c({ id: 'sami', name: 'سامي', bio: 'شاب ذكي ومغامر، بطل الحكايات', age: 'teen', height: 0.95, skin: S.wheat,
    hair: { style: 'spiky', color: H.black }, outfit: 'jacket', colors: { primary: '#d9822b', secondary: '#2b3a4a', accent: '#f2d16b' }, voice: { pitch: 1.15, rate: 1.05 } }),
  c({ id: 'layla', name: 'ليلى', bio: 'فتاة شجاعة تحب العلوم', gender: 'f', age: 'teen', height: 0.93, skin: S.light,
    hair: { style: 'ponytail', color: H.dark }, outfit: 'casual', colors: { primary: '#7a4fbf', secondary: '#f0e6d2', accent: '#ffcf4d' }, eyes: '#4a2d16', voice: { pitch: 1.3, rate: 1.05 } }),
  c({ id: 'abu_salem', name: 'أبو سالم', bio: 'الجد الحكيم صاحب القصص', age: 'elder', build: 'round', height: 0.97, skin: S.tan,
    hair: { style: 'bald', color: H.white }, headwear: 'ghutra', headwearColor: '#d63b3b', beard: 'full', glasses: true,
    outfit: 'thobe', colors: { primary: '#f4f1ea', secondary: '#6b5440', accent: '#3a2c20' }, voice: { pitch: 0.7, rate: 0.85 } }),
  c({ id: 'um_salem', name: 'أم سالم', bio: 'الجدة الحنونة', gender: 'f', age: 'elder', build: 'round', height: 0.92, skin: S.wheat,
    headwear: 'hijab', headwearColor: '#3f5a4b', outfit: 'abaya', colors: { primary: '#2d2a33', secondary: '#c9a24a', accent: '#8f6b2a' }, glasses: true, voice: { pitch: 0.95, rate: 0.88 } }),
  c({ id: 'khaled', name: 'خالد', bio: 'الأب العملي والمرح', build: 'broad', height: 1.05, skin: S.tan,
    headwear: 'ghutra', headwearColor: '#ffffff', beard: 'short', outfit: 'thobe', colors: { primary: '#ffffff', secondary: '#d8d2c4', accent: '#1c1c1c' }, voice: { pitch: 0.85, rate: 0.98 } }),
  c({ id: 'mariam', name: 'مريم', bio: 'الأم المعلمة الصبورة', gender: 'f', height: 0.98, skin: S.light,
    headwear: 'hijab', headwearColor: '#b85c6e', outfit: 'abaya', colors: { primary: '#1f1d24', secondary: '#b85c6e', accent: '#e8c27a' }, voice: { pitch: 1.12, rate: 0.98 } }),
  c({ id: 'yousef', name: 'يوسف', bio: 'طفل فضولي لا يتوقف عن الأسئلة', age: 'child', height: 0.85, skin: S.light,
    hair: { style: 'curly', color: H.brown }, outfit: 'school', colors: { primary: '#3d7dc4', secondary: '#f5f5f0', accent: '#d94040' }, voice: { pitch: 1.6, rate: 1.1 } }),
  c({ id: 'nour', name: 'نور', bio: 'طفلة رسّامة حالمة', gender: 'f', age: 'child', height: 0.82, skin: S.fair,
    hair: { style: 'braids', color: H.auburn }, outfit: 'dress', colors: { primary: '#f08aa8', secondary: '#fff4e8', accent: '#ffd23f' }, eyes: '#2e6b4a', voice: { pitch: 1.7, rate: 1.08 } }),
  c({ id: 'omar', name: 'عمر', bio: 'لاعب كرة طموح', age: 'teen', build: 'slim', height: 1.0, skin: S.brown,
    hair: { style: 'short', color: H.black }, headwear: 'cap', headwearColor: '#1f7a4c', outfit: 'casual', colors: { primary: '#1f7a4c', secondary: '#ffffff', accent: '#111111' }, voice: { pitch: 1.05, rate: 1.08 } }),
  c({ id: 'dr_hind', name: 'د. هند', bio: 'عالمة مخترعة', gender: 'f', height: 1.0, skin: S.wheat,
    headwear: 'hijab', headwearColor: '#2c6e8f', outfit: 'labcoat', glasses: true, colors: { primary: '#f7f7f7', secondary: '#2c6e8f', accent: '#ff8c42' }, voice: { pitch: 1.05, rate: 1.02 } }),
  c({ id: 'faisal', name: 'فيصل', bio: 'رجل أعمال جادّ', build: 'average', height: 1.07, skin: S.light,
    hair: { style: 'side', color: H.dark }, beard: 'goatee', outfit: 'suit', colors: { primary: '#1e2a3a', secondary: '#f2f2f2', accent: '#8a1c2b' }, voice: { pitch: 0.9, rate: 0.95 } }),
  c({ id: 'hamdan', name: 'حمدان', bio: 'بدوي يعرف أسرار الصحراء', build: 'slim', height: 1.04, skin: S.brown,
    headwear: 'turban', headwearColor: '#c9b48a', beard: 'full', outfit: 'thobe', colors: { primary: '#8c6f4e', secondary: '#3b2c1e', accent: '#c9a24a' }, hair: { style: 'short', color: H.black }, voice: { pitch: 0.78, rate: 0.9 } }),
  c({ id: 'salma', name: 'سلمى', bio: 'صحفية جريئة', gender: 'f', height: 0.99, skin: S.tan,
    hair: { style: 'long', color: H.black }, outfit: 'jacket', colors: { primary: '#a33c3c', secondary: '#202020', accent: '#e8d3a2' }, voice: { pitch: 1.15, rate: 1.05 } }),
  c({ id: 'karim', name: 'كريم', bio: 'طاهٍ مرح', build: 'round', height: 0.98, skin: S.wheat,
    hair: { style: 'curly', color: H.dark }, beard: 'mustache', outfit: 'labcoat', colors: { primary: '#ffffff', secondary: '#2a2a2a', accent: '#d94040' }, voice: { pitch: 0.95, rate: 1.05 } }),
  c({ id: 'reem', name: 'ريم', bio: 'مهندسة برمجيات', gender: 'f', height: 0.97, skin: S.light,
    headwear: 'hijab', headwearColor: '#5a4a8a', outfit: 'casual', glasses: true, colors: { primary: '#5a4a8a', secondary: '#e8e4f0', accent: '#4ad0c0' }, voice: { pitch: 1.18, rate: 1.04 } }),
  c({ id: 'zaid', name: 'زيد', bio: 'شرير الحكاية الماكر', build: 'slim', height: 1.08, skin: S.fair,
    hair: { style: 'side', color: H.black }, beard: 'goatee', outfit: 'suit', colors: { primary: '#2a1a35', secondary: '#111111', accent: '#7cc243' }, eyes: '#3a5a2a', voice: { pitch: 0.82, rate: 0.92 } }),
  c({ id: 'basel', name: 'باسل', bio: 'مساعد الشرير الطيب القلب', build: 'round', height: 0.94, skin: S.tan,
    hair: { style: 'bald', color: H.black }, beard: 'stubble', outfit: 'casual', colors: { primary: '#6b6b6b', secondary: '#2a2a2a', accent: '#e0b84a' }, voice: { pitch: 0.92, rate: 1.0 } }),
  c({ id: 'jana', name: 'جنى', bio: 'فتاة صغيرة مشاغبة', gender: 'f', age: 'child', height: 0.8, skin: S.wheat,
    hair: { style: 'bun', color: H.black }, outfit: 'dress', colors: { primary: '#ffb547', secondary: '#ffffff', accent: '#5bc0eb' }, voice: { pitch: 1.75, rate: 1.12 } }),
  c({ id: 'hassan', name: 'حسن', bio: 'معلم الصف الطيب', height: 1.02, skin: S.wheat, build: 'average',
    hair: { style: 'short', color: H.gray }, beard: 'short', glasses: true, outfit: 'suit', colors: { primary: '#5a4632', secondary: '#f0ebe0', accent: '#2f5d8a' }, voice: { pitch: 0.88, rate: 0.95 } }),
  c({ id: 'aisha', name: 'عائشة', bio: 'رياضية ومتسلقة جبال', gender: 'f', height: 1.0, skin: S.brown,
    headwear: 'hijab', headwearColor: '#e07a2b', outfit: 'jacket', colors: { primary: '#e07a2b', secondary: '#2d3b2a', accent: '#f4d35e' }, voice: { pitch: 1.1, rate: 1.06 } }),
  c({ id: 'tariq', name: 'طارق', bio: 'محقق هادئ وذكي', height: 1.06, skin: S.light, build: 'average',
    hair: { style: 'side', color: H.brown }, beard: 'stubble', outfit: 'jacket', colors: { primary: '#6e5a42', secondary: '#1e1e1e', accent: '#c9a24a' }, voice: { pitch: 0.86, rate: 0.94 } }),
  c({ id: 'malak', name: 'ملك', bio: 'أميرة من حكايات قديمة', gender: 'f', height: 0.99, skin: S.fair,
    hair: { style: 'long', color: H.dark }, outfit: 'dress', colors: { primary: '#2a7a8c', secondary: '#f3e3b5', accent: '#d4af37' }, eyes: '#4a7a3a', voice: { pitch: 1.22, rate: 0.98 } }),
  c({ id: 'ahmad', name: 'أحمد', bio: 'طالب جامعي هادئ', age: 'adult', build: 'slim', height: 1.02, skin: S.tan,
    hair: { style: 'short', color: H.black }, headwear: 'kufi', headwearColor: '#ffffff', beard: 'short', outfit: 'thobe', colors: { primary: '#e9e4da', secondary: '#bfb7a8', accent: '#3a2c20' }, voice: { pitch: 0.98, rate: 1.0 } }),
  c({ id: 'fatima', name: 'فاطمة', bio: 'طبيبة الحيّ', gender: 'f', height: 1.0, skin: S.tan,
    headwear: 'hijab', headwearColor: '#f2f2f2', outfit: 'labcoat', colors: { primary: '#ffffff', secondary: '#3a8f7a', accent: '#3a8f7a' }, voice: { pitch: 1.08, rate: 0.98 } }),
  c({ id: 'saeed', name: 'سعيد', bio: 'صاحب البقالة الثرثار', build: 'round', height: 0.96, skin: S.brown, age: 'elder',
    hair: { style: 'short', color: H.gray }, beard: 'mustache', headwear: 'kufi', headwearColor: '#d9c9a3', outfit: 'thobe', colors: { primary: '#c7b89a', secondary: '#6b5440', accent: '#3a2c20' }, voice: { pitch: 0.83, rate: 1.08 } }),
  c({ id: 'rana', name: 'رنا', bio: 'مطربة وعازفة عود', gender: 'f', height: 0.98, skin: S.wheat,
    hair: { style: 'curly', color: H.black }, outfit: 'dress', colors: { primary: '#8c1c3c', secondary: '#f2d6a2', accent: '#d4af37' }, voice: { pitch: 1.2, rate: 0.96 } }),
  c({ id: 'majed', name: 'ماجد', bio: 'رائد فضاء', build: 'broad', height: 1.06, skin: S.deep,
    hair: { style: 'short', color: H.black }, beard: 'stubble', outfit: 'jacket', colors: { primary: '#eeeeee', secondary: '#2b3a4a', accent: '#ff7a1a' }, voice: { pitch: 0.84, rate: 0.97 } }),
  c({ id: 'huda', name: 'هدى', bio: 'طالبة متفوقة خجولة', gender: 'f', age: 'teen', height: 0.92, skin: S.deep,
    headwear: 'hijab', headwearColor: '#3a6ea5', outfit: 'school', glasses: true, colors: { primary: '#3a6ea5', secondary: '#ffffff', accent: '#f2b134' }, voice: { pitch: 1.32, rate: 1.0 } }),
  c({ id: 'ziad', name: 'زياد', bio: 'شاب مشاكس صاحب نكتة', age: 'teen', height: 0.97, skin: S.fair,
    hair: { style: 'curly', color: H.red }, outfit: 'casual', colors: { primary: '#f2c12e', secondary: '#2a4a6a', accent: '#e04040' }, eyes: '#2a5a7a', voice: { pitch: 1.12, rate: 1.12 } }),
  c({ id: 'sultan', name: 'السلطان', bio: 'حاكم مهيب في قصص الماضي', build: 'broad', height: 1.1, skin: S.tan,
    headwear: 'turban', headwearColor: '#f2e3b5', beard: 'full', hair: { style: 'short', color: H.dark }, outfit: 'thobe', colors: { primary: '#5a1a2a', secondary: '#d4af37', accent: '#d4af37' }, voice: { pitch: 0.72, rate: 0.88 } }),
];

export const SKIN_TONES = Object.values(S);
export const HAIR_COLORS = Object.values(H);

// شخصيات احترافية جاهزة بصيغة VRM (تُحمَّل من مجلد models/)
// نموذج pixiv التجريبي: ترخيص يسمح بالاستخدام التجاري وإعادة التوزيع والتعديل دون اشتراط ذكر المؤلف.
export const MODEL_PRESETS = [
  {
    id: 'vrm_sample', kind: 'model', name: 'سارة', gender: 'f', modelHeight: 1.6,
    bio: 'شخصية احترافية بصيغة VRM (نموذج تجريبي من pixiv)',
    model: { url: 'models/vrm-sample.vrm', format: 'vrm', file: 'vrm-sample.vrm', title: 'VRM1 Constraint Twist Sample', authors: 'pixiv Inc.', license: 'VRM Public License 1.0 (استخدام تجاري، إعادة توزيع وتعديل مسموحة)', expressions: ['aa', 'ih', 'ou', 'ee', 'oh', 'happy', 'angry', 'sad', 'surprised', 'relaxed', 'blink'] },
    voice: { pitch: 1.25, rate: 1.0, eleven: '' },
  },
];
