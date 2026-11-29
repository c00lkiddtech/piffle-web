// physics.js — ball physics
import { circleVsAABB } from '../engine/math.js';

export const COLS = 7;
export const BALL_R = 14;
export const SPEED = 900;
const TURN_DELAY = 0.08;

export class Ball {
  constructor(x, y, vx, vy) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.alive = true; this.bounces = 0; this.landed = false;
  }
}

export function predictPath(ox, oy, angle, walls, top, bottom, steps = 60) {
  let x = ox, y = oy;
  let vx = Math.cos(angle) * SPEED, vy = Math.sin(angle) * SPEED;
  const pts = [[x, y]];
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    x += vx * dt; y += vy * dt;
    if (x - BALL_R < walls.left)  { x = walls.left + BALL_R;   vx =  Math.abs(vx); }
    if (x + BALL_R > walls.right) { x = walls.right - BALL_R;  vx = -Math.abs(vx); }
    if (y - BALL_R < top)         { y = top + BALL_R;           vy =  Math.abs(vy); }
    if (y + BALL_R > bottom) break;
    pts.push([x, y]);
  }
  return pts;
}

export function stepBalls(balls, dt, gridBounds, bottomY, onHitBlock, onWall) {
  for (const b of balls) {
    if (!b.alive || b.landed) continue;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x - BALL_R < gridBounds.left)  { b.x = gridBounds.left + BALL_R;   b.vx =  Math.abs(b.vx); if (onWall) onWall(b); }
    if (b.x + BALL_R > gridBounds.right) { b.x = gridBounds.right - BALL_R;  b.vx = -Math.abs(b.vx); if (onWall) onWall(b); }
    if (b.y - BALL_R < gridBounds.top)   { b.y = gridBounds.top + BALL_R;    b.vy =  Math.abs(b.vy); if (onWall) onWall(b); }
    if (b.y + BALL_R >= bottomY)         { b.y = bottomY - BALL_R; b.landed = true; continue; }
    if (onHitBlock) onHitBlock(b);
  }
}
