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
1. D1 (define the construct and intended use) and H3 (device status): they decide most later designs.
2. B6 (frame timing on real phones) and F1 (feasibility pilot): cheap, and they can stop the project early.
3. A1 + C1 (reliability and learning) together with B1/B2 (refresh rate, devices).
4. D2-D5 (validity), then E1 (norms).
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
  randomised order, 2 runs per rate. Needs a 60 Hz mode (D19 refuses 60 Hz now).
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

### D1. What is the clinical construct and the intended use? (open, needs Barna)
- Everything in D, E and H3 depends on it: which condition, screening or monitoring, which population, which reference
  standard. Write it down before designing D3-D5.

### D2. What does v50 measure: physical aliasing or a perceptual correspondence limit? (open)
- Motivated by: O6 (v50 below 15 deg/frame); Levichkina et al. 2014 (attraction function of displacement, and a
  perceived doubling of spoke number); short-range motion limits (Braddick 1974).
- Design: within-subject wheels with 8, 12 and 18 dots per ring (45, 30, 20 deg spacing), and with/without the
  15 deg ring offset.
- Analysis: does v50 / dot spacing stay constant? Does the ring offset matter (cross-ring correspondence)?

### D3. Is the percept above v50 reversal in everyone, or guessing in some? (open)
- Motivated by: O3 (one observer). The 0.1.18 high wheels (high_match_share) give this per run.
- Analysis: distribution of high_match_share across people; pre-define a rule (e.g. share near 0.5 = guessing) and how
  such runs are reported.

### D4. Convergent and known-groups validity (open, after D1)
- Design: correlate v50 with established measures that D1 names (e.g. critical flicker fusion, motion coherence or
  direction thresholds, processing speed); compare groups expected to differ (young vs old; patients vs controls).
  Billino et al. 2008 found age-related threshold rises for translational motion, a basis for an age hypothesis.
- Analysis: pre-registered correlation sizes and group differences (COSMIN hypotheses testing).

### D5. Criterion validity against a reference standard (open, after D1)
- Design: diagnostic accuracy study if a reference standard exists. Analysis: ROC/AUC, sensitivity/specificity at a
  pre-set cut-off; report to STARD 2015 (Bossuyt et al. 2015).

### D6. Which confounders must be measured? (open)
- Candidates: visual acuity (near), contrast sensitivity, cataract/IOL, pupil size medication, cognitive status, tremor.
  Design: record them in all studies; define minimum acuity for inclusion.

## E. Normative values by age

### E1. What are the reference values by age? (open, after A, B)
- Design: healthy adults stratified by decade (20s-80s), sex balanced, one approved device set (B2). Nonparametric
  reference intervals need about 120 per partition (CLSI EP28-A3c); continuous centiles by age need fewer per decade.
- Analysis: quantile regression or GAMLSS centile curves on age; covariates from D6.

### E2. Do norms transfer between devices? (open, depends on B1/B2)
- If device effects exceed the SDC, norms are per device model or need a correction.

## F. Patient feasibility (elderly patients)

### F1. Can patients complete the test? (open)
- Design: pilot ~30 target patients, supervised. Outcomes: completion rate, duration, invalid/timeout/interrupted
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

## H. Data handling and regulatory

### H1. Personal data (open)
- Pseudonymous ID (QR/typed), CSV saved on the phone and sent by hand. Health data are a special category under GDPR
  (Art. 9): data protection impact assessment, transfer and storage route, key file handling.

### H2. Ethics and consent (open)
- Ethics approval for each study; consent wording for elderly patients, including capacity.

### H3. Is the app a medical device? (open, needs Barna)
- If used for diagnosis or clinical decisions it may be medical device software under EU MDR 2017/745 (classification
  Rule 11; guidance MDCG 2019-11), with IEC 62304 software life cycle requirements. Research-only use avoids this
  but must be stated. Depends on D1.

### H4. Analysis reproducibility (open)
- The Firth/profile CI code is checked against tools/firth_ref.py; keep that check for the frozen version and archive
  raw CSVs, analysis scripts and app commit together.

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
- Mokkink LB et al. 2020. BMC Med Res Methodol 20:293. doi:10.1186/s12874-020-01179-5
- VanRullen R, Reddy L, Koch C 2005. PNAS 102:5291-6. doi:10.1073/pnas.0409172102
- Walter SD, Eliasziw M, Donner A 1998. Stat Med 17:101-10. PMID 9463853
- Wichmann FA, Hill NJ 2001. Percept Psychophys 63:1293-313. doi:10.3758/bf03194544
- Background on the wagon wheel illusion: Purves et al. 1996 PNAS doi:10.1073/pnas.93.8.3693; Andrews & Purves 2005
  Trends Cogn Sci doi:10.1016/j.tics.2005.04.004
- Regulatory texts (not literature): EU MDR 2017/745; MDCG 2019-11; IEC 62304; GDPR Art. 9.
