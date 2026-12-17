// محاكاة جانب Kotlin من الجسر لاختبار التطبيق في متصفح
(() => {
  const log = window.__nativeLog = { tts: 0, saved: [], shared: [], immersive: [] };
  const wav = (sec) => { const sr = 16000, n = Math.floor(sr * sec), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / 8) * 8000 * Math.abs(Math.sin(i / 2000)), true);
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  const saves = {};
  window.HakayaNative = {
    ttsReady: () => true, ttsStatus: () => 'ready', ttsVoiceCount: () => 4,
    tts: (id, text, pitch, rate, voice) => { log.tts++; setTimeout(() => window.__hakayaNative.resolve(id, wav(0.6 + text.length / 14 / rate)), 5); },
    saveBegin: (name, mime) => { const h = 's' + Object.keys(saves).length; saves[h] = { name, mime, len: 0 }; return h; },
    saveChunk: (h, b64) => { saves[h].len += atob(b64).length; },
    saveEnd: (h) => { log.saved.push(saves[h]); return saves[h].name; },
    shareText: (t) => log.shared.push(t), openUrl: () => {}, keepAwake: () => {}, setImmersive: (on) => log.immersive.push(on),
    ttsSettings: () => {}, appVersion: () => '1.0',
  };
})();
