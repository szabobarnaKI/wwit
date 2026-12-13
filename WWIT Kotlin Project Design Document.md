# Project Design Document: Wagon Wheel Illusion Test (WWIT) Mobile App

**Target Repository:** `szabobarnaKI/wwit`  
**Target Platforms:** Android & iOS (via Kotlin Multiplatform + Compose Multiplatform)  
**Author Background Context:** Developer experienced in Borland Delphi (strongly typed records, deterministic event loops) and Stata (`firthlogit` statistical modeling), building a first mobile app with a browser/cloud-first workflow preference.  
**Document Purpose:** Complete architectural specification, engineering roadmap, hardware mitigation strategies, and AI-assistant execution guide (ready for Claude AI).

---

## 1. Executive Summary & App Description

The **Wagon Wheel Illusion Test (WWIT)** mobile application is a cross-platform psychophysical testing instrument designed for Android and iOS smartphones. It measures an observer's perceptual reversal threshold (the wagon wheel illusion) when viewing a rotating circular dot array.

### Core User Flow
1. **Participant Identification:** Collects a string `user_id` via either **manual keyboard entry** or **camera QR code scan**. (In Phase 2, the QR payload also encodes destination routing metadata for the **GreenLight eCRF** system).
2. **Psychophysical Stimulus Loop (50 Trials):**
   - Displays a preset symmetric dot-pattern image rotating at a randomized angular speed and randomized direction (Clockwise / Counter-Clockwise).
   - Enforces a strict maximum stimulus visibility duration of **$\le 10.0\text{ seconds}$** (`10,000 ms`) per trial.
   - Renders animation frames at a target display refresh rate of **$\ge 70\text{ Hz}$**.
   - Provides large **Left** and **Right** directional arrow controls on the left and right edges of the screen for the participant to report perceived rotation direction.
   - Logs each trial's true speed, true direction, perceived direction, response time, refresh rate telemetry, and binary match outcome (`1` = perceived matches physical direction, `0` = non-match / perceptual reversal).
3. **On-Device Statistical Modeling (Firth Logistic Regression):**
   - Immediately after trial 50 completes, fits a **Firth-penalized logistic regression** model (`match ~ speed`) to eliminate small-sample/separation bias.
   - Computes the **50% turning-point speed** ($v_{0.5}$), defined as the speed where predicted match probability $P(\text{match}) = 0.5$.
4. **Results & Persistence:**
   - Displays the calculated turning-point speed ($v_{0.5}$), model coefficients ($\hat{\beta}_0, \hat{\beta}_1$), and any hardware/fit warnings.
   - Saves the complete session and raw 50-trial dataset locally as a historical record.
5. **Phase 2 Extension — GreenLight eCRF Integration:**
   - Automatically transmits completed session summaries and trial logs over HTTPS to the **GreenLight eCRF** API, resolving the endpoint URL and study/subject identifiers from the scanned QR code ID.

---

## 2. Architecture & Kotlin Multiplatform (KMP) Structure

Using **Kotlin Multiplatform (KMP)** with **Compose Multiplatform** mirrors Borland Delphi's strongly typed, deterministic architecture while keeping 100% of statistical logic, trial state machines, and data models in pure Kotlin (`commonMain`)—allowing unit verification in a browser/cloud environment without requiring physical phones during early development.

