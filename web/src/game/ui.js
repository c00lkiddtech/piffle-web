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
      r: 14 + Math.random() * 22,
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

  // Draw the IPA gradient background (risingPaintGradient.png, 32x1 orange-to-yellow)
  _drawGradientBg(imgs) {
    const { canvas, renderer: R } = this;
    const W = canvas.width, H = canvas.height;
    const gradImg = imgs.get('gradient');
    if (gradImg) {
      // Draw the 32x1 strip stretched across full canvas
      R.ctx.drawImage(gradImg, 0, 0, W, H);
    } else {
      // Fallback: solid dark only if texture fails (should never happen)
      R.ctx.fillStyle = '#1a1a2e';
      R.ctx.fillRect(0, 0, W, H);
    }
  }

  _drawMenu(imgs, now, callbacks) {
    const { canvas, renderer: R } = this;
    const W = canvas.width, H = canvas.height;
    this._buttons = [];

    // IPA gradient background
    this._drawGradientBg(imgs);

    // Semi-transparent dark overlay so text is readable
    R.ctx.fillStyle = 'rgba(0,0,0,0.3)';
    R.ctx.fillRect(0, 0, W, H);

    // Floating cat balls (Element_ball_Normal.png with actual colors)
    const ballImg = imgs.get('ball');
    for (const fb of this._floatBalls) {
      fb.x += fb.vx * 0.016; fb.y += fb.vy * 0.016;
      if (fb.x < -fb.r) fb.x = W + fb.r;
      if (fb.x > W + fb.r) fb.x = -fb.r;
      if (fb.y < -fb.r) fb.y = H + fb.r;
      if (fb.y > H + fb.r) fb.y = -fb.r;
      R.ctx.globalAlpha = 0.22;
      if (ballImg) R.drawImageCentered(ballImg, fb.x, fb.y, fb.r*2, fb.r*2);
      R.ctx.globalAlpha = 1;
    }

    // Logo / title — use Piffle.png white logo over colored background
    const logoImg = imgs.get('logo');
    const logoSize = Math.min(W * 0.45, 200);
    if (logoImg) {
      R.ctx.save();
      // Tint the white logo to light blue
      R.ctx.globalCompositeOperation = 'source-over';
      R.drawImageCentered(logoImg, W/2, H * 0.22, logoSize, logoSize);
      R.ctx.restore();
    }

    // Title text
    R.drawText('Piffle', W/2, H * 0.4, {
      font: `bold ${Math.min(W*0.18, 72)}px sans-serif`,
      fill: '#fff', stroke: '#0008', strokeWidth: 8,
      align: 'center', baseline: 'middle'
    });
    R.drawText('by Hipster Whale', W/2, H * 0.47, {
      font: `${Math.min(W*0.045, 18)}px sans-serif`,
      fill: 'rgba(255,255,255,0.65)', align: 'center', baseline: 'middle'
    });

    // PLAY button
    const btnW = Math.min(W * 0.55, 220), btnH = 54;
    const playX = W/2 - btnW/2, playY = H * 0.57;
    R.ctx.save();
    R.ctx.fillStyle = '#fff';
    if (R.ctx.roundRect) R.ctx.roundRect(playX, playY, btnW, btnH, 14);
    else R.ctx.rect(playX, playY, btnW, btnH);
    R.ctx.fill();
    R.ctx.restore();
    R.drawText('PLAY', W/2, playY + btnH/2, {
      font: 'bold 24px sans-serif', fill: '#c85e08',
      align: 'center', baseline: 'middle'
    });
    this._buttons.push({ x: playX, y: playY, w: btnW, h: btnH, action: () => {
      callbacks.playLevel(0);
    }});

    // LEVEL SELECT button
    const lsY = playY + btnH + 18;
    R.ctx.save();
    R.ctx.fillStyle = 'rgba(255,255,255,0.15)';
    R.ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    R.ctx.lineWidth = 2;
    if (R.ctx.roundRect) R.ctx.roundRect(playX, lsY, btnW, btnH, 14);
    else R.ctx.rect(playX, lsY, btnW, btnH);
    R.ctx.fill();
    R.ctx.stroke();
    R.ctx.restore();
    R.drawText('LEVEL SELECT', W/2, lsY + btnH/2, {
      font: 'bold 20px sans-serif', fill: '#fff',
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
    const COLS_COUNT = 5, PADDING = 12;
    const cellW = (W - PADDING * (COLS_COUNT + 1)) / COLS_COUNT;
    const cellH = cellW;
    this._buttons = [];

    // IPA gradient background
    this._drawGradientBg(imgs);
    R.ctx.fillStyle = 'rgba(0,0,0,0.35)';
    R.ctx.fillRect(0, 0, W, H);

    // Header
    R.drawText('Select Level', W/2, 36, {
      font: 'bold 24px sans-serif', fill: '#fff', stroke: '#0006', strokeWidth: 4,
      align: 'center', baseline: 'middle'
    });

    // Back button
    const backW = 80, backH = 38, backX = 10, backY = 10;
    R.ctx.save();
    R.ctx.fillStyle = 'rgba(255,255,255,0.15)';
    R.ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    R.ctx.lineWidth = 2;
    if (R.ctx.roundRect) R.ctx.roundRect(backX, backY, backW, backH, 8);
    else R.ctx.rect(backX, backY, backW, backH);
    R.ctx.fill(); R.ctx.stroke();
    R.ctx.restore();
    R.drawText('< Back', backX + backW/2, backY + backH/2, {
      font: '15px sans-serif', fill: '#fff', align: 'center', baseline: 'middle'
    });
    this._buttons.push({ x: backX, y: backY, w: backW, h: backH, action: () => this.showMenu() });

    // Level grid
    const ballImg = imgs.get('ball');
    const startY = 68 - this._scrollY;
    for (let i = 0; i < levelCount; i++) {
      const row = Math.floor(i / COLS_COUNT), col = i % COLS_COUNT;
      const cx = PADDING + col * (cellW + PADDING);
      const cy = startY + row * (cellH + PADDING);
      if (cy + cellH < 0 || cy > H) continue;

      const unlocked = i < this._unlocked;

      R.ctx.save();
      R.ctx.fillStyle = unlocked ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.3)';
      R.ctx.strokeStyle = unlocked ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.2)';
      R.ctx.lineWidth = 2;
      if (R.ctx.roundRect) R.ctx.roundRect(cx, cy, cellW, cellH, 8);
      else R.ctx.rect(cx, cy, cellW, cellH);
      R.ctx.fill(); R.ctx.stroke();
      R.ctx.restore();

      if (unlocked && ballImg) {
        // Show tiny cat ball in unlocked cells
        R.ctx.globalAlpha = 0.35;
        R.drawImageCentered(ballImg, cx + cellW/2, cy + cellH/2, cellW * 0.6, cellH * 0.6);
        R.ctx.globalAlpha = 1;
      }

      R.drawText(String(i + 1), cx + cellW/2, cy + cellH/2, {
        font: `bold ${Math.min(cellW*0.38, 22)}px sans-serif`,
        fill: unlocked ? '#fff' : 'rgba(255,255,255,0.3)',
        stroke: '#0005', strokeWidth: 3,
        align: 'center', baseline: 'middle'
      });

      if (!unlocked) {
        // Draw a simple lock using canvas (no emoji)
        const lx = cx + cellW/2, ly = cy + cellH * 0.72;
        const ls = Math.min(cellW * 0.22, 12);
        R.ctx.save();
        R.ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        R.ctx.lineWidth = 2;
        // lock body
        R.ctx.fillStyle = 'rgba(255,255,255,0.2)';
        R.ctx.fillRect(lx - ls*0.7, ly - ls*0.5, ls*1.4, ls);
        // lock shackle arc
        R.ctx.beginPath();
        R.ctx.arc(lx, ly - ls*0.5, ls*0.5, Math.PI, 0);
        R.ctx.stroke();
        R.ctx.restore();
      }

      if (unlocked) {
        const idx = i;
        this._buttons.push({ x: cx, y: cy, w: cellW, h: cellH, action: () => callbacks.playLevel(idx) });
      }
    }

    this._drawCredit();
  }
}
