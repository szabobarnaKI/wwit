# Temporal Resolution Test: project handbook (start here)

**Who this is for.** A new researcher (for example a PhD student) who takes over the project without having been part
of it. Read this file first; it explains what the app is for, how it works, why it looks the way it does, where it
stands, and what has to happen next. For details it links to the existing documents instead of repeating them.

**Keep it current.** This handbook describes app version **0.1.62** (preview since 2026-12-24; live is still **0.1.61**, without the
progress bar, breaks, thank-you screen and repeat schedule). Every change to the app
must update this file in the same commit (see [Section 11](#11-maintaining-this-handbook)).

Repository: `szabobarnaKI/wwit` (public; the name is historical, from "Wagon Wheel Illusion Test").
Live app: https://szabobarnaki.github.io/wwit/ . Principal investigator (PI): Barna Szabó.

Contents

1. [Purpose](#1-purpose)
2. [Background: why this design](#2-background-why-this-design)
3. [The design in brief](#3-the-design-in-brief)
4. [Important features](#4-important-features)
5. [Architecture and code map](#5-architecture-and-code-map)
6. [Development workflow](#6-development-workflow)
7. [Current state and pilot findings](#7-current-state-and-pilot-findings)
8. [Recommended test steps](#8-recommended-test-steps)
9. [Planned next steps and development directions](#9-planned-next-steps-and-development-directions)
10. [What is needed to make it a diagnostic medical tool](#10-what-is-needed-to-make-it-a-diagnostic-medical-tool)
11. [Maintaining this handbook](#11-maintaining-this-handbook)
12. [Document map](#12-document-map)
13. [Key references](#13-key-references)

---

## 1. Purpose

The app measures **visual temporal resolution**, i.e. how much viewing time the visual system needs to take in
simple information, on an ordinary smartphone, without special hardware and without installation.

- **Scientific aim.** Grade the **severity of neural (cognitive and perceptual) effects of heart disease**, mainly in
  **elderly patients**. Heart failure is associated with cognitive impairment, with processing speed among the most
  affected domains (Vogels et al. 2007; Connors et al. 2021). There is **no reference standard** for this construct,
  so validity has to be built from construct, known-groups, convergent and responsiveness evidence
  ([study_questions.md](study_questions.md), D1).
- **Status.** **Research use only, not for diagnosis.** The label is shown on the start and result screens. A move to
  a regulated medical device (EU MDR) is a possible later goal, and all development is already steered towards it
  ([Section 10](#10-what-is-needed-to-make-it-a-diagnostic-medical-tool)).
- **Primary outcome.** **Inspection time (IT)**: the presentation time, in display frames (and ms), at which the person
  is 75% correct in a masked two-line length discrimination. A second test, a **visual temporal order judgement
  (TOJ)**, is built in as an alternative measure.

## 2. Background: why this design

The full reasoning, with references, is in [design.md Section 2](design.md#2-why-inspection-time-the-history-of-the-measure).
The short version:

1. **Wagon wheel illusion first (0.1.0-0.1.34, abandoned).** The project started as a rotating-wheel test (speed at
   which perceived rotation reverses). It failed on phones for a physical reason: a 60 Hz screen can show temporal
   frequencies only up to 30 Hz (Nyquist), below the healthy temporal limit, so healthy people were at the display's
   ceiling; the dot wheel's threshold (~12 degrees per frame) was set by the pattern geometry, not the observer.
   120 Hz could not be held by any web method for more than ~3 s after a touch (Galaxy S22). Low contrast or brief
   wheels would have helped but are unsuitable for elderly patients. Evidence: [reversal_vs_guess.md](reversal_vs_guess.md),
   [journal.md](journal.md), decisions D1-D42 in [handoff.md](handoff.md). Still runnable with `?test=0`.
2. **Lesson that shapes everything since:** on a phone, test **"how much time do you need"** (thresholds of several
   frames, no ceiling) rather than **"up to which rate can you follow"** (capped at 30 Hz).
3. **Masked inspection time chosen (0.1.35, D43).** A literature review (2026-12-15) ranked masked IT first: long
   literature on ageing, MCI and clinical groups, untimed answer (independent of motor speed), full-contrast
   stimuli, 2-alternative answer. TOJ ranked second (D44) and was built later (0.1.49, D56). Critical flicker fusion
   is impossible at 60 Hz. The review document is private (Claude Doc, ask the PI for access).
4. **Elderly target users** drove the ergonomics: black on white, 3 mm lines, half-screen tap targets, untimed
   answers, no scrolling, five languages, optional practice with an animated demonstration.

## 3. The design in brief

Exact parameters and the reason for each are in [design.md](design.md) (Sections 3-18 for IT, Section 22 for TOJ;
parameter table in Section 18; all defaults in `js/config.js`). Summary of the defaults in 0.1.62:

**Platform.** Static web page (HTML/JS, no server code) in Android Chrome or iPhone Safari, landscape, full screen,
white background. Refresh rate measured before every run; only **55-65 Hz** accepted (phones at 90/120 Hz are asked to
switch to 60 Hz, D34). Stimulus sizes in **millimetres** from device tables (iPhone table, Android model + ppi table);
**no user calibration step** (PI decision, D4).

**Inspection time (default, `?test=1` or plain link).**

| Element | Default |
|---|---|
| Trial | fixation 1000 ms, target N frames, backward mask 500 ms, untimed answer (timeout 30 s), ITI 500 ms |
| Figure | open Lambda/Pi figure: long line 30 mm, short line 25 mm, 3 mm wide, each turned 12 deg outwards, black on white |
| Fixation | 6 mm bull's-eye with cross hair, whole trial (Thaler et al. 2013) |
| Mask | solid black rectangle over the whole figure (0.1.61, D68); 0.1.59 random check patch (~2x easier on iPhones); before: two zig-zag bars, which could be read as SS runes |
| Answer | tap the left or right half of the screen (pictures of the two figures as buttons) |
| Trials | 80 = 2 warm-up (24 frames) + 78 main; every 16th main trial "easy" (24 frames); rest placed by Psi-marginal over 1-30 frames (Prins 2013); long side balanced at every duration (0.1.58) |
| Pacing | grey progress bar between trials (no right/wrong information); 2 self-paced breaks, after 27 and 53 trials (0.1.62, D69) |
| Repeat schedule | 3 runs per person on 3 different days; shown on the start and thank-you screens, not enforced (0.1.62, D69) |
| Model | P(correct) = 1/2 + (1/2 - lapse) / (1 + exp(-b (ln x - ln a))); IT = a (75% point); slope 1-10 and lapse 0-0.06 marginalised |
| Result | posterior median of a in frames and ms; 95% credible interval stored (shown only with `?dev=1`) |
| Practice | optional: 3 animated example rounds (hand taps the right answer), then 6 slow trials 90 -> 24 frames with feedback; not scored |

**Visual TOJ (`?test=2`; offset variant `?test=2&tojMode=1`).** Two black 10 mm discs in rings 20 mm left/right of
fixation; the second appears N frames after the first (SOA 1-20 frames), both stay 500 ms; the person taps the side
that came first. 80 trials (4 warm-up + 76; every 8th easy at 15 frames). Primary result since 0.1.52 (D59): T, the
|SOA| at 75% correct order from a one-parameter curve P = lapse/2 + (1 - lapse) / (1 + 3^(-|SOA|/T)); JND/PSS kept as
secondary. See [design.md Section 22](design.md#22-second-test-visual-temporal-order-judgement-toj-test2).

**Draft Methods paragraph:** [design.md Section 21](design.md#21-draft-methods-paragraph) (update the version and
easy-trial wording to the frozen release you use).

## 4. Important features

- **Frame-locked timing with proof.** Durations are whole display frames drawn in `requestAnimationFrame`; every
  frame timestamp is logged (frames CSV), and each trial is scored at the duration **actually shown** (D51). Runs with
  < 90% frame-exact trials fail QC.
- **Run quality control** (`js/qc.js`, QC_VERSION 1): fail flags INCOMPLETE, FRAME_TIMING, REFRESH_RATE, EASY_ERRORS,
  NO_ESTIMATE; warn flags such as SIDE_BIAS, FLOOR, CEILING, SIZE_ESTIMATED, SETTINGS_CHANGED. Failed runs tell the
  person to repeat the test. Limits: [regulatory/qc_limits.md](regulatory/qc_limits.md).
- **Traceability.** Every CSV row carries `app_version`, `build_hash` (fingerprint of the shipped files), URL
  overrides and the full protocol as JSON; frozen study releases under `release/<version>/` with a git tag.
- **URL overrides for piloting.** Any `js/config.js` key can be set in the link (e.g. `?itShortMm=20&itTrials=60`);
  overrides are recorded and raise a QC warning.
- **Validated numerics.** Psi placement and the IT/TOJ estimates are checked against independent Python references
  (`tools/it_ref.py`, `tools/toj_ref.py`, `tools/psi_ref.py`; Firth for the old wheel: `tools/firth_ref.py`,
  optional Stata check `tools/firth_check.do`) to 1e-7 in `npm test`.
- **Data handling.** Results stay on the phone until the person presses **Upload** (= consent to send). A Cloudflare
  Worker writes them, never overwriting, to the **private** repository `szabobarnaKI/wwit-data`
  (`runs/<participant ID>/<phone ID>/`). The public code holds no credentials. Setup:
  [tools/upload-worker/SETUP.md](../tools/upload-worker/SETUP.md); options considered:
  [auto_upload_options.md](auto_upload_options.md). Downloads are hidden (long-press the result or `?admin=1`).
- **Identity.** Typed or QR-scanned participant ID, remembered per phone; random 8-character phone ID (D31).
- **Languages.** English, Swedish, Norwegian (Bokmål), Danish, Hungarian (`js/i18n.js`), flag picker, `?lang=xx`.
- **Pacing and repeat schedule (0.1.62, preview).** Neutral progress bar, planned breaks, thank-you screen, and a plan of
  3 runs on 3 days kept on the phone (`js/pacing.js`, `js/plan.js`). A run that fails QC does not count. The app cannot
  send reminders. CSV: `break_before_ms`, `run_no`, `plan_run` (empty = extra run), `prev_run_h`.
- **Pause and resume.** Leaving the app or a refresh-rate change pauses the run; interrupted trials are repeated.
- **Not yet live:** QR session codes (0.1.56, branch `qr-session`: a QR code carries study, participant ID, settings
  and upload target name; generator page `qr.html`). Preview: https://szabobarnaki.github.io/wwit/preview/qr-session/

## 5. Architecture and code map

No build step and no framework: plain ES modules served as static files by GitHub Pages.

| File | Role |
|---|---|
| `index.html`, `css/app.css` | screens and layout |
| `js/app.js` | UI flow, display check, run loop, pause/resume, result screen, demo and practice |
| `js/config.js` | all defaults (every key overridable in the URL), APP_VERSION, upload targets |
| `js/it.js` | IT figure, Psi placement, grid posterior and estimate |
| `js/toj.js` | TOJ stimulus, placement and estimates |
| `js/psi.js`, `js/trials.js`, `js/firth.js`, `js/wheel.js` | wagon-wheel test (legacy, `?test=0`) |
| `js/pacing.js`, `js/plan.js` | progress bar and breaks within a run; repeat schedule across runs |
| `js/qc.js` | run QC verdict and flags |
| `js/framestats.js` | per-trial frame statistics |
| `js/screensize.js` | physical scale from device tables (`ANDROID_PPI`, iPhone table) |
| `js/csv.js`, `js/upload.js` | CSV export and upload |
| `js/build.js` | build fingerprint, written by `tools/stamp_build.mjs` |
| `js/i18n.js`, `js/flags.js` | texts and language picker |
| `js/qrpayload.js`, `vendor/jsQR.js` | QR participant codes (jsQR, Apache-2.0) |
| `tests/*.test.mjs`, `tests/fixtures/` | automated tests (`npm test`, Node 20+) |
| `tools/` | Python references, simulations (`sim_protocol.mjs`, `sim_flip.mjs`), preview/release scripts, upload Worker |

Branches: `main` (served by Pages) and `web-app` are kept identical; feature work happens on topic branches and is
shown to the PI as previews before it goes to `main`.

## 6. Development workflow

1. **Before any change** read [regulatory/README.md](regulatory/README.md) (11 standing rules) and the top of
   [handoff.md](handoff.md) (current versions, next free version and decision number).
2. Work on a topic branch; bump `APP_VERSION` in `js/config.js`; record the decision as `D<n>` in `handoff.md`.
3. Run `node tools/stamp_build.mjs` after changing any shipped file, then `npm test` (fails if the stamp is stale).
4. Numerical changes: update the Python reference in `tools/` and the fixtures, so JS and Python still agree.
5. Update the records: `change_log.md` (measurement-relevant?), `requirements.md` (REQ + test), `risk_log.md`,
   `qc_limits.md` if QC changes, [design.md](design.md) if the design changes, and **this handbook**.
6. **Preview** for the PI: `sh tools/publish_preview.sh <branch>` on `main`, push `main` and `web-app`; link
   `https://szabobarnaki.github.io/wwit/preview/<branch>/` (same origin, upload works).
7. **Deploy** only after the PI's go-ahead: merge to `main`, push `main` and `web-app`.
8. **Study data** only from a frozen release: `sh tools/publish_release.sh <version>` (folder `release/<version>/`,
   tag `v<version>`). The root URL changes and is for development.
9. **Privacy:** never put participant names, tester data or health data in this public repository; analyses of
   pilot runs live in the private data repository or the PI's project files.

Local run: `python3 -m http.server` in the repo root and open `http://localhost:8000/` (camera/QR and full screen
need HTTPS on a phone). Useful switches: `?dev=1` (credible interval, QC flags), `?admin=1` (downloads),
`?test=0|1|2`, `?lang=hu`, `?demo=0`.

## 7. Current state and pilot findings

State on 2026-12-19 (details and dates: top of [handoff.md](handoff.md)):

- **Live (`main` = `web-app`): 0.1.61** (IT mask = solid black rectangle, D68; needs ABBA bridging vs `?itMask=0`). Before it **0.1.59** (IT noise mask instead of the lightning bars, D66; IT values from 0.1.59 on are not pooled with earlier runs without a bridging check). Before it **0.1.58** (IT long side balanced at every duration, D65) and **0.1.57.** IT default with 6 easy trials (0.1.54, D61), hand demo before practice
  (0.1.55, D62), build hash + run QC + research-use label (0.1.57, D64). TOJ at 80 trials with the one-parameter
  curve (0.1.52-0.1.53, D59-D60).
- **On branches, not live:** 0.1.62 progress bar, breaks, thank-you screen, repeat schedule (`progress-breaks`, D69,
  preview); 0.1.60 leg-strip
  mask (`solid-mask`, D67, rejected: motion cue);
  0.1.56 QR session codes (`qr-session`); 0.1.28 calibrated CI for the wheel
  (`ci-calibration`); 0.1.33/0.1.34 brief/dim grating (`grating-stimulus`). Next free version 0.1.63, next decision D70.
- **Pilot evidence so far (development only, not study evidence):**
  - IT: a young developer is off the 1-frame floor only with the 25 mm short line (about 2 frames at first, close to
    1 frame after practice, i.e. a practice effect); first older testers were clearly slower and well inside the
    1-30 frame range, with a stable person-specific side bias when unsure. Runs cut to 40 trials varied much less
    than the per-run credible interval suggests (the interval overstates run-to-run scatter).
  - TOJ: the young developer is at the 1-frame floor in both onset and offset variants; older testers' repeats
    varied widely, so TOJ is currently **less repeatable than IT**; that is why it went back to 80 trials.
  - Phones: Galaxy S22 (OLED) frame-exact; iPhones (375 x 667 CSS px) 0-2 off-by-one trials per run.
  - Raw runs: `szabobarnaKI/wwit-data` (private). Pilot analyses are kept privately by the PI; ask for access.
- **Main goal set by the PI: reproducibility.** The IT slope must come from the current run only, never fixed from
  pooled data (D61). The trial count will be chosen after 2-3 runs from more people, by cutting real 80-trial runs to
  40/60/80 trials (Psi is nested, so a cut run equals a real shorter run).

## 8. Recommended test steps

**A. Every code change (developer).**
1. `npm test` (all tests pass; build stamp fresh).
2. Headless or desktop browser run at 60 Hz with `?dev=1` through start, demo, practice, a full run and the result:
   no console errors, no scrolling on any screen in all five languages, CSV columns present.
3. For timing-related changes: check the frames CSV (planned vs shown frames, `dropped_frames`).

**B. Before a version is used for study data (verification of a frozen release).**
1. Timing on each study phone model: **photodiode** or **slow-motion video** (240 fps) of 1, 2, 3 and 6-frame
   targets; compare with the logged frames (open item B6; required by regulatory rule 6).
2. Physical size: ruler check of the figure on each phone model (open item B3, risk R2); add Android models to
   `ANDROID_PPI` in `js/screensize.js`.
3. QC limits: re-run `js/qc.js` over all pilot runs and confirm that sensible runs pass and disturbed ones fail.
4. Usability with 5-10 older adults (formative, IEC 62366-1): task understood, use errors, time; write them down.

**C. Psychometric studies (in order; full list with rationale in [study_questions.md](study_questions.md)).**
1. **Test-retest reliability**: same day and 1-2 weeks apart, same phone; ICC (Koo & Li 2016), SEM, smallest
   detectable change, practice effect across sessions; check whether the credible interval reflects real spread.
2. **Trial count**: from those runs, cut to 40/60/80 trials (`it_trial_count_sim/trunc.py` in the PI's analysis files).
3. **Device effects**: same people on 2-3 phone models (OLED vs LCD), brightness, viewing distance.
4. **Age norms** in healthy adults, by decade, on the frozen version.
5. **Known-groups validity**: heart failure (by severity, e.g. NYHA class) vs age-matched controls.
6. **Convergent and discriminant validity**: processing-speed and cognitive tests (e.g. Digit Symbol, Trail Making,
   MoCA), visual acuity and contrast sensitivity as confounders.
7. **Responsiveness**: change after treatment or decompensation/recompensation.
8. **Prognostic value** (later).
Plan measurement-property studies with the COSMIN taxonomy (Mokkink et al. 2010) and quality criteria (Terwee et al.
2007). Pre-register each study and fix the analysis plan (study question G4).

## 9. Planned next steps and development directions

Near term (open items from [handoff.md](handoff.md) and the PI's decisions):
1. Collect 2-3 IT runs from more people, then choose the IT trial count (D61 follow-up). The 0.1.62 schedule (3 runs on
   3 days) is made for this; first try the preview on a phone and decide whether it goes live.
2. Check the TOJ curve fit on older testers' data (observed vs fitted proportion correct per |SOA| bin); decide
   whether TOJ stays as a second outcome.
3. Check QC limits against all pilot runs before the first study (D64 follow-up).
4. Decide on and deploy QR session codes (0.1.56); then the **GreenLight** upload target: a server-side adapter in a
   Worker holding the GreenLight credentials, plus a `greenlight-<study>` entry in `UPLOAD_TARGETS` (waiting for the
   GreenLight import API specification).
5. Timing check with photodiode or slow-motion video on the S22 and an iPhone; ruler check of size.
6. Side bias: sides now balanced at every duration (0.1.58, D65, live). Re-scoring of all pilot IT runs
   (bias-term fit, per-side fits, d' and criterion c; private analysis in project files) found clear biases in the
   older testers; corrected scores were less repeatable, so the PI has not yet chosen whether to add c as a
   secondary output or quality flag (design.md Section 19).
7. Clean up old preview folders under `preview/` once they are no longer needed.
8. Mask: 0.1.59 checks ~2x easier than the bars on iPhones; 0.1.61 (D68) solid rectangle to re-pilot ABBA against
   `?itMask=0` on iPhone and S22. Before using the app in a new country, re-check all stimuli for unintended
   symbols (risk R9).

Development directions (larger, need the PI's decision):
- Move participant data from GitHub to an **EU-hosted, access-controlled store** (institutional) before any patient
  study; DPIA first.
- Supported-device list with per-model timing and size verification; possibly a single study phone model.
- Per-display-type norms (LCD vs OLED) if device studies show differences.
- Rebuild under a formal software life cycle (IEC 62304) once the design is frozen, reusing the tests and references.

## 10. What is needed to make it a diagnostic medical tool

Software that grades the severity of a disease for individual patients is medical device software under the EU
Medical Device Regulation (MDR 2017/745). Preliminary reading: **Rule 11, Class IIa**, which needs a notified body.
The PI's standing rule (D64): develop so that this move stays easy. What is already in place and what is missing:

| Area | Already in place | Still needed |
|---|---|---|
| Intended purpose | draft ([regulatory/intended_purpose.md](regulatory/intended_purpose.md)) | final claim with regulatory advice; qualification/classification per MDCG 2019-11 |
| Software life cycle (IEC 62304) | version control, REQ list mapped to tests ([requirements.md](regulatory/requirements.md)), change log, build hash, frozen releases | software development plan, architecture and SOUP list (e.g. jsQR), safety class, formal verification and release records |
| Risk management (ISO 14971) | risk log ([risk_log.md](regulatory/risk_log.md)) | risk management plan and file, benefit-risk analysis |
| Quality management (ISO 13485) | none | certified QMS of the manufacturer (legal entity) |
| Usability (IEC 62366-1) | rule 10: problems seen with older testers recorded | use specification, formative and summative usability studies |
| Analytical/technical performance | frame logging, QC, Python references | photodiode timing and size verification per supported phone; reliability (Section 8 C1) |
| Clinical evaluation (MDCG 2020-1) | literature on IT in clinical groups (design.md 23.2) | valid clinical association, clinical performance (known groups, responsiveness, prognosis), clinical evaluation report |
| Clinical investigations (ISO 14155) | none | once the purpose is medical, studies may be device investigations: GCP, ethics, consent that allows regulatory use |
| Data protection (GDPR) | pseudonymous IDs, private repository, consent by upload button | DPIA, EU-hosted storage, data processing agreements, retention rules |
| Cybersecurity (MDCG 2019-16) | no credentials in the app; upload never overwrites | threat model, update and vulnerability process |
| Health software / platform (IEC 82304-1) | browser web app | decision on web vs native app, supported-platform list, labelling and instructions for use |
| Post-market | none | post-market surveillance plan, UDI, vigilance |

Rules that protect this path now: [regulatory/README.md](regulatory/README.md) (no diagnostic claims while research
use only; QC never silently weaker; measurement changes logged; study data only from frozen releases; the PI's own
development runs never count as study evidence). Gap analysis: private Claude Doc (ask the PI). Study question H5 in
[study_questions.md](study_questions.md) lists what to prepare now.

## 11. Maintaining this handbook

**Rule (PI, 2026-12-19):** whenever the app is modified, update this handbook in the same commit: the version in the
header, Sections 3-4 if behaviour or defaults change, Section 7 (state), Section 9 (next steps), and Section 10 if a
regulatory item moves. Detailed reasoning still goes to [handoff.md](handoff.md) (decisions) and
[design.md](design.md) (design); this file stays a short, current map.

## 12. Document map

| Document | What it holds |
|---|---|
| [design.md](design.md) | full design of IT and TOJ with parameters, reasons, simulations, Methods draft, verified references |
| [handoff.md](handoff.md) | current state, version history, all decisions D1-D69 with the PI's reasons |
| [regulatory/](regulatory/README.md) | development rules, intended purpose, requirements, risk log, QC limits, measurement change log |
| [study_questions.md](study_questions.md) | questions a validation study must answer (groups A-H), with references |
| [it_design.md](it_design.md) | IT design simulations (trial count, priors) |
| [reversal_vs_guess.md](reversal_vs_guess.md), [sim_0.1.17.md](sim_0.1.17.md), [sim_0.1.27.md](sim_0.1.27.md), [sim_0.1.29.md](sim_0.1.29.md) | wagon-wheel analyses (historical) |
| [journal.md](journal.md) | round-by-round history (search, do not read whole) |
| [auto_upload_options.md](auto_upload_options.md), [../tools/upload-worker/SETUP.md](../tools/upload-worker/SETUP.md) | upload route and setup |
| [figures/it_trial_sequence.svg](figures/it_trial_sequence.svg) | figure of one IT trial |
| `WWIT Kotlin Project Design Document.md` (repo root) | original concept (wagon wheel, native app); obsolete |

## 13. Key references

The full, PubMed-checked list is in [design.md Section 23](design.md#23-references) (design sources, TOJ, and a table of
studies using IT in medical research) and at the end of [study_questions.md](study_questions.md). Most important:

- Vickers D, Nettelbeck T, Willson RJ (1972). Perceptual indices of performance: the measurement of 'inspection time'
  and 'noise' in the visual system. *Perception* 1:263-295. PMID 4680931. (IT paradigm)
- Kontsevich LL, Tyler CW (1999). Bayesian adaptive estimation of psychometric slope and threshold. *Vision Res*
  39:2729-2737. PMID 10492833. (Psi method)
- Prins N (2013). The psi-marginal adaptive method. *J Vis* 13(7):3. PMID 23750016. (placement used)
- Wichmann FA, Hill NJ (2001). The psychometric function I and II. *Percept Psychophys* 63:1293-1329. PMID 11800458,
  11800459. (fitting, lapses)
- Anwyl-Irvine A et al. (2021). Realistic precision and accuracy of online experiment platforms, web browsers, and
  devices. *Behav Res Methods* 53:1407-1425. PMID 33140376. (browser timing)
- Thaler L et al. (2013). What is the best fixation target? *Vision Res* 76:31-42. PMID 23099046.
- Bonney KR et al. (2006). Inspection time in non-demented older adults with mild cognitive impairment.
  *Neuropsychologia* 44:1452-1456. PMID 16426646.
- Busey T et al. (2010). Age-related changes in visual temporal order judgment performance. *Vision Res*
  50:1628-1640. PMID 20580644. (TOJ in ageing)
- Vogels RLC et al. (2007). Cognitive impairment in heart failure: a systematic review. *Eur J Heart Fail* 9:440-449.
  PMID 17174152.
- Connors EJ et al. (2021). Neuropsychological assessment and screening in heart failure: a meta-analysis.
  *Neuropsychol Rev* 31:312-330. PMID 33428163.
- Mokkink LB et al. (2010). The COSMIN study reached international consensus on taxonomy, terminology, and
  definitions of measurement properties. *J Clin Epidemiol* 63:737-745. PMID 20494804.
- Terwee CB et al. (2007). Quality criteria were proposed for measurement properties of health status
  questionnaires. *J Clin Epidemiol* 60:34-42. PMID 17161752.
- Koo TK, Li MY (2016). A guideline of selecting and reporting intraclass correlation coefficients for reliability
  research. *J Chiropr Med* 15:155-163. PMID 27330520.
- Regulation (EU) 2017/745 on medical devices (MDR), Annex VIII Rule 11; MDCG 2019-11 (qualification and
  classification of software); MDCG 2020-1 (clinical evaluation of medical device software); MDCG 2019-16
  (cybersecurity). Standards: IEC 62304, ISO 14971, ISO 13485, IEC 62366-1, IEC 82304-1, ISO 14155.