```text
wwit/
├── PROJECT_DESIGN.md                        # This design & Claude AI handoff document
├── README.md
├── build.gradle.kts
├── settings.gradle.kts
├── gradle/libs.versions.toml
│
├── shared/                                  # Shared KMP business, math & data layer
│   └── src/
│       ├── commonMain/kotlin/com/szabobarnaki/wwit/
│       │   ├── model/
│       │   │   ├── SessionModels.kt         # ParticipantInfo, SessionRecord, HardwareTelemetry
│       │   │   ├── TrialModels.kt           # TrialSpec, TrialOutcome, RotationDirection
│       │   │   └── RegressionModels.kt      # FirthFitResult (beta0, beta1, speedP50, warnings)
│       │   ├── stats/
│       │   │   ├── FirthLogisticSolver.kt   # Penalized MLE via Newton-Raphson / Fisher scoring
│       │   │   └── Matrix2x2.kt             # Exact 2x2 matrix inversion & trace helpers
│       │   ├── trial/
│       │   │   ├── TrialGenerator.kt        # Balanced/randomized 50-trial schedule builder
│       │   │   └── TrialEngine.kt           # Deterministic state machine (<= 10s cap, scoring)
│       │   ├── qr/
│       │   │   └── QrPayloadParser.kt       # Extracts user_id + optional GreenLight routing info
│       │   ├── storage/
│       │   │   └── SessionRepository.kt     # SQLDelight / local persistence contract
│       │   ├── ecrf/
│       │   │   ├── GreenLightModels.kt      # Serialized eCRF DTOs
│       │   │   └── GreenLightSyncService.kt # Offline-first queue & HTTPS uploader (Phase 2)
│       │   └── platform/
│       │       └── PlatformCapabilities.kt  # expect declarations for Hz control & QR scanner
│       │
│       ├── commonTest/kotlin/com/szabobarnaki/wwit/
│       │   ├── FirthLogisticSolverTest.kt   # Cross-validated against Stata `firthlogit` outputs
│       │   ├── TrialEngineTest.kt           # Verifies 50-trial bounds, 10s timeout, match flags
│       │   └── QrPayloadParserTest.kt       # Tests plain string IDs vs. eCRF URI/JSON QR payloads
│       │
│       ├── androidMain/kotlin/com/szabobarnaki/wwit/
│       │   ├── platform/
│       │   │   ├── AndroidDisplayManager.kt # Requests >=90/120Hz Window mode & measures frame Hz
│       │   │   └── AndroidQrScanner.kt      # CameraX + ML Kit Barcode Scanning
│       │   └── storage/AndroidDriverFactory.kt
│       │
│       └── iosMain/kotlin/com/szabobarnaki/wwit/
│           ├── platform/
│           │   ├── IosDisplayManager.kt     # CADisplayLink ProMotion (120Hz) frame pacing & Hz log
│           │   └── IosQrScanner.kt          # AVFoundation AVCaptureMetadataOutput QR reader
│           └── storage/IosDriverFactory.kt
│
└── composeApp/                              # Shared Compose Multiplatform UI
    └── src/
        ├── commonMain/kotlin/com/szabobarnaki/wwit/ui/
        │   ├── EntryScreen.kt               # Manual user_id input + "Scan QR" trigger
        │   ├── CalibrationBanner.kt         # Displays active screen Hz & <70Hz warning if any
        │   ├── StimulusCanvasScreen.kt      # Time-delta dot rotation + Left/Right arrow buttons
        │   ├── SummaryScreen.kt             # Displays speedP50, regression curve, save status
        │   └── HistoryScreen.kt             # Past sessions list & Phase 2 GreenLight sync status
        ├── androidMain/.../MainActivity.kt
        └── iosMain/.../MainViewController.kt
```

---

## 3. Solving Key Technical Challenges

### 3.1 Handling the $\ge 70\text{ Hz}$ Screen Refresh Rate Requirement
Mobile displays vary between fixed $60\text{ Hz}$ panels (standard iPhones, entry-level Androids) and variable $90\text{ Hz}–120\text{ Hz}$ panels (iPhone ProMotion, modern mid/high-tier Androids). Software cannot force a physical $60\text{ Hz}$ screen to refresh at $70\text{ Hz}$, so the app must combine **active high-refresh requests**, **time-based animation decoupling**, and **hardware telemetry auditing**:

