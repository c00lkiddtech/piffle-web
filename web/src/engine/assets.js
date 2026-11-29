// assets.js — image + audio loader
// loadImages(list) — list: Array<{name, path}>
// loadAudio(ctx, list) — same format
// returns Map<name, value>

export async function loadImages(list) {
  const imgs = new Map();
  await Promise.all(list.map(({ name, path }) =>
    new Promise(resolve => {
      const img = new Image();
      img.onload = () => { imgs.set(name, img); resolve(); };
      img.onerror = () => { console.warn('missing img:', path); resolve(); };
      img.src = path;
    })
  ));
  return imgs;
}

export async function loadAudio(ctx, list) {
  const bufs = new Map();
  await Promise.all(list.map(({ name, path }) =>
    fetch(path)
      .then(r => r.ok ? r.arrayBuffer() : null)
      .then(ab => ab ? ctx.decodeAudioData(ab) : null)
      .then(buf => { if (buf) bufs.set(name, buf); })
      .catch(() => console.warn('missing audio:', path))
  ));
  return bufs;
}

export function playSound(ctx, bufs, name, volume = 1) {
  const buf = bufs.get(name);
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(gain).connect(ctx.destination);
  src.start();
}
