// main.js — Piffle Web boot
import { loadImages } from './engine/assets.js';
import { PiffleGame, STATE } from './game/game.js';
import { loadLevelDB } from './game/levels.js';
import { UI } from './game/ui.js';

const canvas = document.getElementById('canvas');
let game = null, ui = null, db = null;
let gameActive = false;
let last = 0;
let _imgs = new Map();

// Audio pool
const _sfx = {};
function loadAudio(name, paths) {
  const srcs = Array.isArray(paths) ? paths : [paths];
  _sfx[name] = srcs.map(p => { const a = new Audio(p); a.preload = 'auto'; return a; });
}
function playSfx(name) {
  const pool = _sfx[name];
  if (!pool || !pool.length) return;
  const a = pool[Math.floor(Math.random() * pool.length)].cloneNode();
  a.volume = 0.6;
  a.play().catch(() => {});
}

function resize() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}

(async () => {
  resize();
  window.addEventListener('resize', () => { resize(); if (game) game._resize?.(); });

  const ctx2 = canvas.getContext('2d');
  ctx2.fillStyle = '#1a1a2e';
  ctx2.fillRect(0, 0, canvas.width, canvas.height);
  ctx2.fillStyle = '#7ee8fa';
  ctx2.font = 'bold 24px sans-serif';
  ctx2.textAlign = 'center';
  ctx2.fillText('Loading Piffle…', canvas.width / 2, canvas.height / 2);

  // Load IPA textures — real assets from Unity bundles
  _imgs = await loadImages([
    { name: 'ball',     path: 'gamedata/textures/Element_ball_Normal.png' }, // real cat ball with colors
    { name: 'block',    path: 'gamedata/textures/RoundedSquare.png' },
    { name: 'bomb',     path: 'gamedata/textures/ThickCross.png' },
    { name: 'star',     path: 'gamedata/textures/Star.png' },
    { name: 'gradient', path: 'gamedata/textures/risingPaintGradient.png' }, // 32x1 orange-yellow gradient
    { name: 'logo',     path: 'gamedata/textures/Piffle.png' },
    { name: 'circle',   path: 'gamedata/textures/Circle.png' },
    { name: 'bowling',  path: 'gamedata/textures/BowlingBall.png' },         // white cat silhouette
  ]);

  // Load IPA audio — real sounds from Unity bundles
  loadAudio('chirp', [
    'gamedata/audio/S_CHR_Piffle_ball_chirp_01.wav',
    'gamedata/audio/S_CHR_Piffle_ball_chirp_02.wav',
    'gamedata/audio/S_CHR_Piffle_ball_chirp_03.wav',
    'gamedata/audio/S_CHR_Piffle_ball_chirp_05.wav',
    'gamedata/audio/S_CHR_Piffle_ball_chirp_06.wav',
  ]);
  loadAudio('hit', [
    'gamedata/audio/OBJ_impact_soft_01.wav',
    'gamedata/audio/OBJ_impact_soft_02.wav',
    'gamedata/audio/OBJ_impact_soft_03.wav',
  ]);
  loadAudio('bonus', [
    'gamedata/audio/S_UI_new_bonus_01.wav',
    'gamedata/audio/S_UI_new_bonus_02.wav',
  ]);
  loadAudio('drop', ['gamedata/audio/S_UI_drop_whooosh_01.wav']);
  loadAudio('reward', ['gamedata/audio/MUS_reward_small_01.wav']);

  // Start music (loop)
  const music = new Audio('gamedata/audio/MU_Piffle_city_01_sloop_01.wav');
  music.loop = true;
  music.volume = 0.25;
  music.play().catch(() => {});

  // Load level manifest
  let levelPaths = [];
  try {
    const r = await fetch('levels-manifest.json');
    if (r.ok) levelPaths = await r.json();
  } catch (e) {
    console.warn('[main] manifest fetch failed:', e);
  }

  db = await loadLevelDB(levelPaths);
  console.log(`[main] Loaded ${db.length} levels`);

  ui   = new UI(canvas);
  game = new PiffleGame(canvas);

  canvas.addEventListener('pointermove', e => {
    e.preventDefault();
    if (gameActive) game.onPointerMove(e.clientX, e.clientY);
  }, { passive: false });

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (gameActive) {
      if (game.state === STATE.WIN)  { gameActive = false; ui.unlockLevel(game.levelNum + 2); ui.showLevelSelect(); return; }
      if (game.state === STATE.OVER) { gameActive = false; ui.showMenu(); return; }
      game.onTap(e.clientX, e.clientY);
      playSfx('drop');
    } else {
      ui.onTap(e.clientX, e.clientY);
    }
  }, { passive: false });

  canvas.addEventListener('wheel', e => {
    if (!gameActive) ui.onScroll(e.deltaY);
  });

  // Hook game sound events
  window.__piffleOnHit    = () => playSfx('hit');
  window.__piffleOnChirp  = () => playSfx('chirp');
  window.__piffleOnBonus  = () => playSfx('bonus');
  window.__piffleOnWin    = () => playSfx('reward');

  requestAnimationFrame(loop);
})();

async function startLevel(n) {
  const lvl = db.buildLevel(n);
  if (!lvl) { console.warn('[main] no level', n); return; }
  game.startLevel(lvl);
  ui.showPlaying();
  gameActive = true;
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  if (gameActive) {
    game.update(dt);
    game.draw(_imgs, now);
    if (game.state === STATE.WIN) {
      window.__piffleOnWin?.();
      gameActive = false;
      ui.unlockLevel(game.levelNum + 2);
      ui.showLevelSelect();
    } else if (game.state === STATE.OVER) {
      gameActive = false;
      ui.showMenu();
    }
  } else {
    ui.draw(_imgs, now, db ? db.length : 0, { playLevel: n => startLevel(n) });
  }
}
