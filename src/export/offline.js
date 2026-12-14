// تصدير احترافي إطاراً بإطار (WebCodecs): صورة سلسة بمعدل ثابت وصوت متزامن تماماً، مهما كانت سرعة الجهاز.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export const offlineSupported = () => typeof window.VideoEncoder === 'function' && typeof window.AudioEncoder === 'function';

async function pickVideo(W, H, fps) {
  const bitrate = H >= 1080 ? 14e6 : 7e6;
  const cands = [
    { mux: 'avc', codec: H >= 1080 ? 'avc1.640028' : 'avc1.64001f' },
    { mux: 'avc', codec: 'avc1.42003e' },
    { mux: 'vp9', codec: 'vp09.00.40.08' },
    { mux: 'av1', codec: 'av01.0.08M.08' },
  ];
  for (const c of cands) {
    const config = { codec: c.codec, width: W, height: H, bitrate, framerate: fps, latencyMode: 'quality' };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return { ...c, config }; } catch {}
  }
  throw new Error('متصفحك لا يدعم ترميز الفيديو');
}
async function pickAudio() {
  for (const c of [{ mux: 'aac', codec: 'mp4a.40.2' }, { mux: 'opus', codec: 'opus' }]) {
    const config = { codec: c.codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };
    try { if ((await AudioEncoder.isConfigSupported(config)).supported) return { ...c, config }; } catch {}
  }
  return null;
}

// clips: [{at (ثانية في الفيلم), buffer: AudioBuffer}]
export async function mixAudio(clips, total) {
  const ctx = new OfflineAudioContext(2, Math.ceil(total * 48000) + 4800, 48000);
  for (const c of clips) {
    const s = ctx.createBufferSource(); s.buffer = c.buffer;
    const g = ctx.createGain(); g.gain.value = c.gain ?? 1;
    if (c.curve) { g.gain.setValueAtTime(c.curve[0][1] * (c.gain ?? 1), 0); for (const [t, v] of c.curve) g.gain.linearRampToValueAtTime(v * (c.gain ?? 1), c.at + t); }
    s.connect(g); g.connect(ctx.destination); s.start(Math.max(0, c.at));
  }
  return ctx.startRendering();
}

// renderFrame(i) يرسم الإطار رقم i على اللوحة ويعيدها، أو null عند النهاية
export async function encodeMovie({ W, H, fps, totalFrames, renderFrame, audio, onProgress, isCancelled }) {
  const v = await pickVideo(W, H, fps);
  const a = audio ? await pickAudio() : null;
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target, fastStart: 'in-memory', firstTimestampBehavior: 'offset',
    video: { codec: v.mux, width: W, height: H, frameRate: fps },
    audio: a ? { codec: a.mux, numberOfChannels: 2, sampleRate: 48000 } : undefined,
  });
  let err = null;
  const venc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => (err = e) });
  venc.configure(v.config);

  if (a) {
    const aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => (err = e) });
    aenc.configure(a.config);
    const L = audio.getChannelData(0), R = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L;
    const N = 4800;
    for (let i = 0; i < audio.length; i += N) {
      const n = Math.min(N, audio.length - i);
      const data = new Float32Array(n * 2);
      data.set(L.subarray(i, i + n), 0); data.set(R.subarray(i, i + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / 48000) * 1e6), data });
      aenc.encode(ad); ad.close();
    }
    await aenc.flush();
  }

  for (let i = 0; i < totalFrames; i++) {
    if (err) throw err;
    if (isCancelled()) break;
    const canvas = await renderFrame(i);
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i / fps) * 1e6), duration: Math.round(1e6 / fps) });
    venc.encode(frame, { keyFrame: i % (fps * 2) === 0 });
    frame.close();
    if (venc.encodeQueueSize > 6) await new Promise((r) => venc.addEventListener('dequeue', r, { once: true }));
    if (i % 4 === 0) { onProgress(i / totalFrames); await new Promise((r) => setTimeout(r, 0)); }
  }
  await venc.flush();
  if (err) throw err;
  muxer.finalize();
  return { blob: new Blob([target.buffer], { type: 'video/mp4' }), video: v.mux, audio: a?.mux };
}
