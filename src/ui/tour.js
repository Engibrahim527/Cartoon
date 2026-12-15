// جولة تعريفية للمستخدم الجديد: تسليط الضوء على أجزاء الواجهة خطوة بخطوة
const STEPS = [
  { sel: null, title: 'أهلاً بك في استوديو حكايا ✨', text: 'هنا تصنع أفلام كرتون ثلاثية الأبعاد بالعربية: تختار الشخصيات، تكتب الحوار، والمخرج الآلي يحرّكها ويختار اللقطات والموسيقى. جولة سريعة في دقيقة؟' },
  { sel: '#frame', title: '🎬 المسرح', text: 'هنا يُعرض الفيلم. شغّله بزر ▶ أو بمفتاح المسافة، وجرّب «الكاميرا الحرة» لتصوير زاويتك الخاصة.' },
  { sel: '#timeline', title: '⏱ الخط الزمني', text: 'كل مستطيل سطر حوار بلون شخصيته. انقر للانتقال، وانقر مرتين لتحرير السطر.' },
  { sel: '#lines', pane: 'script', title: '✍ الحوار', text: 'لكل سطر: المتحدث، الانفعال، الحركة، الرمز الكرتوني، الشيء المحمول، واللقطة. اترك الخيارات «تلقائي» ليقرر المخرج عنك.' },
  { sel: '#btnScreenplay', pane: 'script', title: '📝 الكتابة كنص', text: 'أسرع طريقة: اكتب «سامي: مرحباً!» سطراً تحت سطر، وتتحوّل الكتابة إلى مشهد كامل.' },
  { sel: '#tab-scenes', pane: 'scenes', tab: 'scenes', title: '🎞 المشاهد', text: 'أضف مشاهد، واختر الديكور والإضاءة والطقس (مطر، ثلج، عاصفة…) والموسيقى لكل مشهد.' },
  { sel: '[data-tab="library"]', pane: 'library', title: '🧑‍🤝‍🧑 الشخصيات', text: 'أكثر من ٣٠ شخصية جاهزة، ويمكنك تصميم شخصيتك أو استيراد نموذج VRM/GLB.' },
  { sel: '#btnAI', title: '✨ قصة بالذكاء الاصطناعي', text: 'اكتب فكرة بسطر واحد، ويكتب Claude فيلماً كاملاً بمشاهده وحواره وحركاته.' },
  { sel: '#btnProject', title: '📁 المشروع', text: 'مكتبة قصص جاهزة، لوحة القصة للطباعة، وحفظ مشروعك وفتحه.' },
  { sel: '#btnExport', title: '⬇ التصدير', text: 'صدّر فيلمك MP4 بجودة عالية، أفقياً أو عمودياً لتيك توك ويوتيوب شورتس، مع شارة البداية والنهاية وملف ترجمة.' },
];

export function startTour({ showPane } = {}) {
  let i = 0;
  const shade = document.createElement('div'); shade.className = 'tour-shade';
  const hole = document.createElement('div'); hole.className = 'tour-hole';
  const card = document.createElement('div'); card.className = 'tour-card';
  document.body.append(shade, hole, card);
  const end = () => { shade.remove(); hole.remove(); card.remove(); window.removeEventListener('resize', draw); localStorage.setItem('hakaya.toured', '1'); };
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  function draw() {
    const s = STEPS[i];
    if (s.pane && showPane) showPane(s.pane, s.tab);
    const el = s.sel ? document.querySelector(s.sel) : null;
    const ok = visible(el);
    if (ok) {
      el.scrollIntoView?.({ block: 'nearest' });
      const r = el.getBoundingClientRect(), pad = 6;
      Object.assign(hole.style, { display: 'block', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      shade.style.background = 'transparent';
    } else { hole.style.display = 'none'; shade.style.background = 'rgba(0,0,0,.6)'; }
    card.innerHTML = '';
    const h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    card.append(h('div', 'tour-step', `الخطوة ${i + 1} من ${STEPS.length}`), h('h3', '', s.title), h('p', '', s.text));
    const row = h('div', 'tour-actions');
    const next = h('button', 'btn primary small', i === STEPS.length - 1 ? 'ابدأ الإبداع 🎉' : 'التالي ←');
    next.onclick = () => { if (i === STEPS.length - 1) return end(); i++; draw(); };
    const prev = h('button', 'btn small', '→ السابق'); prev.disabled = i === 0; prev.onclick = () => { i--; draw(); };
    const skip = h('button', 'btn ghost small', 'تخطي'); skip.onclick = end;
    row.append(next, prev, skip); card.append(row);
    // موضع البطاقة: تحت العنصر أو فوقه، وفي الوسط إن لم يوجد
    const cw = Math.min(340, innerWidth - 24);
    card.style.width = cw + 'px';
    const ch = card.offsetHeight;
    if (ok) {
      const r = el.getBoundingClientRect();
      let top = r.bottom + 14; if (top + ch > innerHeight - 10) top = r.top - ch - 14;
      if (top < 10) top = Math.max(10, Math.min(innerHeight - ch - 10, r.top + 20));
      let left = r.left + r.width / 2 - cw / 2; left = Math.max(12, Math.min(innerWidth - cw - 12, left));
      Object.assign(card.style, { top: top + 'px', left: left + 'px' });
    } else Object.assign(card.style, { top: (innerHeight - ch) / 2 + 'px', left: (innerWidth - cw) / 2 + 'px' });
  }
  window.addEventListener('resize', draw);
  draw();
}

export function shouldTour() { return !localStorage.getItem('hakaya.toured'); }
