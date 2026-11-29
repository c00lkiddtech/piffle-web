// render.js — Canvas 2D renderer
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  clear(color = '#000') {
    const { ctx, canvas } = this;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  drawImage(img, x, y, w, h) {
    if (!img) return;
    this.ctx.drawImage(img, x, y, w, h);
  }

  drawImageCentered(img, cx, cy, w, h, rot = 0) {
    if (!img) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  drawCircle(cx, cy, r, fill, stroke, strokeW = 2) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = strokeW; ctx.stroke(); }
  }

  drawRect(x, y, w, h, fill, stroke, strokeW = 2, radius = 0) {
    const { ctx } = this;
    ctx.beginPath();
    if (radius && ctx.roundRect) {
      ctx.roundRect(x, y, w, h, radius);
    } else {
      ctx.rect(x, y, w, h);
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = strokeW; ctx.stroke(); }
  }

  drawText(text, x, y, style = {}) {
    const { ctx } = this;
    const { font = '16px sans-serif', fill = '#fff', align = 'left', baseline = 'alphabetic', stroke, strokeWidth = 3 } = style;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = strokeWidth; ctx.strokeText(text, x, y); }
    if (fill) { ctx.fillStyle = fill; ctx.fillText(text, x, y); }
  }

  drawLine(x0, y0, x1, y1, color, width = 2) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
