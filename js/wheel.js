// Stimulus: vector redraw of Barna's image "variante-s.png" (standard view of the Shapiro & Kistler
// Color Wagon Wheel, 250x250 px): 10 rings x 12 black dots on white, 30 deg apart within a ring,
// successive rings offset by 15 deg (which gives the spiral look), radii and dot sizes growing outwards.
// Values measured from the image with scipy.ndimage (centre of mass and area of each dot), in image px;
// diameters scaled by 1.0081 so the total ink matches the image (threshold area under-counts edges).
export const RINGS = [
  // [ring radius, dot diameter, angular phase of first dot in deg (clockwise from 3 o'clock)]
  [9.95, 1.74, 9], [13.67, 2.45, 24], [18.18, 3.35, 9], [23.50, 4.87, 24], [30.09, 6.28, 9],
  [38.18, 8.66, 24], [48.43, 11.67, 9], [61.43, 15.82, 24], [78.22, 21.10, 9], [100.01, 28.30, 24],
];
export const DOTS_PER_RING = 12;
// outer edge of the outermost dots = 100.01 + 28.07/2; this extent is drawn at diameterMm
const EXTENT = RINGS[RINGS.length - 1][0] + RINGS[RINGS.length - 1][1] / 2;

export const WHEEL_DEFAULTS = Object.freeze({
  diameterMm: 50, dot: '#000000', background: '#ffffff', fixation: '#000000',
});

/** dot centres and radii in units of the pattern radius (outer edge = 1) */
export function wheelGeometry() {
  const out = [];
  for (const [r, d, ph] of RINGS) {
    for (let j = 0; j < DOTS_PER_RING; j++) {
      const a = (ph + 360 * j / DOTS_PER_RING) * Math.PI / 180;
      out.push({ x: r / EXTENT * Math.cos(a), y: r / EXTENT * Math.sin(a), r: d / 2 / EXTENT });
    }
  }
  return out;
}

export class Wheel {
  constructor(canvas, opts) {
    this.c = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.o = { ...WHEEL_DEFAULTS, ...opts };
    this.geom = wheelGeometry();
    this.resize();
    // layout is read only after a resize, never on every frame (a forced layout read in a frame can cost the frame)
    this.dirty = false;
    const mark = () => { this.dirty = true; };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(mark).observe(canvas);
    window.addEventListener('resize', mark);
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, r = this.c.getBoundingClientRect();
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.dpr = dpr; this.cssW = r.width; this.cssH = r.height;
  }
  /** pxPerMm in CSS px */
  setScale(pxPerMm) { this.pxPerMm = pxPerMm; }
  /** keep the backing store matched to the on-screen size, so the wheel never stretches (e.g. after rotation) */
  fit() {
    if (!this.dirty) return;
    this.dirty = false;
    const r = this.c.getBoundingClientRect();
    if (Math.abs(r.width - this.cssW) > 0.5 || Math.abs(r.height - this.cssH) > 0.5 || (window.devicePixelRatio || 1) !== this.dpr) this.resize();
  }
  clear(fix = false) {
    this.fit();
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
    this.fit();
    const { ctx, dpr } = this;
    const R = this.o.diameterMm / 2 * this.pxPerMm * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.o.background; ctx.fillRect(0, 0, this.c.width, this.c.height);
    const cx = this.c.width / 2, cy = this.c.height / 2;
    ctx.setTransform(R, 0, 0, R, cx, cy);
    ctx.rotate(angleDeg * Math.PI / 180);
    ctx.fillStyle = this.o.dot; ctx.beginPath();
    for (const d of this.geom) { ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, 2 * Math.PI); }
    ctx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
