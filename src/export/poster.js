// صورة الغلاف: صورة يوتيوب المصغّرة أو ملصق الفيلم، من لقطة المسرح الحالية مع العنوان
export const POSTER_SIZES = [
  { id: 'youtube', label: '▶ صورة يوتيوب المصغّرة (⁦1280×720⁩)', w: 1280, h: 720 },
  { id: 'square', label: '◻ منشور مربع (⁦1080×1080⁩)', w: 1080, h: 1080 },
  { id: 'story', label: '▯ ملصق عمودي / ستوري (⁦1080×1920⁩)', w: 1080, h: 1920 },
];
export const POSTER_STYLES = [
  { id: 'bold', label: '💥 عريض لافت (يوتيوب)' },
  { id: 'cinema', label: '🎬 سينمائي أنيق' },
  { id: 'kids', label: '🎈 مرح للأطفال' },
];

function wrap(ctx, text, max) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
// أكبر خط يجعل النص في سطرين على الأكثر
function fit(ctx, text, font, max, start, minSize = 20, maxLines = 2) {
  let s = start;
  for (; s > minSize; s -= 4) { ctx.font = font(s); if (wrap(ctx, text, max).length <= maxLines) break; }
  ctx.font = font(s);
  return { size: s, lines: wrap(ctx, text, max) };
}

export function composePoster(ctx, W, H, shot, { title = '', logline = '', studio = 'استوديو حكايا', style = 'bold' } = {}) {
  ctx.save();
  // الصورة: تغطية كاملة مع قصّ الحواف
  const r = Math.max(W / shot.width, H / shot.height), sw = W / r, sh = H / r;
  ctx.drawImage(shot, (shot.width - sw) / 2, (shot.height - sh) / 2, sw, sh, 0, 0, W, H);
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const tall = H / W > 1.2, unit = Math.min(W, H);

  if (style === 'cinema') {
    const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, unit * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    const { size, lines } = fit(ctx, title, (s) => `700 ${s}px Amiri, serif`, W * 0.86, unit * (tall ? 0.16 : 0.13));
    const base = H * (tall ? 0.8 : 0.78) - (lines.length - 1) * size * 1.1;
    const gold = ctx.createLinearGradient(0, base - size, 0, base + size * lines.length);
    gold.addColorStop(0, '#fff3cf'); gold.addColorStop(0.5, '#f3c56c'); gold.addColorStop(1, '#b8862f');
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = size * 0.25;
    lines.forEach((l, i) => { ctx.fillStyle = gold; ctx.fillText(l, W / 2, base + i * size * 1.1); });
    ctx.shadowBlur = 0;
    let y = base + (lines.length - 1) * size * 1.1 + size * 0.45;
    // زخرفة
    ctx.strokeStyle = 'rgba(243,197,108,.8)'; ctx.lineWidth = Math.max(1.5, unit / 500);
    ctx.beginPath(); ctx.moveTo(W / 2 - unit * 0.22, y); ctx.lineTo(W / 2 - unit * 0.02, y); ctx.moveTo(W / 2 + unit * 0.02, y); ctx.lineTo(W / 2 + unit * 0.22, y); ctx.stroke();
    ctx.fillStyle = '#f3c56c'; ctx.beginPath(); ctx.moveTo(W / 2, y - unit * 0.012); ctx.lineTo(W / 2 + unit * 0.012, y); ctx.lineTo(W / 2, y + unit * 0.012); ctx.lineTo(W / 2 - unit * 0.012, y); ctx.fill();
    if (logline) {
      const fs = Math.round(unit * 0.032); ctx.font = `400 ${fs}px Cairo, sans-serif`; ctx.fillStyle = 'rgba(255,255,255,.88)';
      wrap(ctx, logline, W * 0.78).slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, y + fs * 1.9 + i * fs * 1.5));
    }
    const fs2 = Math.round(unit * 0.024); ctx.font = `700 ${fs2}px Cairo, sans-serif`; ctx.fillStyle = 'rgba(243,197,108,.85)';
    ctx.fillText(`${studio} يقدّم`, W / 2, H * (tall ? 0.06 : 0.08));
  } else if (style === 'kids') {
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.45);
    g.addColorStop(0, 'rgba(20,10,60,.55)'); g.addColorStop(1, 'rgba(20,10,60,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const { size, lines } = fit(ctx, title, (s) => `800 ${s}px Cairo, sans-serif`, W * 0.88, unit * (tall ? 0.15 : 0.14));
    const top = H * (tall ? 0.12 : 0.06) + size;
    const colors = ['#ff5fa2', '#ffb703', '#4cc9f0', '#80ed99'];
    lines.forEach((l, i) => {
      const y = top + i * size * 1.15;
      ctx.save(); ctx.translate(W / 2, y); ctx.rotate((i % 2 ? 1 : -1) * 0.025);
      ctx.lineJoin = 'round';
      ctx.lineWidth = size * 0.34; ctx.strokeStyle = '#2b1a5e'; ctx.strokeText(l, 0, size * 0.06);
      ctx.lineWidth = size * 0.2; ctx.strokeStyle = colors[i % colors.length]; ctx.strokeText(l, 0, 0);
      ctx.fillStyle = '#fff'; ctx.fillText(l, 0, 0);
      ctx.restore();
    });
    // نجوم صغيرة
    ctx.fillStyle = '#ffe066';
    for (let k = 0; k < 7; k++) { const x = W * (0.08 + 0.84 * ((k * 0.37) % 1)), y = top + (k % 3 - 1) * size * 0.9; star(ctx, x, y - size * 0.4, unit * (0.012 + (k % 3) * 0.006)); }
    const fs2 = Math.round(unit * 0.028); ctx.font = `700 ${fs2}px Cairo, sans-serif`;
    ctx.lineWidth = fs2 * 0.25; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(studio, W / 2, H - fs2 * 1.4); ctx.fillStyle = '#fff'; ctx.fillText(studio, W / 2, H - fs2 * 1.4);
  } else {
    // bold: نمط صور يوتيوب المصغّرة؛ تباين عالٍ ونص مائل ضخم
    const g = ctx.createLinearGradient(0, H * 0.4, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const { size, lines } = fit(ctx, title, (s) => `800 ${s}px Cairo, sans-serif`, W * 0.9, unit * (tall ? 0.17 : 0.17));
    const base = H * 0.93 - (lines.length - 1) * size * 1.05 - size * 0.15;
    lines.forEach((l, i) => {
      const y = base + i * size * 1.05;
      ctx.save(); ctx.translate(W / 2, y); ctx.rotate(-0.035);
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = size * 0.2; ctx.shadowOffsetY = size * 0.06;
      ctx.lineWidth = size * 0.22; ctx.strokeStyle = '#000'; ctx.strokeText(l, 0, 0);
      ctx.shadowColor = 'transparent';
      const fill = ctx.createLinearGradient(0, -size * 0.8, 0, size * 0.1);
      fill.addColorStop(0, '#fff7a8'); fill.addColorStop(1, '#ffc300');
      ctx.fillStyle = i === 0 ? fill : '#fff'; ctx.fillText(l, 0, 0);
      ctx.restore();
    });
    // شريط الاستوديو
    const fs2 = Math.round(unit * 0.03); ctx.font = `800 ${fs2}px Cairo, sans-serif`;
    const tw = ctx.measureText(studio).width + fs2 * 1.4, x = W - tw - fs2, y = fs2 * 0.9;
    ctx.fillStyle = '#e63946'; roundRect(ctx, x, y, tw, fs2 * 1.8, fs2 * 0.4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(studio, x + tw / 2, y + fs2 * 1.25);
  }
  ctx.restore();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
