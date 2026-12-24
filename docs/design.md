# Temporal Resolution Test: design document

App version described: **0.1.51** (2026-12-17; Section 22 describes the second test, TOJ: added in 0.1.49, offset variant 0.1.50, absolute-delay threshold 0.1.51). Repository `szabobarnaKI/wwit` (the name is historical: the app began
as a Wagon Wheel Illusion Test). Live app: https://szabobarnaki.github.io/wwit/.

This document is written for someone who was not involved in development and needs to write the Methods/Design
section of a paper. Every design element is described with its exact parameters and the reason it was chosen.
Decision numbers (D43, D50, ...) refer to `docs/handoff.md`, where each decision is recorded with the date and the
request that led to it. Source files are named so every number can be checked in the code.

Contents

1. [Summary](#1-summary)
2. [Why inspection time: the history of the measure](#2-why-inspection-time-the-history-of-the-measure)
3. [Platform and display requirements](#3-platform-and-display-requirements)
4. [Session flow](#4-session-flow)
5. [Trial structure](#5-trial-structure)
6. [The stimulus figure](#6-the-stimulus-figure)
7. [Fixation mark](#7-fixation-mark)
8. [Backward mask (cover strips)](#8-backward-mask-cover-strips)
9. [Display timing](#9-display-timing)
10. [Response](#10-response)
11. [Trial counts, placement and repeats](#11-trial-counts-placement-and-repeats)
12. [Psychometric model and estimate](#12-psychometric-model-and-estimate)
13. [Practice round](#13-practice-round)
14. [Languages and text](#14-languages-and-text)
15. [Result screen](#15-result-screen)
16. [Data output](#16-data-output)
17. [Repeated runs and retests](#17-repeated-runs-and-retests)
18. [Parameter reference](#18-parameter-reference)
19. [Limitations and open questions](#19-limitations-and-open-questions)
20. [Development timeline](#20-development-timeline)
21. [Draft Methods paragraph](#21-draft-methods-paragraph)
22. [Second test: visual temporal order judgement (TOJ)](#22-second-test-visual-temporal-order-judgement-toj-test2)
23. [References](#23-references)

---

## 1. Summary

The Temporal Resolution Test is a **masked visual inspection time (IT) task** run in the browser of an ordinary
smartphone held in landscape orientation. On each trial a figure of two lines joined at the top, one line longer than
the other, is shown for a whole number of display frames and is then covered by a backward mask. The participant
taps the left or right half of the screen to say which line was longer; there is no time limit for the answer.
Eighty trials are run (about 5 minutes). The presentation time of each trial is chosen by a Bayesian adaptive
procedure (Psi-marginal), and the result is the **inspection time: the presentation time, in display frames and in
milliseconds, at which the participant would be 75% correct** (the midpoint between guessing, 50%, and perfect
performance), with a 95% credible interval.

The intended use is research on the **severity of neural effects of heart disease**, mainly in elderly patients.
That target group drove many choices: full-contrast black-on-white stimuli, large lines and buttons, untimed
answers, half-screen tap targets, no scrolling, and an optional slow practice round.

![Trial sequence](figures/it_trial_sequence.svg)

*Figure 1. One trial, drawn to scale from the app's default geometry (version 0.1.48). The figure in panel 2 has its
long line on the left. In the app, a small copy of the figure with the long line on the left (in the left half) and
on the right (in the right half) is shown beside the stimulus as the answer buttons (Section 10).*

## 2. Why inspection time: the history of the measure

The project started (versions 0.1.0 to 0.1.34, 2026-12-13 to 2026-12-15) as a **wagon wheel illusion** test: a
rotating wheel of dots, and later a radial sinusoidal grating, was shown at increasing speeds and the participant
reported its direction of rotation; the speed at which the perceived direction reversed was the outcome. This was
abandoned for a reason that matters for any phone-based test of temporal vision:

- A screen refreshing at 60 Hz can show temporal frequencies only up to 30 Hz (Nyquist limit). Healthy temporal
  resolution for luminance (critical flicker fusion about 35-45 Hz) lies above that, so healthy observers saw the
  true direction right up to the physical limit of the display. Pilot runs confirmed this: with the dot wheel the
  reversal speed (about 12 degrees per frame) was the same for two very different observers and was set by the
  geometry of the dot pattern, and with the grating healthy observers were at ceiling.
- 120 Hz could not be used: no web method held a phone at 120 Hz for more than about 3 seconds after the last touch
  (Samsung Galaxy S22), which is too short for elderly participants. The whole app was therefore fixed at 60 Hz (D34).
- Lowering contrast or shortening the wheel would have moved thresholds off the ceiling, but elderly patients need
  good contrast and the wheel needed seconds to be judged (D42).

A literature review (2026-12-15) ranked replacements that work at 60 Hz. Tests of the form "up to what rate can you
still see X" (wagon wheel, flicker fusion) are capped at 30 Hz on a phone. Tests of the form "how short an exposure do
you need" are not, because older adults need many frames. **Masked inspection time** ranked first because it has (a)
a long literature on ageing, cognition and mild cognitive impairment, including prediction of everyday function in
people aged 74-88 (Bonney et al. 2006; Gregory et al. 2009; Waiter et al. 2008; Deary & Stough 1996), (b) thresholds in older adults of
several frames at 60 Hz, so no ceiling, (c) full-contrast black-on-white figures, and (d) a two-alternative left/right
answer that fitted the existing two-button screen. Heart failure is associated with cognitive impairment (Vogels et
al. 2007), and complex psychomotor speed is among the domains with the largest deficits (Connors et al. 2021);
processing speed is the construct IT measures, without depending on motor speed. **Visual temporal order judgement** ranked second and is kept as the next
alternative to explore (D44, not built). Critical flicker fusion was excluded (needs a dedicated LED device).

**Inspection time in medical research.** Because the answer is untimed, IT measures how fast visual information is
taken in, independently of motor speed (Johnson et al. 2004; Ebaid et al. 2017; Low et al. 2017). It has been used as
an outcome in many clinical groups (full list with PubMed IDs in Section 23.2): longer IT in elderly untreated
hypertensive patients than in controls (Kalra et al. 1993), in Alzheimer's disease (Deary et al. 1991; Bailon et al.
2010), Lewy body dementia (Bailon et al. 2010), mild cognitive impairment (Bonney et al. 2006), Parkinson's disease
(Johnson et al. 2004; Alhassan et al. 2020), stroke (Godefroy et al. 2010) and schizophrenia (Badcock et al. 2004,
2005); IT worsens during acute hypoglycaemia (McCrimmon et al. 1996; Ewing et al. 1998) and is related to the
frequency of past severe hypoglycaemia in type 1 diabetes (Langan et al. 1991). It is sensitive to cholinergic drugs
(Thompson et al. 2000; Erskine et al. 2004), which has led to its proposal as a marker of cholinergic integrity (Nathan
& Stough 2001). Not every study finds an age effect: IT did not differ between students aged 18-29 and adults aged
40-81 in one sample (Ebaid et al. 2017), whereas older adults were slower in others (Phillips et al. 1999). Earlier clinical studies used dedicated hardware or desktop computers and mostly
classic up-down staircases with the Pi figure; the present app transfers the same paradigm to a phone.

IT became the default test on 2026-12-15 (version 0.1.35, D43). The wagon wheel can still be run with `?test=0` but
is not described further here. The app was renamed Temporal Resolution Test in 0.1.48 (D55).

## 3. Platform and display requirements

**Web app.** The test is a static web page (HTML/JavaScript, no server-side code) opened in the phone's browser
(Android Chrome, iPhone Safari or Chrome). It was chosen over a native app for speed of development and because it
runs on both platforms without installation. Results stay on the phone until the participant presses an upload
button (Section 16).

**Refresh rate: 60 Hz, checked before every run.** Stimulus durations are counted in display frames, so the refresh
rate must be known and stable. Before the instructions (and again after any pause) the app draws an animation for
3 s and measures the interval between `requestAnimationFrame` callbacks (first 0.5 s discarded as warm-up). The run is
allowed only if the median rate is **55-65 Hz** (`minHz`, `maxHz`). Phones running at 90 or 120 Hz are refused with a
hint to change the display setting (Samsung: "Motion smoothness > Standard"). Reason: at 120 Hz the S22 dropped to
60 Hz a few seconds after each touch, which would silently halve or double durations (D33, D34). The measured median
frame duration of this check (`calib_hz`, about 16.7 ms) is the unit used to convert frames to milliseconds.

**Physical size without calibration.** All stimulus sizes are specified in millimetres. The scale (pixels per mm)
comes from the device, not from a calibration step: an iPhone table keyed by CSS screen size and pixel ratio
(Apple specifications), and for Android the model code from the browser's User-Agent Client Hints looked up in a
pixel-density table (currently the Galaxy S22, 425 ppi). Unknown Android models fall back to the nominal 160 CSS px per
inch (about +-15%). The method and its expected accuracy are written to the data (`js/screensize.js`). A credit-card
calibration step was considered and **rejected by the PI**, because it adds a difficult step for elderly patients
(D4). For a study, the phone models used must be in the tables (see Section 19).

**Viewing conditions set by the app.** Landscape orientation only (a "turn the phone sideways" message appears in
portrait; Android also locks landscape in full screen). Full screen is requested, and a screen wake lock keeps the
display on. All screens are white (`#fff`) with black text and stimuli (D28: earlier grey backgrounds were hard to
read for elderly readers). Viewing distance and ambient light are not controlled by the app; the protocol of a study
should fix them (for example, phone held at a comfortable reading distance, about 30-40 cm, in normal room light).

## 4. Session flow

1. **Start screen.** Title, language button (Section 14), participant ID (typed or scanned from a QR code; the
   phone remembers the last ID and offers "Change participant", D29), and the phone ID (a random 8-character code
   made once per phone, D31).
2. **Display check** (Section 3): refresh rate and frame stability; OK only at 55-65 Hz.
3. **Instructions** (one screen, no scrolling): look at the mark in the middle; a figure with two lines flashes
   very briefly and is then covered by a pattern; tap the left half of the screen if the left line was longer, the
   right half if the right line was longer; take your time; if unsure, guess. The screen states the number of trials
   and the approximate duration. Two buttons: **Start** (test at once) and **Practice first** (Section 13).
4. **Test**: 80 trials (Section 11). A neutral grey progress bar is shown only in the blank interval between trials
   (0.1.62, D69; before: a trial number). It shows the share of trials done and nothing about right or wrong answers.
   Two self-paced breaks, after 27 and 53 finished trials, cut the run into three parts. The break screen has no
   countdown; after "Continue" the fixation mark is shown alone for 1 s before the next trial.
5. **Thank-you screen** (0.1.62): the same words whatever the result, plus the place in the repeat schedule
   (Section 17). Only a failed quality check adds a request to repeat the run.
6. **Result screen** (Section 15) with upload and, for administrators, download buttons.

If the app is hidden (phone call, home button) or the refresh rate changes during the run, the run pauses; "Resume"
repeats the display check and continues with the remaining trials. The interrupted trial is shown again later.

## 5. Trial structure

| Phase | Duration | Screen |
|---|---|---|
| Fixation | 1000 ms (`itFixation`) | bull's-eye fixation mark in the centre; answer buttons become active (black) |
| Target | N display frames, N = 1-30 in the main trials (16.7-500 ms at 60 Hz) | figure + fixation mark |
| Mask | 500 ms (`itMaskMs`) | solid black rectangle over the whole figure (0.1.61) + fixation mark |
| Answer | untimed (time-out 30 s, `itTimeout`) | fixation mark only; answers accepted from mask onset |
| Inter-trial interval | 500 ms (`iti`) | fixation mark only; chosen button stays blue; trial counter shown |

A trial lasts about 3.5 s on average. The figure, mask and fixation mark are drawn on one full-screen canvas,
centred. The fixation mark stays on screen during the whole trial (Section 7).

**Why untimed answers.** The measure is the presentation time needed to make the discrimination, not how fast the
answer is given. Elderly participants must be able to answer at their own pace without losing the trial. Response
time from mask onset is still recorded (`rt_ms`) but not used in the estimate.

## 6. The stimulus figure

**Shape.** The figure is the classic inspection-time "Pi" figure (Vickers, Nettelbeck & Willson 1972): two lines
hanging from a horizontal cross bar, one clearly longer than the other. The participant reports which side was
longer. The task is a simple, untimed two-alternative forced choice (2AFC) that needs no reading, no counting and no
motor speed, which is why it has been used across age groups and in cognitive ageing research. Its difficulty
depends only on how long the figure is visible before it is masked.

**Default geometry (0.1.48, `js/it.js` `itFigureFrom`)**

| Element | Size | Config key |
|---|---|---|
| Long line | 30 mm | fixed |
| Short line | **25 mm** | `itShortMm` |
| Line width (all lines and cross bar) | 3 mm | `itLineMm` |
| Distance between the tops of the two lines | 16 mm (centre to centre) | fixed |
| Outward tilt of each line | 12 degrees (each foot turned away from the midline) | `itShape` = 1, `itTiltDeg` |
| Vertical placement | top of the figure 15 mm above the screen centre | fixed |
| Colour | black (#000) on white (#fff), Michelson contrast about 1 | fixed |
| Side of the long line | left or right, balanced at every duration (0.1.58) | per trial |

**Why each element looks as it does**

- *Black on white, full contrast.* The target group is elderly patients, many with reduced contrast sensitivity or
  cataract. The PI required good contrast (D42), and full contrast makes the result reflect timing rather than
  contrast detection.
- *Line width 3 mm.* The first version used 1.5 mm lines. After the first run the developer reported "the lines were
  quite narrow, difficult to see", so the width was doubled in 0.1.36 (D45). At 35 cm, 3 mm is about 0.5 degrees of
  visual angle, easily resolved with presbyopic or mildly impaired vision.
- *Diverging lines (open Lambda, 12 degrees) instead of parallel lines.* With two parallel thick black lines the
  developer found it "very difficult to focus with both eyes" (a repetitive vertical pattern invites binocular
  mis-fusion, the "wallpaper" effect). Turning each line 12 degrees outwards removes the repetition while keeping the
  left/right length comparison unchanged. Introduced as an option in 0.1.37 (D46) and made the default in 0.1.39
  (D48) together with the bull's-eye fixation mark.
- *Long line 30 mm, short line 25 mm (difference 5 mm, about 17%).* The length difference sets how hard the
  discrimination is at a given duration. It must be large enough that every participant can do it perfectly when the
  figure is shown long (so errors come from too little time, not from poor length discrimination), but small enough
  that young healthy observers do not reach the 1-frame floor. Pilot evidence (developer, young adult, Galaxy S22,
  60 Hz; same figure otherwise):

  | Short line | Runs | Inspection time | Observation |
  |---|---|---|---|
  | 20 mm (default 0.1.36-0.1.43) | 3 | 0.73, 0.80, 0.64 frames | at the floor: 22/24, 29/34 and 56/62 correct at the shortest possible duration, 1 frame |
  | 25 mm | 1 | 2.0 frames (95% CrI 1.2-3.2) | off the floor |

  The 0.1.42 run (parallel vs diverging lines and fixation mark changed, short line still 20 mm) showed that the
  short-line length, not the shape or the fixation mark, decided whether the result sat at the floor. The default was
  therefore changed to 25 mm in 0.1.44 (D50). A floor matters because a 60 Hz display cannot show anything shorter
  than one frame (16.7 ms): if healthy people are at 1 frame, the test cannot separate them, and less impaired
  patients would be indistinguishable from healthy controls. With 25 mm, all items still have a perfect or near-perfect
  score at 24 frames (400 ms) (13 of 13 in the developer's 25 mm run). First pilot runs in older adults were well off the floor and below
  the 30-frame ceiling; those data are kept in the private data repository and are not reported here.
- *Size in millimetres from the device, centred.* The figure has the same physical size on every supported phone
  (Section 3), so visual angle depends only on viewing distance.

## 7. Fixation mark

**Default: a 6 mm bull's-eye with a cross hair** (black disc, white cross, black centre dot; `itFix` = 1), drawn at
the screen centre on top of everything for the **whole trial**: fixation, target, mask and answer phases.

- *Why this shape.* The developer asked for a fixation mark that "makes it easier to look at the screen" from the
  viewing distance. The bull's-eye with cross hair is the fixation target that gave the most stable fixation among
  several shapes tested by Thaler et al. (2013) (D47).
- *Why for the whole trial.* The mark is identical in every phase, so its presence carries no information about the
  answer, and keeping it on screen means the eyes have a constant anchor between the two lines. The onset of the
  target is the only change at the centre of interest.
- *Where it sits.* The centre of the mark is at the screen centre, between the two lines, 15 mm below the top of the
  figure, so both lines are at the same distance from fixation. At 35 cm the lines lie about 2 to 3.5 degrees from
  fixation (parafoveal), and the whole figure spans about 5 degrees.

Before 0.1.38 the fixation was a small cross shown only during the 1000 ms fixation phase (`itFix` = 0, still
available).

## 8. Backward mask

**Since 0.1.61 (D68, default `itMask` = 3): solid black rectangle.** The rectangle of the 0.1.59 check patch (36 x
37.5 mm at the default sizes, covering both lines, the cross bar and a 2 mm margin) filled in solid black, with a white
ring keeping the bull's-eye visible. It has no line-shaped part, so neither leg appears to continue or grow, and no
white gaps through which the line's trace (or slow LCD pixels) could show; it is identical whichever leg was longer.
Distance from the foot of the long / short leg to the bottom edge: 4.7 / 9.5 mm. History: the 0.1.59 check patch made
the task about twice as easy as the bars in two older testers on iPhones (ABBA); 0.1.60 (preview only, D67) added
solid strips over both legs at the long length, which the PI saw as a motion signal (the short leg "getting longer").
A uniform (luminance) mask may mask less strongly than a pattern mask at longer durations, so IT can differ from the
bars: re-pilot ABBA against `?itMask=0` on iPhone and S22 before study use; not pooled with 0.1.59.

**0.1.59 (D66, `itMask` = 1): noise patch.** After the target, the whole figure is covered for 500 ms by **one rectangle of
random black and white square checks** (`itMask` = 1):

- check size = half the line width (1.5 mm), each check black with probability 1/2;
- the rectangle covers both lines (with their 12 degree tilt), the cross bar and a 2 mm margin (36 x 37.5 mm at the
  default sizes; whole checks, centred on the screen centre's vertical axis);
- a new pattern after every figure, generated from a fixed seed per mask number in the run (reproducible), and the
  same pattern on every frame of one mask;
- a white ring around the bull's-eye keeps the fixation mark visible.

**Why it was changed.** A check of the stimuli for unintended meanings (2026-12-21) found that the old mask, two
lightning bars side by side, can be read as the SS runes, whose display is banned in Germany, Austria and Hungary.
The legal risk in a research test was very low, but the impression was not acceptable for older patients and
reviewers. The figure (read only as neutral letters such as Greek pi) and the bull's-eye were kept. Random-check
(pattern) masks are a standard backward mask; the mask is the same whichever line is longer, so it gives no cue.
**Results from 0.1.59 on are not pooled with earlier versions without a bridging check** (the mask can change IT).

**Up to 0.1.58 (`itMask` = 0, still available): cover strips.** After the target, both lines were covered for 500 ms by **two identical zig-zag ("lightning") bars**, one along each
line, drawn in place of the figure (the cross bar is not redrawn). Each bar:

- follows the axis of its line (tilted 12 degrees like the line), from 1 mm above the top of the line to 2 mm below
  the end of the **long** line (33 mm along the axis);
- zig-zags six times with an amplitude of 1.6 mm either side of the axis;
- has a stroke width of 2 x (1.6 + line width / 2 + 0.8) = 7.8 mm, so the black stroke covers the full width of the
  line everywhere along the zig-zag, with 0.8 mm to spare.

**Why a mask.** Without a mask, the image of the figure persists in the visual system (iconic memory) after it
leaves the screen, so presentation time would not limit how long the information is available. A backward mask that
overlaps the figure's contours stops further processing at mask onset; that is what makes inspection time a measure
of processing speed (Vickers et al. 1972; Deary & Stough 1996).

**Why these masks.** Both bars are identical and both extend past the end of the long line, so the mask itself gives
no cue to which line was longer. The zig-zag gives the mask strong contours at many orientations over the exact place
of both lines. In 0.1.35 a 0.1 mm edge of the line could remain visible at the peaks of the zig-zag; the stroke rule
above was introduced in 0.1.36 to make sure the line is always fully covered (D45). After the first run the developer
confirmed that "the masks were ok, nothing revealed the length of the lines".

**Known risk.** In masked IT, some observers learn to use an apparent-motion cue at mask onset (the short line seeming
to "grow" into the mask). Testers should be asked after the run; if common, flash masks from the IT literature are
the alternative (Section 19).

## 9. Display timing

**Frame-locked presentation.** The duration of the target is specified as a whole number of display frames, never in
milliseconds. The app draws on a canvas inside the browser's `requestAnimationFrame` loop, which calls the drawing code
once per display refresh. On callback 0 to N-1 the figure is drawn, on callback N the mask is drawn, and from then on
the mask is redrawn every frame for 500 ms. A frame drawn in callback *k* reaches the screen at the next refresh, so
the figure is visible from about the time of callback 1 to the time of callback N+1.

**Duration actually shown (since 0.1.45).** The app records the timestamp of every callback during the target. The
duration used for the trial is the time from callback 1 to callback N+1, converted to whole frames with the median
frame duration from the display check (`it_frames_shown`, at least 1; milliseconds in `it_shown_ms`). If the
browser drops a frame, the figure stays on screen one frame longer than planned; the trial is then **scored at the
duration actually shown**, not discarded (D51, PI's decision: "use the duration actually shown rather than dropping
the measurement"). Before 0.1.45 such trials were invalid and repeated. In practice frame drops are rare: in the
first 320 trials on the Galaxy S22 every trial was frame-exact, and pilot runs on iPhones had 0-2 trials per run with
one frame more or fewer than planned. Both the planned (`it_frames`) and shown (`it_frames_shown`) frame counts are in
the data, and the full per-frame timestamp log is exported separately (Section 16).

**Reasons for this approach.** Browser timing on phones is not guaranteed; a `setTimeout`-based duration would be
rounded to frames anyway, and a dropped frame would change the duration without trace. Counting frames and logging
callback timestamps is the approach recommended for brief stimuli in web experiments (Anwyl-Irvine et al. 2020;
Pronk et al. 2019). A known limitation is that callback timestamps measure when the browser presents frames, not when
pixels change; LCD and OLED panels differ in pixel response time (Section 19).

**Other timing safeguards.**

- All page layout changes (button state, counter) are made at fixation onset, never during the target, and the
  screen is redrawn every frame during fixation and blanks, so the display is already producing a frame per refresh
  when the target appears (lessons from the wagon wheel versions, which lost one frame at stimulus onset in 11 of 61
  trials before this was fixed).
- If the median frame rate during a trial is outside 55-65 Hz, the trial is invalid and the run pauses with a
  message; Resume repeats the display check.
- Rotation or resizing of the screen during a trial makes it "interrupted" (invalid, repeated later).

## 10. Response

- **Answer buttons.** The left and right halves of the screen are the two buttons. Each half shows a small copy of
  the figure (about half size) with the long line on that side: left half = "left line longer", right half = "right
  line longer". The pictures make the response mapping obvious without reading, which matters for elderly
  participants and across languages. They are present during the whole trial in both halves, so they carry no
  information about the current answer.
- **Large targets.** The whole half of the screen counts, except a circle of 10 mm radius around the centre (taps on
  the figure itself are ignored). The PI required the interface to be robust for elderly patients (D11).
- **When answers count.** Taps are accepted only from mask onset; the first tap is the answer, and both buttons then
  turn grey until the next trial, so a double tap cannot answer the next trial. The chosen button turns blue, with a
  40 ms vibration where the phone supports it.
- **Time-out.** If no answer is given within 30 s after the mask, the trial is invalid and repeated later.
- **Scoring.** Correct = the half on the side of the long line.

## 11. Trial counts, placement and repeats

| Block | Trials | Presentation time | Purpose |
|---|---|---|---|
| Warm-up | 2 (`itWarmup`) | 24 frames (400 ms, `itWarmFrames`) | let the participant learn the task on easy items |
| Main | 78 (`itTrials`) | chosen by Psi-marginal, 1-30 frames | estimate the threshold |
| of which "easy" | every 16th main trial (`itEasyEvery`), i.e. 4 trials (0.1.54; before: 4 warm-up + every 8th = 13 easy) | 24 frames | keep motivation in elderly participants; inform the lapse rate |
| **Total** | **80** | | about 5 minutes |

All 80 trials (warm-up and easy ones included) enter the estimate. The side of the long line is balanced **at every
duration** (0.1.58, D65): each planned frame count has its own pair of one left and one right trial in random order, so
at any duration the two sides differ by at most one trial. A new pair opens with the side that is behind over the whole
run, which keeps the run total within 40 +- 2 (simulation, 300 runs). Up to 0.1.57 the pairs were balanced over the
run only, so at a single duration one side could be shown up to 10 times more often than the other; a side bias then
fell unevenly on the durations Psi used most. Re-shown invalid trials keep their side. `?itSideBalance=0` restores
the old order.

**Placement: Psi-marginal (Prins 2013).** Before each placed trial, the app computes, for every candidate duration
1, 2, ..., 30 frames, the expected entropy of the posterior distribution of the threshold after the next answer, and
shows the duration with the smallest expected entropy. This is the Psi method of Kontsevich & Tyler (1999) in its
"marginal" form: only the threshold is targeted, while the slope is treated as a nuisance parameter. The placement
posterior uses a grid of 60 thresholds (log-spaced, 0.5-60 frames), 16 slopes (log-spaced, 1-10) and a fixed lapse
rate of 0.04. It is updated after every valid trial with the duration actually shown. The upper limit of 30 frames
(500 ms) keeps the stimulus brief; older adults' IT in the literature lies well below this.

**Why 80 trials.** Simulations of the full procedure (60 simulated runs per condition, true slope 3, lapse 0.02;
`docs/it_design.md`) gave, for the log threshold, a standard deviation of 0.26-0.30 with 60 trials and 0.17-0.20 with
80 trials (about 18% of the threshold), with credible-interval coverage of 95-98%. 80 trials, about 5 minutes, was
judged the longest acceptable for elderly patients.

**Repeats of invalid trials.** A trial is invalid if it was interrupted (app hidden, screen rotated or resized),
timed out (30 s), or ran at the wrong refresh rate. Invalid trials are added again at the end of the queue, at most
twice per trial (`maxRepeats` = 2) and at most 25 times per run (`maxExtra`). Invalid trials are kept in the data with
the reason (`invalid_reason`) but do not enter the estimate. Since 0.1.45 a dropped frame does not make a trial
invalid (Section 9).

**Minimum data.** A result is shown only if at least 20 valid trials exist (`itMinFit`).

## 12. Psychometric model and estimate

**Model.** For a presentation time of *x* frames, the probability of a correct answer is

  P(correct | x) = 1/2 + (1/2 - λ) · F(x),  F(x) = 1 / (1 + exp(-β (ln x - ln α)))

a logistic function of log duration with guess rate 1/2 (two alternatives), lapse rate λ (errors from inattention at
any duration), slope β and threshold α. **The inspection time is α**, the duration at which F = 1/2, that is 75% correct
in the absence of lapses. The log-duration scale was chosen because thresholds of young and old people differ by a
factor rather than by a fixed amount.

**Estimate.** After the run, a grid posterior is computed from all valid trials: α on 121 log-spaced points from
0.5 to 60 frames, β on 16 log-spaced points from 1 to 10, λ on 0, 0.01, ..., 0.06 (prior uniform on each grid, i.e.
log-uniform in α and β). λ and β are marginalised out. Reported:

- **IT** = the median of the marginal posterior of α, in frames (`it_est_frames`) and in ms = frames x 1000 / measured
  refresh rate (`it_est_ms`);
- **95% credible interval** = the 2.5% and 97.5% quantiles of the marginal (`it_lo_*`, `it_hi_*`), by linear
  interpolation of ln α over the cumulative distribution;
- posterior SD of ln α (`it_log_sd`), posterior mean slope and lapse (`it_slope`, `it_lapse`);
- warnings if the upper limit reaches the longest duration shown (30 frames) or the lower limit reaches the bottom of
  the grid (faster than 1 frame).

**Why these choices.** The Bayesian grid estimate works with few trials, gives a credible interval for each run, and
does not fail when all answers at a duration are correct. The lapse rate is estimated rather than fixed, but limited
to 0-0.06: simulations showed that allowing lapses up to 0.1 widened the interval (x2.8 vs x2.6 ratio of upper to
lower limit) and shifted the estimate by -9 to -11% instead of -6 to -8%. The slope prior 1-10 replaced an initial
0.5-20, which made the interval much wider (x4.5-7.5). The small negative bias is a property of the lapse prior and is
the same factor at every threshold level, so it does not change rankings or group comparisons.

**Simulated performance of the chosen setting (80 trials)**

| True slope | SD of ln(IT) | CI upper/lower ratio | Coverage of 95% CrI | Bias |
|---|---|---|---|---|
| 1.5 | 0.33 | x3.5 | not reported | not reported |
| 3 | 0.17-0.20 | x2.6-2.7 | 95-98% | -6 to -8% |
| 6 | 0.11 | x2.1 | not reported | not reported |

Bias depends on the true lapse rate: -9% with no lapses, -1% at 0.05, +5% at 0.08.

**Validation of the code.** The JavaScript implementation (`js/it.js`) is checked against an independent reference
written in Python/numpy (`tools/it_ref.py`): expected entropies, chosen durations and the final estimates agree to
1e-7 on stored test cases (`tests/it.test.mjs`, run with `npm test`). Real pilot runs were re-analysed with the
reference and reproduced exactly.

## 13. Practice round

Added in 0.1.46 (D53) after the first older testers, one of whom made errors at long durations early in the run and
appeared to learn the task during it. A slow practice was chosen over an explanatory video because it lets the person
try both answers and receive feedback.

- **Optional** (0.1.47, D54): the instructions screen has **Start** (test at once) and **Practice first**. The PI
  wanted participants who already know the task, for example on a retest, not to have to practise every time.
- **6 trials**, long line balanced (3 left, 3 right) in random order.
- **Slowing presentation**: 90, 69, 52, 40, 31, 24 frames (1.5 s down to 400 ms, geometric steps); the last equals the
  warm-up duration of the test.
- Same fixation, figure, mask and answer screen as the test.
- **Feedback** after each answer: "Correct!" or "The LEFT/RIGHT line was longer", with the figure shown again
  **unmasked** for 2.5 s.
- At the end: "Practice finished: k of 6 correct", with **Practise again** or **Start the test**. Rounds can be
  repeated as often as wanted.
- Practice trials are **not** part of the test or the estimate. The scores of the practice rounds before a run are
  stored in the run's protocol record (for example `practice: "4/6 5/6 6/6"`).

## 14. Languages and text

All on-screen text is available in **English, Swedish, Norwegian (Bokmål), Danish and Hungarian** (Hungarian in the
formal form) (0.1.30, D38). Language choice: a URL parameter `?lang=xx` if given, otherwise the language last chosen
on this phone, otherwise the first supported language of the phone's settings, otherwise English. A flag button on
the start screen opens a popup of five large flags (0.1.41-0.1.43, D50-D52); the choice is remembered. Numbers on
screen use the local decimal comma; the data files are always in English with decimal points. The language used is
stored with each run. Instructions and results fit every screen without scrolling in all languages (checked at
several phone sizes). The start screen title shows the English name, with the translated name in smaller letters in
brackets (D51).

## 15. Result screen

The result screen shows the inspection time in frames ("Inspection time (75% correct)"), its value in milliseconds at
the measured refresh rate, and a plot of the proportion correct per duration with the fitted curve. The 95% credible
interval is computed and stored but **hidden from participants**; it is shown only in development mode (`?dev=1`)
(0.1.40, D49). Results above 30 frames are shown as "> 30 frames", because they are extrapolated beyond the longest
duration shown.

## 16. Data output

Each run produces two CSV files, named `wwit_<participant ID>_<phone ID>_<start time>_trials.csv` and `..._frames.csv`.

**Trials file** (one row per trial shown, invalid ones included). Main IT columns:

| Column | Meaning |
|---|---|
| `session_id`, `user_id`, `device_id`, `app_version`, `started_at` | run identification (participant ID as typed; random phone ID) |
| `protocol` | JSON with every parameter used (all of Section 18), the figure geometry, language and practice scores |
| `seed` | random seed (side order) |
| `calib_hz`, `screen_w`, `screen_h`, `dpr`, `user_agent` | display check and device |
| `order`, `trial`, `attempt` | order shown, scheduled trial number, repeat number |
| `level_phase` | `warmup`, `easy` or `psi` |
| `test` | `it` |
| `it_frames`, `it_frames_shown`, `it_shown_ms` | planned frames, frames actually shown, time actually shown |
| `long_side`, `response`, `match`, `rt_ms` | correct side, answer (`cw` = left half, `ccw` = right half; names kept from the wheel test), correct (1/0), response time from mask onset |
| `n_frames`, `mean_hz`, `median_interval_ms`, `max_interval_ms`, `dropped_frames`, `gaps_over_25ms` | frame statistics of the trial |
| `valid`, `invalid_reason`, `requeued` | validity and repeat |
| `psi_it_mean_frames`, `psi_it_logsd` | placement posterior before the trial |
| `it_est_frames`, `it_lo_frames`, `it_hi_frames`, `it_est_ms`, `it_lo_ms`, `it_hi_ms`, `it_log_sd`, `it_slope`, `it_lapse`, `fit_n`, `fit_valid`, `fit_warnings` | run result (same on every row) |

Wagon-wheel columns (`speed_*`, `v50_*`, ...) are empty in IT runs.

Since 0.1.62 also `break_before_ms` (length of the break just before the trial, empty = none), `run_no` (all finished runs
of this participant on this phone + 1), `plan_run` (planned run it stands for, empty = extra run) and `prev_run_h` (hours
since the previous finished run started).

**Frames file**: one row per display frame of every trial (`t_ms`, `interval_ms`), for independent timing checks.

**Storage and upload.** Runs are stored in the phone's browser. After the run the participant presses **Upload**,
which is also the consent to send; the text under the button says what is sent (participant ID, answers, phone model;
no name is required). Files go through a small Cloudflare Worker into a **private** GitHub repository
(`runs/<participant ID>/<phone ID>/`); the app's code is public and holds no credentials, and an upload can never
overwrite an existing file. Failed uploads are retried automatically. Download buttons are hidden from participants
(shown by a long press on the result or `?admin=1`). For a study, the participant ID should be a pseudonymous code,
and the data route must be approved by the institution (both GitHub and Cloudflare are US companies).

## 17. Repeated runs and retests

- **Within a run**: invalid trials are repeated (Section 11); the practice can be repeated (Section 13).
- **Between runs**: a participant may run the test any number of times. Each run is a separate file, identified by
  participant ID, phone ID and start time, so repeated runs of one person and people who type the same ID on
  different phones never mix (D31). The phone remembers the last participant to make repeated testing quick.
- **Schedule** (0.1.62, D69): by default 3 runs per person, each on a later calendar day than the last counted one. The
  start and thank-you screens name the next run and its first possible day. The app never blocks a run: a run before
  that day is an extra run, and a run that fails the quality check does not count and may be repeated at once. The plan
  is kept on the phone only, so all runs should be done on the same phone. 3 runs on separate days were chosen to
  average out day-to-day variation and to show practice effects; this is a judgement, not a tested optimum.
- **Test-retest reliability has not been established yet.** A formal reliability study (within-day and
  between-day, intraclass correlation, standard error of measurement, practice effects across sessions) is needed. The
  validation questions a study must answer are listed in `docs/study_questions.md` (written for the wheel test; the
  same questions apply to IT).

## 18. Parameter reference

All defaults are in `js/config.js`. Any value can be overridden in the URL for piloting (for example
`?itShortMm=20&itTrials=60`); overrides are recorded in the `protocol` column, so every run documents its own settings.

| Key | Default | Meaning |
|---|---|---|
| `test` | 1 | 1 = inspection time, 0 = wagon wheel |
| `itShortMm` | 25 | short line, mm (long line fixed at 30) |
| `itLineMm` | 3 | line width, mm |
| `itShape` / `itTiltDeg` | 1 / 12 | diverging lines, outward tilt in degrees (0 = parallel Pi) |
| `itFix` | 1 | bull's-eye for the whole trial (0 = small cross before the target only) |
| `itMask` | 3 | backward mask: 3 = solid black rectangle (0.1.61); 1 = random check patch (0.1.59); 0 = two lightning bars (<= 0.1.58) |
| `itFixation` | 1000 | fixation, ms |
| `itMaskMs` | 500 | mask, ms |
| `itTimeout` | 30000 | answer time-out, ms |
| `iti` | 500 | blank between trials, ms |
| `itWarmup` / `itWarmFrames` | 2 / 24 | warm-up trials and their duration (frames) |
| `itTrials` | 78 | main trials |
| `itEasyEvery` | 16 | every 16th main trial at `itWarmFrames` |
| `itSideBalance` | 1 | 1 = long side balanced at every duration (0.1.58); 0 = over the run only |
| `itMaxFrames` | 30 | longest duration placement may choose |
| `itAlphaMin`, `itAlphaMax`, `itAlphaN`, `itFitAlphaN` | 0.5, 60, 60, 121 | threshold grid (frames): placement and estimate |
| `itBetaMin`, `itBetaMax`, `itBetaN` | 1, 10, 16 | slope grid |
| `itPsiLapse` | 0.04 | lapse assumed for placement |
| `itLapseMax`, `itLapseStep` | 0.06, 0.01 | lapse grid for the estimate |
| `itMinFit` | 20 | minimum valid trials for a result |
| `itPractice`, `itPracticeStart`, `itPracticeEnd`, `itPracticeFeedbackMs` | 6, 90, 24, 2500 | practice round |
| `bar` | 1 | progress bar between trials; 0 = trial number (<= 0.1.61) |
| `breaks`, `breakReadyMs` | 2, 1000 | self-paced breaks per run; fixation alone after a break, ms |
| `planRuns`, `planGapDays` | 3, 1 | planned runs per person; calendar days between them (0 runs = no schedule) |
| `targetHz`, `minHz`, `maxHz` | 60, 55, 65 | required refresh rate |
| `maxRepeats`, `maxExtra` | 2, 25 | repeats of invalid trials per trial / per run |
| `lang` | (phone) | en, sv, nb, da, hu |
| `dev`, `admin` | off | show credible interval; show download buttons |

## 19. Limitations and open questions

- **Display technology.** Callback timestamps show when frames are presented, not when pixels change. LCD panels
  (for example iPhone 8, SE 2nd/3rd generation, XR, 11) respond more slowly than OLED panels (Galaxy S22, newer iPhones), which
  can lengthen the effective presentation of a 1-2 frame target. Norms should be per display type, or a study should
  use one phone model. A slow-motion video check of the actual flash length on the study phones is still open.
- **Phone models.** Physical size is exact only for models in the tables; Android models used in a study must be
  added (`ANDROID_PPI` in `js/screensize.js`).
- **Viewing distance and lighting** are not controlled by the app and must be fixed by the study protocol.
- **Side bias.** Some participants prefer one answer when unsure. The 2AFC model assumes no bias; a bias shifts the
  estimate only a little in the pilot data, but a model with a side criterion may be worth reporting as a sensitivity
  analysis. Since 0.1.58 the sides are balanced at every duration, so a bias falls equally on both sides at each
  duration and per-side or bias-term re-scoring (signal detection d' and criterion c) is not distorted by an uneven
  side mix.
- **Floor in young fast observers.** With a 25 mm short line young adults are off the floor, but the fastest may
  still approach 1-2 frames. They are not the target group.
- **Apparent-motion cue at mask onset** (Section 8): to be checked by asking participants.
- **Reliability, norms and validity** (healthy age norms, known-groups differences in heart disease, convergent
  validity with processing-speed tests, responsiveness) are not established yet (`docs/study_questions.md`).
- **Second measure.** Visual temporal order judgement is built as test 2 (`?test=2`, 0.1.49, D56; Section 22).

## 20. Development timeline

| Version | Date | Change | Decision |
|---|---|---|---|
| 0.1.0-0.1.34 | 2026-12-13 to 15 | wagon wheel illusion test (see Section 2) | D1-D42 |
| 0.1.35 | 2026-12-15 | masked inspection time, default test; 80 trials, Psi-marginal, Bayesian estimate | D43 |
| 0.1.36 | 2026-12-15 | lines 3 mm (were 1.5); mask always covers the line | D45 |
| 0.1.37 | 2026-12-15 | option: diverging lines (12 degrees) | D46 |
| 0.1.38 | 2026-12-15 | option: bull's-eye fixation for the whole trial | D47 |
| 0.1.39 | 2026-12-15 | diverging lines and bull's-eye become defaults | D48 |
| 0.1.40 | 2026-12-15 | credible interval hidden on the result screen | D49 |
| 0.1.41-0.1.43 | 2026-12-15 | flag language picker | D50-D52 |
| 0.1.44 | 2026-12-15 | short line 25 mm (was 20) | D50 |
| 0.1.45 | 2026-12-15 | trials with a dropped frame scored at the duration actually shown | D51 |
| 0.1.46 | 2026-12-16 | slow practice round with feedback | D53 |
| 0.1.47 | 2026-12-16 | practice only on its own button | D54 |
| 0.1.48 | 2026-12-16 | renamed Temporal Resolution Test | D55 |
| 0.1.49 | 2026-12-16 | second test: visual temporal order judgement (`?test=2`); IT stays the default | D56 |
| 0.1.50 | 2026-12-16 | TOJ offset variant (`&tojMode=1`: which disc disappears first) | D57 |
| 0.1.51 | 2026-12-17 | TOJ result = shortest absolute delay with 75% correct order (IT model on abs SOA); JND/PSS secondary | D58 |
| 0.1.62 | 2026-12-24 | progress bar, 2 breaks, thank-you screen, schedule of 3 runs on 3 days (preview) | D69 |
| 0.1.61 | 2026-12-22 | IT mask = solid black rectangle (checks ~2x easier on iPhones; 0.1.60 leg strips gave a motion cue) | D68 |
| 0.1.59 | 2026-12-21 | IT mask = random check patch (lightning bars could be read as SS runes) | D66 |

(D49-D52 were each used twice on 2026-12-15 by parallel development threads; `docs/handoff.md` gives both.)

**Studies must report the app version.** Every data row carries `app_version`; results from versions before 0.1.44
(20 mm short line) or before 0.1.39 (parallel lines, small cross) are not comparable with later versions.

## 21. Draft Methods paragraph

The following is a starting point, to be adapted to the study's actual devices, setting and version.

> Visual inspection time was measured with the Temporal Resolution Test (version 0.1.48), a browser-based task run on
> a smartphone at a refresh rate of 60 Hz (checked before each run; runs were allowed at 55-65 Hz). The phone was held
> in landscape orientation at about [35] cm in [normal room lighting]. Stimuli were black on a white background and
> sized in millimetres from the device's known pixel density. On each trial a bull's-eye fixation mark (6 mm) was shown
> for 1000 ms and stayed on screen throughout the trial. A figure consisting of a horizontal bar and two lines, each
> turned 12° outwards (3 mm wide; one 30 mm and one 25 mm long; long line left or right in random balanced order), was
> then presented for a whole number of display frames and immediately followed by a 500 ms backward mask of two
> zig-zag bars covering both lines over the full length of the longer line. Participants indicated, without time
> limit, which line had been longer by tapping the corresponding half of the screen. Each run comprised 80 trials:
> two warm-up trials and every sixteenth subsequent trial were presented for 24 frames (400 ms); the remaining 74 trial
> durations (1-30 frames) were chosen by the Psi-marginal adaptive method (Prins, 2013). Presentation times were
> verified from frame timestamps, and each trial was scored at the duration actually displayed. Inspection time was
> defined as the presentation time yielding 75% correct responses, estimated as the posterior median of the threshold
> of a logistic psychometric function of log duration (guess rate 0.5; slope and lapse rate, 0-0.06, marginalised),
> with a 95% credible interval, and expressed in frames and milliseconds. [Before the test, participants could
> complete an optional practice round of six slow trials (1500-400 ms) with feedback.]

## 22. Second test: visual temporal order judgement (TOJ, `?test=2`)

Added in 0.1.49 (D56; Barna 2026-12-16: "Add the TOJ test to the existing app: a run command option shall switch
between the current test and the new one"). TOJ was ranked as the second alternative after IT (D44). The plain link
still runs inspection time; `?test=2` runs TOJ, `?test=1` IT, `?test=0` the old wagon wheel. Everything not listed here
is shared with IT: platform and 60 Hz check (Section 3), session flow and pause rules (Section 4), physical size from
the device without calibration (Section 6), answer by tapping a screen half (Section 10), repeat rules
(Section 11), five languages (Section 14), upload and file names (Section 16). Code: `js/toj.js`; settings `toj*` in
`js/config.js`, all overridable in the URL.

**Why TOJ.** The person reports which of two stimuli appeared first. Like IT it asks "how much time do you need" and
not "up to which rate can you follow", so a 60 Hz screen does not cap it for older people. Visual TOJ thresholds are
clearly longer in older adults and relate to processing speed and to sensory measures (Busey et al. 2010, 261
participants; Ulbrich et al. 2009). Unlike IT it needs no mask, and the stimulus is two large high-contrast discs.

**Screen.** White background. A bull's-eye fixation mark (6 mm, as in IT, Section 7) at the centre and two empty grey
rings (placeholders, line 0.6 mm, #777) with centres 20 mm left and right of the centre stay on screen for the whole
trial, so that only the discs change. Discs: black, 10 mm across, filling a ring.

**Trial.**
1. Fixation 1000 ms (`tojFixation`): bull's-eye and the two empty rings.
2. The first disc appears in one ring. After N whole display frames (the onset asynchrony, SOA) the second disc
   appears in the other ring (`tojMaxFrames` = 20 frames, 333 ms at 60 Hz, is the longest SOA placed).
3. Both discs stay on for 500 ms after the second onset (`tojHoldMs`), then both disappear together, so only the
   onsets carry the order.
4. Untimed answer (timeout 30 s, then the trial is shown again): tap the half of the screen on the side whose disc came
   FIRST. Each half shows a light grey circle with a dark "1"; kept light so it never looks like a stimulus disc.
   Answers count from the second onset. Taps within 10 mm of the centre are ignored.
5. Duration actually shown (as D51 for IT): the SOA used is measured from the frame callbacks (first disc on screen to
   second disc on screen), in whole frames (CSV `toj_soa_shown_frames`, `toj_soa_shown_ms`).

Sign convention: SOA > 0 = the left disc came first. There are no simultaneous (SOA 0) trials, so every trial has a
correct answer.

**Protocol (80 trials, about 4-6 min; 40 in 0.1.52 only).** 4 warm-up trials at |SOA| 15 frames (250 ms), then
76 main trials (`tojTrials`; `?tojTrials=36` gives the 40-trial version), every 8th an easy one at 15 frames (9 in
all), the rest (67) placed by Psi-marginal (Prins 2013). Which side comes first is balanced in random pairs (40 left,
40 right in a full run); 0.1.53 (D60) went back to 80 trials because older testers' 40-trial repeats varied widely
(GABI 8.6 / 2.5 frames, GYULA 3.2 / 1.6 / 4.7 frames, 2026-12-18); the one-parameter curve is kept; Psi then chooses the best |SOA| (1-20 frames) for that side.
Practice: as IT (D53/D54), an optional "Practice first" button runs 6 slow trials (SOA 40 -> 15 frames) with feedback
("Correct!" or "the LEFT/RIGHT dot came first") and a slow replay of the trial; not in the estimate.

**0.1.51 primary measure (D58, replaced in 0.1.52 by the curve below): shortest absolute delay with 75% correct order.** Barna (2026-12-17, after
his offset run): "the real aim should be to test whether short absolute duration is noticeable or not, rather than
left-to-right and right-to-left are balanced". Each trial is scored correct or incorrect order against x = |SOA|
(frames) with the inspection-time model and placement (Section 12): P(correct | x) = 1/2 + (1/2 - lapse) /
(1 + exp(-b (ln x - ln a))); threshold a = |SOA| at 75% correct without lapses; grids as IT (a 0.5-60 frames, b 1-10,
lapse 0-0.06); Psi-marginal on a over |SOA| 1-20 frames. The first side still comes from balanced pairs. A side bias
lowers the correct share on one side and so raises a, which fits the question "is this delay noticeable". Result
screen: a in frames and ms (CI with `?dev=1`, PSS shown there too); plot P(correct) against |SOA| (log axis). CSV:
`toj_thr_frames`, `toj_thr_lo/hi_frames`, `_ms`, `toj_thr_log_sd`, `toj_thr_slope`, `toj_thr_lapse`, `toj_abs_frames`;
`psi_toj_*` now describe this placement. The JND/PSS model below is kept as a secondary fit of the same data
(`toj_jnd_*`, `toj_pss_*`, `toj_lapse`).
Why: in Barna's offset run (0.1.50, 80/80 correct) the JND placement never went below 3 frames (most trials 5-9),
because at short SOAs the JND and the PSS are hard to separate, so the floor estimate was an extrapolation.
Simulation (40 runs per cell, true lapse 0.02, measure = true |SOA| at 75% correct): threshold-on-|SOA| design bias
-7 to -18% (same with or without a PSS; 0.1.49 design -3 to -37%, worst with a PSS), SD of log 0.14-0.39 (0.1.49:
0.18-0.50), and 40-66 of 80 trials at 1-3 frames when the threshold is there (0.1.49: about 15). Open: the 95%
interval covered the true value in only 78-90% of simulated runs (100% at the floor), because the true curve of a
TOJ observer is not exactly log-logistic in |SOA|; a wider slope prior did not fix it. Treat the interval as
approximate until checked on real data.

**Primary measure since 0.1.52 (D59): one-parameter TOJ-shaped curve on |SOA| (40 trials in 0.1.52, 80 again from 0.1.53, D60).** Barna asked (2026-12-17)
whether systematic error sources could be corrected to narrow the interval and cut trials; he then chose on a card
"Switch and cut to 40 trials". Analysis (project file wwit/analysis/toj_error_sources_2026-12-17.md): the effective
log-logistic slope of a TOJ observer is 1.55-1.85, at the bottom of the 0.1.51 slope prior (1-10); the free slope and
its prior were the systematic error (negative bias, under-coverage), not lapses (easy trials 26/26 correct) or side
bias. The model now is P(correct | x) = lapse/2 + (1 - lapse) / (1 + 3^(-x/T)), x = |SOA| in frames, i.e. the
0.1.49 TOJ observer with PSS 0 scored correct/incorrect; T = |SOA| at 75% correct without lapses (= the JND of a
PSS-0 observer). Only T and the lapse are fitted; the shape fixes the slope. Grids: T log-uniform 0.25-60 frames
(placement 60 points, estimate 121; `tojThrMin/Max/N`, `tojFitThrN`), lapse 0, 0.01, ..., 0.06 (estimate),
0.04 (placement). Psi-marginal on T over |SOA| 1-20. Result: posterior median of T and its 2.5 / 97.5% quantiles.
Same CSV columns as 0.1.51 (`toj_thr_*`), `toj_thr_slope` is blank; JND/PSS fit kept as secondary columns. The fit
record has `measure` = `abs75toj` (0.1.51: `abs75`, IT model, has a slope); the result plot draws the matching curve.
Simulation of the app's own code (js/toj.js session and estimate, 40 runs per cell, 40 trials, true lapse 0.02,
truth = |SOA| at 75% correct):

| True JND / PSS (frames) | Truth | Bias | SD of log | Coverage | CI width (hi/lo) |
|---|---|---|---|---|---|
| 1.5 / 0 | 1.50 | -8% | 0.26 | 95% | x4.5 |
| 3 / 0 | 3.00 | -15% | 0.33 | 93% | x4.0 |
| 3 / 1.5 | 3.21 | -11% | 0.32 | 98% | x3.8 |
| 6 / 0 | 6.00 | -4% | 0.28 | 100% | x4.1 |
| 10 / 1 | 10.03 | -4% | 0.30 | 95% | x3.9 |

The analysis's separate simulation gave for 40 trials SD 0.27-0.36, bias -6 to -13%, coverage 93-97%, and for 80
trials with this model SD 0.25-0.31, bias -1 to -5%: halving the trials costs about 10-20% in SD and some bias, but
coverage is now near 95% (0.1.51 at 80 trials: 80-93%). **Caveat:** the advantage is partly built into the
simulation, because the simulated observers follow exactly this shape. A real observer's curve may differ (a
cumulative Gaussian is close; a strong PSS bends the folded curve). Older testers' data should be checked for fit
(e.g. observed vs fitted proportion correct per |SOA| bin) before the 40-trial result is relied on.
Validation: `tools/toj_ref.py` (numpy, abs_* functions) writes `absCases` to `tests/fixtures/toj_cases.json`;
`tests/toj.test.mjs` replays them (placement entropies, chosen |SOA| and every estimate value agree to 1e-7). Headless
Chrome run (844 x 390, 60 Hz, emulated S22): 40/40 trials valid (4 warm-up, 32 Psi, 4 easy), every shown SOA = planned,
result screen and plot without scrolling, no console errors.

**0.1.49-0.1.50 model (now secondary).** P(answer "left first" | s) = lapse/2 + (1 - lapse) / (1 + exp(-ln 3 (s - PSS) / JND)),
s = signed SOA in frames. PSS = point of subjective simultaneity (a side preference in the answers also lands here).
JND = just noticeable difference: the SOA beyond the PSS at which the order is reported correctly 75% of the time
without lapses (half the 25-75% distance). The reported result is the JND, the usual TOJ threshold. Grid posterior:
JND log-uniform 0.25-40 frames (121 points), PSS uniform -8 to 8 frames (step 0.25), lapse 0, 0.01, ..., 0.06.
Result: posterior median of the JND and its 2.5 / 97.5% quantiles (95% credible interval), in frames and in ms
(x 1000 / measured Hz); PSS likewise (CSV only). Placement uses a coarser grid (JND 50 points, PSS step 0.5, lapse fixed
0.04). Above 20 frames the screen shows "> 20 frames". As for IT, the interval is shown only with `?dev=1` (D49).

**Validation.** `tools/toj_ref.py` (numpy, written from the method) produces `tests/fixtures/toj_cases.json`;
`tests/toj.test.mjs` replays them: placement entropies, the chosen SOA for each side and every estimate value agree with
the JS to 1e-7. A headless Chrome run (844 x 390 and 667 x 375, 60 Hz) with a simulated observer that read the disc
onsets from the canvas pixels: 80/80 trials valid, every shown SOA equal to the planned SOA, no console errors, no
screen scrolls in en, sv, hu.

**Simulation (40 simulated runs per cell, 80 trials, true lapse 0.02).**

| True JND (frames) | True PSS | JND coverage | JND bias | SD of log JND | CI width (hi/lo) | PSS SD (frames) |
|---|---|---|---|---|---|---|
| 1.5 | 0 | 85% | -26% | 0.43 | x5.8 | 1.0 |
| 3 | 0 | 88% | -16% | 0.35 | x3.8 | 1.2 |
| 3 | 2 | 90% | -14% | 0.31 | x3.9 | 1.2 |
| 6 | 0 | 95% | -11% | 0.30 | x3.4 | 1.8 |
| 6 | -3 | 95% | -11% | 0.27 | x2.8 | 1.7 |
| 10 | 1 | 90% | -8% | 0.25 | x2.4 | 2.7 |
| 6 (lapse 0.06) | 0 | 90% | -2% | 0.33 | x2.9 | 2.2 |

TOJ is less precise per trial than IT (SD of log threshold about 0.3 against 0.18) because the model has one more
free parameter (PSS) and the answer is not a two-interval choice. Below about 2 frames (33 ms, young observers) the
1-frame SOA step limits the estimate. The bias is a fixed fraction (as for IT, from the lapse prior), so it shifts
all results alike.

**CSV columns (in addition to the shared ones).** `test` = toj; `toj_soa_frames` (planned, signed),
`toj_soa_shown_frames`, `toj_soa_shown_ms`, `first_side`; `toj_jnd_frames`, `toj_jnd_lo_frames`, `toj_jnd_hi_frames`
and the same in ms; `toj_jnd_log_sd`; `toj_pss_frames` with `_lo_`/`_hi_` and `toj_pss_ms`; `toj_lapse`;
`psi_toj_jnd_mean_frames`, `psi_toj_jnd_logsd`, `psi_toj_pss_frames` (placement posterior before the trial).
`response` is `cw` for the left half, `ccw` for the right half (as in IT); `match` = 1 when the order was right.

**Offset variant (0.1.50, D57, `?test=2&tojMode=1`).** After Barna's first run (Galaxy S22, 0.1.49: 79/80 correct,
right down to a 1-frame SOA, JND 0.67 frames = below the 1-frame floor; "It felt very easy in all steps") he chose a
harder variant. Here both discs come on TOGETHER after the fixation, stay on for 600 ms plus a random 0-300 ms
(`tojOnMs`, `tojOnJitterMs`; random so the moment cannot be anticipated), then one disc disappears and the other N
frames later; the person taps the side whose disc disappeared FIRST. Everything else (placement, model, estimate,
icons, practice with slow replay, CSV) is unchanged; the CSV adds `toj_mode` (0 onset, 1 offset) and `toj_on_ms`.
Reason: the order of two offsets is generally judged less precisely than the order of two onsets, because offsets give
a weaker transient signal; whether that is enough to lift healthy people off the 1-frame floor has to be tried on a
phone. Headless check (844 x 390, 60 Hz): 80/80 trials valid, every shown SOA = planned (read back from the canvas).
The onset version (tojMode 0) stays the default of `?test=2`.

**Open points.** No human data apart from Barna's first onset run (floor). Disc size, distance and the 500 ms hold are first choices,
not tuned. Whether the PSS (side bias) is useful on its own, as seen in the older IT testers, is a study question.

**Name of the scoring curve, for a Methods section (added 2026-12-17).** The curve has no name of its own; it is a
standard **logistic psychometric function** (Wichmann & Hill 2001) applied to TOJ data. TOJ answers are conventionally
summarised by a sigmoid function of the signed SOA, whose 50% point is the point of subjective simultaneity (PSS) and
whose half 25-75% distance is the just-noticeable difference (JND) (for example Shore et al. 2001; Spence et al. 2001).
With the PSS fixed at zero, the function can be folded onto the absolute delay: proportion of correct order reports as a
function of |SOA|, rising from 50% (guessing) at |SOA| = 0. Its 75% point then equals the JND and is the classic
temporal order threshold, the delay at which order is reported correctly 75% of the time (Hirsh & Sherrick 1961).
Suggested wording: "Proportion correct was fitted with a logistic psychometric function of |SOA| centred at zero,
P = λ/2 + (1 − λ) / (1 + 3^(−|SOA|/JND)), so that the JND is the SOA giving 75% correct order judgements (lapse rate
λ)." The base 3 is what places the 75% point exactly at |SOA| = JND (1 / (1 + 3^(−1)) = 0.75); it is the same
parameterisation as the 0.1.49 JND/PSS model above (exp(ln 3 · x) = 3^x). Folding assumes no side bias; a bias
lowers accuracy on one side and so raises the fitted JND, which suits the question "is this delay noticeable". Note
that TOJ thresholds also contain decision components (García-Pérez & Alcalá-Quintana 2012), which a paper can mention
as a limitation. Since 0.1.52 (D59) this is the curve the app fits (above, with T = JND).

## 23. References

Every reference below was checked against PubMed on 2026-12-16 (PMID given), except the one marked otherwise. Links
go to the DOI.

### 23.1 Sources of the design

Inspection time paradigm and its interpretation
- Vickers D, Nettelbeck T, Willson RJ (1972). Perceptual indices of performance: the measurement of 'inspection time'
  and 'noise' in the visual system. *Perception* 1(3):263-295. PMID 4680931.
  [doi:10.1068/p010263](https://doi.org/10.1068/p010263). The original IT task and Pi figure (Section 6).
- Deary IJ, Stough C (1996). Intelligence and inspection time: achievements, prospects, and problems. *American
  Psychologist* 51(6):599-608. Review of the IT literature and of masking. *Not indexed in PubMed and not verified
  here; check the record (doi:10.1037/0003-066X.51.6.599) before citing.*

Adaptive placement and estimation (Sections 11-12)
- Kontsevich LL, Tyler CW (1999). Bayesian adaptive estimation of psychometric slope and threshold. *Vision Research*
  39(16):2729-2737. PMID 10492833. [doi:10.1016/s0042-6989(98)00285-5](https://doi.org/10.1016/s0042-6989(98)00285-5).
- Prins N (2013). The psi-marginal adaptive method: how to give nuisance parameters the attention they deserve (no
  more, no less). *Journal of Vision* 13(7):3. PMID 23750016. [doi:10.1167/13.7.3](https://doi.org/10.1167/13.7.3).

Fixation mark (Section 7)
- Thaler L, Schütz AC, Goodale MA, Gegenfurtner KR (2013). What is the best fixation target? The effect of target
  shape on stability of fixational eye movements. *Vision Research* 76:31-42. PMID 23099046.
  [doi:10.1016/j.visres.2012.10.012](https://doi.org/10.1016/j.visres.2012.10.012).

Stimulus timing in web browsers and on phones (Section 9)
- Anwyl-Irvine A, Dalmaijer ES, Hodges N, Evershed JK (2021). Realistic precision and accuracy of online experiment
  platforms, web browsers, and devices. *Behavior Research Methods* 53(4):1407-1425. PMID 33140376.
  [doi:10.3758/s13428-020-01501-5](https://doi.org/10.3758/s13428-020-01501-5).
- Pronk T, Wiers RW, Molenkamp B, Murre J (2020). Mental chronometry in the pocket? Timing accuracy of web
  applications on touchscreen and keyboard devices. *Behavior Research Methods* 52(3):1371-1382. PMID 31823223.
  [doi:10.3758/s13428-019-01321-2](https://doi.org/10.3758/s13428-019-01321-2).

Choice of IT for elderly and cardiac patients (Section 2)
- Bonney KR, Almeida OP, Flicker L, et al. (2006). Inspection time in non-demented older adults with mild cognitive
  impairment. *Neuropsychologia* 44(8):1452-1456. PMID 16426646.
  [doi:10.1016/j.neuropsychologia.2005.12.002](https://doi.org/10.1016/j.neuropsychologia.2005.12.002).
- Gregory T, Callaghan A, Nettelbeck T, Wilson C (2009). Inspection time predicts individual differences in everyday
  functioning among elderly adults: testing discriminant validity. *Australasian Journal on Ageing* 28(2):87-92.
  PMID 19566803. [doi:10.1111/j.1741-6612.2009.00366.x](https://doi.org/10.1111/j.1741-6612.2009.00366.x).
- Waiter GD, Fox HC, Murray AD, et al. (2008). Is retaining the youthful functional anatomy underlying speed of
  information processing a signature of successful cognitive ageing? An event-related fMRI study of inspection time
  performance. *NeuroImage* 41(2):581-595. PMID 18395472.
  [doi:10.1016/j.neuroimage.2008.02.045](https://doi.org/10.1016/j.neuroimage.2008.02.045).
- Vogels RLC, Scheltens P, Schroeder-Tanka JM, Weinstein HC (2007). Cognitive impairment in heart failure: a
  systematic review of the literature. *European Journal of Heart Failure* 9(5):440-449. PMID 17174152.
  [doi:10.1016/j.ejheart.2006.11.001](https://doi.org/10.1016/j.ejheart.2006.11.001).
- Connors EJ, Hauson AO, Barlet BD, et al. (2021). Neuropsychological assessment and screening in heart failure: a
  meta-analysis and systematic review. *Neuropsychology Review* 31(2):312-330. PMID 33428163.
  [doi:10.1007/s11065-020-09463-3](https://doi.org/10.1007/s11065-020-09463-3).

Temporal order judgement (Section 22)
- Busey T, Craig J, Clark C, Humes L (2010). Age-related changes in visual temporal order judgment performance:
  relation to sensory and cognitive capacities. *Vision Research* 50(17):1628-1640. PMID 20580644.
  [doi:10.1016/j.visres.2010.05.003](https://doi.org/10.1016/j.visres.2010.05.003). Large age differences in visual TOJ.
- Ulbrich P, Churan J, Fink M, Wittmann M (2009). Perception of temporal order: the effects of age, sex, and cognitive
  factors. *Aging, Neuropsychology, and Cognition* 16(2):183-202. PMID 19105053.
  [doi:10.1080/13825580802411758](https://doi.org/10.1080/13825580802411758). Longer temporal-order thresholds in the elderly.

TOJ scoring model (Section 22, "Name of the scoring curve"; checked in PubMed 2026-12-17)
- Wichmann FA, Hill NJ (2001). The psychometric function: I. Fitting, sampling, and goodness of fit. *Perception &
  Psychophysics* 63(8):1293-1313. PMID 11800458. [doi:10.3758/bf03194544](https://doi.org/10.3758/bf03194544).
  Fitting psychometric functions, including lapses.
- Wichmann FA, Hill NJ (2001). The psychometric function: II. Bootstrap-based confidence intervals and sampling.
  *Perception & Psychophysics* 63(8):1314-1329. PMID 11800459. [doi:10.3758/bf03194545](https://doi.org/10.3758/bf03194545).
- Hirsh IJ, Sherrick CE (1961). Perceived order in different sense modalities. *Journal of Experimental Psychology*
  62:423-432. PMID 13907740. [doi:10.1037/h0045283](https://doi.org/10.1037/h0045283). Classic temporal order threshold.
- Shore DI, Spence C, Klein RM (2001). Visual prior entry. *Psychological Science* 12(3):205-212. PMID 11437302.
  [doi:10.1111/1467-9280.00337](https://doi.org/10.1111/1467-9280.00337). Visual TOJ summarised by PSS and JND.
- Spence C, Shore DI, Klein RM (2001). Multisensory prior entry. *Journal of Experimental Psychology: General*
  130(4):799-832. PMID 11757881. [doi:10.1037//0096-3445.130.4.799](https://doi.org/10.1037//0096-3445.130.4.799).
  Unspeeded TOJs at varying SOAs, PSS and JND.
- García-Pérez MA, Alcalá-Quintana R (2012). On the discrepant results in synchrony judgment and temporal-order
  judgment tasks: a quantitative model. *Psychonomic Bulletin & Review* 19(5):820-846. PMID 22829342.
  [doi:10.3758/s13423-012-0278-y](https://doi.org/10.3758/s13423-012-0278-y). Decision components in TOJ thresholds.

### 23.2 Studies using inspection time in medical research

| Condition | Study | Finding | PMID, DOI |
|---|---|---|---|
| Hypertension (elderly, untreated) | Kalra L, Jackson SH, Swift CG (1993). Psychomotor performance in elderly hypertensive patients. *J Hum Hypertens* 7(3):279-284. | IT threshold 158 vs 52 ms in 25 hypertensive patients aged 62-78 vs matched controls; stable over 4 weeks | 8345496 (no DOI) |
| Mild cognitive impairment | Bonney et al. 2006 (above) | 28 MCI vs 28 matched controls: longer IT, unaffected by education | 16426646 |
| Alzheimer's disease, Korsakoff's psychosis | Deary IJ, Hunter R, Langan SJ, Goodwin GM (1991). Inspection time, psychometric intelligence and clinical estimates of cognitive ability in pre-senile Alzheimer's disease and Korsakoff's psychosis. *Brain* 114(6):2543-2554. | IT impaired in Alzheimer's, not in Korsakoff's; correlated with MMSE and CAMCOG | 1782530, [doi:10.1093/brain/114.6.2543](https://doi.org/10.1093/brain/114.6.2543) |
| MCI, Alzheimer's, Lewy body dementia | Bailon O, Roussel M, Boucart M, Krystkowiak P, Godefroy O (2010). Psychomotor slowing in mild cognitive impairment, Alzheimer's disease and Lewy body dementia: mechanisms and diagnostic value. *Dement Geriatr Cogn Disord* 29(5):388-396. | Visual IT impaired in AD and markedly in LBD (related to visual hallucinations); proposed as a diagnostic marker | 20484908, [doi:10.1159/000305095](https://doi.org/10.1159/000305095) |
| Stroke | Godefroy O, Spagnolo S, Roussel M, Boucart M (2010). Stroke and action slowing: mechanisms, determinants and prognosis value. *Cerebrovasc Dis* 29(5):508-514. | 36 patients without hand motor deficit: visual IT slower than controls, linked to right inferior parietal lesions | 20299792, [doi:10.1159/000297968](https://doi.org/10.1159/000297968) |
| Stroke / TIA with reduced dexterity | Low E, Crewther SG, Ong B, Perre D, Wijeratne T (2017). Compromised motor dexterity confounds processing speed task outcomes in stroke patients. *Front Neurol* 8:484. | IT used as a motor-free index of cognitive speed | 28983276, [doi:10.3389/fneur.2017.00484](https://doi.org/10.3389/fneur.2017.00484) |
| Parkinson's disease | Johnson AM, Almeida QJ, Stough C, et al. (2004). Visual inspection time in Parkinson's disease: deficits in early stages of cognitive processing. *Neuropsychologia* 42(5):577-583. | Longer IT than controls, not resolved by levodopa; deficit distinct from motor impairment | 14725796, [doi:10.1016/j.neuropsychologia.2003.10.011](https://doi.org/10.1016/j.neuropsychologia.2003.10.011) |
| Parkinson's disease, freezing of gait | Alhassan M, Hovis JK, Almeida QJ (2020). Visual processing speed in freezing and non-freezing Parkinson's disease patients. *Clin Park Relat Disord* 3:100060. | Length-discrimination IT: freezers slower than non-freezers, both slower than controls | 34316642, [doi:10.1016/j.prdoa.2020.100060](https://doi.org/10.1016/j.prdoa.2020.100060) |
| Ageing, Parkinson's disease | Phillips JG, Schiffter T, Nicholls ME, et al. (1999). Does old age or Parkinson's disease cause bradyphrenia? *J Gerontol A Biol Sci Med Sci* 54(8):M404-M409. | Temporal-order IT variant: older adults slower than young; medicated PD not slower than age-matched controls | 10496546, [doi:10.1093/gerona/54.8.m404](https://doi.org/10.1093/gerona/54.8.m404) |
| Ageing | Ebaid D, Crewther SG, MacCalman K, Brown A, Crewther DP (2017). Cognitive processing speed across the lifespan: beyond the influence of motor speed. *Front Aging Neurosci* 9:62. | No IT difference between age groups, unlike motor-dependent speed tests | 28381999, [doi:10.3389/fnagi.2017.00062](https://doi.org/10.3389/fnagi.2017.00062) |
| Ageing, everyday function | Gregory et al. 2009 (above) | Slower baseline IT predicted poorer everyday function 42 months later (age 74-88) | 19566803 |
| Ageing, brain imaging | Waiter et al. 2008 (above) | IT-related fMRI networks preserved in cognitive sustainers, absent in decliners | 18395472 |
| Schizophrenia | Badcock JC, Williams RJ, Anderson M, Jablensky A (2004). Speed of processing and individual differences in IQ in schizophrenia: general or specific cognitive deficits? *Cogn Neuropsychiatry* 9(4):233-247. | Patients slower and more variable than siblings and controls | 16571584, [doi:10.1080/13546800344000228](https://doi.org/10.1080/13546800344000228) |
| Schizophrenia | Badcock JC, Dragović M, Waters FAV, Jablensky A (2005). Dimensions of intelligence in schizophrenia: evidence from patients with preserved, deteriorated and compromised intellect. *J Psychiatr Res* 39(1):11-19. | IT slow even in patients with preserved IQ | 15504419, [doi:10.1016/j.jpsychires.2004.05.002](https://doi.org/10.1016/j.jpsychires.2004.05.002) |
| Acute hypoglycaemia (non-diabetic) | McCrimmon RJ, Deary IJ, Huntly BJ, MacLeod KJ, Frier BM (1996). Visual information processing during controlled hypoglycaemia in humans. *Brain* 119(4):1277-1287. | IT deteriorated during clamp-induced hypoglycaemia while visual acuity did not | 8813290, [doi:10.1093/brain/119.4.1277](https://doi.org/10.1093/brain/119.4.1277) |
| Acute hypoglycaemia, type 1 diabetes | Ewing FM, Deary IJ, McCrimmon RJ, Strachan MW, Frier BM (1998). Effect of acute hypoglycemia on visual information processing in adults with type 1 diabetes mellitus. *Physiol Behav* 64(5):653-660. | IT worse during hypoglycaemia (p < 0.005) | 9817577, [doi:10.1016/s0031-9384(98)00120-6](https://doi.org/10.1016/s0031-9384(98)00120-6) |
| Recurrent severe hypoglycaemia, type 1 diabetes | Langan SJ, Deary IJ, Hepburn DA, Frier BM (1991). Cumulative cognitive impairment following recurrent severe hypoglycaemia in adult patients with insulin-treated diabetes mellitus. *Diabetologia* 34(5):337-344. | Frequency of severe hypoglycaemia correlated with IT | 1864488, [doi:10.1007/BF00405006](https://doi.org/10.1007/BF00405006) |
| Type 2 diabetes | Pearce KL, Noakes M, Wilson C, Clifton PM (2012). Continuous glucose monitoring and cognitive performance in type 2 diabetes. *Diabetes Technol Ther* 14(12):1126-1133. | IT used as the speed-of-processing measure alongside glucose monitoring | 23046398, [doi:10.1089/dia.2012.0143](https://doi.org/10.1089/dia.2012.0143) |
| Cholinergic drugs | Thompson JC, Stough C, Ames D, Ritchie C, Nathan PJ (2000). Effects of the nicotinic antagonist mecamylamine on inspection time. *Psychopharmacology* 150(1):117-119. | Mecamylamine slowed IT; partly reversed by donepezil | 10867984, [doi:10.1007/s002130000409](https://doi.org/10.1007/s002130000409) |
| Cholinergic drugs | Erskine FF, Ellis JR, Ellis KA, et al. (2004). Evidence for synergistic modulation of early information processing by nicotinic and muscarinic receptors in humans. *Hum Psychopharmacol* 19(7):503-509. | Combined nicotinic + muscarinic blockade strongly impaired IT (randomised, placebo-controlled) | 15378678, [doi:10.1002/hup.613](https://doi.org/10.1002/hup.613) |
| Cholinergic marker (hypothesis) | Nathan PJ, Stough C (2001). Inspection time: a neuropsychophysiological test for measuring the functional integrity of the cholinergic system. *Med Hypotheses* 57(6):759-760. | Proposes IT as a marker of cholinergic function | 11918442, [doi:10.1054/mehy.2001.1484](https://doi.org/10.1054/mehy.2001.1484) |
| Nicotine | Stough C, Mangan G, Bates T, et al. (1995). Effects of nicotine on perceptual speed. *Psychopharmacology* 119(3):305-310. | Smoking shortened IT | 7675966, [doi:10.1007/BF02246296](https://doi.org/10.1007/BF02246296) |

No study using IT specifically in heart failure was found in PubMed (searches on 2026-12-16 combined "inspection
time" with heart, cardiac, cardiovascular and hypertension); the closest cardiovascular evidence is the hypertension
study above. This gap is a point a paper can make.