1. **Active OS Refresh-Rate Request:**
   - **Android (`androidMain`):** Query `Display.supportedModes` for modes with `refreshRate >= 70f` (typically $90\text{ Hz}$ or $120\text{ Hz}$). Set `window.attributes.preferredDisplayModeId` (or `preferredRefreshRate`) on the active `Window` so the OS does not throttle the app down to $60\text{ Hz}$ to save battery.
   - **iOS (`iosMain`):** Add `<key>CADisableMinimumFrameDurationOnPhone</key><true/>` to `Info.plist` (mandatory on iOS for $>60\text{ Hz}$ rendering in third-party apps). Use `CADisplayLink` with `preferredFrameRateRange = CAFrameRateRangeMake(80f, 120f, 120f)` to lock onto ProMotion $80–120\text{ Hz}$ cadence.
2. **Delta-Time ($\Delta t$) Angular Integration (Never Frame-Counting):**
   - Never increment dot rotation by a fixed angle per frame. Instead, use Compose's monotonic frame clock (`withFrameNanos { frameTimeNanos -> ... }`) to compute exact elapsed nanoseconds since trial start:
     $$\theta(t) = \theta_0 + d \cdot \omega \cdot (t_{\text{now}} - t_{\text{start}})$$
     where $d \in \{-1, +1\}$ is direction and $\omega$ is angular velocity ($\text{deg/s}$). This guarantees physically accurate rotational speed even if a single frame drops, and ensures the stimulus hides at *exactly* $t_{\text{now}} - t_{\text{start}} \ge 10.0\text{ s}$.
3. **Pre-Allocated Geometry on `Canvas`:**
   - Compute all dot coordinates once at trial initialization. Inside `Canvas { ... }`, apply a single matrix rotation (`rotate(degrees = currentAngle)`) and batch-draw circles so frame render time stays well under $2\text{ ms}$ (leaving ample headroom inside an $8.3\text{ ms}$ $120\text{ Hz}$ budget).
4. **Empirical Frame-Rate Auditing (`HardwareTelemetry`):**
   - Measure actual inter-frame intervals ($\Delta t_k$) during every trial.
   - Record `reported_hz`, `measured_mean_hz`, `dropped_frame_count`, and `meets_70hz_requirement` (`Boolean`) per trial and per session.
   - Display a clear non-blocking banner on the start screen if the physical device caps out below $70\text{ Hz}$ so clinical/research operators immediately know if a phone lacks a high-refresh screen.

---

### 3.2 Handling QR Code Reading (Phase 1 & Phase 2 Compatible)
To keep Phase 1 simple while seamlessly enabling Phase 2 **GreenLight eCRF** routing without rewriting the scanner, decouple **camera capture** from **payload parsing**:

1. **Platform Camera Implementations (`expect/actual`):**
   - **Android:** Use **CameraX** (`ImageAnalysis`) paired with **Google ML Kit Barcode Scanning** (`Barcode.FORMAT_QR_CODE`)—works completely offline, handles glare/rotation well, and requires zero external network calls.
   - **iOS:** Use native **AVFoundation** (`AVCaptureSession` + `AVCaptureMetadataOutput` restricted to `AVMetadataObjectTypeQRCode`)—built into iOS with zero third-party native binary dependencies.
   - Always keep a **Manual Text Input** field directly beneath/beside the QR scan button so operators can type or paste IDs if camera permissions are denied or a printed label is damaged.
2. **Extensible QR Payload Format (`QrPayloadParser` in `commonMain`):**
   - Support three formats transparently from day one:
     1. **Plain String ID (Phase 1):** e.g., `SUBJ-0042` $\rightarrow$ sets `userId = "SUBJ-0042"`, `ecrfConfig = null`.
     2. **URL / Query-String Format (Phase 2):** e.g., `https://ecrf.example.org/greenlight/ingest?study=WWIT01&site=03&pid=SUBJ-0042&token=xyz` $\rightarrow$ extracts `userId = "SUBJ-0042"` and populates `GreenLightTarget(endpointUrl, studyId, siteId, authToken)`.
     3. **Compact JSON Format (Phase 2):** e.g., `{"pid":"SUBJ-0042","url":"https://...","form":"wwit_v1"}`.
   - Validate and sanitize scanned strings before transitioning to Trial 1.

---

