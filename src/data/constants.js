// القوائم الثابتة: الانفعالات، الحركات، اللقطات، المشاهد

export const EMOTIONS = [
  { id: 'neutral', label: 'هادئ' },
  { id: 'happy', label: 'سعيد' },
  { id: 'laugh', label: 'ضاحك' },
  { id: 'sad', label: 'حزين' },
  { id: 'angry', label: 'غاضب' },
  { id: 'surprised', label: 'متفاجئ' },
  { id: 'scared', label: 'خائف' },
  { id: 'thinking', label: 'يفكّر' },
  { id: 'proud', label: 'فخور' },
  { id: 'shy', label: 'خجول' },
];

export const ACTIONS = [
  { id: 'none', label: 'بدون حركة' },
  { id: 'talk', label: 'يتكلم بيديه' },
  { id: 'wave', label: 'يلوّح' },
  { id: 'point', label: 'يشير' },
  { id: 'nod', label: 'يومئ بالموافقة' },
  { id: 'shake', label: 'يهز رأسه رافضاً' },
  { id: 'shrug', label: 'يهز كتفيه' },
  { id: 'think', label: 'يده على ذقنه' },
  { id: 'cross', label: 'يعقد ذراعيه' },
  { id: 'hips', label: 'يداه على خصره' },
  { id: 'clap', label: 'يصفّق' },
  { id: 'facepalm', label: 'يده على وجهه' },
  { id: 'cheer', label: 'يرفع يديه فرحاً' },
  { id: 'bow', label: 'ينحني احتراماً' },
  { id: 'jump', label: 'يقفز' },
  { id: 'heart', label: 'يده على قلبه' },
  { id: 'walk_in', label: 'يدخل ماشياً' },
  { id: 'walk_out', label: 'يخرج ماشياً' },
  { id: 'turn', label: 'يلتفت للخلف' },
  { id: 'sit', label: 'يجلس' },
  { id: 'stand', label: 'يقف' },
  { id: 'approach', label: 'يقترب من محاوره' },
  { id: 'step_back', label: 'يتراجع للخلف' },
  { id: 'come_forward', label: 'يتقدّم للأمام' },
  { id: 'show', label: 'يرفع ما في يده' },
  { id: 'give', label: 'يناول ما في يده' },
  { id: 'drink', label: 'يشرب' },
];

export const SHOTS = [
  { id: 'auto', label: 'تلقائي (المخرج)' },
  { id: 'wide', label: 'لقطة عامة' },
  { id: 'medium', label: 'لقطة متوسطة' },
  { id: 'close', label: 'لقطة قريبة' },
  { id: 'extreme', label: 'قريبة جداً' },
  { id: 'crash', label: 'تقريب صادم (كرتوني)' },
  { id: 'ots', label: 'من فوق الكتف' },
  { id: 'reaction', label: 'ردّ فعل المستمع' },
  { id: 'two', label: 'لقطة ثنائية' },
  { id: 'low', label: 'زاوية منخفضة (هيبة)' },
  { id: 'high', label: 'زاوية مرتفعة' },
  { id: 'dolly', label: 'اقتراب بطيء' },
  { id: 'orbit', label: 'دوران حول المتكلم' },
];

export const SETS = [
  { id: 'majlis', label: 'مجلس عربي' },
  { id: 'oldtown', label: 'حارة قديمة عند الغروب' },
  { id: 'desert', label: 'صحراء وخيمة ليلاً' },
  { id: 'classroom', label: 'فصل دراسي' },
  { id: 'garden', label: 'حديقة نهارية' },
  { id: 'rooftop', label: 'سطح مدينة ليلاً' },
  { id: 'souq', label: 'سوق شعبي' },
  { id: 'beach', label: 'شاطئ عند الغروب' },
  { id: 'palace', label: 'قاعة القصر' },
  { id: 'forest', label: 'غابة ومخيم ليلاً' },
  { id: 'spaceship', label: 'سفينة فضاء' },
  { id: 'livingroom', label: 'بيت عصري' },
  { id: 'underwater', label: 'عالم تحت البحر' },
  { id: 'snow', label: 'قرية ثلجية' },
  { id: 'kitchen', label: 'مطبخ البيت' },
  { id: 'library', label: 'مكتبة قديمة' },
];

export const HAIR_STYLES = [
  { id: 'short', label: 'قصير' },
  { id: 'side', label: 'مفروق جانبياً' },
  { id: 'curly', label: 'مجعّد' },
  { id: 'spiky', label: 'مرفوع' },
  { id: 'bald', label: 'أصلع' },
  { id: 'long', label: 'طويل' },
  { id: 'ponytail', label: 'ذيل حصان' },
  { id: 'bun', label: 'كعكة' },
  { id: 'braids', label: 'ضفيرتان' },
];

