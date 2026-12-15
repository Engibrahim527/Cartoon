// شارتا البداية والنهاية للفيلم المصدَّر: عنوان متحرك، ثم «النهاية» وأسماء الشخصيات بصورها.
import { portraitAsync } from '../ui/portraits.js';

export const INTRO_DUR = 5, CREDITS_BASE = 4;
export const creditsDur = (n) => CREDITS_BASE + Math.max(3, Math.ceil(n / 4) * 2.2);

const h01 = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));

export async function prepareCards(project, charById) {
  const ids = [...new Set(project.scenes.flatMap((s) => s.lines.map((l) => l.char)))];
  const cast = [];
  for (const id of ids) {
    const c = charById(id); if (!c) continue;
    const img = new Image();
    try { img.src = await portraitAsync(c); await img.decode(); } catch { /* بلا صورة */ }
    cast.push({ name: c.name, img: img.complete && img.naturalWidth ? img : null });
  }
  return { title: project.title || 'حكاية', studio: project.studio || 'استوديو حكايا', cast };
}

function background(ctx, W, H, t, hue = 0) {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  g.addColorStop(0, hue ? '#2a1640' : '#1d2a4a'); g.addColorStop(0.55, '#0d1222'); g.addColorStop(1, '#05070d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // نجوم وغبار ذهبي يطفو
  for (let i = 0; i < 140; i++) {
    const x = h01(i, 1) * W, y = ((h01(i, 2) * H - t * (8 + h01(i, 3) * 25) * (H / 720)) % H + H) % H;
    const a = 0.25 + 0.75 * Math.abs(Math.sin(t * (0.6 + h01(i, 4)) + i));
    const r = (0.6 + h01(i, 5) * 1.8) * (H / 720);
    ctx.fillStyle = i % 4 ? `rgba(255,255,255,${a * 0.5})` : `rgba(243,197,108,${a})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
}

function ornament(ctx, W, y, w, k, s) {
  ctx.save(); ctx.strokeStyle = '#f3c56c'; ctx.fillStyle = '#f3c56c'; ctx.lineWidth = 2 * s; ctx.globalAlpha *= k;
  const half = (w / 2) * ease(k);
  ctx.beginPath(); ctx.moveTo(W / 2 - half, y); ctx.lineTo(W / 2 - 14 * s, y); ctx.moveTo(W / 2 + 14 * s, y); ctx.lineTo(W / 2 + half, y); ctx.stroke();
  ctx.translate(W / 2, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-6 * s, -6 * s, 12 * s, 12 * s); ctx.restore();
}

export function drawIntro(ctx, W, H, t, info) {
  const s = Math.min(W, H) / 720;
  background(ctx, W, H, t);
  const k1 = ease((t - 0.3) / 1.2), k2 = ease((t - 1.2) / 1), out = Math.min(1, (INTRO_DUR - t) / 0.8);
  ctx.save(); ctx.globalAlpha = Math.max(0, out);
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = Math.max(0, out) * k2;
  ctx.font = `600 ${Math.round(26 * s)}px Cairo, sans-serif`; ctx.fillStyle = 'rgba(243,197,108,.9)';
  ctx.fillText(`${info.studio} يقدّم`, W / 2, H * 0.3);
  ctx.globalAlpha = Math.max(0, out) * k1;
  const fs = Math.round(Math.min(96 * s, W * 0.11));
  ctx.font = `700 ${fs}px Amiri, serif`;
  ctx.shadowColor = 'rgba(243,197,108,.55)'; ctx.shadowBlur = 40 * s;
  const sc = 0.9 + 0.1 * k1 + t * 0.008;
  ctx.translate(W / 2, H * 0.5); ctx.scale(sc, sc);
  const grd = ctx.createLinearGradient(0, -fs / 2, 0, fs / 2); grd.addColorStop(0, '#fff6dc'); grd.addColorStop(1, '#f3c56c');
  ctx.fillStyle = grd; ctx.fillText(info.title, 0, 0);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = Math.max(0, out);
  ornament(ctx, W, H * 0.5 + fs * 0.85, Math.min(W * 0.5, 520 * s), ease((t - 1.6) / 1.2), s);
  ctx.restore();
}

export function drawCredits(ctx, W, H, t, info) {
  const s = Math.min(W, H) / 720, dur = creditsDur(info.cast.length);
  background(ctx, W, H, t + 30, 1);
  ctx.save(); ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fadeAll = Math.min(1, t / 0.6, (dur - t) / 1);
  ctx.globalAlpha = Math.max(0, fadeAll);
  // «النهاية» ثم تنزاح للأعلى وتظهر الشخصيات
  const move = ease((t - 2.2) / 1.2);
  const fs = Math.round(Math.min(110 * s, W * 0.13));
  ctx.font = `700 ${fs}px Amiri, serif`; ctx.fillStyle = '#f3c56c'; ctx.shadowColor = 'rgba(243,197,108,.5)'; ctx.shadowBlur = 36 * s;
  const yEnd = H * (0.5 - 0.36 * move);
  ctx.save(); ctx.translate(W / 2, yEnd); const z = 1 - 0.45 * move; ctx.scale(z, z); ctx.fillText('النهاية', 0, 0); ctx.restore();
  ctx.shadowBlur = 0;
  if (move > 0) {
    ctx.font = `600 ${Math.round(24 * s)}px Cairo, sans-serif`; ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.globalAlpha = Math.max(0, fadeAll) * move;
    ctx.fillText('شخصيات الحكاية', W / 2, H * 0.24);
    const cols = Math.min(4, Math.max(1, info.cast.length)), size = Math.min(150 * s, (W * 0.8) / cols - 20 * s);
    const rowH = size + 60 * s, rows = Math.ceil(info.cast.length / cols);
    const visibleH = H * 0.62, contentH = rows * rowH;
    const scroll = contentH > visibleH ? (contentH - visibleH) * Math.min(1, Math.max(0, (t - 3.6) / (dur - 5))) : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, H * 0.29, W, visibleH + 10 * s); ctx.clip();
    info.cast.forEach((c, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, info.cast.length - r * cols), col = i % cols;
      const x = W / 2 + ((inRow - 1) / 2 - col) * (size + 24 * s);
      const y = H * 0.3 + r * rowH + size / 2 - scroll;
      const k = ease((t - 2.8 - i * 0.18) / 0.6);
      ctx.globalAlpha = Math.max(0, fadeAll) * k;
      ctx.save(); ctx.translate(x, y + (1 - k) * 30 * s);
      ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, 6.283); ctx.fillStyle = '#1b2236'; ctx.fill();
      if (c.img) { ctx.save(); ctx.clip(); ctx.drawImage(c.img, -size / 2, -size / 2, size, size); ctx.restore(); }
      ctx.lineWidth = 3 * s; ctx.strokeStyle = '#f3c56c'; ctx.stroke();
      ctx.font = `700 ${Math.round(22 * s)}px Cairo, sans-serif`; ctx.fillStyle = '#fff';
      ctx.fillText(c.name, 0, size / 2 + 24 * s);
      ctx.restore();
    });
    ctx.restore();
    ctx.globalAlpha = Math.max(0, fadeAll) * ease((t - 3.5) / 1);
    ctx.font = `500 ${Math.round(18 * s)}px Cairo, sans-serif`; ctx.fillStyle = 'rgba(243,197,108,.8)';
    ctx.fillText(`إنتاج ${info.studio} · صُنع باستوديو حكايا`, W / 2, H * 0.95);
  }
  ctx.restore();
}
