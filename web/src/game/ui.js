// ui.js — menu + level select screens
// "Port by c00lkiddtech" only on main screens (not during gameplay)
import { Renderer } from '../engine/render.js';

const UNLOCK_KEY = 'piffle_unlocked';

export class UI {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.screen = 'menu';
    this._buttons = [];
    this._scrollY = 0;
    this._unlocked = this._loadUnlocked();
    this._onPlayLevel = null;
    this._floatBalls = Array.from({ length: 8 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 60,
      vy: (Math.random() - 0.5) * 60,
      r: 10 + Math.random() * 20,
    }));
  }

  _loadUnlocked() {
    try { return parseInt(localStorage.getItem(UNLOCK_KEY)) || 1; }
    catch { return 1; }
  }

  unlockLevel(n) {
    if (n > this._unlocked) {
      this._unlocked = n;
      try { localStorage.setItem(UNLOCK_KEY, String(n)); } catch {}
    }
  }

  showMenu() { this.screen = 'menu'; this._buttons = []; }
  showLevelSelect() { this.screen = 'levelselect'; this._buttons = []; this._scrollY = 0; }
  showPlaying() { this.screen = 'playing'; this._buttons = []; }

  onScroll(dy) {
    if (this.screen === 'levelselect') {
      this._scrollY = Math.max(0, this._scrollY + dy);
    }
  }

  onTap(x, y) {
    for (const btn of this._buttons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        btn.action();
        return true;
      }
    }
    return false;
  }

  draw(imgs, now, levelCount, callbacks) {
    const { canvas } = this;
    this._onPlayLevel = callbacks.playLevel;
    if (this.screen === 'menu') this._drawMenu(imgs, now, callbacks);
    else if (this.screen === 'levelselect') this._drawLevelSelect(imgs, now, levelCount, callbacks);
  }

  _drawCredit() {
    const { canvas, renderer: R } = this;
    R.drawText('Port by c00lkiddtech', 10, canvas.height - 10, {
      font: '13px sans-serif', fill: 'rgba(255,255,255,0.55)',
      align: 'left', baseline: 'bottom'
    });
  }

  _drawMenu(imgs, now, callbacks) {
    const { canvas, renderer: R } = this;
    const W = canvas.width, H = canvas.height;
    this._buttons = [];

    // animated gradient background
    const t = now * 0.001;
    const grad = R.ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, `hsl(${200 + Math.sin(t)*20}, 70%, 15%)`);
    grad.addColorStop(1, `hsl(${260 + Math.cos(t)*20}, 60%, 10%)`);
    R.drawRect(0, 0, W, H, null);
    R.ctx.fillStyle = grad;
    R.ctx.fillRect(0, 0, W, H);

    // floating balls
    const ballImg = imgs.get('ball');
    for (const fb of this._floatBalls) {
      fb.x += fb.vx * 0.016; fb.y += fb.vy * 0.016;
      if (fb.x < -fb.r) fb.x = W + fb.r;
      if (fb.x > W + fb.r) fb.x = -fb.r;
      if (fb.y < -fb.r) fb.y = H + fb.r;
      if (fb.y > H + fb.r) fb.y = -fb.r;
      R.ctx.globalAlpha = 0.18;
      if (ballImg) R.drawImageCentered(ballImg, fb.x, fb.y, fb.r*2, fb.r*2);
      else R.drawCircle(fb.x, fb.y, fb.r, '#7ee8fa');
      R.ctx.globalAlpha = 1;
    }

    // title
    R.drawText('Piffle', W/2, H * 0.28, {
      font: `bold ${Math.min(W*0.18, 72)}px sans-serif`,
      fill: '#7ee8fa', stroke: '#000a', strokeWidth: 8,
      align: 'center', baseline: 'middle'
    });
    R.drawText('by Hipster Whale', W/2, H * 0.36, {
      font: `${Math.min(W*0.045, 18)}px sans-serif`,
      fill: 'rgba(255,255,255,0.5)', align: 'center', baseline: 'middle'
    });

    // PLAY button
    const btnW = Math.min(W * 0.55, 220), btnH = 54;
    const playX = W/2 - btnW/2, playY = H * 0.52;
    R.drawRect(playX, playY, btnW, btnH, '#7ee8fa', null, 0, 12);
    R.drawText('PLAY', W/2, playY + btnH/2, {
      font: 'bold 24px sans-serif', fill: '#1a1a2e',
      align: 'center', baseline: 'middle'
    });
    this._buttons.push({ x: playX, y: playY, w: btnW, h: btnH, action: () => {
      callbacks.playLevel(0);
    }});

    // LEVEL SELECT button
    const lsY = playY + btnH + 18;
    R.drawRect(playX, lsY, btnW, btnH, 'rgba(126,232,250,0.15)', '#7ee8fa4a', 2, 12);
    R.drawText('LEVEL SELECT', W/2, lsY + btnH/2, {
      font: 'bold 20px sans-serif', fill: '#7ee8fa',
      align: 'center', baseline: 'middle'
    });
    this._buttons.push({ x: playX, y: lsY, w: btnW, h: btnH, action: () => {
      this.showLevelSelect();
    }});

    this._drawCredit();
  }

  _drawLevelSelect(imgs, now, levelCount, callbacks) {
    const { canvas, renderer: R } = this;
    const W = canvas.width, H = canvas.height;
    const COLS = 5, PADDING = 12;
    const cellW = (W - PADDING * (COLS + 1)) / COLS;
    const cellH = cellW;
    this._buttons = [];

    // bg
    R.drawRect(0, 0, W, H, '#1a1a2e');

    // title
    R.drawText('Select Level', W/2, 36, {
      font: 'bold 24px sans-serif', fill: '#7ee8fa',
      align: 'center', baseline: 'middle'
    });

    // back button
    const backW = 70, backH = 36, backX = 10, backY = 10;
    R.drawRect(backX, backY, backW, backH, 'rgba(126,232,250,0.15)', '#7ee8fa4a', 2, 8);
    R.drawText('← Back', backX + backW/2, backY + backH/2, {
      font: '15px sans-serif', fill: '#7ee8fa', align: 'center', baseline: 'middle'
    });
    this._buttons.push({ x: backX, y: backY, w: backW, h: backH, action: () => this.showMenu() });

    const startY = 60 - this._scrollY;
    for (let i = 0; i < levelCount; i++) {
      const row = Math.floor(i / COLS), col = i % COLS;
      const cx = PADDING + col * (cellW + PADDING);
      const cy = startY + row * (cellH + PADDING);
      if (cy + cellH < 0 || cy > H) continue;

      const unlocked = i < this._unlocked;
      const bg = unlocked ? '#7ee8fa22' : '#ffffff11';
      const border = unlocked ? '#7ee8fa' : '#ffffff33';
      R.drawRect(cx, cy, cellW, cellH, bg, border, 2, 8);
      R.drawText(String(i + 1), cx + cellW/2, cy + cellH/2, {
        font: `bold ${Math.min(cellW*0.35, 20)}px sans-serif`,
        fill: unlocked ? '#7ee8fa' : '#ffffff44',
        align: 'center', baseline: 'middle'
      });
      if (!unlocked) {
        R.drawText('🔒', cx + cellW/2, cy + cellH/2 + (cellH*0.2), {
          font: `${Math.min(cellW*0.3, 16)}px sans-serif`,
          fill: '#fff', align: 'center', baseline: 'middle'
        });
      }
      if (unlocked) {
        const idx = i;
        this._buttons.push({ x: cx, y: cy, w: cellW, h: cellH, action: () => callbacks.playLevel(idx) });
      }
    }

    this._drawCredit();
  }
}