export const HEADWEAR = [
  { id: 'none', label: 'بدون' },
  { id: 'hijab', label: 'حجاب' },
  { id: 'ghutra', label: 'غترة وعقال' },
  { id: 'kufi', label: 'طاقية' },
  { id: 'cap', label: 'قبعة رياضية' },
  { id: 'turban', label: 'عمامة' },
];

export const BEARDS = [
  { id: 'none', label: 'بدون' },
  { id: 'stubble', label: 'خفيفة' },
  { id: 'short', label: 'قصيرة' },
  { id: 'full', label: 'كثيفة' },
  { id: 'goatee', label: 'سكسوكة' },
  { id: 'mustache', label: 'شارب' },
];

export const OUTFITS = [
  { id: 'thobe', label: 'ثوب' },
  { id: 'abaya', label: 'عباءة' },
  { id: 'casual', label: 'ملابس عادية' },
  { id: 'suit', label: 'بدلة رسمية' },
  { id: 'dress', label: 'فستان' },
  { id: 'school', label: 'زي مدرسي' },
  { id: 'jacket', label: 'سترة مغامرات' },
  { id: 'labcoat', label: 'معطف أبيض' },
];

export const BUILDS = [
  { id: 'slim', label: 'نحيف' },
  { id: 'average', label: 'متوسط' },
  { id: 'broad', label: 'عريض' },
  { id: 'round', label: 'ممتلئ' },
];

export const AGES = [
  { id: 'child', label: 'طفل' },
  { id: 'teen', label: 'مراهق' },
  { id: 'adult', label: 'بالغ' },
  { id: 'elder', label: 'مسنّ' },
];

export const label = (list, id) => (list.find((x) => x.id === id) || list[0]).label;

export const LOOK_LIST = [
  { id: 'none', label: 'طبيعي' },
  { id: 'bright', label: '🌈 مشرق كأفلام الأنيميشن' },
  { id: 'comic', label: '🖍 قصص مصوّرة (خطوط حبر)' },
  { id: 'memory', label: '💭 ذكرى دافئة (فلاش باك)' },
  { id: 'vintage', label: '📽 فيلم قديم' },
  { id: 'noir', label: '🎩 أبيض وأسود' },
  { id: 'dream', label: '✨ حلم' },
  { id: 'horror', label: '🕯 رعب ليلي' },
];

export const LIGHTINGS = [
  { id: 'default', label: 'كما صُمّم الديكور' },
  { id: 'morning', label: '🌅 صباح باكر' },
  { id: 'noon', label: '☀ ظهيرة ساطعة' },
  { id: 'golden', label: '🌇 غروب ذهبي' },
  { id: 'night', label: '🌙 ليل' },
  { id: 'dramatic', label: '🎭 إضاءة درامية' },
];

// انتقالات بين المشاهد (نهاية المشهد وبداية الذي يليه)
export const TRANSITIONS = [
  { id: 'fade', label: '⬛ تلاشٍ إلى الأسود' },
  { id: 'iris', label: '⭕ دائرة كرتونية' },
  { id: 'wipe', label: '➡ مسح جانبي' },
  { id: 'white', label: '⬜ وميض أبيض (حلم/ذكرى)' },
  { id: 'cut', label: '✂ قطع مباشر' },
];

// مؤثرات صوتية كرتونية لكل سطر (تُركَّب برمجياً، تبدأ مع بداية السطر)
export const SFX = [
  { id: '', label: '🔈 بلا مؤثر' },
  { id: 'knock', label: '🚪 طرق على الباب' },
  { id: 'doorbell', label: '🔔 جرس الباب' },
  { id: 'phone', label: '📱 رنين هاتف' },
  { id: 'applause', label: '👏 تصفيق جمهور' },
  { id: 'boing', label: '🦘 نطّة كرتونية' },
  { id: 'magic', label: '✨ سحر وبريق' },
  { id: 'drumroll', label: '🥁 قرع طبول (تشويق)' },
  { id: 'dun', label: '🎻 دن دن دن! (صدمة درامية)' },
  { id: 'trombone', label: '🎺 وا وا واااه (فشل مضحك)' },
  { id: 'tada', label: '🎉 تاداا! (نجاح)' },
  { id: 'crash', label: '💥 تحطّم' },
  { id: 'slip', label: '🍌 انزلاق' },
  { id: 'pop', label: '🎈 فرقعة' },
  { id: 'whistle', label: '😗 صفير إعجاب' },
  { id: 'clock', label: '⏰ دقات ساعة' },
  { id: 'birds', label: '🐦 زقزقة عصافير' },
  { id: 'wind', label: '🌬 هبّة ريح' },
  { id: 'heartbeat', label: '💓 دقات قلب' },
];
