# WWIT validation: questions a study must answer (living journal)

Started 2026-12-14 (app 0.1.18). Purpose: list what a study must show before WWIT measurements can be called valid
and reproducible. Barna's runs on the Galaxy S22 are DEVELOPMENT observations (one observer who is also the developer,
protocol changed between runs). They motivate questions here; they are not evidence for any answer.

How to use: append, do not rewrite. New question = next free ID in its group. Change status in place and add a dated
line under the question (`- 2027-01-10: ...`). Status: open | designed | running | answered | dropped.
Literature: only cite papers that were checked (PubMed ID or DOI in the list at the end).

## Development observations (O), not study data
- O1: S22, 120 Hz, 3 bracketed runs on one day (0.1.13-0.1.15, protocol differed): v50 12.0 / 11.3 / 11.2 deg/frame
  (240 / 226 / 224 rpm). Downward drift or noise cannot be told apart.
- O2: one S22 run at 60 Hz (0.1.4): 10.7 deg/frame = 106.5 rpm, versus 224-240 rpm at 120 Hz. In deg/s the two refresh
  rates differ about 2x, in deg/frame they are close. One run only.
- O3: above v50, 0/20 wheels matched with fast responses: a reversed percept, not guessing (docs/reversal_vs_guess.md).
  All 20 were within ~1 deg/frame of v50.
- O4: slow, mixed responses only within about +-0.25 deg/frame of v50: the psychometric function is steep for this observer.
- O5: 0.1.6 had a 75-85 ms frame stall per trial, removed by code changes (journal 0.1.7-0.1.9): frame delivery
  depends on software and device, not only on the stimulus definition.
- O6: v50 (~11-12 deg/frame) lies below the physical aliasing limit (15 deg/frame = half the 30 deg dot spacing).

## Suggested order
1. D1 and H3 answered 2026-12-14 (severity of neural effects of heart disease; research first, MDR possible later).
   Start H5 records now; write the D hypotheses (D4, D7, D8) before any patient data.
2. B6 (frame timing on real phones) and F1 (feasibility pilot): cheap, and they can stop the project early.
3. A1 + C1 (reliability and learning) together with B1/B2 (refresh rate, devices).
4. D2-D4, D7 (construct validity), E1 (norms); then D8 (responsiveness) and D9 (clinical value).
5. Freeze the app version (G5) before any data that will be published.

---

## A. Test-retest reliability and measurement error

### A1. How reproducible is v50 within a day and between days on the same phone? (open)
- Motivated by: O1.
- Design: healthy adults (and later patients), same phone, 2 runs in session 1 (same day, 10 min apart) and 1 run
  1-2 weeks later; fixed time of day. Sample size from Walter et al. 1998 (e.g. ICC 0.9 vs lower bound 0.75).
- Analysis: ICC(2,1) absolute agreement with 95% CI (Koo & Li 2016 for form and reporting); SEM = SD x sqrt(1-ICC)
  or from the mixed model residual; smallest detectable change SDC = 1.96 x sqrt(2) x SEM; Bland-Altman limits of
  agreement (Bland & Altman 1986). Judge the design with the COSMIN reliability standards (Mokkink et al. 2020).

### A2. Does the per-run 95% CI describe the real run-to-run spread? (open)
- Motivated by: simulated coverage 94-98% (docs/sim_0.1.17.md) is model-based; the real observer may differ (lapses,
  drift).
- Design: data of A1. Analysis: share of retest v50 inside the first run's CI versus the share expected from both
  CIs; compare median CI half-width with the within-subject SD from A1.

### A3. How many wheels are needed? (open)
- Design: data of A1. Analysis: refit each run on its first k wheels (k = 20, 30, ...) and recompute ICC/SEM as a
  function of k; choose the shortest run that keeps SDC within a pre-set margin.

## B. Device and display factors

### B1. Is v50 in deg/frame independent of refresh rate? (open)
- Motivated by: O2; Levichkina et al. 2014 report that illusion strength depends on angular displacement between
  frames rather than temporal frequency (discrete presentation). Not yet tested in this stimulus.
- Design: within-subject crossover on one phone switched between 60 and 120 Hz (and 90/144 Hz where available),
  randomised order, 2 runs per rate. Since 0.1.26 the app runs at 60 Hz by default (D34); a 120 Hz run is possible
  with ?targetHz=120&minHz=115&maxHz=125&maxGapMs=12.5, but on the S22 it only holds ~3 s after a touch, so 120 Hz
  wheels end early (refresh_drop). A fair 120 Hz arm may need a phone or native app that holds 120 Hz.
