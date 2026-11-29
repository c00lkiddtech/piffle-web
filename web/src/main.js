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

  _imgs = await loadImages([
    { name: 'ball',    path: 'gamedata/textures/Circle.png' },
    { name: 'block',   path: 'gamedata/textures/RoundedSquare.png' },
    { name: 'bowling', path: 'gamedata/textures/Element_ball_Normal.png' },
    { name: 'star',    path: 'gamedata/textures/Star.png' },
    { name: 'bomb',    path: 'gamedata/textures/ThickCross.png' },
  ]);

  // Fetch manifest then load all level files
  let levelPaths = [];
  try {
    const r = await fetch('levels-manifest.json');
    if (r.ok) levelPaths = await r.json();
  } catch (e) {
    console.warn('[main] manifest fetch failed:', e);
  }

  db = await loadLevelDB(levelPaths);
  console.log(`Loaded ${db.length} levels`);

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
    } else {
      ui.onTap(e.clientX, e.clientY);
    }
  }, { passive: false });

  canvas.addEventListener('wheel', e => {
    if (!gameActive) ui.onScroll(e.deltaY);
  });

  window.__piffleReady?.();
  requestAnimationFrame(loop);
})();

async function startLevel(n) {
  const lvl = db.buildLevel(n);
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
    game.draw(_imgs, now);
    if (game.state === STATE.WIN) {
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
