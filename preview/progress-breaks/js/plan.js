// 0.1.62 (D69): repeat schedule. Every person does planRuns runs, each at least planGapDays calendar days after the one
// before (default 3 runs on 3 different days). The app shows the plan and never blocks a run: an early or later-than-
// planned-number run is an EXTRA run (CSV plan_run empty). A run that fails the quality check does not count and can be
// repeated at once.
// The log is kept on this phone only (localStorage), per participant ID, test and web address of the app copy, so
// previews and frozen study releases, which share the site's storage, each have their own plan.
const LS_PLAN = 'wwit.plan';

export const planKey = (path, test, userId) => `${path.replace(/index\.html$/, '')}|${test}|${userId}`;

const dayStart = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);   // local time, DST-safe

/** @param {{at:string, ok:boolean}[]} runs  finished runs, oldest first (at = start time, ok = passed QC)
 *  @returns {{done:number, n:number, next:number|null, due:Date|null, today:boolean}} next = number of the next planned
 *  run (null when the plan is complete), due = first day it may be done, today = it may be done now */
export function planStatus(runs, n, gapDays, now = new Date()) {
  let done = 0, due = null;
  for (const r of runs) {
    const at = new Date(r.at);
    if (!r.ok || done >= n || (due && at < due)) continue;
    done++; due = dayStart(at, gapDays);
  }
  const complete = done >= n;
  return { done, n, next: complete ? null : done + 1, due: complete ? null : due, today: !complete && (!due || now >= due) };
}

function readLog(storage) { try { return JSON.parse(storage.getItem(LS_PLAN)) ?? {}; } catch { return {}; } }
export function planRuns(key, storage = globalThis.localStorage) { return readLog(storage)[key] ?? []; }
export function logRun(key, run, storage = globalThis.localStorage) {
  const log = readLog(storage);
  log[key] = [...(log[key] ?? []), run];
  try { storage.setItem(LS_PLAN, JSON.stringify(log)); } catch { /* full or private mode: plan not remembered */ }
  return log[key];
}

/** what the CSV says about a run that starts now: run_no counts every finished run on this phone + 1; plan_run is the
 *  planned run it stands for (undefined = extra run); prev_run_h = hours since the previous finished run started */
export function runPlace(runs, n, gapDays, now = new Date()) {
  const s = planStatus(runs, n, gapDays, now), prev = runs[runs.length - 1];
  return { runNo: runs.length + 1, planRun: s.today ? s.next : undefined,
    prevRunH: prev ? Math.round((now - new Date(prev.at)) / 36e4) / 10 : undefined };
}