- Analysis: mixed model v50 ~ rate + (1|subject); equivalence test (TOST) with margin = SDC from A1. If equivalent,
  60 Hz phones (incl. iPhones capped at 60 Hz in Safari) could be allowed.

### B2. Do different phone models give the same v50? (open)
- Design: each participant on 3-4 models (OLED and LCD, different makers), randomised order, same session.
- Analysis: mixed model with device fixed effect; between-device Bland-Altman; device variance component as share
  of total. Record panel type and persistence/PWM dimming where known (panel blur could shift the percept).

### B3. Is the 5 cm wheel really 5 cm on every listed model, and does size matter? (open)
- Design: (a) measure the rendered diameter with calipers on every model in the lookup table; (b) within-subject runs
  at 3 sizes (e.g. 3, 5, 7 cm) on one phone.
- Analysis: (a) error in mm vs the stated accuracy; (b) slope of v50 on size. If v50 is size-independent, the device
  lookup matters less.

### B4. Does viewing distance change v50? (open)
- Motivated by: no distance control (D4); elderly patients may hold the phone close or far.
- Design: within-subject 30 / 40 / 60 cm (measured), randomised; in patients record the natural distance with a tape.
- Analysis: slope of v50 on visual angle of the wheel. If large, consider a distance instruction or check.

### B5. Do screen brightness, ambient light and display settings change v50? (open)
- Motivated by: temporal resolution of vision rises with luminance (Ferry-Porter law); phones vary brightness,
  night-light filters and battery saving (which can also cap refresh rate).
- Design: within-subject 2 brightness levels x 2 room light levels (lux meter). Analysis: mixed model.
- Data gap: the CSV has no brightness or ambient light field; decide whether to record them (manually or in the app).

### B6. Are frames delivered on real phones as the app logs them? (open)
- Motivated by: O5; browser timing varies by platform and must be checked on the actual set-up (Bridges et al. 2020;
  Anwyl-Irvine et al. 2021).
- Design: high-speed camera (>= 240 fps) or photodiode on each study model, several runs; compare the frame log
  (interval_ms) with the measured screen updates.
- Analysis: share of frames shown late or twice that the log missed; per-model pass/fail rule.

### B7. Does a dark display (bright dots on black) give the same v50 as the standard dark dots on white? (open; added 2026-12-14)
- Motivated by: Barna's request; many phones run dark mode, and patients may find a dark screen more comfortable. The
  polarity changes mean luminance and contrast polarity, and on OLED panels black pixels are switched off, so pixel
  response and smear for moving bright dots can differ from dark dots on white (relevant to B2, B5).
- Design: within-subject, same phone and brightness, standard (black dots on white) vs inverted (white dots on black,
  same geometry), randomised order, 2 runs each; repeat on one OLED and one LCD phone. Measure screen luminance of both
  versions with a photometer if available; check with B6's high-speed camera that bright dots do not leave trails.
- Analysis: mixed model v50 ~ polarity (+ panel type) + (1|subject); equivalence test (TOST) with margin = SDC from
  A1. If not equivalent, fix one polarity for all studies and record it in the CSV protocol field.

## C. Learning, fatigue and order effects

### C1. Does v50 change with practice across sessions? (open)
- Motivated by: O1 (12.0 -> 11.3 -> 11.2 on one day; drift or noise).
- Design: 4-5 sessions over 2 weeks in naive participants. Analysis: mixed model v50 ~ session; if session 1 differs,
  add a practice run that is not scored.

### C2. Does performance drift within a run (fatigue, attention)? (open)
- Design: data of A1. Analysis: add trial index (and its interaction with speed) to the logit; lapse rate on easy
  wheels (well below v50) by run third; RT trend.

### C3. Is there a direction bias? (open)
- Analysis: add a true-direction term (or response bias term) to the fit; check whether bias shifts v50 per person.

### C4. Does attention or instruction change v50? (open)
- Motivated by: VanRullen et al. 2005 found the continuous-light illusion depends on attention; whether this matters
  for a display-based (stroboscopic) task is unknown.
- Design: within-subject standard vs a light secondary task, and fixate-centre vs free viewing (eye movements are not
  controlled now; tracking a dot could change the percept). Analysis: mixed model.

## D. Construct and criterion validity

### D1. What is the clinical construct and the intended use? (answered)
- 2026-12-14 Barna: grading the SEVERITY of neural (brain) effects of heart disease. No reference measurement exists
  or is considered reliable. Use is primarily research; a medical device is a possible later target if early studies
  suggest validity and clinical value (see H3, H5).
