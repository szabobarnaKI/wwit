// Frame-timing statistics from requestAnimationFrame timestamps (ms).

export function median(a) {
  if (!a.length) return NaN;
  const s = [...a].sort((p, q) => p - q), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** @param {number[]} ts frame timestamps (ms) @param {number} nominal display period (ms)
 *  @param {number} maxGapMs interval above which a display frame counts as missed */
export function frameStats(ts, nominal, maxGapMs) {
  const iv = [];
  for (let i = 1; i < ts.length; i++) iv.push(ts[i] - ts[i - 1]);
  const n = iv.length;
  const mean = n ? iv.reduce((s, v) => s + v, 0) / n : NaN;
  const med = median(iv);
  const max = n ? Math.max(...iv) : NaN;
  let dropped = 0, gaps = 0, maxGapFrame = null;
  // maxGapFrame: 1-based number of the frame that ENDS the longest interval (2 = the first interval),
  // so a drop at stimulus onset shows as 2 and one just before the response as nFrames
  if (n) maxGapFrame = iv.indexOf(max) + 2;
  for (const v of iv) {
    if (nominal > 0 && v > 1.5 * nominal) dropped += Math.max(1, Math.round(v / nominal) - 1);
    if (v > maxGapMs) gaps++;
  }
  return { nFrames: ts.length, meanMs: mean, medianMs: med, maxMs: max,
    meanHz: 1000 / mean, medianHz: 1000 / med, dropped, gaps, maxGapFrame, intervals: iv };
}

/** 0.1.25: number of frame intervals at the end of `ts` (frame times, ms) that are longer than gapMs, in a row. */
export function missedInARow(ts, gapMs, max = 10) {
  let k = 0;
  for (let i = ts.length - 1; i > 0 && k < max; i--) { if (ts[i] - ts[i - 1] > gapMs) k++; else break; }
  return k;
}
