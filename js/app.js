// UI flow: ID -> screen size -> refresh-rate check -> instructions -> trials -> fit -> CSV.
import { APP_VERSION, UPLOAD, STIMULI, readConfig } from './config.js';
import { buildPayload, postRun, runBase, getDeviceId } from './upload.js';
import { mulberry32, IntervalSession, BayesSession } from './trials.js';
import { frameStats, missedInARow } from './framestats.js';
import { firthLogit } from './firth.js';
import { parseQrPayload, cleanId } from './qrpayload.js';
import { toCsv, trialRows, frameRows, TRIAL_COLS, FRAME_COLS } from './csv.js';
import { WHEEL_DEFAULTS, makeWheel } from './wheel.js';
import { detectScale } from './screensize.js';
import { t, num, LANG, LANGS, LANG_NAMES, applyStatic, chooseLang } from './i18n.js';
import { flagSvg } from './flags.js';
import { BUILD_HASH } from './build.js';
import { runQc, flagString, overrideString } from './qc.js';
import { ItSession, ItFigure, itEstimate, itIconPath, pCorrect, itFigureFrom } from './it.js';
import { progressShare, breakDue } from './pacing.js';
import { planKey, planStatus, planRuns, logRun, runPlace } from './plan.js';
import { TojSession, TojFigure, tojResult, tojIconSvg, pLeft, pAbs, tojFigureFrom } from './toj.js';

const $ = id => document.getElementById(id);
const LS_HIST = 'wwit.history';
const LS_USER = 'wwit.lastUser';
const DEVICE_ID = getDeviceId();   // 0.1.21: random phone ID, in file names and CSV (device_id)   // 0.1.19 (Barna): the phone remembers the last participant ID
// 0.1.17 (Barna): degrees per frame is the primary measure (protocol, fit, result); rpm is secondary
// (rpm = deg/frame x Hz / 6). Results saved by 0.1.11-0.1.16 were fitted in rpm (fit.units 'rpm').
const rpm = dps => dps / 6;
const raf = () => new Promise(r => requestAnimationFrame(r));

let cfg, overrides;
try { ({ cfg, overrides } = readConfig()); }
catch (e) { document.body.textContent = e.message; throw e; }

const state = { userId: null, pxPerMm: null, scale: null,
  calib: null, session: null, meta: null, fit: null, aborted: false };

// 0.1.35: test 1 (default since Barna's card choice) = masked inspection time (js/it.js); ?test=0 = wagon wheel
const IT = cfg.test === 1;
// 0.1.49 (Barna 2026-12-16: "Add the TOJ test ... a run command option shall switch between the current test and the new
// one"): ?test=2 = visual temporal order judgement (js/toj.js). It shares the IT trial loop: first disc = "figure",
// second disc = "mask" onset, both discs held tojHoldMs (the IT mask time), untimed answer.
const TOJ = cfg.test === 2;
const BRIEF = IT || TOJ;   // brief-target tests (frames-based trial loop, practice, two-half answer screen)
// 0.1.40 (Barna 2026-12-15: "Keep the confidence interval calculation but hide the values. CI shall be visible using a
// run command option during the development phase only."): the 95% interval is computed and saved in the CSV as
// before, but shown on the result screen only with ?dev=1.
const DEV = new URLSearchParams(location.search).has('dev');
const IT_FIGURE = itFigureFrom(cfg);   // 0.1.36: line width / short leg from the config
const TOJ_FIGURE = tojFigureFrom(cfg);
const TOJ_OFF = TOJ && cfg.tojMode === 1;   // 0.1.50: offset order (which disc disappears first)
// per-test trial settings for the shared brief-target loop (runOneIt, runPractice)
const B = TOJ
  ? { fig: TOJ_FIGURE, mode: cfg.tojMode, Figure: TojFigure, fixation: cfg.tojFixation, holdMs: cfg.tojHoldMs, timeout: cfg.tojTimeout,
    practice: cfg.tojPractice, pStart: cfg.tojPracticeStart, pEnd: cfg.tojPracticeEnd, fbMs: cfg.tojPracticeFeedbackMs,
    n: cfg.tojWarmup + cfg.tojTrials, frames: t => t.tojFrames }
  : { fig: IT_FIGURE, Figure: ItFigure, fixation: cfg.itFixation, holdMs: cfg.itMaskMs, timeout: cfg.itTimeout,
    practice: cfg.itPractice, pStart: cfg.itPracticeStart, pEnd: cfg.itPracticeEnd, fbMs: cfg.itPracticeFeedbackMs,
    n: cfg.itWarmup + cfg.itTrials, frames: t => t.itFrames };
if (IT) {
  for (const [k, v] of [['instr1', 'itInstr1'], ['instr3', 'itInstr3']])
    document.querySelector(`[data-i18n="${k}"]`)?.setAttribute('data-i18n', v);
  document.querySelector('[data-i18n-html="instr2Html"]')?.setAttribute('data-i18n-html', 'itInstr2Html');
  $('btn-cw').setAttribute('data-i18n-aria', 'itLeft'); $('btn-ccw').setAttribute('data-i18n-aria', 'itRight');
} else if (TOJ) {
  const o = TOJ_OFF ? 'tojOff' : 'toj';   // 0.1.50 offset mode texts
  for (const [k, v] of [['instr1', `${o}Instr1`], ['instr3', 'tojInstr3']])
    document.querySelector(`[data-i18n="${k}"]`)?.setAttribute('data-i18n', v);
  document.querySelector('[data-i18n-html="instr2Html"]')?.setAttribute('data-i18n-html', `${o}Instr2Html`);
  $('btn-cw').setAttribute('data-i18n-aria', `${o}Left`); $('btn-ccw').setAttribute('data-i18n-aria', `${o}Right`);
} else if (cfg.stim !== 0) document.querySelector('[data-i18n="instr1"]')?.setAttribute('data-i18n', 'instr1g');   // 0.1.31 grating text
applyStatic();   // 0.1.30: all static texts in the phone's language (js/i18n.js)

// 0.1.42 (Barna): IT start-screen title = English name; in other languages the translated name follows, smaller, in brackets
// 0.1.48 (Barna: "Rename the app to temporal resolution test"): same title for both tests (key 'title')
function startTitle() {
  const h = $('start-title'); h.textContent = t('title', {}, 'en');
  document.title = LANG === 'en' ? t('title') : `${t('title', {}, 'en')} (${t('title')})`;
  if (LANG !== 'en') { const s = document.createElement('span'); s.className = 'tr'; s.textContent = `(${t('title')})`; h.append(s); }
}
startTitle();

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

// ---------- start screen ----------
function versionLine() {
  // 0.1.57 (D64): build fingerprint after the version, so a screenshot names the exact code
  $('version').textContent = t('versionLine', { v: APP_VERSION, id: DEVICE_ID }) + ` · ${BUILD_HASH}` +
    (Object.keys(overrides).length ? ` · ${t('overrides')}: ${JSON.stringify(overrides)}` : '');
}
versionLine();
function sizeStatus() {
  const sc = state.scale;
  $('size-status').textContent = sc
    ? t('sizeStatus', { method: sc.method, model: sc.model || t('modelUnknown'), acc: sc.accuracy })
    : t('detecting');
}
detectScale().then(sc => {
  state.scale = sc; state.pxPerMm = sc.pxPerMm; sizeStatus();
});
sizeStatus();

// remembered participant: shown with a "Change participant" button; the input appears only when changing
function storedUser() { try { return cleanId(localStorage.getItem(LS_USER) ?? ''); } catch { return null; } }
function showUser(mode) {   // mode 'known' (stored ID shown) or 'entry' (type / scan an ID)
  const known = storedUser();
  const k = mode === 'known' && !!known;
  $('pid-known').hidden = !k; $('pid-entry').hidden = k;
  $('pid-known-id').textContent = known ?? '';
  $('pid').value = k ? known : '';
  planLine();
  $('pid-msg').textContent = '';
}
// 0.1.62 (D69): repeat schedule of the remembered participant on this phone (js/plan.js); information only
const PLAN = BRIEF && cfg.planRuns > 0;
const planId = userId => planKey(location.pathname, `${cfg.test}${TOJ_OFF ? 'off' : ''}`, userId);
function planText(s) {   // the next planned run in words
  if (s.next === null) return t('planAll', { n: s.n });
  if (s.today) return t('planNow', { k: s.next, n: s.n });
  return t('planNext', { k: s.next, n: s.n, date: s.due.toLocaleDateString(LANG, { weekday: 'long', day: 'numeric', month: 'long' }) });
}
function planLine() {
  const known = storedUser();
  $('plan-line').hidden = !(PLAN && known);
  if (PLAN && known) $('plan-line').textContent = planText(planStatus(planRuns(planId(known)), cfg.planRuns, cfg.planGapDays));
}
showUser('known');
$('btn-change-user').onclick = () => { showUser('entry'); $('pid').focus(); };

