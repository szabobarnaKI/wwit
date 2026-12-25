# Measurement change log (newest first)

"Meas." = can the change move a result? Results across a "yes" line are not pooled without a bridging check.
Full reasons: docs/handoff.md decisions (D numbers).

| Version | Date | D | Change | Meas. |
| --- | --- | --- | --- | --- |
| 0.1.64 | 2026-12-25 | D71 | (preview) progress bar on screen during the whole trial (static while figure and mask are shown) | possible (extra static element) |
| 0.1.63 | 2026-12-25 | D70 | (preview) repeat schedule of 0.1.62 removed; breaks, progress bar and thank-you screen kept | no (vs 0.1.62) |
| 0.1.62 | 2026-12-24 | D69 | (preview) 2 self-paced breaks per run; progress bar instead of the trial number; thank-you screen; schedule of 3 runs on 3 days | possible (fatigue, attention) |
| 0.1.61 | 2026-12-22 | D68 | IT mask: one solid black rectangle over the whole figure (was check patch) | yes (stimulus) |
| 0.1.60 | 2026-12-22 | D67 | (preview only, rejected) check patch + solid strips over both legs: short leg appeared to grow | yes (stimulus) |
| 0.1.59 | 2026-12-21 | D66 | IT backward mask: random check patch over the whole figure (was two lightning bars) | yes (stimulus) |
| 0.1.58 | 2026-12-21 | D65 | IT long side balanced at every duration (left/right pair per frame count; was over the run) | yes (trial order) |
| 0.1.57 | 2026-12-18 | D64 | Build hash, URL overrides and run QC (verdict + flags) in CSV; research-use label; QC fail notice | no (adds checks) |
| 0.1.55 | 2026-12-18 | D62 | Hand demo before practice; round-start captions | possible (instruction) |
| 0.1.54 | 2026-12-18 | D61 | IT easy trials 13 -> 6 (warm-up 2, every 16th), total 80 | yes |
| 0.1.53 | 2026-12-18 | D60 | TOJ back to 80 trials | yes |
| 0.1.52 | 2026-12-17 | D59 | TOJ one-parameter curve on abs. SOA | yes |
| 0.1.51 | 2026-12-17 | D58 | TOJ primary = abs. delay threshold | yes |
| 0.1.47 | 2026-12-16 | D54 | Practice only on its own button | possible |
| 0.1.46 | 2026-12-16 | D53 | Optional IT practice (6 slow trials) | possible |
| 0.1.45 | 2026-12-15 | D51 | IT trials with dropped frames scored at shown duration | yes |
| 0.1.44 | 2026-12-15 | D50 | IT short leg 25 mm (was 20) | yes |
| 0.1.39 | 2026-12-15 | D48 | IT diverging legs + bull's-eye fixation default | yes |
| 0.1.35 | 2026-12-15 | D43 | IT becomes the default test | yes |
Older versions (wagon wheel): docs/handoff.md.
