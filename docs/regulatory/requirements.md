# Requirements (REQ) and their tests

Started 2026-12-18 (D64) from the existing behaviour; extend with every new feature (rule 3 in README.md).

| REQ | Requirement | Test(s) |
| --- | --- | --- |
| REQ-T1 | Each trial records frame timestamps; dropped frames and 60 Hz gaps are counted | core: frame stats; frameStats maxGapFrame |
| REQ-T2 | Brief-target trials are scored at the duration actually shown | it: "a trial with a dropped frame counts at the duration actually shown" |
| REQ-T3 | Runs with < 90% frame-exact trials or median refresh outside 55-65 Hz are marked invalid | qc: frame timing; incomplete/refresh |
| REQ-Q1 | Every run gets a QC verdict and flag codes from fixed limits (qc_limits.md) | qc: all tests |
| REQ-Q2 | Interrupted / timed-out trials are repeated and not counted | it: invalid trials shown again; toj: invalid shown again |
| REQ-V1 | Every CSV row carries app_version, build_hash, url_overrides, protocol JSON | qc: CSV carries build hash; core: CSV columns |
| REQ-V2 | build_hash matches the shipped files | build: fingerprint up to date |
| REQ-B1 | IT: at every planned duration the long side differs between left and right by at most one trial; run total within +-2 | it: "long side balanced at every duration" |
| REQ-S4 | IT line-piece mask (default): 45-65% black over the patch, reproducible per run, new per figure, identical for both answers | it: "line-piece mask" |
| REQ-S3 | IT solid square mask (default): one black rectangle covering the whole figure, no checks, identical for both answers | it: "solid square mask", "noise mask" (coverage) |
| REQ-S1 | IT mask covers both lines and the bar at every shape, does not depend on the long side, is reproducible per run | it: "noise mask" |
| REQ-M1 | IT placement and estimate equal the Python reference | it: match tools/it_ref.py |
| REQ-M2 | TOJ placement and estimate equal the Python reference | toj: match tools/toj_ref.py |
| REQ-M3 | Psi posterior equals the Python reference | psi: match tools/psi_ref.py |
| REQ-M4 | Firth fit and profile CI equal the reference | firth tests (tools/firth_ref.py) |
| REQ-S1 | Stimulus size from device tables, no user calibration | screen: S22 lookup; iPhone keys |
| REQ-L1 | All texts in en/sv/nb/da/hu with the same placeholders | i18n tests |
| REQ-L2 | "For research use only. Not for diagnosis." on start and result screens | headless check (manual) |
| REQ-D1 | Uploads go only to named targets, never overwrite | upload: worker tests |
