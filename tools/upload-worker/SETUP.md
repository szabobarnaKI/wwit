# Set up "Upload to GitHub" (once, about 30 minutes, free)

The app cannot hold a GitHub password or token, because its code is public. A small free Cloudflare Worker holds
the token and commits the files. The app shows the "Upload to GitHub" button only after step 4.

## 1. Data repository (GitHub)
Create a new repository, e.g. `wwit-data`. Make it PRIVATE if it will ever hold patient runs
(the app repo `wwit` is public, so patient files must never go there). Tick "Add a README" so it has a `main` branch.
(Claude can create the repository for you if you ask.)

## 2. Token that can only write to that repository (GitHub)
GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
- Repository access: Only select repositories > `wwit-data`
- Permissions > Repository permissions > Contents: Read and write (nothing else)
- Expiration: the longest offered; note the date (uploads stop when it expires; then make a new one and redo 3c).
Copy the token (starts with `github_pat_`). Do not paste it into any chat or file.

## 3. Worker (Cloudflare, free plan, no card)
a. Sign up at dash.cloudflare.com. Workers & Pages > Create > Worker > "Start with Hello World" > name it
   `wwit-upload` > Deploy.
b. Edit code: replace everything with the contents of `tools/upload-worker/worker.js` from the wwit repo > Deploy.
c. Settings > Variables and Secrets > Add:
   | Name | Type | Value |
   |---|---|---|
   | GITHUB_TOKEN | Secret | the token from step 2 |
   | REPO | Text | `szabobarnaKI/wwit-data` |
   | BRANCH | Text | `main` |
   | DIR | Text | `runs` |
   | UPLOAD_KEY | Text | `wwit-upload-1` (same as `UPLOAD.key` in js/config.js) |
   | ALLOWED_ORIGIN | Text | `https://szabobarnaki.github.io` |
   Deploy again.
d. Copy the Worker's address, e.g. `https://wwit-upload.<your-name>.workers.dev`.

## 4. Turn it on in the app
Send the Worker address to Claude (it is not secret). It goes into `UPLOAD.url` in js/config.js; then the result
screen and Past sessions show the button. Older runs still stored on the phone can be uploaded from Past sessions
> Open > Upload to GitHub.

## What happens
- Pressing the button is the consent; the text under it says what is sent (participant ID, responses, phone
  model; no name). Files: `runs/<ID>/<phone ID>/wwit_<ID>_<phone ID>_<time>_trials.csv` and `..._frames.csv`, one commit each.
  The phone ID is a random 8-character code made once per phone (shown on the start screen, and in the CSV column
  device_id), so two testers who type the same name on different phones never mix, and repeated runs of one person
  are separate files by start time. Clearing the browser's site data gives the phone a new phone ID.
- No network or an error: the run is marked "not uploaded" and retried automatically when the app is next opened
  (or when the phone comes back online). An upload never overwrites a file already there.
- Junk: the Worker address and key are public, so anyone could send files; the Worker accepts only WWIT file names
  under 20 MB into `runs/`, and can never read or delete anything. If it is ever abused, change UPLOAD_KEY in
  both places.
- Data protection: patient data then sits on GitHub and passes through Cloudflare (both US companies). Clear this
  with your institution before uploading study participants' runs.