### 3.3 Statistical Specification: Firth-Penalized Logistic Regression
In psychophysical forced-choice tasks with 50 trials, responses frequently exhibit **complete or quasi-complete separation** (e.g., 100% match at low speeds and 0% match at high speeds), causing standard MLE logistic regression to diverge ($\hat{\beta}_1 \to -\infty$). Firth's bias-reduced penalized MLE solves this cleanly.

* **Model Definition:**
  For trial $i \in \{1, \dots, 50\}$, let $x_i$ be stimulus speed (magnitude in $\text{deg/s}$ or $\text{Hz}$) and $y_i \in \{0, 1\}$ be `is_match`:
  $$p_i = \frac{1}{1 + \exp(-(\beta_0 + \beta_1 x_i))}$$
* **Firth Penalized Score Equations ($2 \times 2$ Fisher Scoring):**
  Let $X$ be the $50 \times 2$ design matrix with rows $[1, x_i]$, $W = \operatorname{diag}(p_i(1 - p_i))$, and Fisher information matrix $I(\beta) = X^\top W X$.
  The hat-matrix diagonal elements are:
  $$h_i = w_i \left( I^{-1}_{00} + 2 x_i I^{-1}_{01} + x_i^2 I^{-1}_{11} \right)$$
  Firth's modified score vector is simply standard score with modified responses $y_i^* = y_i + h_i(0.5 - p_i)$:
  $$U^*(\beta) = X^\top (y^* - p) = 0$$
  Update iteratively via Fisher scoring with step-halving until $\|\Delta \beta\|_\infty < 10^{-8}$:
  $$\beta^{(t+1)} = \beta^{(t)} + I(\beta^{(t)})^{-1} U^*(\beta^{(t)})$$
* **Turning-Point Speed ($P = 0.5$):**
  Setting $\hat{\beta}_0 + \hat{\beta}_1 v_{0.5} = 0$:
  $$v_{0.5} = -\frac{\hat{\beta}_0}{\hat{\beta}_1}$$
  *(Guardrail: If $|\hat{\beta}_1| < 10^{-6}$ or $\hat{\beta}_1 \ge 0$ indicating flat/inverted responses, flag `isValidCurve = false` and display a diagnostic warning alongside the raw match percentage).*

---

## 4. Suggested Development Roadmap (Kotlin Workflow)

Because you prefer working without heavy local installations initially, execute the project in **5 incremental milestones**:

### Step 1: Repository & Pure Kotlin Core (`commonMain` + `commonTest`) — *Browser/Cloud Ready*
* Initialize Gradle Kotlin Multiplatform structure in `szabobarnaKI/wwit`.
* Implement `SessionModels`, `TrialModels`, `TrialGenerator`, `TrialEngine`, and `QrPayloadParser`.
* Implement `FirthLogisticSolver` using the exact $h_i = w_i(x_i^\top I^{-1} x_i)$ formulation above.
* **Verification:** Export 3–5 benchmark datasets and exact $\hat{\beta}_0, \hat{\beta}_1, v_{0.5}$ results from **Stata (`firthlogit`)** into `FirthLogisticSolverTest.kt` and assert agreement within $10^{-5}$.

### Step 2: Local Persistence (`SQLDelight` + `kotlinx.serialization`)
* Define SQL tables for `sessions` (session UUID, `user_id`, timestamps, `beta_0`, `beta_1`, `speed_p50`, `mean_hz`, `sync_status`) and `trials` (trial index `1..50`, speed, true direction, perceived direction, `is_match`, `rt_ms`, `measured_hz`).
* Implement `SessionRepository` so historical runs persist reliably offline across app restarts.

### Step 3: Shared Compose Multiplatform UI & Stimulus Canvas
* Build `EntryScreen` (manual ID + QR button + refresh-rate status badge).
* Build `StimulusCanvasScreen`:
  * Full-screen distraction-free dark background.
  * Preset dot-array geometry rendered via `Canvas` driven by `withFrameNanos`.
  * Hard $10.0\text{ s}$ cutoff timer.
  * Ergonomic **Left** and **Right** directional arrow buttons on the left and right screen margins.