- Consequence: no criterion validity (D5 dropped). Validity must be built from a pre-specified network of hypotheses
  (COSMIN taxonomy, Mokkink et al. 2010): construct (D2, D3), known groups (D4), convergent and discriminant (D7),
  responsiveness (D8). Rule: write the hypotheses with expected direction and size BEFORE data; validity is supported
  when most (COSMIN uses >= 75%) of them hold.
- Because severity is graded, v50 must be a continuous score that orders patients, so A1's SDC sets the smallest
  grade step the test can resolve.

### D2. What does v50 measure: physical aliasing or a perceptual correspondence limit? (open)
- Motivated by: O6 (v50 below 15 deg/frame); Levichkina et al. 2014 (attraction function of displacement, and a
  perceived doubling of spoke number); short-range motion limits (Braddick 1974).
- Design: within-subject wheels with 8, 12 and 18 dots per ring (45, 30, 20 deg spacing), and with/without the
  15 deg ring offset.
- Analysis: does v50 / dot spacing stay constant? Does the ring offset matter (cross-ring correspondence)?
- 2026-12-14: for the heart-disease use, also ask whether v50 reflects central (neural) processing rather than the eye:
  D6 confounders must be measured so that eye disease cannot explain a group difference.

### D3. Is the percept above v50 reversal in everyone, or guessing in some? (open)
- Motivated by: O3 (one observer). The 0.1.18 high wheels (high_match_share) give this per run.
- Analysis: distribution of high_match_share across people; pre-define a rule (e.g. share near 0.5 = guessing) and how
  such runs are reported. 2026-12-14: compare the share between patients and controls; more guessing in patients
  would itself be a finding about the construct.

### D4. Known-groups validity (open; revised 2026-12-14 after D1)
- Hypotheses to pre-specify (direction, rough size), for example: (a) cardiac patients differ from age- and
  sex-matched controls without heart disease; (b) v50 is ordered across clinical severity groups that are expected to
  differ in neural effects (e.g. by heart failure class, or with vs without a documented cerebral event); (c) patients
  with cognitive impairment on a screening test differ from those without.
- Design: cross-sectional, recruited by group; matched or adjusted for age, sex, acuity (D6).
- Analysis: difference in v50 with CI per hypothesis, as a standardised effect; trend test across ordered groups.
- Which groupings to use is a clinical choice for Barna; record it here before recruiting.

### D5. Criterion validity against a reference standard (dropped 2026-12-14)
- No reference standard exists (D1). Diagnostic accuracy (ROC, STARD; Bossuyt et al. 2015) does not apply now.
  Revisit only if a reference emerges, or for a defined clinical outcome (D9).

### D6. Which confounders must be measured? (open)
- Candidates: visual acuity (near), contrast sensitivity, cataract/IOL, pupil size medication, cognitive status, tremor.
  Design: record them in all studies; define minimum acuity for inclusion.
- 2026-12-14: in cardiac patients add medication that may act on the brain or pupil (e.g. sedatives, beta blockers
  where relevant), recent anaesthesia, fatigue/dyspnoea at testing, depression. These also serve as discriminant
  checks in D7.

### D7. Convergent and discriminant validity (open; added 2026-12-14)
- Convergent: v50 should correlate (pre-specify direction and a moderate size) with measures that are thought to track
  neural effects, even if none is a reference: a cognitive screening test (e.g. MoCA; Nasreddine et al. 2005),
  processing speed / attention tests, and other visual temporal measures (e.g. critical flicker fusion). Optional and
  study-dependent: brain MRI markers, cardiac severity markers.
- Discriminant: weak correlation expected with measures of unrelated abilities or of the eye alone (e.g. vocabulary,
  near acuity within the included range). A strong correlation with acuity would point to an ocular, not neural,
  measure.
- Analysis: correlation matrix with CIs against the pre-specified expectations; partial correlations adjusted for age.

### D8. Responsiveness: does v50 change when neural effects change? (open; added 2026-12-14)
- Design: longitudinal, before and after an event or treatment expected to change neural effects (e.g. a cardiac
  procedure, start of an effective heart failure treatment, recovery after decompensation), plus a stable comparison
  group to separate change from retest noise (A1, C1).
- Analysis: change in v50 versus SDC; correlation of change with change in the D7 measures and with an anchor (e.g.
  clinician- or patient-rated change); hypotheses pre-specified as in D1. Needs A1 and C1 first (learning would mimic
  improvement).

