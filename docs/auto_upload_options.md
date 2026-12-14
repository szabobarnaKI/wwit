# Automatic upload of run CSVs and frame logs: options

Written 2026-12-14 (app 0.1.19) for Barna to choose. Nothing is built yet.

Goal: when a run finishes, the phone sends the trials CSV and the frame log somewhere Barna can read them,
with no action from the tester, at no cost.

Hard constraint: the app is a public static site (GitHub Pages, public repo). Anything in its code is readable by
anyone, so it can hold no secret (no GitHub token, no Drive password, no service key with read rights).
Every option below is therefore "write-only drop box": the phone can add files, but cannot read or delete them.

Common to all options (built into the app whichever is chosen):
- Upload starts on the result screen; a line shows "Uploaded" or "Not uploaded yet, will retry".
- Unsent runs stay queued on the phone (localStorage) and are retried at the next app start, so no data is lost
  when there is no network. The Download buttons stay as a fallback.
- Payload = the two CSV files as now, plus app version and a random run id (prevents double copies on retry).
- Only the pseudonymous participant ID leaves the phone (no name, no birth date).

## Option A (recommended): Google Apps Script web app writing to a Drive folder

How: Barna creates a small script (about 30 lines, I write it) in his Google account, deploys it as a web app
"execute as me, access: anyone". The app POSTs the files to its URL; the script saves them as CSV files in a Drive
folder (one subfolder per participant) and can also append one summary row (ID, date, v50, CI) to a Google Sheet.

- Cost: free (consumer Google account; quotas far above a study's needs, e.g. 20 simultaneous executions,
  6 min per call).
- Setup: about 15 minutes for Barna, once: paste script, Deploy, copy the URL into js/config.js. No server, no card.
- Security: the URL is public, so anyone who finds it could post junk files; they cannot read anything.
  Mitigation: the script accepts only well-formed WWIT CSVs below a size limit, and a non-secret app key.
- Data protection: the files land in Barna's Google Drive. For research data on patients (health data, special
  category under GDPR) a personal Gmail Drive is usually NOT acceptable to an ethics committee / institution;
  a Google Workspace account of the institution (with a data processing agreement) is. The code is the same,
  only the account changes. Check with the institution's data protection officer.
- Limit: Barna then reads files from Drive (or I can read them through the Google Drive connector in Claude).

## Option B: GitHub repository via a free proxy (Cloudflare Worker)

How: a Cloudflare Worker (free plan, 100k requests/day) holds a GitHub token as a secret and commits each upload
to a PRIVATE data repository (e.g. szabobarnaKI/wwit-data, uploads/<ID>/...). The app POSTs to the Worker.

- Cost: free (Cloudflare account, no card needed for Workers free plan).
- Setup: about 30-45 minutes (Cloudflare account, Worker, fine-grained token limited to the one data repo).
- Security: token stays in the Worker, never in the app. Same "public URL can receive junk" issue as A, same mitigation.
- Fits the current workflow best: files appear as commits where Claude threads already read them (today they are
  uploaded by hand to uploads/ in the public wwit repo).
- Data protection: GitHub (US company) and Cloudflare both process the data; weaker position for patient data
  than an institutional account. Fine for Barna's own development runs.
- Must use a private repo: the wwit repo is public, so patient files must never go there.

## Option C: Supabase free tier (EU region possible)

How: a Supabase project (Postgres + storage); the app inserts rows/files using the public "anon" key, with
row-level security allowing insert only.

- Cost: free tier (500 MB database, 1 GB file storage), BUT free projects are paused after 7 days without
  activity and must be restored by hand; a pause during a quiet study week would make uploads fail
  (the phone queue would retry later).
- Setup: about 30-60 minutes; security rules must be written correctly (an error can expose data).
- Data protection: EU region (e.g. Frankfurt) can be chosen; Supabase offers a DPA. Better than A-personal or B on
  paper, but a small company's free tier is still a hard sell for patient data.

## Option D: Firebase (Google) Firestore

- Since October 2024 Firebase file storage needs the Blaze (pay-as-you-go) plan with a billing card, even if
  usage stays within the free quota. Firestore (database) still works on the free Spark plan, so CSV text could
  be stored as documents, with insert-only rules.
- More setup than A for no gain. Not recommended.

## Not workable
- Direct upload to GitHub or Drive from the phone without a proxy: needs a token in the public code (anyone could
  then delete or read data). Rejected.
- E-mail via mailto/share sheet: needs the tester to press Send (already possible with "Share CSV").

## Recommendation

- Development now (Barna's own S22 runs): Option A with Barna's Google account, or Option B if he prefers files
  to keep landing in GitHub where Claude reads them. A is quicker to set up and needs no card or extra account.
- Study with patients: Option A on an institutional Google Workspace account (same code), after the data
  protection officer agrees; or whatever storage the institution already approves, behind the same small proxy.

Sources: Firebase storage change FAQ (firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024);
Supabase pausing (supabase.com/docs/guides/platform/free-project-pausing); Apps Script quotas
(developers.google.com/apps-script/guides/services/quotas).