* Build `SummaryScreen` (displays $v_{0.5}$, psychometric curve plot, and trial breakdown) and `HistoryScreen`.

### Step 4: Platform Hardware Bindings (`androidMain` & `iosMain`) & Physical Device Testing
* Wire `AndroidDisplayManager` + `AndroidQrScanner` (CameraX/ML Kit) and `IosDisplayManager` (`CADisplayLink` + `Info.plist` key) + `IosQrScanner` (`AVFoundation`).
* Configure GitHub Actions CI to build Android `.apk` artifacts automatically on push (and macOS runner builds for iOS `.ipa`/TestFlight).
* Test on physical $\ge 90\text{ Hz} / 120\text{ Hz}$ Android and iOS devices to verify `measured_mean_hz >= 70.0`.

### Step 5: Phase 2 — GreenLight eCRF Integration
* Implement `GreenLightSyncService` using `Ktor Client` (`kotlinx.serialization`).
* When a session finishes and `ecrfConfig != null` (parsed from the QR code), enqueue a JSON payload containing `user_id`, session summary ($v_{0.5}, \hat{\beta}_0, \hat{\beta}_1$), hardware Hz audit, and all 50 trial rows.
* Automatically POST to the GreenLight endpoint with exponential backoff retry if offline, updating `sync_status` (`PENDING` $\rightarrow$ `SYNCED` / `ERROR`) in `HistoryScreen`.

---

## 5. Protocol Parameters to Finalize Before Coding

Confirm these 4 domain details (defaults provided so implementation is not blocked):
1. **Speed Units & Range:** Default `60 deg/s` to `720 deg/s` across 10 discrete levels $\times 5$ repetitions $= 50$ trials, randomized in order and CW/CCW direction.
2. **Preset Dot Pattern:** Default symmetric ring of 12 evenly spaced high-contrast dots (plus optional inner ring / central fixation cross) so spatial periodicity creates a classic wagon-wheel aliasing frequency.
3. **10-Second Timeout Rule:** Default: if no Left/Right arrow is pressed within $10.0\text{ s}$, hide the stimulus immediately, log `perceivedDirection = TIMEOUT`, and either re-queue the trial at the end of the block (recommended for psychophysics) or score as `match = 0`.
4. **GreenLight eCRF API Contract:** Confirm exact endpoint URL pattern, HTTP header/token format, and field names when ready for Step 5.

---

## 6. Prompt / Handoff Instructions for Claude AI

> **How to use this file with Claude AI:** Upload `PROJECT_DESIGN.md` to your Claude AI project or chat and paste the prompt below to begin generating code step by step.

```text
Review the attached PROJECT_DESIGN.md for the Wagon Wheel Illusion Test (WWIT) Kotlin Multiplatform app (repo: szabobarnaKI/wwit).

Let's execute Step 1 first so I can verify the core logic in automated tests before building mobile UI:
1. Generate the Gradle build files (`settings.gradle.kts`, `build.gradle.kts`, `gradle/libs.versions.toml`, and `shared/build.gradle.kts`) configured for Kotlin Multiplatform (Android + iOS) with `kotlinx.serialization` and `kotlin.test`.
2. Implement `SessionModels.kt`, `TrialModels.kt`, `RegressionModels.kt`, `QrPayloadParser.kt`, `TrialGenerator.kt`, and `TrialEngine.kt` in `shared/src/commonMain`.
3. Implement `FirthLogisticSolver.kt` in `shared/src/commonMain` using the exact Firth-penalized Fisher scoring algorithm specified in Section 3.3, including calculation of the P=0.5 turning-point speed (`speedP50 = -beta0 / beta1`) and safeguards for flat/non-convergent curves.
4. Write comprehensive unit tests in `shared/src/commonTest` (`FirthLogisticSolverTest.kt`, `TrialEngineTest.kt`, `QrPayloadParserTest.kt`) so I can cross-check the regression output against Stata's `firthlogit`.

Keep all code strictly typed, well-commented, and ready to commit directly into `szabobarnaKI/wwit`.
```