### D9. Does v50 carry clinical value (prognosis)? (open; added 2026-12-14)
- Motivated by: Barna's aim of a possible later device (H3) "if it has any clinical value".
- Design: cohort of cardiac patients with baseline v50 and follow-up for clinically meaningful outcomes chosen by
  Barna (e.g. cognitive decline, delirium, function). Analysis: association adjusted for known predictors; added value
  over them (discrimination, calibration). This is the closest substitute for criterion validity.

## E. Normative values by age

### E1. What are the reference values by age? (open, after A, B)
- Design: healthy adults stratified by decade (20s-80s), sex balanced, one approved device set (B2). Nonparametric
  reference intervals need about 120 per partition (CLSI EP28-A3c); continuous centiles by age need fewer per decade.
- Analysis: quantile regression or GAMLSS centile curves on age; covariates from D6.

### E2. Do norms transfer between devices? (open, depends on B1/B2)
- If device effects exceed the SDC, norms are per device model or need a correction.

## F. Patient feasibility (elderly patients)

### F1. Can patients complete the test? (open)
- Design: pilot ~30 target patients (elderly cardiac patients, incl. inpatients after D1), supervised. Outcomes: completion rate, duration, invalid/timeout/interrupted
  wheels, help needed, usability (System Usability Scale, Brooke 1996), comments.

### F2. Do patients understand the response mapping (left = clockwise)? (open)
- Analysis: error rate on easy wheels (far below v50) as a comprehension/lapse check; pre-define an exclusion rule.

### F3. Floor and ceiling (open)
- Analysis: share of runs with an open CI, a tip at the slowest interval, or no tip below 15 deg/frame.

### F4. Supervised vs unsupervised (home) testing (open, later)
- Design: same patients both ways, randomised order. Analysis: Bland-Altman, as in A1.

## G. Protocol and statistical choices

### G1. Do lapses bias v50? (open)
- Motivated by: Wichmann & Hill 2001 (stimulus-independent errors bias threshold and slope estimates); the Firth logit
  (Heinze & Schemper 2002) has no lapse term.
- Analysis: refit study data with a lapse/guess parameter; compare v50; simulate with realistic lapse rates.

### G2. Does the interval protocol give the same v50 as a long constant-stimuli run? (open)
- Design: same people, short protocol vs a long method of constant stimuli; Bland-Altman.

### G3. Does the frame-validity rule bias results? (open)
- Analysis: invalid rate by device (B2); v50 with and without the invalid-then-requeued wheels.

### G4. Primary measure and analysis plan (open)
- deg/frame is primary now (D26) because of O2; confirm or revise after B1. Pre-register the analysis plan (primary
  outcome, model, exclusions) before study data.

### G5. Version freeze (open)
- The study uses one tagged app version on a fixed URL; app_version is in every CSV row. Pages serves main, so a
  later push changes the live test: plan a separate study URL or tag.

### G6. Inspection time instead of the wheel (open, 0.1.35)
- Motivated by: wheel ceiling at 60 Hz (D42); IT literature (Bonney et al. 2006 doi:10.1016/j.neuropsychologia.2005.12.002;
  Gregory et al. 2009 doi:10.1111/j.1741-6612.2009.00366.x).
- Questions: IT spread in older testers vs young; invalid (dropped-frame) rate per phone; test-retest SD of log IT
  (sim: about 0.18 with 80 trials); do testers report a motion cue at mask onset; same IT on LCD and OLED phones?

## H. Data handling and regulatory

### H1. Personal data (open)
- Pseudonymous ID (QR/typed), CSV saved on the phone and sent by hand. Health data are a special category under GDPR
  (Art. 9): data protection impact assessment, transfer and storage route, key file handling.

### H2. Ethics and consent (open)
- Ethics approval for each study; consent wording for elderly patients, including capacity.

### H3. Is the app a medical device? (answered 2026-12-14)
- Barna: primarily research now. Becoming a medical device is a possible later target if early studies show validity
  and clinical value.
- So for now the app is research-use only and must say so (start screen, documents). If it is later placed on the
  market to grade neural effects of heart disease, it is likely medical device software under EU MDR 2017/745
  (classification Rule 11, which places software informing diagnostic decisions at class IIa or higher; guidance
  MDCG 2019-11). This is a preliminary reading, not a regulatory opinion.

### H4. Analysis reproducibility (open)
- The Firth/profile CI code is checked against tools/firth_ref.py; keep that check for the frozen version and archive
  raw CSVs, analysis scripts and app commit together.

