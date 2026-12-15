// مكتبة القصص الجاهزة: أفلام قصيرة كاملة تعمل فوراً دون أي مفتاح.
// كل سطر بالصيغة: الشخصية|الانفعال|الحركة|اللقطة|النص
import { toProject } from '../ai/storyWriter.js';

// الحقل السادس اختياري: الشيء الذي تحمله الشخصية (prop)
const S = (name, set, music, lines, opts = {}) => ({
  name, set, music, ...opts,
  lines: lines.trim().split('\n').map((r) => { const [char, emotion, action, shot, text, prop, sfx] = r.trim().split('|'); return { char, emotion, action, shot, text, ...(prop ? { prop } : {}), ...(sfx ? { sfx } : {}) }; }),
});
const cast = (s) => ({ ...s, cast: [...new Set(s.lines.map((l) => l.char))].filter((id) => id !== 'narrator') });

export const STORIES = [
  {
    id: 'moon', icon: '🚀', title: 'رحلة إلى القمر', audience: 'أطفال وعائلة',
    logline: 'يوسف يتسلل إلى سفينة الفضاء، فيتعلم أن الشجاعة الحقيقية هي الاعتراف بالخطأ.',
    scenes: [
      S('المشهد ١: راكب غير متوقع', 'spaceship', 'adventure', `
        majed|neutral|talk|wide|برج المراقبة، هنا الرائد ماجد. كل الأنظمة جاهزة للانطلاق نحو القمر.
        dr_hind|happy|nod|auto|المحركات تعمل بكفاءة تامة. اختراعي الجديد سيوفر نصف الوقود.
        yousef|scared|walk_in|auto|آسف! أنا هنا... كنت أختبئ خلف صناديق الطعام.
        majed|surprised|facepalm|close|يوسف؟! كيف دخلت السفينة؟ هذه رحلة خطيرة يا بني!
        yousef|shy|none|auto|أردت أن أرى القمر بعيني. هل ستعيدونني إلى الأرض؟
        dr_hind|thinking|think|auto|فات الأوان للعودة. لكن عليك أن تتبع التعليمات بدقة.
        yousef|happy|cheer|low|أعدكم! سأكون أفضل مساعد فضاء في التاريخ!`),
      S('المشهد ٢: العطل', 'spaceship', 'mystery', `
        dr_hind|scared|point|dolly|إنذار! هناك تسرّب في أنبوب الأكسجين الصغير!
        majed|angry|shake|auto|يدي لا تصل إلى ذلك الممر الضيق، إنه صغير جداً.
        yousef|thinking|none|close|أنا صغير الحجم... أستطيع الوصول إليه!
        majed|proud|nod|auto|حسناً يا رائد يوسف. أغلق الصمام الأحمر، ببطء.
        yousef|happy|jump|auto|أغلقته! توقف الصفير!
        dr_hind|laugh|clap|auto|أحسنت! لقد أنقذت الرحلة كلها.
        yousef|shy|heart|close|لكني أخطأت حين تسللت. أعتذر منكما، وأعدكم ألا أكررها.
        majed|happy|hips|two|الاعتراف بالخطأ شجاعة أكبر من إصلاح أي عطل. مرحباً بك في الفريق!`),
    ],
  },
  {
    id: 'cookies', icon: '🔍', title: 'لغز الكعك المفقود', audience: 'العائلة كلها',
    logline: 'كعك العيد يختفي من المطبخ، والمحقق طارق يتتبع أثر السكر حتى يصل إلى مفاجأة.',
    scenes: [
      S('المشهد ١: الصينية الفارغة', 'livingroom', 'comic', `
        mariam|surprised|facepalm|wide|يا إلهي! صينية الكعك كلها فارغة! خبزتها للعيد طوال الليل!
        jana|shy|none|auto|لست أنا يا أمي... أقسم أنني كنت نائمة.
        tariq|thinking|walk_in|auto|لا تقلقي يا أم جنى. سأحل هذا اللغز قبل أذان المغرب.
        tariq|thinking|point|close|انظروا، آثار سكر ناعم على الأرض... تتجه نحو الباب!
        jana|surprised|none|auto|السكر يقود إلى الخارج؟ إلى السوق؟
        tariq|proud|nod|low|اتبعوني. اللص ترك لنا خريطة من السكر.`),
      S('المشهد ٢: في السوق', 'souq', 'festive', `
        karim|happy|wave|wide|أهلاً بالمحقق طارق! هل جئت تشتري بهارات العيد؟
        tariq|thinking|cross|auto|جئت أبحث عن لص الكعك. ولديك سكر على كمّك يا كريم!
        karim|laugh|shrug|auto|نعم! جنى أحضرت الكعك فجراً، وطلبت أن أزيّنه بالسكر ليكون مفاجأة.
        mariam|surprised|none|close|جنى؟! أخذتِ الكعك من دون أن تخبريني؟
        jana|shy|heart|close|أردت أن أجعله أجمل كعك في الحي... هدية لكِ يا أمي.
        mariam|happy|clap|auto|يا لكِ من مشاغبة لطيفة! لكن في المرة القادمة أخبريني أولاً.
        tariq|happy|bow|two|اللغز محلول. والعقوبة: قطعة كعك للمحقق!`),
    ],
  },
  {
    id: 'sultan', icon: '👑', title: 'حكمة السلطان', audience: 'يافعون وعائلة',
    logline: 'وزير ماكر يحاول خداع السلطان، لكن الأميرة ملك تكشف الحيلة بسؤال واحد.',
    scenes: [
      S('المشهد ١: الهدية الغامضة', 'palace', 'epic', `
        zaid|happy|bow|wide|مولاي السلطان، أحضرت لك صندوقاً سحرياً لا يراه إلا الحكماء.
        sultan|thinking|think|low|صندوق لا يراه إلا الحكماء؟ لكنني لا أرى شيئاً في يدك!
        zaid|proud|point|auto|هذا لأنه أثمن من أن يُرى بسهولة. ثمنه ألف دينار فقط.
        basel|scared|shake|auto|سيدي زيد، ألا تخاف أن يكتشف أحد...
        zaid|angry|none|close|اصمت يا باسل!
        malak|thinking|walk_in|auto|أبي، اسمح لي بسؤال واحد للضيف.
        sultan|happy|nod|auto|اسألي يا ابنتي.`),
      S('المشهد ٢: سؤال الأميرة', 'palace', 'mystery', `
        malak|neutral|talk|close|إن كان الصندوق لا يراه إلا الحكماء، فصف لنا لونه يا زيد.
        zaid|surprised|none|auto|لونه... لونه ذهبي! لا، بل فضي... أقصد...
        malak|proud|hips|auto|الحكيم يرى ما يصفه. وأنت لا ترى شيئاً، لأنه لا يوجد شيء.
        basel|shy|heart|auto|الأميرة على حق يا مولاي. لم يكن هناك صندوق أبداً.
        sultan|angry|point|low|أتخدع سلطانك يا زيد؟ اخرج من قصري ولا تعد!
        zaid|sad|walk_out|auto|لقد خسرت... كل ذلك بسبب سؤال واحد.
        sultan|happy|clap|two|أحسنتِ يا ملك. السؤال الذكي أقوى من ألف سيف.`),
    ],
  },
  {
    id: 'camp', icon: '🏕', title: 'ليلة في المخيم', audience: 'أطفال ويافعون',
    logline: 'أصدقاء في رحلة تخييم يسمعون صوتاً مخيفاً في الغابة، فيكتشفون أن الخوف كان من الخيال.',
    scenes: [
      S('المشهد ١: حول النار', 'forest', 'mystery', `
        aisha|happy|talk|wide|ما أجمل النجوم الليلة! هذه أفضل رحلة تخييم على الإطلاق.
        ziad|laugh|none|auto|هل تعرفون قصة وحش الغابة الذي يخرج عند منتصف الليل؟
        nour|scared|none|close|زياد! لا تحكِ قصصاً مخيفة، أرجوك.
        omar|surprised|turn|auto|اسكتوا... هل سمعتم هذا الصوت خلف الأشجار؟
        ziad|scared|jump|auto|إنه الوحش! كنت أمزح، لكنه جاء حقاً!
        aisha|neutral|hips|low|اهدؤوا جميعاً. سأحمل المصباح ونرى ما هناك معاً.`),
      S('المشهد ٢: الحقيقة', 'forest', 'comic', `
        aisha|thinking|point|dolly|انظروا هناك، بين الشجيرات... عينان صغيرتان تلمعان.
        nour|surprised|none|auto|إنها قنفذة صغيرة! ومعها صغارها!
        omar|laugh|facepalm|auto|كان وحشنا المخيف قنفذاً يبحث عن عشائه!
        ziad|shy|shrug|auto|حسناً... ربما كانت قصتي مبالغاً فيها قليلاً.
        aisha|happy|nod|auto|الخوف يكبر في الظلام، لكن الضوء والشجاعة يكشفان الحقيقة.
        nour|happy|heart|close|سأرسمها غداً في دفتري. أجمل وحش رأيته في حياتي!`),
    ],
  },
];

