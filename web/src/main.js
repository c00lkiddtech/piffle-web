// main.js — boot + game loop
import { loadImages, loadAudio, playSound } from './engine/assets.js';
import { PiffleGame, STATE } from './game/game.js';
import { loadLevelDB } from './game/levels.js';
import { UI } from './game/ui.js';

const canvas = document.getElementById('canvas');
let game = null, ui = null, db = null;
let audioCtx = null, audioBufs = null;
let gameActive = false;
let last = 0;

function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  canvas.width = W; canvas.height = H;
}

async function boot() {
  resize();
  window.addEventListener('resize', () => { resize(); if (game) game._resize(); });

  // load images
  const imgs = await loadImages([
    { name: 'ball',    path: 'gamedata/textures/Circle.png' },
    { name: 'block',   path: 'gamedata/textures/RoundedSquare.png' },
    { name: 'bowling', path: 'gamedata/textures/BowlingBall.png' },
    { name: 'bg',      path: 'gamedata/textures/background.png' },
  ]);

  // load levels
  db = await loadLevelDB(path => fetch(path), 500);

  // create UI
  ui = new UI(canvas);
  game = new PiffleGame(canvas);

  // input
  canvas.addEventListener('pointermove', e => {
    e.preventDefault();
    if (gameActive) game.onPointerMove(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (gameActive) {
      if (game.state === STATE.WIN) { gameActive = false; ui.showLevelSelect(); return; }
      if (game.state === STATE.OVER) { gameActive = false; ui.showMenu(); return; }
      game.onTap(e.clientX, e.clientY);
    } else {
      ui.onTap(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('wheel', e => {
    if (!gameActive) ui.onScroll(e.deltaY);
  });

  window.__piffleReady?.();
  requestAnimationFrame(loop);
}

async function startLevel(n) {
  // init audio on first gesture
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioBufs = await loadAudio(audioCtx, [
      { name: 'bounce', path: 'gamedata/audio/bounce.wav' },
      { name: 'pop',    path: 'gamedata/audio/pop.wav' },
    ]);
  }
  const lvl = db.levels[n] || db.buildLevel(n);
  if (!lvl) { console.warn('no level', n); return; }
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
    // lazy-load imgs ref from closure — game.draw expects Map
    game.draw(_imgs, now);
    // check terminal states
    if (game.state === STATE.WIN) {
      ui.unlockLevel(game.levelNum + 2);
    }
  } else {
    ui.draw(_imgs, now, db.levels.length, { playLevel: n => startLevel(n) });
  }
}

// imgs ref for loop closure
let _imgs = new Map();
(async () => {
  resize();
  const ctx2 = document.getElementById('canvas').getContext('2d');
  ctx2.fillStyle = '#1a1a2e';
  ctx2.fillRect(0, 0, canvas.width, canvas.height);
  ctx2.fillStyle = '#7ee8fa';
  ctx2.font = 'bold 24px sans-serif';
  ctx2.textAlign = 'center';
  ctx2.fillText('Loading...', canvas.width/2, canvas.height/2);

  const imgs = await loadImages([
    { name: 'ball',    path: 'gamedata/textures/Circle.png' },
    { name: 'block',   path: 'gamedata/textures/RoundedSquare.png' },
    { name: 'bowling', path: 'gamedata/textures/BowlingBall.png' },
    { name: 'bg',      path: 'gamedata/textures/background.png' },
  ]);
  _imgs = imgs;

  db = await loadLevelDB(path => fetch(path), 500);
  ui = new UI(canvas);
  game = new PiffleGame(canvas);

  canvas.addEventListener('pointermove', e => {
    e.preventDefault();
    if (gameActive) game.onPointerMove(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (gameActive) {
      if (game.state === STATE.WIN)  { gameActive = false; ui.unlockLevel(game.levelNum + 2); ui.showLevelSelect(); return; }
      if (game.state === STATE.OVER) { gameActive = false; ui.showMenu(); return; }
      game.onTap(e.clientX, e.clientY);
    } else {
      ui.onTap(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('wheel', e => { if (!gameActive) ui.onScroll(e.deltaY); });
  window.addEventListener('resize', () => { resize(); if (game) game._resize(); });

  window.__piffleReady?.();
  requestAnimationFrame(loop);
})();
