// 0.1.62 (D69, Barna 2026-12-24 "Yes, add these to the app": neutral progress bar, planned breaks, thank-you screen,
// repeat schedule). Pure functions for the progress bar and the breaks inside one run; nothing here depends on whether
// answers were right, so neither the bar nor a break can tell the person how well the run is going.

/** scheduled trials finished for good (valid, or given up after the last repeat); a trial that will be shown again does
 *  not count, so the bar never moves backwards and never passes the end */
export const finishedTrials = attempts => attempts.filter(a => a.final).length;

/** share of the run done, 0..1 */
export const progressShare = (attempts, total) => (total > 0 ? Math.min(1, finishedTrials(attempts) / total) : 0);

/** finished-trial counts after which a break comes: n breaks cut `total` trials into n + 1 nearly equal parts */
export const breakPoints = (total, n) => Array.from({ length: n }, (_, i) => Math.round(total * (i + 1) / (n + 1)));

/** number (1-based) of the break that is due now, 0 = none. `taken` = breaks already taken in this run */
export function breakDue(attempts, total, n, taken) {
  if (taken >= n) return 0;
  const f = finishedTrials(attempts);
  return f < total && f >= breakPoints(total, n)[taken] ? taken + 1 : 0;
}
