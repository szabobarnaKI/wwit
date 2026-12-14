// Dot wheel after the "standard" view of the Color Wagon Wheel (Shapiro & Kistler, Illusion
// of the Year 2012 finalist): concentric rings of dots at 30 degree intervals on a disc.
// Geometry is computed once; draw() only rotates.

export const WHEEL_DEFAULTS = Object.freeze({
  rings: 10, dots: 12, diameterMm: 50,
  disc: '#ffffff', dot: '#000000', background: '#808080', fixation: '#d00000',
});

/** dot centres and radii in units of the disc radius (disc radius = 1) */
export function wheelGeometry(rings, dots) {
  const pitch = 1 / (rings + 0.5);
  const out = [];
  for (let k = 1; k <= rings; k++) {
    const r = k * pitch;
    const arc = 2 * Math.PI * r / dots;
    const rad = Math.min(0.22 * pitch, 0.35 * arc);
    for (let j = 0; j < dots; j++) {
      const a = 2 * Math.PI * j / dots;
      out.push({ x: r * Math.cos(a), y: r * Math.sin(a), r: rad });
    }
  }
  return out;
}

export class Wheel {
  constructor(canvas, opts) {
    this.c = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.o = { ...WHEEL_DEFAULTS, ...opts };
    this.geom = wheelGeometry(this.o.rings, this.o.dots);
    this.resize();
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, r = this.c.getBoundingClientRect();
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.dpr = dpr; this.cssW = r.width; this.cssH = r.height;
  }
  /** pxPerMm in CSS px */
  setScale(pxPerMm) { this.pxPerMm = pxPerMm; }
  clear(fix = false) {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.o.background; ctx.fillRect(0, 0, this.c.width, this.c.height);
    if (fix) {
      const s = this.dpr * 6, cx = this.c.width / 2, cy = this.c.height / 2;
      ctx.strokeStyle = this.o.fixation; ctx.lineWidth = this.dpr * 2;
      ctx.beginPath(); ctx.moveTo(cx - s, cy); ctx.lineTo(cx + s, cy);
      ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy + s); ctx.stroke();
    }
  }
  /** angle in degrees, positive = clockwise on screen */
  draw(angleDeg) {
    const { ctx, dpr } = this;
    const R = this.o.diameterMm / 2 * this.pxPerMm * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.o.background; ctx.fillRect(0, 0, this.c.width, this.c.height);
    const cx = this.c.width / 2, cy = this.c.height / 2;
    ctx.setTransform(R, 0, 0, R, cx, cy);
    ctx.rotate(angleDeg * Math.PI / 180);
    ctx.fillStyle = this.o.disc; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = this.o.dot; ctx.beginPath();
    for (const d of this.geom) { ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, 2 * Math.PI); }
    ctx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.o.fixation; ctx.beginPath(); ctx.arc(cx, cy, 2.5 * dpr, 0, 2 * Math.PI); ctx.fill();
  }
}