$('btn-begin').onclick = () => {
  const id = cleanId($('pid').value);
  if (!id) { $('pid-msg').textContent = t('idInvalid'); return; }
  if (!state.pxPerMm) { $('pid-msg').textContent = t('stillDetecting'); return; }
  state.userId = id; $('pid-msg').textContent = '';
  try { localStorage.setItem(LS_USER, id); } catch { /* private mode: not remembered */ }
  stopScan();
  requestFullscreenAndWakeLock();
  runCheck('instr');
};

// ---------- QR scanning ----------
let scanStream = null, scanning = false;
async function startScan() {
  if (!navigator.mediaDevices?.getUserMedia) { $('pid-msg').textContent = t('noCamera'); return; }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch { $('pid-msg').textContent = t('cameraDenied'); return; }
  const v = $('qr-video'); v.srcObject = scanStream; v.hidden = false; await v.play();
  scanning = true; $('btn-scan').textContent = t('stopScan');
  const detector = ('BarcodeDetector' in window) ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  while (scanning) {
    await new Promise(r => setTimeout(r, 150));
    if (!v.videoWidth) continue;
    let text = null;
    try {
      if (detector) { const c = await detector.detect(v); text = c[0]?.rawValue ?? null; }
      else if (window.jsQR) {
        cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0);
        const img = cx.getImageData(0, 0, cv.width, cv.height);
        text = window.jsQR(img.data, img.width, img.height)?.data ?? null;
      }
    } catch { /* keep scanning */ }
    if (text) {
      const id = parseQrPayload(text);
      if (id) { showUser('entry'); $('pid').value = id; stopScan(); }
      else $('pid-msg').textContent = t('qrNoId');
    }
  }
}
function stopScan() {
  scanning = false;
  scanStream?.getTracks().forEach(t => t.stop()); scanStream = null;
  $('qr-video').hidden = true; $('btn-scan').textContent = t('scanQr');
}
$('btn-scan').onclick = () => (scanning ? stopScan() : startScan());

// ---------- language (0.1.41 flags; 0.1.42 one flag button + popup, Barna) ----------
// The start screen shows one button with the current language's flag; it opens a popup with the five flags.
// Tapping a flag switches every text at once, closes the popup and is remembered on this phone (localStorage
// wwit.lang); first run = phone language, else English (js/i18n.js resolveLang).
for (const l of LANGS) {
  const b = document.createElement('button');
  b.dataset.lang = l; b.innerHTML = `<span class="fl">${flagSvg(l)}</span>`;
  b.setAttribute('aria-label', LANG_NAMES[l]); b.title = LANG_NAMES[l];   // 0.1.43 (Barna): flags only, names overlapped in portrait
  b.onclick = e => { e.stopPropagation(); pickLanguage(l); };
  $('lang-flags').append(b);
}
function markFlags() {
  $('btn-lang').innerHTML = flagSvg(LANG);
  $('btn-lang').title = `${t('language')}: ${LANG_NAMES[LANG]}`;
  for (const b of $('lang-flags').children) b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
}
function pickLanguage(l) {
  chooseLang(l);
  const u = new URL(location.href);   // a ?lang= test override would win again on the next load: drop it
  if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); }
  applyStatic();
    startTitle(); versionLine(); sizeStatus(); planLine(); $('pid-msg').textContent = '';
  $('btn-scan').textContent = t(scanning ? 'stopScan' : 'scanQr');
  markFlags(); $('lang-pop').hidden = true;
}
$('btn-lang').onclick = () => { $('lang-pop').hidden = false; };
$('lang-pop').onclick = () => { $('lang-pop').hidden = true; };   // tap outside the flags: close unchanged
$('lang-flags').onclick = e => e.stopPropagation();
markFlags();

// ---------- fullscreen / wake lock ----------
let wakeLock = null;
async function requestFullscreenAndWakeLock() {
  try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch { /* iPhone Safari has none */ }
  try { await screen.orientation?.lock?.('landscape'); } catch { /* Android needs fullscreen; iPhone cannot lock */ }
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
}

// ---------- refresh-rate check ----------
async function measureRate(wheel, ms = 2500, warm = 500) {
  const ts = []; let t0 = null;
  for (;;) {
    const t = await raf();
    if (t0 === null) t0 = t;
    wheel.draw((t - t0) * 0.09);
    if (t - t0 >= warm) ts.push(t);
    if (t - t0 >= warm + ms) break;
  }
  const first = frameStats(ts, 0, cfg.maxGapMs);
  return frameStats(ts, first.medianMs, cfg.maxGapMs);
}

let afterCheck = 'instr';
async function runCheck(next) {
  afterCheck = next; show('scr-check');
  $('btn-check-ok').hidden = true; $('btn-check-retry').hidden = true; $('check-result').textContent = '';
  const w = makeWheel(cfg.stim, $('check-canvas'), { diameterMm: 30, contrast: cfg.contrast }); w.setScale(state.pxPerMm);
  const s = await measureRate(w);
  w.clear();
  const hz = s.medianHz;
  state.calib = { hz, nominalMs: s.medianMs, meanHz: s.meanHz, gaps: s.gaps, dropped: s.dropped };
  const okRate = hz >= cfg.minHz && hz <= cfg.maxHz;
  $('check-result').innerHTML = t('refreshHtml', { hz: num(hz), mean: num(s.meanHz), gaps: s.gaps,
    max: cfg.maxGapMs, n: s.nFrames }) + '<br>'
    + (okRate ? `<span class="ok">${t('rateOk', { hz: cfg.targetHz })}</span>`
      : `<span class="bad">${t('rateNeed', { hz: cfg.targetHz, min: cfg.minHz, max: cfg.maxHz })} `
        + t(hz > cfg.maxHz ? 'rateTooHigh' : 'rateTooLow') + '</span>');
  $('btn-check-retry').hidden = false; $('btn-check-ok').hidden = !okRate;
}
$('btn-check-retry').onclick = () => runCheck(afterCheck);
$('btn-check-ok').onclick = () => {
  if (afterCheck === 'instr') {
    $('instr-n').textContent = BRIEF ? t('itInstrN', { n: B.n, min: Math.round(B.n * 3.5 / 60) })
      + (cfg.breaks ? ` ${t('breaksN', { b: cfg.breaks })}` : '') : t('instrN');
    show('scr-instr');
  } else { show('scr-test'); runTrials(); }
};

// ---------- session ----------
// 0.1.46 (Barna): slow practice (runPractice). 0.1.47 (Barna: "Move the practice run to a separate button, so that the
// user can decide whether to practice or to start the test at once"): Start = test at once; "Practice first" = practice.
$('btn-go').onclick = () => startSession();
$('btn-practice').hidden = !(BRIEF && B.practice > 0);
$('btn-practice').onclick = async () => { practiceRounds = []; if (await runDemo()) runPractice(); };
$('btn-practice-again').onclick = () => runPractice();
$('btn-demo-again').hidden = !(cfg.demo > 0);
$('btn-demo-again').onclick = async () => { if (await runDemo(false)) show('scr-practice'); };
$('btn-demo-skip').onclick = () => { demoSkip = true; };
$('btn-practice-go').onclick = () => startSession();

