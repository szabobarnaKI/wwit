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

// ---------- 0.1.31: sinusoidal radial grating (Barna 2026-12-15) ----------
// After Barna's AI-generated image (1024 px): 20 cycles measured in the image itself (FFT and zero crossings at
// 5 radii: one dominant harmonic 20, crossings 18.0 deg apart, SD 0.2 deg), grating from 0.235 to 1 of the outer
// radius, black centre disc with a thin white circle (0.104) and a red fixation dot. The image is NOT rotated as a
// raster: its text, degree labels and fine tick ring (2 deg ticks, would alias at 1 deg/frame) would turn with it, and
// its spokes are only about even (JPEG, +-0.4 deg). Here the grating is computed once per scale as a LUMINANCE
// sinusoid (gamma-encoded to sRGB, so the screen light has no 2nd harmonic that would alias at a quarter period),
// rotated each frame; the centre with the fixation dot is drawn on top and does not move.
export const GRATING = Object.freeze({
  cycles: 20, inner: 0.235, contrast: 1, centreCircle: 0.104, fixDotMm: 1.6,
  surround: '#1b1e24', rim: 1.06,   // thin dark rim around the grating as in the image (arrows stay clear of it)
});
export const srgb = L => (L <= 0.0031308 ? 12.92 * L : 1.055 * Math.pow(L, 1 / 2.4) - 0.055);

/** grating luminance (linear, 0..1) at polar angle a (radians); exported for tests */
export function gratingLum(a, g = GRATING) { return (g.lum ?? 1) * (0.5 + 0.5 * g.contrast * Math.cos(g.cycles * a)); }

export class GratingWheel extends Wheel {
  /** outer radius in device px */
  get R() { return this.o.diameterMm / 2 * this.pxPerMm * this.dpr; }
  build() {
    const R = this.R, n = Math.ceil(R) * 2 + 2, c = n / 2, rIn = GRATING.inner * R;
    const off = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n });
    const ctx = off.getContext('2d'), img = ctx.createImageData(n, n), d = img.data;
    const g = { ...GRATING, contrast: this.o.contrast ?? GRATING.contrast, lum: this.o.lum ?? 1 };
    // 0.1.31: fixed ordered dither (+-0.5 of an 8-bit step, 4x4 Bayer) so a low-contrast sinusoid is not cut into a
    // few flat bands (which would add harmonics that alias below the ceiling); it is part of the raster, so it turns with it
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy);
        const cover = Math.min(1, Math.max(0, R - r + 0.5));        // anti-aliased outer edge
        if (cover <= 0 || r < rIn - 1) continue;                   // inside is covered by the centre disc
        const v = Math.floor(255 * srgb(gratingLum(Math.atan2(dy, dx), g)) + bayer[(y & 3) * 4 + (x & 3)]);
        const k = 4 * (y * n + x);
        d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = Math.round(255 * cover);
      }
    }
    ctx.putImageData(img, 0, 0);
    this.off = off; this.offKey = `${R}/${g.contrast}/${g.lum}`; this.offC = c;
  }
  centre(cx, cy, R) {
    const { ctx, dpr } = this;
    ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.arc(cx, cy, GRATING.inner * R + 1, 0, 2 * Math.PI); ctx.fill();
    // 0.1.34 dim mode: circle and dot no brighter than the grating's peak
    const v = Math.round(255 * srgb(this.o.lum ?? 1));
    ctx.strokeStyle = `rgb(${v},${v},${v})`; ctx.lineWidth = Math.max(1, 0.6 * dpr);
    ctx.beginPath(); ctx.arc(cx, cy, GRATING.centreCircle * R, 0, 2 * Math.PI); ctx.stroke();
    ctx.fillStyle = (this.o.lum ?? 1) < 1 ? `rgb(${v},0,0)` : '#e30613'; ctx.beginPath(); ctx.arc(cx, cy, GRATING.fixDotMm / 2 * this.pxPerMm * dpr, 0, 2 * Math.PI); ctx.fill();
  }
  frame(fix, angleDeg) {
    this.fit();
    const { ctx } = this, R = this.R, cx = this.c.width / 2, cy = this.c.height / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.o.background; ctx.fillRect(0, 0, this.c.width, this.c.height);
    if (!fix && angleDeg === null) return;
    ctx.fillStyle = GRATING.surround; ctx.beginPath(); ctx.arc(cx, cy, GRATING.rim * R, 0, 2 * Math.PI); ctx.fill();
    if (angleDeg !== null) {
      if (!this.off || this.offKey !== `${R}/${this.o.contrast ?? GRATING.contrast}/${this.o.lum ?? 1}`) this.build();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.translate(cx, cy); ctx.rotate(angleDeg * Math.PI / 180);
      ctx.drawImage(this.off, -this.offC, -this.offC);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    this.centre(cx, cy, R);
  }
  /** fix = true: dark disc with the fixation dot only (no grating) before each wheel */
  clear(fix = false) { this.frame(fix, null); }
  draw(angleDeg) { this.frame(false, angleDeg); }
}

/** the stimulus chosen by cfg.stim (config.js STIMULI): 1 grating (default since 0.1.31), 0 dot wheel */
export function makeWheel(stim, canvas, opts) {
  return stim === 0 ? new Wheel(canvas, opts) : new GratingWheel(canvas, opts);
}
