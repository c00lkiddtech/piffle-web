// game.js — Piffle game state machine
// Block type logic from real IL2CPP C# dump (Cpp2IL diffable-cs output)
// Classes: BlockController, BallLauncher, Physics2DBall, LevelController
import { COLS, BALL_R, SPEED, Ball, stepBalls, predictPath } from './physics.js';
import { circleVsAABB } from '../engine/math.js';
import { Renderer } from '../engine/render.js';
import { BlockType, isUnbreakable, isBallPickup, isBomb, isBombSquare, isBombHoriz, isBombVert, blockColor } from './blocktypes.js';

export { BlockType };
export const STATE = { MENU:0, PLAYING:1, AIMING:2, SHOOTING:3, DROPPING:4, OVER:5, WIN:6 };

const ROWS = 9;
const TURN_DELAY = 0.08; // matches BallLauncher.ballsPerSecond cadence

export class PiffleGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.state = STATE.MENU;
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
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    if (dy >= 0) return;
    let a = Math.atan2(dy, dx);
    if (a > -0.1 && a < 0) a = -0.1;
    if (a < -Math.PI + 0.1) a = -Math.PI + 0.1;
    this.aimAngle = a;
  }

  onTap(x, y) {
    if (this.state === STATE.AIMING) {
      if (y - this.originY >= 0) return;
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

    // staggered launch — mirrors BallLauncher.launchMachine coroutine
    if (this._launchQueue > 0) {
      this._launchTimer -= dt;
      if (this._launchTimer <= 0) {
        this._launchTimer = TURN_DELAY;
        const b = new Ball(this.originX, this.originY,
          Math.cos(this.aimAngle) * SPEED, Math.sin(this.aimAngle) * SPEED);
        this.balls.push(b);
        this._launchQueue--;
      }
    }

    stepBalls(this.balls, dt, walls, L.launchY, (b) => this._checkBlockHit(b), null);

    const alive = this.balls.filter(b => b.alive && !b.landed);
    if (this._launchQueue === 0 && alive.length === 0 && this.balls.length >= this.ballCount) {
      this._endTurn();
    }
  }

  _checkBlockHit(ball) {
    const { _layout: L } = this;
    const col = Math.floor(ball.x / L.cellW);
    const row = Math.floor((ball.y - L.gridTop) / L.cellH);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const r = row + dr, c = col + dc;
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
        const block = this.grid[r]?.[c];
        if (!block) continue;
        const bx = c * L.cellW, by = L.gridTop + r * L.cellH;
        const hit = circleVsAABB(ball.x, ball.y, BALL_R, bx + 2, by + 2, L.cellW - 4, L.cellH - 4);
        if (hit) {
          ball.x += hit.nx * hit.overlap;
          ball.y += hit.ny * hit.overlap;
          if (Math.abs(hit.nx) > Math.abs(hit.ny)) ball.vx *= -1;
          else ball.vy *= -1;
          ball.bounces++;
          if (!isUnbreakable(block.type)) this._hitBlock(r, c, ball);
        }
      }
    }
  }

  _hitBlock(row, col, ball) {
    const block = this.grid[row]?.[col];
    if (!block) return;

    // ball pickup — mirrors BlockController captured logic + Physics2DBall.captured()
    if (isBallPickup(block.type)) {
      this._pendingBalls++;
      this.grid[row][col] = null;
      return;
    }

    block.hp--;
    this.score++;

    if (block.hp <= 0) {
      this.grid[row][col] = null;
      // bombs — mirrors BlockController.bombDamage / bombSplashDamage
      if (isBombSquare(block.type)) this._bomb3x3(row, col);
      else if (isBombHoriz(block.type)) this._bombRow(row);
      else if (isBombVert(block.type)) this._bombCol(col);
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
    // mirrors BallLauncher.ballsDidComplete + firstBallDidReturn
    this.turn++;
    this.ballCount += this._pendingBalls;
    this._pendingBalls = 0;
    const landed = this.balls.find(b => b.landed);
    if (landed) this.originX = Math.max(BALL_R, Math.min(this.canvas.width - BALL_R, landed.x));
    this._dropBlocks();
  }

  _dropBlocks() {
    // mirrors BlockLayout.advance + blockDidAdvance (direction=1 = down)
    for (let r = ROWS - 1; r > 0; r--) this.grid[r] = this.grid[r - 1];
    this.grid[0] = Array(COLS).fill(null);

    // game over: block reached player row (mirrors BlockLayout.advanceOntoPlayer)
    if (this.grid[ROWS - 1].some(c => c !== null)) { this.state = STATE.OVER; return; }

    // win: board cleared
    let any = false;
    for (let r = 0; r < ROWS; r++) if (this.grid[r].some(c => c)) { any = true; break; }
    if (!any) { this.state = STATE.WIN; return; }

    this.state = STATE.AIMING;
  }

  draw(imgs, now) {
    const { renderer: R, _layout: L, state } = this;
    R.clear('#1a1a2e');

    const bgImg = imgs.get('bg');
    if (bgImg) R.drawImage(bgImg, 0, 0, L.W, L.H);
    else R.drawRect(0, 0, L.W, L.H, '#1a1a2e');

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const block = this.grid[r]?.[c];
        if (!block) continue;
        const bx = c * L.cellW + 3, by = L.gridTop + r * L.cellH + 3;
        const bw = L.cellW - 6, bh = L.cellH - 6;
        const cx = bx + bw / 2, cy = by + bh / 2;
        const cr = Math.min(bw, bh) / 2 - 2;
        const type = block.type ?? BlockType.square;

        if (isBallPickup(type)) {
          const ballImg = imgs.get('ball');
          if (ballImg) R.drawImageCentered(ballImg, cx, cy, cr * 2, cr * 2);
          else R.drawCircle(cx, cy, cr, '#7ee8fa', '#fff', 2);
        } else {
          const color = blockColor(type, block.color);
          R.drawRect(bx, by, bw, bh, color, '#fff3', 1, 6);
          if (isUnbreakable(type)) {
            R.drawText('▪', cx, cy, { font: `bold ${Math.min(bh*0.5,22)}px sans-serif`, fill:'#fff6', align:'center', baseline:'middle' });
          } else if (isBomb(type)) {
            const bombImg = imgs.get('bomb');
            if (bombImg) R.drawImageCentered(bombImg, cx, cy-4, cr*1.5, cr*1.5);
            else R.drawText('💣', cx, cy-4, { font:`${Math.min(bh*0.4,18)}px sans-serif`, fill:'#fff', align:'center', baseline:'middle' });
            R.drawText(String(block.hp), cx, cy+bh*0.3, { font:`bold ${Math.min(bh*0.28,13)}px sans-serif`, fill:'#fff', stroke:'#0004', strokeWidth:2, align:'center', baseline:'middle' });
          } else {
            R.drawText(String(block.hp), cx, cy, { font:`bold ${Math.min(bh*0.4,18)}px sans-serif`, fill:'#fff', stroke:'#0004', strokeWidth:3, align:'center', baseline:'middle' });
          }
        }
      }
    }

    if (state === STATE.AIMING) {
      const walls = { left: 0, right: L.W, top: L.gridTop };
      const pts = predictPath(this.originX, this.originY, this.aimAngle, walls, L.gridTop, L.launchY, 80);
      R.ctx.save();
      R.ctx.setLineDash([6, 8]);
      R.ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      R.ctx.lineWidth = 2;
      R.ctx.beginPath();
      pts.forEach(([x, y], i) => i === 0 ? R.ctx.moveTo(x,y) : R.ctx.lineTo(x,y));
      R.ctx.stroke();
      R.ctx.restore();
    }

    const ballImg = imgs.get('ball');
    for (const b of this.balls) {
      if (!b.alive) continue;
      if (ballImg) R.drawImageCentered(ballImg, b.x, b.y, BALL_R*2, BALL_R*2);
      else R.drawCircle(b.x, b.y, BALL_R, '#7ee8fa', '#fff', 2);
    }

    if (state === STATE.AIMING) {
      if (ballImg) R.drawImageCentered(ballImg, this.originX, this.originY, BALL_R*2, BALL_R*2);
      else R.drawCircle(this.originX, this.originY, BALL_R, '#7ee8fa', '#fff', 2);
    }

    this._drawHUD(imgs);
  }

  _drawHUD(imgs) {
    const { renderer: R, _layout: L } = this;
    R.drawText(`Score: ${this.score}`, 10, 28, { font:'bold 20px sans-serif', fill:'#fff', stroke:'#0006', strokeWidth:4 });
    R.drawText(`Lv ${this.levelNum+1}`, L.W/2, 28, { font:'bold 20px sans-serif', fill:'#fff', stroke:'#0006', strokeWidth:4, align:'center' });
    R.drawText(`x${this.ballCount}`, L.W-10, 28, { font:'bold 20px sans-serif', fill:'#7ee8fa', stroke:'#0006', strokeWidth:4, align:'right' });

    if (this.state === STATE.WIN) {
      R.drawRect(0, 0, L.W, L.H, 'rgba(0,0,0,0.6)');
      R.drawText('YOU WIN!', L.W/2, L.H/2-20, { font:'bold 48px sans-serif', fill:'#7ee8fa', stroke:'#000', strokeWidth:6, align:'center', baseline:'middle' });
      R.drawText('Tap to continue', L.W/2, L.H/2+40, { font:'24px sans-serif', fill:'#fff', stroke:'#000', strokeWidth:4, align:'center', baseline:'middle' });
    } else if (this.state === STATE.OVER) {
      R.drawRect(0, 0, L.W, L.H, 'rgba(0,0,0,0.6)');
      R.drawText('GAME OVER', L.W/2, L.H/2-20, { font:'bold 48px sans-serif', fill:'#ff6b6b', stroke:'#000', strokeWidth:6, align:'center', baseline:'middle' });
      R.drawText('Tap to retry', L.W/2, L.H/2+40, { font:'24px sans-serif', fill:'#fff', stroke:'#000', strokeWidth:4, align:'center', baseline:'middle' });
    }
  }
}