STORIES.push(
  {
    id: 'storm', icon: '⛈', title: 'فانوس العاصفة', audience: 'العائلة كلها',
    logline: 'عاصفة تقطع الكهرباء عن الحارة، وفانوس الجدة القديم يجمع الجيران حول قصة لم تُروَ.',
    scenes: [
      S('المشهد ١: انقطاع الكهرباء', 'livingroom', 'mystery', `
        narrator|neutral|none|wide|في ليلة عاصفة من ليالي الشتاء، كان البيت دافئاً... حتى انطفأ كل شيء.
        zaid|scared|none|close|ماما! انقطعت الكهرباء! لا أرى شيئاً!||heartbeat
        mariam|neutral|talk|auto|لا تخف يا زيد، إنها العاصفة فقط. ابقَ مكانك.
        jana|surprised|point|auto|انظروا! الجدّة تحمل شيئاً يلمع!|
        um_salem|happy|show|medium|هذا فانوس جدّكم. أضاء لنا ليالي كثيرة قبل أن تأتي الكهرباء.|lantern
        zaid|thinking|approach|auto|هل له قصة يا جدّتي؟
        um_salem|proud|nod|close|كل ضوء له قصة يا حبيبي. اجلسوا، سأحكيها لكم.|lantern`, { weather: 'storm', lighting: 'night' }),
      S('المشهد ٢: الحكاية', 'majlis', 'warm', `
        narrator|neutral|none|wide|وجلس الجميع حول الفانوس، والمطر يطرق النوافذ.
        um_salem|neutral|talk|auto|في شتاء بعيد، ضاع جدّكم في الصحراء، ولم يكن معه إلا هذا الفانوس.|lantern
        jana|scared|none|close|وكيف وجد طريقه؟
        um_salem|happy|give|auto|أشعلتُه على سطح البيت كل ليلة، حتى رآه من بعيد وعاد إلينا.|lantern
        zaid|shy|show|close|فانوس صغير أعاد جدّي إلى البيت؟|lantern
        mariam|happy|nod|two|أحياناً يكفي ضوء صغير لنهتدي، إذا لم نتوقف عن إشعاله.
        zaid|laugh|cheer|low|عادت الكهرباء! لكني سأحتفظ بالفانوس قريباً مني دائماً!`, { seated: true, weather: 'none', lighting: 'night' }),
    ],
  },
  {
    id: 'eid', icon: '🎉', title: 'مفاجأة العيد', audience: 'أطفال وعائلة',
    logline: 'سامي وليلى يخططان لمفاجأة لجدّهما في العيد، لكن الهدية تضيع قبل الحفلة بدقائق!',
    scenes: [
      S('المشهد ١: الخطة السرّية', 'garden', 'comic', `
        narrator|neutral|none|wide|صباح العيد، والحديقة مزيّنة بالألوان...
        sami|happy|show|medium|اشتريت هدية جدّي! ساعة ذهبية مثل التي يحبها.|gift
        layla|surprised|none|close|رائع! لكن أين سنخبّئها حتى المساء؟
        sami|thinking|think|auto|سأتركها هنا تحت المقعد. لن يراها أحد.|none
        layla|neutral|step_back|auto|أتمنى ذلك... جدّي يرى كل شيء!`, { weather: 'leaves', lighting: 'morning' }),
      S('المشهد ٢: أين الهدية؟', 'garden', 'mystery', `
        sami|scared|none|close|الهدية اختفت! بحثت تحت المقعد ثلاث مرات!||dun
        layla|angry|hips|auto|قلت لك إنه مكان سيئ للإخفاء!
        abu_salem|laugh|walk_in|wide|هل تبحثان عن هذه يا أحفادي؟|gift|tada
        sami|surprised|facepalm|close|جدّي! وجدتَها؟!
        abu_salem|happy|give|medium|وجدتُها، ولم أفتحها. المفاجأة الحقيقية أنكما فكّرتما فيّ.|gift
        layla|shy|heart|close|كل عام وأنت بخير يا أحلى جدّ!
        abu_salem|proud|cheer|low|وكل عام وأنتما فرحة هذا البيت! عيدكم مبارك!||applause`, { weather: 'confetti', lighting: 'golden' }),
    ],
  },
);

export function storyProject(id, characters) {
  const st = STORIES.find((s) => s.id === id);
  const p = toProject({ title: st.title, logline: st.logline, scenes: st.scenes.map(cast) }, characters);
  return { ...p, version: 1 };
}
