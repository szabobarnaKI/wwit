# wwit
Wagon Wheel Illusion Test as a static web app for phone browsers (Android Chrome, iPhone Safari).
No backend: results stay on the phone and leave as CSV.

- Open `index.html` over HTTPS (camera/QR and fullscreen need HTTPS). Local: `python3 -m http.server`.
- Protocol defaults are in `js/config.js`; any value can be overridden in the URL for piloting,
  e.g. `index.html?rampStart=4&denseA=20` (speeds in degrees per frame). Overrides are written into the CSV (`protocol` column).
- Tests: `npm test` (Node 20+). Firth reference values come from `tools/firth_ref.py`
  (independent direct maximization of the penalized likelihood); `tools/firth_check.do`
  re-runs the same data in Stata `firthlogit`.
- Protocol simulation: `node tools/sim_protocol.mjs [runs]` (results for 0.1.17 in `docs/sim_0.1.17.md`).
- State and decisions: `docs/handoff.md`.