### H5. What to prepare now so early studies can later support an MDR file? (open; added 2026-12-14)
- Why: under MDR a device needs a clinical evaluation. MDCG 2020-1 (clinical evaluation of medical device software)
  asks for three kinds of evidence: valid clinical association (here D), technical/analytical performance (A, B, G)
  and clinical performance (D8, D9). Research data can count only if it is clear that it came from the same or a
  demonstrably equivalent software version, and if it was collected to a recognised standard.
- Prepare now (cheap, hard to recreate later):
  1. Intended purpose draft: one paragraph (population, use, user, setting) kept in the repo and updated.
  2. Version control and traceability: every study run tied to a tagged release (G5); app_version and commit in each
     CSV; a change log of what changed in the measurement between versions.
  3. Software life cycle records in the spirit of IEC 62304: requirements list, the existing automated tests
     (npm test, Firth reference check) mapped to those requirements, and the frame-timing check (B6) as verification.
  4. Risk log in the spirit of ISO 14971: hazards such as a wrong v50 from dropped frames, wrong wheel size, wrong
     refresh rate, misunderstood response mapping, lost or mixed-up data; and the control for each.
  5. Usability records in the spirit of IEC 62366-1: write F1/F2 as formative usability studies (tasks, use errors,
     elderly users), so they can be reused.
  6. Study conduct: protocols, pre-registration, ethics approvals and consent that allow later regulatory use of the
     data; for clinical studies follow good clinical practice (ISO 14155 applies to clinical investigations of medical
     devices; once the app is used with a medical purpose, studies may legally become device investigations).
  7. Data: GDPR-compliant handling (H1) and secure, auditable storage of raw CSVs.
- Progress 2026-12-18 (D64, 0.1.57): items 1-4 started in docs/regulatory/ (intended purpose draft, requirements
  mapped to tests, risk log, measurement change log, QC limits); build hash + run QC in every CSV; frozen releases.
- Not needed yet: a certified quality management system (ISO 13485), notified body contact, CE technical file.
- Decision for later: at what point to switch study conduct to device-investigation rules; take regulatory advice
  before the first study whose aim is clinical value (D9).

---

## References (checked in PubMed unless noted)
- Anwyl-Irvine A et al. 2021. Behav Res Methods 53:1407-25. doi:10.3758/s13428-020-01501-5
- Billino J, Bremmer F, Gegenfurtner KR 2008. Vision Res 48:1254-61. doi:10.1016/j.visres.2008.02.014
- Bland JM, Altman DG 1986. Lancet 1:307-10. PMID 2868172
- Bossuyt PM et al. 2015. STARD 2015. BMJ 351:h5527 (not checked in this session)
- Braddick O 1974. Vision Res 14:519-27. doi:10.1016/0042-6989(74)90041-8
- Bridges D et al. 2020. PeerJ 8:e9414. doi:10.7717/peerj.9414
- Brooke J 1996. SUS: a quick and dirty usability scale (book chapter; not in PubMed)
- CLSI EP28-A3c 2010. Defining, establishing and verifying reference intervals (standard; not in PubMed)
- Heinze G, Schemper M 2002. Stat Med 21:2409-19. doi:10.1002/sim.1047
- Koo TK, Li MY 2016. J Chiropr Med 15:155-63. doi:10.1016/j.jcm.2016.02.012
- Levichkina E, Fedorov G, van Leeuwen C 2014. Perception 43:295-315. doi:10.1068/p7516
- Mokkink LB et al. 2010. J Clin Epidemiol 63:737-45. doi:10.1016/j.jclinepi.2010.02.006
- Mokkink LB et al. 2020. BMC Med Res Methodol 20:293. doi:10.1186/s12874-020-01179-5
- VanRullen R, Reddy L, Koch C 2005. PNAS 102:5291-6. doi:10.1073/pnas.0409172102
- Walter SD, Eliasziw M, Donner A 1998. Stat Med 17:101-10. PMID 9463853
- Wichmann FA, Hill NJ 2001. Percept Psychophys 63:1293-313. doi:10.3758/bf03194544
- Background on the wagon wheel illusion: Purves et al. 1996 PNAS doi:10.1073/pnas.93.8.3693; Andrews & Purves 2005
  Trends Cogn Sci doi:10.1016/j.tics.2005.04.004
- Nasreddine ZS et al. 2005. J Am Geriatr Soc 53:695-9. doi:10.1111/j.1532-5415.2005.53221.x
- Regulatory texts and standards (not literature): EU MDR 2017/745; MDCG 2019-11; MDCG 2020-1; IEC 62304;
  ISO 14971; IEC 62366-1; ISO 14155; ISO 13485; GDPR Art. 9.
