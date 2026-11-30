// game.js — Piffle web game engine
// All rendering uses real IPA textures. No fallbacks, no emojis.
import { COLS, BALL_R, SPEED, Ball, stepBalls, predictPath } from './physics.js';
import { circleVsAABB } from '../engine/math.js';
import { Renderer } from '../engine/render.js';
import { BlockType, isUnbreakable, isBallPickup, isBomb, isBombSquare, isBombHoriz, isBombVert, blockColor } from './blocktypes.js';

export { BlockType };
export const STATE = { MENU:0, AIMING:1, SHOOTING:2, DROPPING:3, OVER:4, WIN:5 };

const ROWS = 9;
const TURN_DELAY = 0.08;

export class PiffleGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.state = STATE.AIMING;
    this.balls = [];
    this.ballCount = 1;
    this.grid = [];
    this.score = 0;
    this.turn = 0;
    this.levelNum = 0;
    this.aimAngle = -Math.PI / 2;
    this.originX = 0;
    this.originY = 0;
    this._launchQueue = 0;
    this._launchTimer = 0;
    this._landedX = null;
    this._pendingBalls = 0;
    this._layout = {};
    this._resize();
  }

  _resize() {
    const W = this.canvas.width, H = this.canvas.height;
    const cellW = W / COLS;
    const gridTop = H * 0.08;
    const gridBottom = H * 0.88;
    const cellH = (gridBottom - gridTop) / ROWS;
    this._layout = { W, H, cellW, cellH, gridTop, gridBottom, launchY: gridBottom + BALL_R + 4 };
    this.originX = W / 2;
    this.originY = this._layout.launchY;
  }

  startLevel(levelDef) {
    this._resize();
    this.grid = levelDef.grid.map(row => row.map(c => c ? { ...c } : null));
    this.levelNum = levelDef.num;
    this.turn = 0;
    this.balls = [];
    this._launchQueue = 0;
    this._launchTimer = 0;
    this._landedX = null;
    this._pendingBalls = 0;
    this.ballCount = levelDef.balls || 1;
    this.score = 0;
    this.originX = this.canvas.width / 2;
    this.state = STATE.AIMING;
  }

  onPointerMove(x, y) {
    if (this.state !== STATE.AIMING) return;
    const dx = x - this.originX, dy = y - this.originY;
    if (dy >= 0) return;
    let a = Math.atan2(dy, dx);
    if (a > -0.08) a = -0.08;
    if (a < -Math.PI + 0.08) a = -Math.PI + 0.08;
    this.aimAngle = a;
  }

  onTap(x, y) {
    if (this.state === STATE.AIMING && y < this.originY) {
      this.state = STATE.SHOOTING;
      this._launchQueue = this.ballCount;
      this._launchTimer = 0;
      this.balls = [];
      this._landedX = null;
      this._pendingBalls = 0;
    }
  }

  update(dt) {
    if (this.state === STATE.SHOOTING) this._updateShooting(dt);
  }

  _updateShooting(dt) {
    const { _layout: L } = this;
    const walls = { left: 0, right: L.W, top: L.gridTop };

    if (this._launchQueue > 0) {
      this._launchTimer -= dt;
      if (this._launchTimer <= 0) {
        this._launchTimer = TURN_DELAY;
        this.balls.push(new Ball(
          this.originX, this.originY,
          Math.cos(this.aimAngle) * SPEED,
          Math.sin(this.aimAngle) * SPEED
        ));
        this._launchQueue--;
      }
    }

    stepBalls(this.balls, dt, walls, L.launchY, b => this._checkBlockHit(b), null);

    if (this._launchQueue === 0 && this.balls.every(b => !b.alive || b.landed)) {
      this._endTurn();
    }
  }

  _checkBlockHit(ball) {
    const { _layout: L } = this;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const block = this.grid[r]?.[c];
        if (!block) continue;
        const bx = c * L.cellW + 2, by = L.gridTop + r * L.cellH + 2;
        const bw = L.cellW - 4, bh = L.cellH - 4;
        const hit = circleVsAABB(ball.x, ball.y, BALL_R, bx, by, bw, bh);
        if (hit) {
          ball.x += hit.nx * hit.overlap;
          ball.y += hit.ny * hit.overlap;
          if (Math.abs(hit.nx) > Math.abs(hit.ny)) ball.vx *= -1;
          else ball.vy *= -1;
          ball.bounces++;
          window.__piffleOnChirp?.();
          if (!isUnbreakable(block.type)) this._hitBlock(r, c, ball);
        }
      }
    }
  }

  _hitBlock(row, col, ball) {
    const block = this.grid[row]?.[col];
    if (!block) return;
    if (isBallPickup(block.type)) {
      this._pendingBalls++;
      this.grid[row][col] = null;
      window.__piffleOnBonus?.();
      return;
    }
    block.hp--;
    this.score++;
    window.__piffleOnHit?.();
    if (block.hp <= 0) {
      this.grid[row][col] = null;
      if (isBombSquare(block.type))  this._bomb3x3(row, col);
      else if (isBombHoriz(block.type)) this._bombRow(row);
      else if (isBombVert(block.type))  this._bombCol(col);
    }
  }

  _bomb3x3(row, col) {
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const r = row+dr, c = col+dc;
        if (r>=0&&r<ROWS&&c>=0&&c<COLS&&this.grid[r]?.[c]&&!isUnbreakable(this.grid[r][c].type)) {
          this.score++; this.grid[r][c] = null;
        }
      }
  }

  _bombRow(row) {
    for (let c = 0; c < COLS; c++)
      if (this.grid[row]?.[c] && !isUnbreakable(this.grid[row][c].type)) {
        this.score++; this.grid[row][c] = null;
      }
  }

  _bombCol(col) {
    for (let r = 0; r < ROWS; r++)
      if (this.grid[r]?.[col] && !isUnbreakable(this.grid[r][col].type)) {
        this.score++; this.grid[r][col] = null;
      }
  }

  _endTurn() {
    this.turn++;
    this.ballCount += this._pendingBalls;
    this._pendingBalls = 0;
    const landed = this.balls.find(b => b.landed);
    if (landed) this.originX = Math.max(BALL_R, Math.min(this.canvas.width - BALL_R, landed.x));
    this.balls = [];
    this._dropBlocks();
  }

  _dropBlocks() {
    for (let r = ROWS - 1; r > 0; r--) this.grid[r] = this.grid[r - 1];
    this.grid[0] = Array(COLS).fill(null);

    if (this.grid[ROWS - 1].some(c => c !== null)) { this.state = STATE.OVER; return; }

    let any = false;
    for (let r = 0; r < ROWS; r++) if (this.grid[r].some(c => c)) { any = true; break; }
    if (!any) { this.state = STATE.WIN; return; }

    this.state = STATE.AIMING;
  }

  draw(imgs) {
    const { renderer: R, _layout: L } = this;

    // Draw background using risingPaintGradient.png (32x1 strip) stretched to full canvas
    const gradImg = imgs.get('gradient');
    if (gradImg) {
      // Stretch the 32x1 gradient horizontally across full canvas
      R.ctx.save();
      R.ctx.drawImage(gradImg, 0, 0, L.W, L.H);
      R.ctx.restore();
    }

    const blockImg  = imgs.get('block');  // RoundedSquare.png
    const catImg    = imgs.get('ball');   // BowlingBall.png — the cat ball
    const bombImg   = imgs.get('bomb');   // ThickCross.png

    // Draw grid blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const block = this.grid[r]?.[c];
        if (!block) continue;
        const bx = c * L.cellW, by = L.gridTop + r * L.cellH;
        const bw = L.cellW - 2, bh = L.cellH - 2;
        const cx = bx + bw / 2, cy = by + bh / 2;
        const size = Math.min(bw, bh) - 4;

        if (isBallPickup(block.type)) {
          // Ball pickup — show cat ball sprite
          if (catImg) R.drawImageCentered(catImg, cx, cy, size * 0.75, size * 0.75);
        } else if (isBomb(block.type)) {
          // Bomb block — cross icon + HP
          if (bombImg) R.drawImageCentered(bombImg, cx, cy - size * 0.1, size * 0.8, size * 0.8);
          R.drawText(String(block.hp), cx, cy + size * 0.38, {
            font: `bold ${Math.round(size * 0.28)}px sans-serif`,
            fill: '#fff', stroke: '#0006', strokeWidth: 3,
            align: 'center', baseline: 'middle'
          });
        } else {
          // Normal block — colored fill + RoundedSquare overlay + HP
          if (blockImg) {
            R.ctx.save();
            const color = blockColor(block.type, block.color);
            R.ctx.fillStyle = color;
            if (R.ctx.roundRect) R.ctx.roundRect(bx+1, by+1, bw, bh, 10);
            else R.ctx.rect(bx+1, by+1, bw, bh);
            R.ctx.fill();
            R.ctx.globalCompositeOperation = 'multiply';
            R.drawImage(blockImg, bx+1, by+1, bw, bh);
            R.ctx.restore();
          }
          R.drawText(String(block.hp), cx + 1, cy + 1, {
            font: `bold ${Math.round(size * 0.38)}px sans-serif`,
            fill: '#fff', stroke: '#0005', strokeWidth: 4,
            align: 'center', baseline: 'middle'
          });
        }
      }
    }

    // Aim guide
    if (this.state === STATE.AIMING) {
      const walls = { left: 0, right: L.W, top: L.gridTop };
      const pts = predictPath(this.originX, this.originY, this.aimAngle, walls, L.gridTop, L.launchY, 80);
      R.ctx.save();
      R.ctx.setLineDash([6, 8]);
      R.ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      R.ctx.lineWidth = 2.5;
      R.ctx.beginPath();
      pts.forEach(([x, y], i) => i === 0 ? R.ctx.moveTo(x, y) : R.ctx.lineTo(x, y));
      R.ctx.stroke();
      R.ctx.restore();
    }

    // Flying cat balls
    for (const b of this.balls) {
      if (!b.alive) continue;
      if (catImg) R.drawImageCentered(catImg, b.x, b.y, BALL_R * 2.2, BALL_R * 2.2);
    }

    // Cat at launch origin
    if (this.state === STATE.AIMING) {
      if (catImg) R.drawImageCentered(catImg, this.originX, this.originY, BALL_R * 2.2, BALL_R * 2.2);
    }

    this._drawHUD();
  }

  _drawHUD() {
    const { renderer: R, _layout: L } = this;

    R.drawText(`Score: ${this.score}`, 10, 28, {
      font: 'bold 20px sans-serif', fill: '#fff', stroke: '#0006', strokeWidth: 4
    });
    R.drawText(`Lv ${this.levelNum + 1}`, L.W / 2, 28, {
      font: 'bold 20px sans-serif', fill: '#fff', stroke: '#0006', strokeWidth: 4,
      align: 'center'
    });
    R.drawText(`x${this.ballCount}`, L.W - 10, 28, {
      font: 'bold 20px sans-serif', fill: '#fff', stroke: '#0006', strokeWidth: 4,
      align: 'right'
    });

    if (this.state === STATE.WIN) {
      R.ctx.fillStyle = 'rgba(0,0,0,0.6)';
      R.ctx.fillRect(0, 0, L.W, L.H);
      R.drawText('LEVEL CLEAR!', L.W / 2, L.H / 2 - 20, {
        font: 'bold 52px sans-serif', fill: '#7ee8fa', stroke: '#000', strokeWidth: 6,
        align: 'center', baseline: 'middle'
      });
      R.drawText('Tap to continue', L.W / 2, L.H / 2 + 44, {
        font: '24px sans-serif', fill: '#fff', stroke: '#000', strokeWidth: 4,
        align: 'center', baseline: 'middle'
      });
    } else if (this.state === STATE.OVER) {
      R.ctx.fillStyle = 'rgba(0,0,0,0.6)';
      R.ctx.fillRect(0, 0, L.W, L.H);
      R.drawText('GAME OVER', L.W / 2, L.H / 2 - 20, {
        font: 'bold 52px sans-serif', fill: '#ff6b6b', stroke: '#000', strokeWidth: 6,
        align: 'center', baseline: 'middle'
      });
      R.drawText('Tap to retry', L.W / 2, L.H / 2 + 44, {
        font: '24px sans-serif', fill: '#fff', stroke: '#000', strokeWidth: 4,
        align: 'center', baseline: 'middle'
      });
    }

    // Port credit — bottom left during gameplay only
    R.drawText('Port by c00lkiddtech', 6, L.H - 6, {
      font: '11px sans-serif', fill: 'rgba(255,255,255,0.4)',
      stroke: 'rgba(0,0,0,0.3)', strokeWidth: 2
    });
  }
}
