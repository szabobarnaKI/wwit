# wwit

**New to the project? Start with [docs/handbook.md](docs/handbook.md)**: purpose, design, background, state, next steps, test plan and the path to a diagnostic tool, with links to all other documents.

Temporal Resolution Test (until 0.1.47: Wagon Wheel Illusion Test; the repository keeps the name wwit) as a static web app for phone browsers (Android Chrome, iPhone Safari).
No backend: results stay on the phone and leave as CSV.

- Open `index.html` over HTTPS (camera/QR and fullscreen need HTTPS). Local: `python3 -m http.server`.
- Protocol defaults are in `js/config.js`; any value can be overridden in the URL for piloting,
  e.g. `index.html?rampStart=4&denseA=20` (speeds in degrees per frame). Overrides are written into the CSV (`protocol` column).
- Tests: `npm test` (Node 20+). Firth reference values come from `tools/firth_ref.py`
  (independent direct maximization of the penalized likelihood); `tools/firth_check.do`
  re-runs the same data in Stata `firthlogit`.
- Protocol simulation: `node tools/sim_protocol.mjs [runs]` (results for 0.1.17 in `docs/sim_0.1.17.md`).
- Design of the test (for Methods sections): `docs/design.md`.
- State and decisions: `docs/handoff.md`.
