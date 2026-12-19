# Diagnostic readiness (read before ANY change to the app)

Barna 2026-12-18: "steer the app development so that moving to an accepted diagnostic tool is as easy as possible,
including frame drops, version tracking, validity flags, etc." (D64). The app stays **research use only** until a
regulatory decision; this folder keeps the records that a later MDR file (likely Class IIa, Rule 11) will need, so
that study data collected now can count.

Files: `intended_purpose.md` (draft claim), `requirements.md` (REQ IDs mapped to tests), `risk_log.md` (hazards and
controls), `qc_limits.md` (run validity limits, versioned), `change_log.md` (what changed in the MEASUREMENT per
version). Gap analysis (Claude Doc, private): https://claude.ai/artifact/492yhPBQzGkKjVPSJXnuo7

## Development rules (every thread, every change)

1. **Traceability.** Run `node tools/stamp_build.mjs` after changing any shipped file (index.html, qr.html, css/,
   js/, vendor/); `npm test` fails if js/build.js is stale. Never remove app_version, build_hash, url_overrides or
   the protocol JSON from the CSV. Bump APP_VERSION for every deployed change.
2. **Change log.** Any change that can move a result (stimulus, timing, trial count, model, priors, scoring, QC
   limits, screen sizing) gets a line in `change_log.md` with the D number, and is "measurement-relevant: yes".
   Results from versions with different measurement are not pooled without a bridging check.
3. **Requirements and tests.** A new behaviour gets a REQ line in `requirements.md` and at least one automated test
   named there. Numerical code is checked against an independent reference (Python in tools/) as before.
4. **Risk.** A change that can make a result wrong without anyone noticing (timing, size, answer mapping, data
   mix-up, model) gets a row in `risk_log.md` with its control and how the control is verified.
5. **Quality control, never silently weaker.** Run-level QC (js/qc.js) must cover every test type. Limits are
   constants (not URL options); changing one bumps QC_VERSION and is logged in `qc_limits.md` and `change_log.md`.
   A new failure mode found in pilots (as with frame drops, side bias, swapped answers) becomes a QC flag.
6. **Frame timing.** Every trial keeps its frame timestamps (frames CSV) and the planned vs shown duration.
   Timing problems are recorded and flagged, never hidden. Validity on a phone model needs a photodiode or
   slow-motion check before that model is listed as supported.
7. **Frozen releases for studies.** Study data come only from a frozen copy: `sh tools/publish_release.sh <version>`
   (immutable folder release/<version>/, git tag v<version>). The root URL is for development and may change daily.
   Barna's own development runs never count as study evidence.
8. **Claims.** No diagnostic wording in the app, docs or publications ("diagnose", "detect disease", "grade
   severity") while research-use only; "For research use only. Not for diagnosis." stays on start and result screens.
9. **Data.** No names or health data in the public repo; participant data only in wwit-data (private) now and in an
   EU-hosted, access-controlled store before patient studies (DPIA first). Upload targets by name only (D63).
10. **Usability evidence.** Problems seen with older testers are written down (task, use error, fix) in the
    project's analysis files; they become the formative usability record (IEC 62366-1).
11. **Handbook.** Every change to the app updates `docs/handbook.md` in the same commit (version, design summary,
    state, next steps, regulatory table). Barna 2026-12-19.
