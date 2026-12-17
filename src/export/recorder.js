import { isApp, nativeSave } from '../native.js';
// تسجيل الفيلم: نركّب الصورة (مع الترجمة وعنوان المشهد) على لوحة ثنائية الأبعاد ونسجّلها مع الصوت.
import { recordStream } from '../audio/voice.js';

export class Recorder {
  constructor(sourceCanvas, w, h) {
    this.src = sourceCanvas;
    this.out = document.createElement('canvas');
    this.out.width = w; this.out.height = h;
    this.ctx = this.out.getContext('2d');
    this.subtitle = null; this.title = null; this.titleAlpha = 0; this.fade = 0; this.fadeKind = 'fade';
  }
  start() {
    const video = this.out.captureStream(30);
    const audio = recordStream().getAudioTracks();
    const stream = new MediaStream([...video.getVideoTracks(), ...audio]);
    const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    this.mime = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || 'video/webm';
    this.rec = new MediaRecorder(stream, { mimeType: this.mime, videoBitsPerSecond: this.out.height >= 1080 ? 16e6 : 8e6 });
    this.chunks = [];
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.start(500);
  }
  frame() {
    const { ctx, out } = this;
    const W = out.width, H = out.height;
    ctx.drawImage(this.src, 0, 0, W, H);
    if (this.title && this.titleAlpha > 0.01) {
      ctx.save(); ctx.globalAlpha = this.titleAlpha; ctx.direction = 'rtl'; ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(Math.min(H * 0.055, W * 0.075))}px Amiri, serif`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 20;
      ctx.fillText(this.title, W / 2, H * 0.18); ctx.restore();
    }
    if (this.subtitle) {
      ctx.save(); ctx.direction = 'rtl'; ctx.textAlign = 'center';
      const fs = Math.round(Math.min(H * 0.036, W * 0.05));
      const base = W / H < 1 ? 0.74 : 0.9; // في العمودي نرفع الترجمة فوق أزرار تيك توك ويوتيوب شورتس
      ctx.font = `700 ${fs}px Cairo, sans-serif`;
      const lines = wrap(ctx, this.subtitle, W * (W / H < 1 ? 0.86 : 0.8));
      // الترجمة المتدرّجة: الجزء المنطوق بالذهبي، يتقدّم من اليمين إلى اليسار
      const total = lines.reduce((a, l) => a + l.length + 1, 0);
      let said = this.subProgress == null ? total : this.subProgress * total;
      lines.forEach((l, i) => {
        const y = H * base - (lines.length - 1 - i) * fs * 1.35;
        ctx.lineWidth = fs * 0.18; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineJoin = 'round';
        ctx.strokeText(l, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, y);
        const n = Math.max(0, Math.min(l.length, Math.round(said)));
        said -= l.length + 1;
        if (this.subProgress != null && n > 0) {
          const lw = ctx.measureText(l).width, right = W / 2 + lw / 2;
          const sw = n >= l.length ? lw : ctx.measureText(l.slice(0, wordEnd(l, n))).width;
          ctx.save(); ctx.beginPath(); ctx.rect(right - sw - 2, y - fs * 1.2, sw + 4, fs * 1.6); ctx.clip();
          ctx.fillStyle = '#ffd76a'; ctx.fillText(l, W / 2, y); ctx.restore();
        }
      });
      ctx.restore();
    }
    drawTransition(ctx, W, H, this.fadeKind, this.fade);
  }
  stop() {
    return new Promise((res) => {
      this.rec.onstop = () => res(new Blob(this.chunks, { type: this.mime.split(';')[0] }));
      this.rec.stop();
    });
  }
}

// نهاية الكلمة التي يقع فيها الحرف n (نلوّن كلمات كاملة لا أنصاف كلمات)
function wordEnd(l, n) { const k = l.indexOf(' ', n); return k < 0 ? l.length : k; }

function wrap(ctx, text, max) {
  const words = text.split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines.slice(-3);
}

export function download(blob, name) {
  if (isApp) return nativeSave(blob, name);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// رسم الانتقال: a من 0 (صورة كاملة) إلى 1 (مغطاة بالكامل)
export function drawTransition(ctx, W, H, kind = 'fade', a = 0) {
  if (!(a > 0.001) || kind === 'cut') return;
  a = Math.min(1, a);
  ctx.save();
  if (kind === 'iris') {
    const R = Math.hypot(W, H) / 2, r = R * (1 - a) ** 1.3;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, W, H);
    ctx.arc(W / 2, H * 0.45, Math.max(0, r), 0, Math.PI * 2, true); ctx.fill('evenodd');
    if (r > 2) { ctx.strokeStyle = 'rgba(243,197,108,.55)'; ctx.lineWidth = Math.max(2, W / 320); ctx.beginPath(); ctx.arc(W / 2, H * 0.45, r, 0, Math.PI * 2); ctx.stroke(); }
  } else if (kind === 'wipe') {
    const x = W * (1 - a) - W * 0.12;
    const g = ctx.createLinearGradient(x, 0, x + W * 0.12, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
    ctx.fillStyle = g; ctx.fillRect(x, 0, W * 0.12 + 1, H);
    ctx.fillStyle = '#000'; ctx.fillRect(x + W * 0.12, 0, W, H);
  } else {
    ctx.fillStyle = kind === 'white' ? `rgba(255,250,240,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}
