# Rebuild Training — notes for Claude

Personal hypertrophy training app for one person (the repo owner). React + TypeScript + Vite, synced through Firebase (Auth + Firestore), deployed to GitHub Pages as a PWA, and wrapped as a native iPhone app with Capacitor. The repo is **public**: never commit personal data (health details, weights, dates) or secrets.

## Commands

```
npm install
npm run dev            # http://localhost:5173/rebuild/   (add ?local to use on-device data instead of Firebase)
npm test               # logic checks (scripts/test-logic.ts, plain Node with type stripping)
npm run typecheck
npm run build          # web build → dist/
npm run ios:sync       # native web build → dist-native/, then cap sync ios. Mac only: on Windows it rewrites Package.swift with Windows paths (use npm run build:native there)
npm run ios:open       # open the Xcode project
npm run ios:ipa        # Mac only: builds unsigned Rebuild.ipa for SideStore (scripts/make-ipa.sh)
```

Pushing to `main` runs `.github/workflows/deploy.yml`: tests, web build, plus the native live-update bundle (`dist/native/bundle-<run>.zip` + `version.json`). `.github/workflows/reminders.yml` sends web push reminders every 15 minutes.

## Architecture

- `src/lib/program.ts` exercises, weekly split, phases (recovery → 3-week re-entry → 6-week build blocks), warm-ups, rescheduling.
- `src/lib/progression.ts` weight decisions: top set + back-off, all sets to failure in build weeks, custom weight steps, pain flags, PRs.
- `src/lib/body.ts` weight trend, weekly verdict, pace (`Profile.pace`: lean/steady/fast = 0.25/0.5/0.75% of bodyweight a month). **Calories live in `src/lib/energy.ts`**, modelled on what MacroFactor describes publicly: maintenance = intake − trend change × 7700 kcal/kg over a 14–21 day window, re-estimated daily and smoothed (max 30 kcal/day), unlogged days imputed (weekend from weekend), paused when fewer than 4 of the last 7 days are logged; target = maintenance + pace surplus at 5500 kcal/kg; a check-in moves the target at most 150 kcal and never catches up. Our own addition: `strengthTrend` (big lifts, last 2 weeks vs the 2 before) and the waist check correct the cases weight alone gets wrong. `Profile.kcalCycle` gives day-specific targets (`dayTargets`: Fitbit active calories per kind of day when available, else fixed steps). `checkin.ts` weekly check-in. `reminders.ts` reminder rules shared by app and server.
- `src/lib/store.tsx` Firebase sync with offline cache; local mode when Firebase is unavailable.
- `src/lib/native.ts` `isNative()`; `nativeInit.ts` (status bar, splash, listeners), `localReminders.ts` (on-device notifications), `updater.ts` (live updates).
- `src/lib/cues.ts` form cues per exercise ("How?"); `recap.ts` Sunday recap; `progression.ts` `stalled()` (3 flat sessions); `program.ts` short-on-time mode (`Session.short`, ~30 min) and `thaiDay()` (Muay Thai log in `BodyEntry.thai`).
- `src/lib/restAlert.ts` rest-over notification (native, only while the app is in the background). `src/ui/numpad.tsx` in-app number pad (`NumInput`) instead of the iOS keyboard. `src/ui/sync.tsx` sync status cloud + pull to refresh. `Modal` renders through a portal.
- `src/lib/home.ts` Home logic: daily coach line, milestones (seen ids in `Profile.milestonesSeen`), block progress, week dots, smart card order by time of day; UI in `src/ui/home.tsx` (rings, week card, rest-day mobility, opening animation once per launch). `Profile.name` for the greeting.
- "Replace for good" (long-press/More) uses `Profile.unavailable` + `Profile.replacements`; Program lists them as "Replaced exercises". Exercise cards show the last note and an e1RM sparkline (`e1Trend`). Progress has a PR board (`prBoard`), Body a before/after photo slider, Home a monthly review on the 1st–3rd (`monthRecap` in recap.ts).
- **Generated programs** (`src/lib/generator.ts`, wizard `src/ui/generator.tsx`, entry under Program): rule-based, from experience, lifting days, focus muscles (max 3), split and session length. Stored as `Profile.program` (`CustomProgram`; day items are objects because Firestore can't store nested arrays). From `program.start` (a Monday) it replaces the built-in split: always look days up with `dayDef(profile, key)` and `scheduledDay`/`dayKey`, never `DAYS[...]` directly; `phase()` then counts 6-week "Block N" from the start. Home offers a new program in the deload week after every 2 blocks.
- **Progression extras** (`progression.ts`): `plan(ctx, item, date, todaysSession)` rescales the back-off set when today's top set differs from plan (weight, or 2+ reps); light lifts where one step is >10% first build 2 reps past the range; 10+ days without training a muscle eases back in (5%, 10% after 21 days; badge `ease`); `fatigue()` = 3+ big lifts down >2.5% in a week → `FatigueCard` offers a deload (`Profile.deloads` holds the Mondays; `phase()` honours them).
- **Supersets**: `Exercise.ss` names the exercise to do right after, without rest (Wrist curl → Reverse wrist curl). The workout screen skips the timer after the first half and starts it after the second.
- **Exercise library**: 127 exercises in `EX` (program.ts) over 12 muscles (incl. Traps and Abs): machines, cables, dumbbells, barbell, bodyweight. `lb: 1` = loads the lower back: selectable by hand, never auto-picked (`pickId` fallback and the generator skip it). Pendulum squat is in the library (the new gym may have one) but in no built-in day or generator slot, so it's only used when chosen by hand. No belt squat or T-bar row. Every exercise needs cues (`cues.ts`) and a figure (`figures.ts`: ~37 line drawings on a 120 grid, shared per movement type via `FIG_OF`; tests enforce both). `src/ui/figure.tsx` draws them and has `WatchHow` (YouTube search; in-app browser on iPhone). Browser: Program → Exercise library (`src/ui/library.tsx`).
- `src/ui/motion.tsx` animations and `haptic()` (Taptic Engine in the native app, vibrate/iOS-switch fallback on web).
- Design: black and white with one signal color (green) used only for progress. Inter font. Keep copy short; details go behind "Why?"/"More" toggles.

## Native iPhone app (Capacitor)

- **Capacitor 8**, deliberately not 9: `@capgo/capacitor-updater` (live updates) only supports 8. Keep all `@capacitor/*` packages on the same major. Core/iOS/CLI are on **8.6.x**: Xcode 27 requires the UIScene life cycle (apps built without it crash at launch), which Capacitor adopted in 8.5.
- iOS project in `ios/` uses **Swift Package Manager** (no CocoaPods). Bundle ID `nl.meyerkesmaat.rebuild`, app name "Rebuild", portrait only.
- Sign-in in the native app is **email/password only** (Google popup doesn't work in WKWebView; the button is hidden when `isNative()`).
- Installed with a **free Apple ID** (Xcode "Personal Team") and kept alive with **SideStore**. Free accounts: apps expire after 7 days (SideStore refreshes them), max 3 sideloaded apps, no push notifications capability, so reminders are scheduled locally on the device.
- **Versions**: the web part's version is the deploy's run number (`BUNDLE_VERSION`, set in deploy.yml for both builds; `make-ipa.sh` takes the live number when the checkout equals origin/main, else "dev"). Program → Version (`src/ui/version.tsx`) shows version, `NATIVE_API` ("iPhone app") and build date, checks for updates and can apply a downloaded one at once (`applyUpdate`). Pure logic in `src/lib/version.ts`.
- **Live updates need a checksum**: `@capgo/capacitor-updater` 8.5x rejects `download()` without the zip's SHA-256 ("Checksum required"). `scripts/native-manifest.mjs` writes it into `version.json` and `updater.ts` passes it. Until 23 Dec 2026 it was missing and the error was swallowed, so live updates never applied; apps installed before that need one more install. Update errors now show under Program → Version (state `failed`). Not yet confirmed on the phone.
- **Live updates**: the app bundles the web build and checks `https://meyerkesmaat.github.io/rebuild/native/version.json` at start; a newer bundle is applied on the next launch. Bundles only apply when their `nativeApi` equals `NATIVE_API` in `src/lib/updater.ts`. **Bump `NATIVE_API`** whenever native plugins or iOS settings change, then build and install a new .ipa.
- **UIScene**: `ios/App/App/SceneDelegate.swift` creates the window and sets `ViewController()` (our bridge subclass) as root in code; `Main.storyboard` is no longer used for the main screen, so a new bridge subclass must be set there, not in the storyboard. URL opens go through `SceneDelegateProxy`, not the AppDelegate.
- `NATIVE_API` is **4**. 4: lock-screen rest timer (Live Activity): `RestTimerPlugin.swift` + `RestTimerAttributes.swift` in the App target (registered in `ViewController.capacitorDidLoad`), `NSSupportsLiveActivities` in Info.plist, and the `RestTimerWidget` widget extension (`ios/App/RestTimerWidget/`). JS: `src/lib/liveTimer.ts`, driven by `src/ui/timer.tsx`. 2: `@capacitor/browser`, the `nl.meyerkesmaat.rebuild` URL scheme in Info.plist (Google sign-in), and `ios/App/App/ViewController.swift` (re-enables rubber-band bounce; Capacitor sets `bounces = false`). 3: ViewController paints the bounce area with the page's `theme-color` meta (KVO on `WKWebView.themeColor`), which `App.tsx` sets from the in-app theme.
- **Fitbit via Google Health API** (`src/lib/googleHealth.ts`, parsing in `ghParse.ts`, UI `src/ui/fitbit.tsx`): the Fitbit Web API was shut down Nov 2026. Sign-in in the system browser (SFSafariViewController via @capacitor/browser; Google forbids WebViews) with PKCE and an **iOS-type OAuth client** (no secret); fallback: web client + secret entered on the phone, redirect `https://meyerkesmaat.github.io/rebuild/oauth.html` forwards to the URL scheme. API calls use `CapacitorHttp` (CORS undocumented). Client ID, tokens and data are stored on the device only. Google's docs don't document PKCE/iOS clients or the calorie rollup field name, so that part is unverified until tested on the phone. Setup steps: README section 5.
- **Rest timer Live Activity — Mac step still open (Dec 2026):** the widget extension *target* must be created in Xcode on the Mac; the Swift files are already in the repo. Steps: File → New → Target → Widget Extension, name `RestTimerWidget`, untick "Include Configuration App Intent", tick "Include Live Activity", embed in App, bundle ID `nl.meyerkesmaat.rebuild.RestTimerWidget`, Personal Team, deployment target iOS 16.2. Then delete Xcode's generated Swift files in that target (keep its Info.plist and Assets), use `ios/App/RestTimerWidget/RestTimerLiveActivity.swift` and `RestTimerWidgetBundle.swift`, and add `ios/App/App/RestTimerAttributes.swift` to the RestTimerWidget target too. Check that `npm run ios:ipa` puts `RestTimerWidget.appex` in `App.app/PlugIns`. Untested: whether SideStore installs/signs the extension with a free Apple ID (it may use an extra App ID/slot).
- **Fitbit food log**: `nutrition-log` data points (scope `googlehealth.nutrition.readonly`) are summed per day (`sumNutrition` in ghParse.ts) and fill `BodyEntry.kcal`/`p` with `foodSrc: "fitbit"` in App.tsx; typing your own numbers clears `foodSrc` and stops the overwrite. The list filter field for nutrition logs is undocumented, so googleHealth.ts tries civil time, physical time, then no filter. Older sign-ins lack the scope: the Fitbit card then shows "Connect again".
- Waist tracking is optional: `Profile.waistOn` (off by default) hides the waist field, card and to-do.
- **Apple Health** is not built yet. The HealthKit capability is on (`ios/App/App/App.entitlements`) and Xcode accepts it with the free Personal Team (tested 2026-12-02). Open question: `npm run ios:ipa` builds unsigned, so whether HealthKit works depends on the sideloading tool keeping the entitlement when it signs (stock SideStore drops it; iloader untested).
- App icon and splash are generated by `npm run icons` (scripts/make-icons.mjs), which also writes into `ios/App/App/Assets.xcassets`.

## First-time Mac setup (what still has to happen)

1. Xcode installed and opened once; Node.js 22+.
2. `npm install`, `npm run ios:sync`, `npm run ios:open`.
3. Xcode → Settings → Accounts: add the Apple ID. App target → Signing & Capabilities → Team: Personal Team. If the bundle ID is taken, use another (e.g. `nl.<name>.rebuild`) in both Xcode and `capacitor.config.ts`.
4. Run on the iPhone over a cable. On the iPhone: Settings → Privacy & Security → Developer Mode on; Settings → General → VPN & Device Management → trust the Apple ID.
5. SideStore per https://docs.sidestore.io, then `npm run ios:ipa` and install Rebuild.ipa through SideStore.
6. After that, the web app's reminders should be turned off on the phone to avoid double notifications.

## Working agreements

- Explain things in plain language; the owner is not an iOS developer. Offer choices for design and feature decisions instead of deciding silently.
- Ask before pushing, deleting data, or anything in the owner's Apple, Firebase or GitHub accounts. The owner does account steps (Apple ID, Firebase console, GitHub settings) themselves.
- Verify changes: `npm test`, `npm run typecheck`, both builds; check UI at phone width (375 px) in light and dark.
- After installing a dependency while `vite` is running, restart it with `--force` (stale pre-bundles cause "Invalid hook call").
- Firebase web config in `src/lib/firebase-config.ts` is public by design; data is protected by `firestore.rules`. Never commit service-account keys.