function startSession() {
  const seed = cfg.seed || (crypto.getRandomValues(new Uint32Array(1))[0] || 1);
  const rng = mulberry32(seed);
  // interim fit (dense phase B; centre of the high window): Firth estimate in deg/frame, no CI
  const interim = (x, y) => ({ v50: firthLogit(x, y, { ci: false }).v50 });
  // 0.1.27: Bayesian placement after the ramp (BayesSession); ?bayes=0 runs the 0.1.17 dense A/B protocol
  const Protocol = cfg.bayes ? BayesSession : IntervalSession;
  state.session = TOJ ? new TojSession(cfg, rng, state.calib.hz) : IT ? new ItSession(cfg, rng, state.calib.hz)
    : new Protocol(cfg, rng, interim, state.calib.hz);
  state.meta = {
    sessionId: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${seed}`,
    userId: state.userId, deviceId: DEVICE_ID, appVersion: APP_VERSION, startedAt: new Date().toISOString(),
    buildHash: BUILD_HASH, overrides: overrideString(overrides),   // 0.1.57 (D64): traceability
    protocol: JSON.stringify({ ...cfg, stimulus: TOJ ? 'tojDiscs' : IT ? 'itPi' : STIMULI[cfg.stim].name,
      ...(TOJ ? { tojFigure: TOJ_FIGURE } : IT ? { itFigure: IT_FIGURE } : { diameterMm: WHEEL_DEFAULTS.diameterMm }),
      pxPerMm: Math.round(state.pxPerMm * 1e4) / 1e4, scaleMethod: state.scale.method,
      scaleModel: state.scale.model, scaleAccuracy: state.scale.accuracy, lang: LANG,
      ...(BRIEF && practiceRounds.length ? { practice: practiceRounds.join(' ') } : {}) }),
    seed, calibHz: state.calib.hz, screenW: screen.width, screenH: screen.height,
    dpr: window.devicePixelRatio, userAgent: navigator.userAgent,
  };
  state.breaksTaken = 0; state.breakMs = undefined;
  if (PLAN) Object.assign(state.meta, runPlace(planRuns(planId(state.userId)), cfg.planRuns, cfg.planGapDays));
  practiceRounds = [];   // a later run on this page counts only its own practice
  show('scr-test'); runTrials();
}

// ---------- 0.1.46 practice (Barna 2026-12-16: "a tutorial task of 5-6 choices that is slow") ----------
// itPractice trials, long side balanced and shuffled, durations from itPracticeStart down to itPracticeEnd frames;
// after each answer the figure is shown again unmasked with "Correct" / "the LEFT/RIGHT line was longer".
// Not recorded as trials and not in the estimate; the protocol JSON keeps "correct/n" for each round.
let practiceRounds = [];
async function runPractice() {
  if (running) return;
  running = true; state.aborted = false;
  show('scr-test');
  wheel = new B.Figure($('stim'), { fig: B.fig, mode: B.mode });
  wheel.setScale(state.pxPerMm); wheel.clear(false);
  drawArrows();
  const n = B.practice, a = B.pStart, b = B.pEnd;
  const frames = Array.from({ length: n }, (_, i) => Math.round(n > 1 ? a * (b / a) ** (i / (n - 1)) : a));
  const dirs = Array.from({ length: n }, (_, i) => (i % 2 ? -1 : 1));
  for (let i = dirs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [dirs[i], dirs[j]] = [dirs[j], dirs[i]]; }
  let k = 0;
  for (let i = 0; i < n; i++) {
    $('progress').textContent = t('practiceLabel', { i: i + 1, n });
    setButtons(false); await waitLandscape(); if (state.aborted) break;
    // 0.1.55 (D62): each round opens with a caption on the empty screen, so it is clear where a new round starts
    caption(t('practiceStart', { i: i + 1, n }), 'info');
    await wait(cfg.demoCaptionMs, () => wheel.clear(false));
    caption(null);
    if (state.aborted) break;
    wheel.clear(true); setButtons(true); layoutChanged = false;
    await wait(B.fixation, () => wheel.clear(true));
    if (TOJ_OFF) await wait(cfg.tojOnMs, () => wheel.both());
    let resp = null, maskAt = null, f = 0;
    respond = r => { if (maskAt !== null && resp === null) resp = r; };
    for (;; f++) {
      const now = await raf();
      if (state.aborted || resp) break;
      if (f < frames[i]) wheel.target(dirs[i]);
      else if (f === frames[i]) { wheel.mask(); maskAt = now; }
      else if (now - maskAt < B.holdMs) wheel.mask();
      else wheel.clear(false);
    }
    respond = null; setButtons(false);
    if (state.aborted) break;
    const ok = (resp === 'cw') === (dirs[i] === 1);
    if (ok) k++;
    $('fb').textContent = ok ? t('practiceOk') : t((TOJ_OFF ? 'tojOffWrong' : TOJ ? 'tojWrong' : 'practiceWrong') + (dirs[i] === 1 ? 'Left' : 'Right'));
    $('fb').className = ok ? 'good' : 'wrong'; $('fb').hidden = false;
    $('progress').style.visibility = 'hidden';
    if (TOJ) {   // the answer, replayed slowly: onset mode first disc 600 ms, both 600 ms, empty rings 300 ms;
      // offset mode both 600 ms, the later disc alone 600 ms, empty rings 300 ms
      const t0 = performance.now();
      await wait(B.fbMs, () => { const e = (performance.now() - t0) % 1500;
        if (TOJ_OFF) e < 600 ? wheel.both() : e < 1200 ? wheel.target(dirs[i]) : wheel.clear();
        else e < 600 ? wheel.target(dirs[i]) : e < 1200 ? wheel.mask() : wheel.clear(); });
    } else await wait(B.fbMs, () => wheel.target(dirs[i]));   // the answer, shown unmasked
    $('fb').hidden = true;
    await wait(cfg.iti, () => wheel.clear(false));
  }
  respond = null; running = false; $('fb').hidden = true;
  if (state.aborted) { show('scr-instr'); return; }   // hidden mid-practice: back to the instructions
  practiceRounds.push(`${k}/${n}`);
  $('practice-msg').textContent = t(TOJ_OFF ? 'tojOffPracticeDone' : TOJ ? 'tojPracticeDone' : 'practiceDone', { k, n });
  show('scr-practice');
}

// ---------- 0.1.55 hand demo (D62; Barna 2026-12-18: "it would be necessary to show more clearly when each trial starts
// and ends ... an animation, showing a hand that clicks at the appropriate side for a few turns") ----------
// cfg.demo example rounds before the practice. Each round: caption "Example i of n: look at the centre" on the empty
// screen, fixation, the figure as slow as the first practice trial, the mask, then a hand moves from the bottom edge to
// the correct answer icon and taps it (icon highlighted, ring), caption "The LEFT line was longer, so tap the LEFT
// side", then "End of this example" and an empty screen. Taps on the halves are ignored; "Skip" ends the demo.
// Returns false when the app was hidden (back to the instructions), true otherwise.
let demoSkip = false;
function caption(text, cls) {
  const fb = $('fb');
  if (!text) { fb.hidden = true; return; }
  fb.textContent = text; fb.className = cls; fb.hidden = false;
}
async function dwait(ms, each) {   // wait() that also ends early on Skip or when the app is hidden
  const t0 = await raf(); each?.();
  for (;;) { const now = await raf(); if (demoSkip || state.aborted || now - t0 >= ms) return; each?.(); }
}
function handTo(x, y, scale = 1) {   // fingertip (top centre of the hand) to (x, y)
  const h = $('hand');
  h.style.transform = `translate(${x - h.offsetWidth / 2}px, ${y}px) scale(${scale})`;
}
async function runDemo(thenPractice = true) {
  const n = cfg.demo;
  if (!(n > 0) || !BRIEF) return true;
  if (running) return false;
  running = true; state.aborted = false; demoSkip = false;
  show('scr-test');
  wheel = new B.Figure($('stim'), { fig: B.fig, mode: B.mode });
  wheel.setScale(state.pxPerMm); wheel.clear(false);
  drawArrows();
  respond = null;
  const hand = $('hand'), ring = $('tap-ring');
  $('btn-demo-skip').hidden = false;
  const dirs = Array.from({ length: n }, (_, i) => (i % 2 ? -1 : 1));   // left, right, left, ...
  const tapKey = (TOJ_OFF ? 'tojOffDemoTap' : TOJ ? 'tojDemoTap' : 'demoTap');
  for (let i = 0; i < n && !demoSkip; i++) {
    setButtons(false); $('progress').style.visibility = 'hidden';
    await waitLandscape(); if (state.aborted) break;
    const W = window.innerWidth, H = window.innerHeight;
    hand.style.transition = 'none'; hand.hidden = false; hand.style.opacity = '0';
    handTo(W / 2, H + 10); void hand.offsetWidth; hand.style.transition = '';
    caption(t('demoStart', { i: i + 1, n }), 'info');
    await dwait(cfg.demoCaptionMs + 600, () => wheel.clear(false));
    caption(null); if (demoSkip || state.aborted) break;
    await dwait(B.fixation, () => wheel.clear(true));
    if (TOJ_OFF) await dwait(cfg.tojOnMs, () => wheel.both());
    let f = 0, maskAt = null;
    for (;; f++) {   // figure for pStart frames, mask for holdMs, then empty rings
      const now = await raf();
      if (demoSkip || state.aborted) break;
      if (f < B.pStart) wheel.target(dirs[i]);
      else if (f === B.pStart) { wheel.mask(); maskAt = now; }
      else if (now - maskAt < B.holdMs) wheel.mask();
      else break;
    }
    if (demoSkip || state.aborted) break;
    wheel.clear(false); setButtons(true); $('progress').style.visibility = 'hidden';
    const btn = $(dirs[i] === 1 ? 'btn-cw' : 'btn-ccw');
    const icon = btn.querySelector('svg path, svg circle') || btn;
    const r = icon.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    await dwait(400);
    hand.style.opacity = '1'; handTo(x, y);                       // the hand moves to the answer (0.9 s)
    await dwait(1000); if (demoSkip || state.aborted) break;
    hand.classList.add('press'); handTo(x, y, 0.85);              // tap
    btn.classList.add('chosen');
    ring.style.left = `${x}px`; ring.style.top = `${y}px`;
    ring.hidden = true; void ring.offsetWidth; ring.hidden = false;   // restart the ring animation
    await dwait(150);
    handTo(x, y); hand.classList.remove('press');
    caption(t(tapKey + (dirs[i] === 1 ? 'Left' : 'Right')), 'good');
    await dwait(cfg.demoAnswerMs);
    caption(t('demoEnd'), 'info');
    hand.style.opacity = '0'; ring.hidden = true;
    setButtons(false); $('progress').style.visibility = 'hidden';
    await dwait(cfg.demoCaptionMs, () => wheel.clear(false));
    caption(null);
    await dwait(600, () => wheel.clear(false));                  // empty screen between rounds
  }
  hand.hidden = true; ring.hidden = true; $('btn-demo-skip').hidden = true;
  for (const id of ['btn-cw', 'btn-ccw']) $(id).classList.remove('chosen');
  caption(null);
  if (!state.aborted && thenPractice) {
    caption(t('demoNowYou'), 'info');
    await wait(cfg.demoCaptionMs, () => wheel.clear(false));
    caption(null);
  }
  running = false;
  if (state.aborted) { show('scr-instr'); return false; }
  return true;
}

let wheel = null, respond = null, running = false, layoutChanged = false;

// Bent-arrow buttons: each arrow is an arc of a circle centred on the wheel centre (radius = its distance
// from the centre), drawn in the strip beside the wheel. Left = clockwise (arc on the left side moving up),
// right = counter-clockwise (arc on the right side moving up). Redrawn on every resize.
function arcArrowPath(cx, cy, R, w, a0, a1, head) {
  const rad = a => a * Math.PI / 180, cwTravel = a1 < a0;
  const pt = (a, r) => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];
  const dir = cwTravel ? [Math.sin(rad(a1)), Math.cos(rad(a1))] : [-Math.sin(rad(a1)), -Math.cos(rad(a1))];
  const nrm = [Math.cos(rad(a1)), -Math.sin(rad(a1))];
  const [ex, ey] = pt(a1, R), Ro = R + w / 2, Ri = R - w / 2;
  const o0 = pt(a0, Ro), o1 = pt(a1, Ro), i1 = pt(a1, Ri), i0 = pt(a0, Ri);
  const hw = w;
  const tip = [ex + head * dir[0], ey + head * dir[1]];
  const h1 = [ex + hw * nrm[0], ey + hw * nrm[1]], h2 = [ex - hw * nrm[0], ey - hw * nrm[1]];
  const f = v => v.toFixed(1), sw = cwTravel ? 1 : 0;
  return `M${f(o0[0])},${f(o0[1])} A${f(Ro)},${f(Ro)} 0 0 ${sw} ${f(o1[0])},${f(o1[1])} `
    + `L${f(h1[0])},${f(h1[1])} L${f(tip[0])},${f(tip[1])} L${f(h2[0])},${f(h2[1])} L${f(i1[0])},${f(i1[1])} `
    + `A${f(Ri)},${f(Ri)} 0 0 ${1 - sw} ${f(i0[0])},${f(i0[1])} Z`;
}
function drawArrows() {
  if (TOJ) { drawTojIcons(); return; }
  if (IT) { drawItIcons(); return; }
  const W = window.innerWidth, H = window.innerHeight, cx = W / 2, cy = H / 2;
  const wheelR = WHEEL_DEFAULTS.diameterMm / 2 * (state.pxPerMm || 5.5);
  const strip = Math.max(40, W / 2 - wheelR);              // room between wheel edge and screen edge
  const w = Math.max(22, Math.min(52, strip * 0.3)), head = w * 1.3;   // thick, for elderly users
  const R = wheelR + w * 1.1 + 14;                          // arc hugs the wheel (head half-width = w)
  const deg = x => Math.asin(Math.max(0, Math.min(0.97, x))) * 180 / Math.PI;
  const top = Math.min(55, deg((H / 2 - head - w * 0.6 - 12) / R));   // arrow head end stays on screen
  const bot = Math.min(60, deg((H / 2 - w * 0.6 - 12) / R));                // tail end
  for (const [id, a0, a1] of [['btn-cw', 180 + bot, 180 - top], ['btn-ccw', -bot, top]]) {
    const b = $(id), r = b.getBoundingClientRect();
    b.innerHTML = `<svg width="${r.width}" height="${r.height}" aria-hidden="true">`
      + `<path d="${arcArrowPath(cx - r.left, cy - r.top, R, w, a0, a1, head)}"/></svg>`;
  }
}

// 0.1.35 inspection time: each half shows a small Pi figure with the long line on that side (left half = long left)
function drawItIcons() {
  const W = window.innerWidth, H = window.innerHeight, k = state.pxPerMm || 5.5;
  const figHalf = (IT_FIGURE.gapMm / 2 + IT_FIGURE.maskMm) * k;
  const scale = Math.min(k * 0.55, (H * 0.5) / IT_FIGURE.longMm);   // icon px per figure mm (about half size)
  for (const [id, cx, longLeft] of [['btn-cw', (W / 2 - figHalf) / 2, true], ['btn-ccw', W - (W / 2 - figHalf) / 2, false]]) {
    const b = $(id), r = b.getBoundingClientRect();
    b.innerHTML = `<svg width="${r.width}" height="${r.height}" aria-hidden="true">`
      + `<path d="${itIconPath(cx - r.left, H / 2 - r.top, scale, longLeft, IT_FIGURE)}"/></svg>`;
  }
}

// 0.1.49 temporal order: each half shows a black disc with "1" (= this side came first) at the disc's place
function drawTojIcons() {
  const W = window.innerWidth, H = window.innerHeight, k = state.pxPerMm || 5.5;
  const strip = Math.max(0, W / 2 - (TOJ_FIGURE.offsetMm + TOJ_FIGURE.discMm) * k);   // free strip outside a ring
  const r = Math.max(14, Math.min(TOJ_FIGURE.discMm * k * 0.8, H * 0.16, strip / 2 - 6));
  for (const [id, cx] of [['btn-cw', Math.max(r + 6, strip / 2)], ['btn-ccw', W - Math.max(r + 6, strip / 2)]]) {
    const b = $(id), rc = b.getBoundingClientRect();
    b.innerHTML = `<svg width="${rc.width}" height="${rc.height}" aria-hidden="true">${tojIconSvg(cx - rc.left, H / 2 - rc.top, r)}</svg>`;
  }
}

const isPortrait = () => window.innerHeight > window.innerWidth;
async function waitLandscape() {
  if (!isPortrait()) return;
  $('rotate-msg').hidden = false;
  while (isPortrait() && !state.aborted) await raf();
  $('rotate-msg').hidden = true;
  await wait(300);
  drawArrows();
}
function setButtons(on) {
  $('btn-ccw').disabled = !on; $('btn-cw').disabled = !on;
  if (on) { $('btn-ccw').classList.remove('chosen'); $('btn-cw').classList.remove('chosen'); }
  $('progress').style.visibility = on ? 'hidden' : 'visible';   // no text on screen while the wheel turns
  $('bar').style.visibility = !on && barOn ? 'visible' : 'hidden';   // 0.1.62: only between trials, never with the figure
}
for (const [id, resp] of [['btn-ccw', 'ccw'], ['btn-cw', 'cw']]) {
  $(id).addEventListener('pointerdown', e => {
    e.preventDefault();
    // only the first tap of a trial counts; buttons stay disabled until the next wheel, so a double tap
    // cannot answer the next trial
    // each button is one half of the screen; a touch on the wheel itself is ignored
    const wheelR = (BRIEF ? B.fig.ignoreMm : WHEEL_DEFAULTS.diameterMm / 2) * (state.pxPerMm || 5.5);
    if (Math.hypot(e.clientX - window.innerWidth / 2, e.clientY - window.innerHeight / 2) < wheelR) return;
    if (respond && !$(id).disabled) {
      $(id).classList.add('chosen');                  // the chosen arrow stays highlighted until the next wheel
      try { navigator.vibrate?.(40); } catch { /* optional */ }
      respond(resp, e.timeStamp);
    }
  });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && running) state.aborted = true; });
window.addEventListener('resize', () => { wheel?.resize(); layoutChanged = true; if (!$('scr-test').hidden) drawArrows(); });

async function wait(ms, each) {
  const t0 = await raf(); each?.();
  for (;;) { const t = await raf(); if (t - t0 >= ms) return; each?.(); }
}

// 0.1.35 inspection time trial: fixation, Pi figure for exactly t.itFrames display frames, mask, untimed answer.
// The figure's duration counts only if every frame interval from figure onset to the first frame after the mask onset
// is a single display frame (no frame dropped); otherwise the trial is invalid and shown again later.
async function runOneIt(t) {
  const N = B.frames(t);   // IT: figure frames; TOJ: |SOA| frames before the second disc
  setButtons(false);
  await waitLandscape();
  wheel.clear(true);
  setButtons(true);            // DOM changes at fixation onset, never during the figure (see runOne)
  layoutChanged = false;
  await wait(B.fixation, () => wheel.clear(true));
  if (TOJ_OFF) await wait(t.tojOnMs, () => wheel.both());   // 0.1.50: both discs on, then they go one after the other
  const ts = []; let k = 0, resp = null, respAt = null, maskAt = null;
  respond = (r, at) => { if (maskAt !== null && resp === null) { resp = r; respAt = at; } };   // answers from mask onset
  for (;; k++) {
    const now = await raf();
    if (state.aborted) { resp = 'aborted'; break; }
    if (layoutChanged) { resp = 'interrupted'; break; }
    if (k <= N + 1) ts.push(now);   // before the answer check: a tap within one frame of the mask keeps the trial complete
    if (resp) break;
    if (k < N) wheel.target(t.dir);
    else if (k === N) { wheel.mask(); maskAt = now; }   // TOJ: second disc onset (both on)
    else if (now - maskAt < B.holdMs) wheel.mask();
    else if (now - maskAt >= B.holdMs + B.timeout) { resp = 'timeout'; break; }
    else wheel.clear(false);
  }
  respond = null; setButtons(false); wheel.clear(false);
  const f = frameStats(ts, state.calib.nominalMs, cfg.maxGapMs);
  const rateOk = !(f.medianHz < cfg.minHz) && !(f.medianHz > cfg.maxHz);
  // 0.1.45 (Barna: "If frame durations do not match the intended, use the duration actually shown rather than dropping
  // the measurement"): a frame drawn in the callback at ts[i] reaches the screen at the vsync that starts the next
  // callback, so the figure is on screen from ~ts[1] to ~ts[N + 1]. That span, in whole display frames, is the
  // duration used for the trial (shownFrames); a dropped frame no longer makes the trial invalid. Only an incomplete
  // trial (answer impossible before the mask, interruption) or a wrong refresh rate does.
  const complete = ts.length === N + 2;
  const shownMs = complete ? ts[N + 1] - ts[1] : NaN;
  const shownFrames = complete ? Math.max(1, Math.round(shownMs / state.calib.nominalMs)) : undefined;
  const frameOk = rateOk && complete;
  const rec = state.session.record({
    response: resp, rtMs: (resp === 'cw' || resp === 'ccw') ? respAt - maskAt : null,
    stimMs: shownMs, shownFrames, frames: { ...f, intervals: undefined },
    frameOk, frameTimes: ts.map(v => Math.round(v * 100) / 100),
  });
  setBar('bar', progressShare(state.session.attempts, state.session.total));
  await wait(cfg.iti, () => wheel.clear(false));
  return { rec, rateOk };
}

// ---------- 0.1.62 progress bar and breaks (D69; js/pacing.js) ----------
let barOn = false;   // only in the test itself, not in the demo or the practice
function setBar(id, share) { $(id).firstElementChild.style.width = `${Math.round(share * 1000) / 10}%`; }
const LATE_TAP_MS = 800;   // a late or double tap meant for the last trial must not press the button of the new screen
function tapOn(id) {
  const b = $(id); b.disabled = true;
  setTimeout(() => { b.disabled = false; }, LATE_TAP_MS);
  return new Promise(r => { b.onclick = () => { b.onclick = null; r(); }; });
}
/** self-paced break number i; returns its length in ms */
async function takeBreak(i) {
  const t0 = performance.now();
  $('break-msg').textContent = t('breakMsg', { i, n: cfg.breaks + 1 });
  setBar('break-bar', progressShare(state.session.attempts, state.session.total));
  show('scr-break');
  await tapOn('btn-break-go');
  return performance.now() - t0;
}

async function runOne(t) {
  if (BRIEF) return runOneIt(t);
  setButtons(false);
  await waitLandscape();
  wheel.clear(true);
  // Every DOM/style change happens at fixation onset, not with the first wheel frame (v0.1.4 lost one frame in
  // 11 of 61 S22 presentations). During the fixation the cross is redrawn every frame, so the canvas is already
  // producing a frame per vsync when the wheel starts.
  setButtons(true);
  layoutChanged = false;
  await wait(cfg.fixation, () => wheel.clear(true));
  wheel.draw(t.startPhase);   // warm-up: the first wheel draw of the trial is done once, hidden by the clear below
  wheel.clear(true);
  const ts = []; let t0 = null, resp = null, respAt = null;
  respond = (r, at) => { if (t0 !== null && resp === null) { resp = r; respAt = at; } };
  for (;;) {
    const now = await raf();
    if (state.aborted) { resp = 'aborted'; break; }
    if (layoutChanged) { resp = 'interrupted'; break; }   // rotated / resized mid-trial: shown again later
    if (resp) break;
    if (t0 === null) t0 = now;
    const el = now - t0;
    if (el >= cfg.timeout) { resp = 'timeout'; break; }
    // 0.1.25 (Barna's S22 run 10:14: ~3 s after the last touch the Samsung panel falls to 60 Hz, the wheel then
    // moves twice its planned step per frame and looks clearly different): after `dropStop` missed frames in a row
    // the wheel is taken away and shown again later (reason refresh_drop), instead of showing a wrong stimulus.
    if (cfg.dropStop > 0 && missedInARow([...ts, now], cfg.maxGapMs) >= cfg.dropStop) { resp = 'refresh_drop'; break; }
    // 0.1.31 probe wheels are frame-locked: a whole number of half-period steps, so both directions draw identical frames
    wheel.draw(t.frameLocked ? t.startPhase + t.dir * t.dpf * Math.round(el / state.calib.nominalMs)
      : t.startPhase + t.dir * t.speed * el / 1000);
    ts.push(now);
  }
  respond = null; setButtons(false); wheel.clear(false);
  const f = frameStats(ts, state.calib.nominalMs, cfg.maxGapMs);
  const rateOk = !(f.medianHz < cfg.minHz) && !(f.medianHz > cfg.maxHz);
  const frameOk = f.gaps === 0 && rateOk && ts.length > 1;
  const rec = state.session.record({
    response: resp, rtMs: (resp === 'cw' || resp === 'ccw') ? respAt - t0 : null,
    stimMs: ts.length ? ts[ts.length - 1] - t0 : 0, frames: { ...f, intervals: undefined },
    frameOk, frameTimes: ts.map(v => Math.round(v * 100) / 100),
  });
  // blank redrawn every frame: on adaptive-refresh panels (Galaxy S22 at 120 Hz) a static screen lets the panel
  // slow down, and speeding up again at wheel onset cost 75-85 ms in every 0.1.6 trial
  await wait(cfg.iti, () => wheel.clear(false));
  return { rec, rateOk };
}

async function runTrials() {
  if (running) return;
  running = true; state.aborted = false;
  wheel = BRIEF ? new B.Figure($('stim'), { fig: B.fig, mode: B.mode }) : makeWheel(cfg.stim, $('stim'), { contrast: cfg.contrast });
  wheel.setScale(state.pxPerMm);
  wheel.draw(0); wheel.clear(false);   // 0.1.31: builds the grating raster now, not at the first wheel
  drawArrows();
  const s = state.session;
  // speeds in deg/s follow the refresh rate measured in the last check (also after a pause), so every wheel moves
  // its planned deg/frame and none exceeds half the dot spacing per frame
  s.setHz(state.calib.hz);
  barOn = BRIEF && cfg.bar === 1;
  if (barOn) { $('progress').textContent = ''; setBar('bar', progressShare(s.attempts, s.total)); }
  let breakMs;   // length of the break just taken, stored with the next trial
  while (!s.done) {
    const due = BRIEF ? breakDue(s.attempts, s.total, cfg.breaks, state.breaksTaken) : 0;
    if (due) {
      breakMs = await takeBreak(due);
      state.breaksTaken = due;
      if (state.aborted) {   // the app was hidden during the break: check the display again, as after a pause
        state.breakMs = breakMs; running = false; barOn = false;
        requestFullscreenAndWakeLock(); runCheck('test'); return;
      }
      show('scr-test'); drawArrows(); setButtons(false);
      await wait(cfg.breakReadyMs, () => wheel.clear(true));   // time to look back at the centre
    }
    if (state.breakMs !== undefined) { breakMs = state.breakMs; state.breakMs = undefined; }
    const t = s.next();
    // counts every wheel shown, so it moves on every trial (0.1.17: no total, the interval protocol decides the
    // length as it goes)
    if (!barOn) $('progress').textContent = `${s.attempts.length + 1}`;
    const { rec, rateOk } = await runOne(t);
    if (breakMs !== undefined) { rec.breakBeforeMs = Math.round(breakMs); breakMs = undefined; }
    if (rec.reason === 'aborted' || !rateOk) {
      running = false; barOn = false;
      $('pause-msg').textContent = rec.reason === 'aborted'
        ? t('pauseHidden') : t('pauseRate', { hz: cfg.targetHz });
      show('scr-pause'); return;
    }
  }
  running = false; barOn = false;
  finish();
}
$('btn-resume').onclick = () => { requestFullscreenAndWakeLock(); runCheck('test'); };

// ---------- results ----------
function finish() {
  const { x, y, signed, left } = state.session.fitData();
  // fitted in deg/frame (Barna 0.1.17: primary measure); rpm values in the CSV are converted with the run's Hz
  try { state.fit = TOJ ? { ...tojResult(x, y, signed, left, cfg), hz: state.calib.hz } : IT ? { ...itEstimate(x, y, cfg), hz: state.calib.hz } : { ...firthLogit(x, y), units: 'dpf', hz: state.calib.hz }; }
  catch (e) { state.fit = { n: x.length, warnings: [`No fit: ${e.message}`], validCurve: false }; }
  saveHistory();
  try { wakeLock?.release(); } catch { /* ignore */ }
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* ignore */ }
  thanks(state.meta, state.session.attempts, state.fit);
}

// 0.1.62 (D69): thank-you screen with the place in the repeat schedule, then the result and upload screen. The same
// words whatever the result; only a failed quality check adds the request to repeat the run (it does not count).
async function thanks(meta, attempts, fit) {
  const lines = [], ok = runQc(meta, attempts, fit).valid;
  if (!ok) lines.push(t('qcFail'));
  if (PLAN) {
    const s = planStatus(logRun(planId(meta.userId), { at: meta.startedAt, ok }), cfg.planRuns, cfg.planGapDays);
    if (ok) lines.push(meta.planRun ? t('planRunDone', { k: meta.planRun, n: s.n }) : t('planExtra'));
    lines.push(planText(s));
  }
  $('thanks-plan').innerHTML = lines.join('<br>');
  show('scr-thanks');
  await tapOn('btn-thanks-go');
  renderResult(meta, attempts, fit);
}

const f2 = (v, d = 1) => num(v, d);   // 0.1.30: decimal comma in sv/nb/da/hu
function renderResult(meta, attempts, fit) {
  const valid = attempts.filter(a => a.valid);
  if (fit.units === 'itframes') return renderItResult(meta, attempts, fit, valid);
  if (fit.units === 'tojframes') return renderTojResult(meta, attempts, fit, valid);
  const ci = v => (Number.isFinite(v) ? f2(v, d) : t('open'));
  const dpf = fit.units === 'dpf', d = dpf ? 2 : 1, u = dpf ? t('unitDpf') : t('rpm');
  $('res-main').innerHTML = fit.validCurve
    ? `<div class="small">${t('res50')}</div><div class="est">${f2(fit.v50, d)} ${u}</div>`
      + (DEV ? `<div class="ci">${t('ci', { lo: ci(fit.v50lo), hi: ci(fit.v50hi), u: dpf ? t('unitDpfShort') : u })}</div>` : '')
      + (dpf ? `<div class="small">${t('rpmAt', { rpm: f2(fit.v50 * fit.hz / 6), hz: f2(fit.hz) })}</div>` : '')
    : `<div class="bad">${t('noV50')}</div>`;
  show('scr-result');          // plot needs the screen visible to know its size
  plot(valid, fit, meta);
  resultButtons(meta, attempts, fit);
}

// 0.1.35: inspection time result: IT in frames (75% correct) with its 95% credible interval, and in ms
function renderItResult(meta, attempts, fit, valid) {
  const ms = v => v * 1000 / (fit.hz || meta.calibHz || 60);
  // above the longest duration shown the estimate is an extrapolation: shown as "> max"
  let maxF = 30; try { maxF = JSON.parse(meta.protocol).itMaxFrames ?? 30; } catch { /* old record */ }
  const est = fit.it > maxF ? `> ${maxF}` : f2(fit.it, 1);
  $('res-main').innerHTML = fit.validCurve
    ? `<div class="small">${t('itRes')}</div><div class="est">${est} ${t('itFrames')}</div>`
      + (DEV ? `<div class="ci">${t('ci', { lo: f2(fit.itLo, 1), hi: f2(fit.itHi, 1), u: t('itFrames') })}</div>` : '')
      + `<div class="small">${t('itMs', { ms: fit.it > maxF ? `> ${f2(ms(maxF), 0)}` : f2(ms(fit.it), 0), hz: f2(fit.hz || meta.calibHz) })}</div>`
    : `<div class="bad">${t('itNoRes')}</div>`;
  show('scr-result');
  plotIt(valid, fit);
  resultButtons(meta, attempts, fit);
}

// 0.1.49 temporal order result: JND in frames (75% point beyond the PSS) and in ms; CI only with ?dev=1 (D49)
function renderTojResult(meta, attempts, fit, valid) {
  const ms = v => v * 1000 / (fit.hz || meta.calibHz || 60);
  let maxF = 20; try { maxF = JSON.parse(meta.protocol).tojMaxFrames ?? 20; } catch { /* old record */ }
  // 0.1.51 (Barna): primary = shortest absolute delay with 75% correct order (fit.thr); records of 0.1.49-0.1.50 have
  // only the JND/PSS fit and are shown as before
  if (fit.thr !== undefined) {
    const est = fit.thr > maxF ? `> ${maxF}` : f2(fit.thr, 1);
    $('res-main').innerHTML = fit.validCurve
      ? `<div class="small">${t('tojResAbs')}</div><div class="est">${est} ${t('itFrames')}</div>`
        + (DEV ? `<div class="ci">${t('ci', { lo: f2(fit.thrLo, 1), hi: f2(fit.thrHi, 1), u: t('itFrames') })}</div>`
          + `<div class="small">PSS ${f2(fit.pss, 1)} [${f2(fit.pssLo, 1)}; ${f2(fit.pssHi, 1)}]</div>` : '')
        + `<div class="small">${t('itMs', { ms: fit.thr > maxF ? `> ${f2(ms(maxF), 0)}` : f2(ms(fit.thr), 0), hz: f2(fit.hz || meta.calibHz) })}</div>`
      : `<div class="bad">${t('itNoRes')}</div>`;
    show('scr-result');
    plotIt(valid, fit, a => a.shownFrames ?? a.tojFrames, fit.thr);
    resultButtons(meta, attempts, fit);
    return;
  }
  const est = fit.jnd > maxF ? `> ${maxF}` : f2(fit.jnd, 1);
  $('res-main').innerHTML = fit.validCurve
    ? `<div class="small">${t('tojRes')}</div><div class="est">${est} ${t('itFrames')}</div>`
      + (DEV ? `<div class="ci">${t('ci', { lo: f2(fit.jndLo, 1), hi: f2(fit.jndHi, 1), u: t('itFrames') })}</div>`
        + `<div class="small">PSS ${f2(fit.pss, 1)} [${f2(fit.pssLo, 1)}; ${f2(fit.pssHi, 1)}]</div>` : '')
      + `<div class="small">${t('itMs', { ms: fit.jnd > maxF ? `> ${f2(ms(maxF), 0)}` : f2(ms(fit.jnd), 0), hz: f2(fit.hz || meta.calibHz) })}</div>`
    : `<div class="bad">${t('itNoRes')}</div>`;
  show('scr-result');
  plotToj(valid, fit);
  resultButtons(meta, attempts, fit);
}

/** P(answer "left first") against the signed SOA in frames (> 0 = left first), with the fitted curve */
function plotToj(valid, fit) {
  const c = $('res-plot'), dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
  c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const W = r.width, H = r.height, L = 40, B2 = 28, T = 10, Rm = 10;
  const sx = a => a.dir * (a.shownFrames ?? a.tojFrames);
  const hi = Math.max(5, ...valid.map(a => Math.abs(sx(a)))) + 1;
  const X = v => L + (v + hi) / (2 * hi) * (W - L - Rm), Y = p => T + (1 - p) * (H - T - B2);
  g.strokeStyle = '#999'; g.lineWidth = 1; g.font = '11px system-ui'; g.fillStyle = '#333';
  for (const p of [0, 0.5, 1]) { g.beginPath(); g.moveTo(L, Y(p)); g.lineTo(W - Rm, Y(p)); g.stroke(); g.fillText(f2(p, 1), 4, Y(p) + 4); }
  g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(1)); g.stroke();
  const step = hi > 24 ? 10 : 5;
  const axisW = g.measureText(t('tojAxis')).width + 12;
  for (let v = -Math.floor(hi / step) * step; v <= hi; v += step) if (X(v) < W - Rm - axisW) g.fillText(String(v), X(v) - 4, H - 8);
  g.textAlign = 'right'; g.fillText(t('tojAxis'), W - Rm, H - 8); g.textAlign = 'left';
  g.fillText(t('tojPLeft'), L + 4, T + 12);
  if (Number.isFinite(fit.jnd)) {
    g.strokeStyle = '#1b4f9c'; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 200; k++) { const v = -hi + 2 * hi * k / 200, p = pLeft(v, fit.jnd, fit.pss, fit.lapse);
      k ? g.lineTo(X(v), Y(p)) : g.moveTo(X(v), Y(p)); }
    g.stroke();
    if (fit.validCurve) { g.strokeStyle = '#d00'; g.setLineDash([4, 3]);
      for (const v of [fit.pss - fit.jnd, fit.pss + fit.jnd]) { g.beginPath(); g.moveTo(X(v), Y(0)); g.lineTo(X(v), Y(1)); g.stroke(); }
      g.setLineDash([]); }
  }
  const bins = new Map();
  for (const a of valid) { const v = sx(a); if (!bins.has(v)) bins.set(v, []); bins.get(v).push(a.response === 'cw' ? 1 : 0); }
  g.fillStyle = '#000';
  for (const [x, m] of bins) {
    const p = m.reduce((q, v) => q + v, 0) / m.length;
    g.beginPath(); g.arc(X(x), Y(p), 2 + 1.5 * Math.sqrt(m.length), 0, 2 * Math.PI); g.fill();
  }
}

function plotIt(valid, fit, xOf = a => a.itFrames, est = fit.it) {   // 0.1.51: also TOJ (|delay|, fit.thr)
  // 0.1.52: TOJ records without a slope use the one-parameter TOJ curve (pAbs); 0.1.51 TOJ records and IT the IT model
  const curve = fit.measure === 'abs75toj' ? v => pAbs(v, est, fit.lapse) : v => pCorrect(v, est, fit.slope, fit.lapse);
  const c = $('res-plot'), dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
  c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const W = r.width, H = r.height, L = 40, B = 28, T = 10, Rm = 10;
  const hi = Math.max(10, ...valid.map(xOf)) + 1;
  // log axis in frames: thresholds of young and old people differ by a factor, not a difference
  const X = v => L + Math.log(v / 0.8) / Math.log(hi / 0.8) * (W - L - Rm), Y = p => T + (1 - p) * (H - T - B);
  g.strokeStyle = '#999'; g.lineWidth = 1; g.font = '11px system-ui'; g.fillStyle = '#333';
  for (const p of [0.5, 0.75, 1]) { g.beginPath(); g.moveTo(L, Y(p)); g.lineTo(W - Rm, Y(p)); g.stroke(); g.fillText(f2(p, 2), 4, Y(p) + 4); }
  for (const v of [1, 2, 5, 10, 20, 50].filter(v => v < hi && X(v) < W - Rm - 60)) g.fillText(String(v), X(v) - 3, H - 8);
  g.textAlign = 'right'; g.fillText(t('itFrames'), W - Rm, H - 8); g.textAlign = 'left';
  g.fillText(t('itPCorrect'), L + 4, T + 12);
  if (Number.isFinite(est)) {
    g.strokeStyle = '#1b4f9c'; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 100; k++) { const v = 0.8 * Math.pow(hi / 0.8, k / 100), p = curve(v);
      k ? g.lineTo(X(v), Y(Math.max(p, 0.4))) : g.moveTo(X(v), Y(Math.max(p, 0.4))); }
    g.stroke();
    if (fit.validCurve) { g.strokeStyle = '#d00'; g.setLineDash([4, 3]);
      g.beginPath(); g.moveTo(X(est), Y(0.5)); g.lineTo(X(est), Y(1)); g.stroke(); g.setLineDash([]); }
  }
  const bins = new Map();
  for (const a of valid) { const x = xOf(a); if (!bins.has(x)) bins.set(x, []); bins.get(x).push(a.match); }
  g.fillStyle = '#000';
  for (const [x, m] of bins) {
    const p = m.reduce((s, v) => s + v, 0) / m.length;
    g.beginPath(); g.arc(X(x), Y(Math.max(p, 0.4)), 2 + 1.5 * Math.sqrt(m.length), 0, 2 * Math.PI); g.fill();
  }
}

function resultButtons(meta, attempts, fit) {
  meta = { ...meta, deviceId: meta.deviceId ?? DEVICE_ID };   // runs saved before 0.1.21 were made on this phone
  qcNotice(meta, attempts, fit);
  const base = runBase(meta);
  showUpload(meta);
  const trialsCsv = () => toCsv(TRIAL_COLS, trialRows(meta, attempts, fit));
  $('btn-csv').onclick = () => download(`${base}_trials.csv`, trialsCsv());
  $('btn-frames').onclick = () => download(`${base}_frames.csv`, toCsv(FRAME_COLS, frameRows(meta, attempts)));
  const canShare = navigator.canShare?.({ files: [new File(['x'], 'x.csv', { type: 'text/csv' })] });
  $('btn-share').hidden = !canShare;
  $('btn-share').onclick = async () => {
    try { await navigator.share({ files: [new File([trialsCsv()], `${base}_trials.csv`, { type: 'text/csv' }),
      new File([toCsv(FRAME_COLS, frameRows(meta, attempts))], `${base}_frames.csv`, { type: 'text/csv' })], title: base }); }
    catch { /* cancelled */ }
  };
}

// 0.1.57 (D64): run quality check. A failed run says so under the estimate ("repeat the test"); with ?dev=1 every
// flag is listed. Always shown: "For research use only" (no diagnostic claim until the app is a medical device).
function qcNotice(meta, attempts, fit) {
  const qc = runQc(meta, attempts, fit), el = $('res-main');
  if (!qc.valid) el.insertAdjacentHTML('beforeend', `<div class="bad" id="qc-fail">${t('qcFail')}</div>`);
  if (DEV) el.insertAdjacentHTML('beforeend', `<div class="small" id="qc-flags">QC v${qc.version}: ${qc.valid ? 'valid' : 'NOT valid'}${qc.flags.length ? ` · ${flagString(qc)}` : ''}</div>`);
  el.insertAdjacentHTML('beforeend', `<div class="small ruo">${t('researchOnly')}</div>`);
}

// 0.1.24 (Barna): download / share buttons are a manual fallback, hidden from testers. Shown with ?admin=1, or by
// pressing the result text for 1 s (press again for 1 s to hide). Without an upload URL they are always shown.
const ADMIN = new URLSearchParams(location.search).has('admin');
$('fallback').hidden = !(ADMIN || !UPLOAD.url);
{
  let t = null;
  const start = () => { clearTimeout(t); t = setTimeout(() => { $('fallback').hidden = !$('fallback').hidden; navigator.vibrate?.(30); }, 1000); };
  const stop = () => clearTimeout(t);
  const el = $('res-main');
  el.addEventListener('pointerdown', start);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, stop);
  el.addEventListener('contextmenu', e => e.preventDefault());
}

function plot(valid, fit, meta) {
  const c = $('res-plot'), dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
  c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const W = r.width, H = r.height, L = 40, B = 28, T = 10, Rm = 10;
  // x axis in the fit's unit: deg/frame (0.1.17) or rpm (older results). Speeds are continuous since 0.1.17, so the
  // points show the match share per bin (0.5 deg/frame or 10 rpm) at the bin's mean speed.
  const dpf = fit.units === 'dpf', hz = fit.hz || meta.calibHz || 120;
  const xOf = a => (dpf ? (a.dpf ?? a.speed / hz) : (fit.units === 'rpm' ? rpm(a.speed) : a.speed));
  const bw = dpf ? 0.5 : 10, unit = dpf ? t('unitDpfShort') : t('rpm');
  const bins = new Map();
  for (const a of valid) { const k = Math.floor(xOf(a) / bw); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(a); }
  const all = valid.map(xOf);
  const lo = Math.max(0, Math.min(...all) - bw / 2), hi = Math.max(...all) + bw / 2;
  const X = v => L + (v - lo) / (hi - lo) * (W - L - Rm), Y = p => T + (1 - p) * (H - T - B);
  g.strokeStyle = '#999'; g.lineWidth = 1; g.font = '11px system-ui'; g.fillStyle = '#333';
  for (const p of [0, 0.5, 1]) { g.beginPath(); g.moveTo(L, Y(p)); g.lineTo(W - Rm, Y(p)); g.stroke(); g.fillText(f2(p, p === 0.5 ? 1 : 0), 8, Y(p) + 4); }
  g.fillText(`${f2(lo, dpf ? 1 : 0)}`, L - 4, H - 8); g.textAlign = 'right'; g.fillText(`${f2(hi, dpf ? 1 : 0)} ${unit}`, W - Rm, H - 8); g.textAlign = 'left';
  g.fillText(t('pMatch'), L + 4, T + 12);
  if (fit.b1 !== undefined && Number.isFinite(fit.b1)) {
    g.strokeStyle = '#1b4f9c'; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 100; k++) { const v = lo + (hi - lo) * k / 100; const p = 1 / (1 + Math.exp(-(fit.b0 + fit.b1 * v)));
      k ? g.lineTo(X(v), Y(p)) : g.moveTo(X(v), Y(p)); }
    g.stroke();
    if (fit.validCurve && fit.v50 >= lo && fit.v50 <= hi) { g.strokeStyle = '#d00'; g.setLineDash([4, 3]);
      g.beginPath(); g.moveTo(X(fit.v50), Y(0)); g.lineTo(X(fit.v50), Y(1)); g.stroke(); g.setLineDash([]); }
  }
  g.fillStyle = '#000';
  for (const at of bins.values()) {
    const v = at.reduce((s, a) => s + xOf(a), 0) / at.length, p = at.reduce((s, a) => s + a.match, 0) / at.length;
    g.beginPath(); g.arc(X(v), Y(p), 2 + 1.5 * Math.sqrt(at.length), 0, 2 * Math.PI); g.fill();
  }
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
}

// ---------- upload to GitHub (0.1.20; pressing the button = consent; failed sends retried at next start) ----------
function histEntry(h, startedAt) { return h.find(s => s.meta.startedAt === startedAt); }
function setUploadState(startedAt, upload) {
  const h = loadHistory(), s = histEntry(h, startedAt);
  if (!s) return; s.upload = upload;
  try { localStorage.setItem(LS_HIST, JSON.stringify(h)); } catch { /* full: state not kept */ }
}
function upText(u) {
  if (!u) return t('upConsent');
  if (u.status === 'done') return t('upDone', { at: new Date(u.at).toLocaleString(LANG) });
  if (u.status === 'sending') return t('uploading');
  // errors are stored in English (history); translated when shown
  const err = u.error === 'timeout' ? t('errTimeout') : u.error === 'no connection' ? t('errNoConn') : u.error;
  return t('upPending', { err });
}
let shownRun = null;
function showUpload(meta) {
  shownRun = meta.startedAt;
  const on = !!UPLOAD.url;
  $('btn-upload').hidden = !on; $('up-status').hidden = !on;
  if (!on) return;
  const u = histEntry(loadHistory(), meta.startedAt)?.upload;
  $('up-status').textContent = upText(u);
  $('btn-upload').disabled = u?.status === 'done';
  $('btn-upload').textContent = u?.status === 'done' ? t('uploaded') : t('upload');
  $('btn-upload').onclick = () => uploadRun(meta.startedAt);
}
const sendingNow = new Set();
async function uploadRun(startedAt) {
  if (!UPLOAD.url || sendingNow.has(startedAt)) return;
  const s = histEntry(loadHistory(), startedAt);
  if (!s) { if (shownRun === startedAt) $('up-status').textContent = t('upGone'); return; }
  sendingNow.add(startedAt);
  if (shownRun === startedAt) { $('up-status').textContent = upText({ status: 'sending' }); $('btn-upload').disabled = true; }
  const res = await postRun(UPLOAD.url, buildPayload(UPLOAD.key, s.meta, s.attempts, s.fit, DEVICE_ID));
  sendingNow.delete(startedAt);
  setUploadState(startedAt, res.ok ? { status: 'done', at: new Date().toISOString() }
    : { status: 'pending', error: res.error, at: new Date().toISOString() });
  if (shownRun === startedAt && !$('scr-result').hidden) showUpload(s.meta);
}
async function retryPending() {
  if (!UPLOAD.url) return;
  for (const s of loadHistory()) if (s.upload?.status === 'pending' || s.upload?.status === 'sending') await uploadRun(s.meta.startedAt);
}
setTimeout(retryPending, 3000);
window.addEventListener('online', retryPending);

// ---------- history (this phone only) ----------
function loadHistory() { try { return JSON.parse(localStorage.getItem(LS_HIST)) ?? []; } catch { return []; } }
function saveHistory() {
  const h = loadHistory();
  h.unshift({ meta: state.meta, attempts: state.session.attempts, fit: state.fit });
  while (h.length) {
    try { localStorage.setItem(LS_HIST, JSON.stringify(h)); return; }
    catch { h.pop(); }   // storage full: drop the oldest session
  }
}
$('btn-history').onclick = () => {
  const ul = $('hist-list'); ul.innerHTML = '';
  const h = loadHistory();
  if (!h.length) ul.innerHTML = `<li>${t('noSessions')}</li>`;
  h.forEach((s) => {
    const li = document.createElement('li');
    li.textContent = s.fit?.units === 'tojframes'
      ? `${s.meta.userId} · ${new Date(s.meta.startedAt).toLocaleString(LANG)} · TOJ ${f2(s.fit.thr ?? s.fit.jnd, 1)} ${t('itFrames')}`
      : s.fit?.units === 'itframes'
      ? `${s.meta.userId} · ${new Date(s.meta.startedAt).toLocaleString(LANG)} · IT ${f2(s.fit.it, 1)} ${t('itFrames')}`
      : `${s.meta.userId} · ${new Date(s.meta.startedAt).toLocaleString(LANG)} · v50 ${s.fit?.units === 'dpf' ? `${f2(s.fit.v50, 2)} ${t('unitDpfShort')}` : `${f2(s.fit?.units === 'rpm' ? s.fit.v50 : rpm(s.fit?.v50))} ${t('rpm')}`}`;
    if (UPLOAD.url) li.textContent += ` · ${t(s.upload?.status === 'done' ? 'histUploaded' : 'histNotUploaded')}`;
    const b = document.createElement('button'); b.className = 'secondary'; b.textContent = t('openBtn');
    b.onclick = () => renderResult(s.meta, s.attempts, s.fit);
    li.appendChild(b); ul.appendChild(li);
  });
  show('scr-history');
};
$('btn-hist-back').onclick = () => show('scr-start');
$('btn-new').onclick = () => { state.userId = null; showUser('known'); show('scr-start'); };
