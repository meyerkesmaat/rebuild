# Rebuild Training

A personal hypertrophy training app: low-volume training to failure (1–2 working sets per exercise), automatic weight progression, rest timer, and daily weigh-ins with trend, calorie, waist and progress-photo tracking. It installs on your phone as a full-screen app and works offline in the gym.

Built with React, TypeScript and Vite. Data syncs through Firebase (Auth + Firestore). Hosted on GitHub Pages.

## Run it locally

```
npm install
npm run dev
```

Open http://localhost:5173/rebuild/. Until Firebase is connected, the app runs in **local mode** and saves data in that browser only.

```
npm test        # logic checks for the program, progression and body engines
npm run build   # type-check and production build into dist/
```

## 1. Connect Firebase (free plan)

1. Go to https://console.firebase.google.com and click **Create a project**. Google Analytics is not needed.
2. **Build → Authentication → Get started.** Under *Sign-in method*, enable **Email/Password** and **Google**.
3. **Build → Firestore Database → Create database.** Pick a location close to you (for example `eur3`), start in **production mode**.
4. In Firestore, open the **Rules** tab, replace everything with the contents of [`firestore.rules`](firestore.rules), and click **Publish**. This makes sure only you can read your data.
5. **Project settings (gear icon) → General → Your apps → Web (`</>`).** Register an app (no hosting needed) and copy the `firebaseConfig` values into [`src/lib/firebase-config.ts`](src/lib/firebase-config.ts).
6. **Authentication → Settings → Authorized domains → Add domain:** `<your-github-username>.github.io`.

The web config values are public by design. Your data is protected by the security rules from step 4.

Progress photos are compressed and stored in Firestore, so the free plan is enough (Firebase file storage needs a paid plan).

## 2. Put it on GitHub Pages

1. Create a new repository on GitHub named **`rebuild`** (if you pick another name, the build adapts automatically). It must be **public** for free GitHub Pages. The code contains no personal data; your training data lives in Firebase.
2. Push this folder:
   ```
   git remote add origin https://github.com/<your-username>/rebuild.git
   git push -u origin main
   ```
3. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions.**
4. The workflow in `.github/workflows/deploy.yml` tests, builds and deploys on every push to `main`. Your app will be at `https://<your-username>.github.io/rebuild/`.

## Reminders (push notifications)

A scheduled GitHub Action (`.github/workflows/reminders.yml`) runs every 15 minutes, checks what's still open today in your own time zone, and sends reminders through Firebase Cloud Messaging. Free on both sides.

1. **Web push key:** Firebase console → Project settings → **Cloud Messaging** → *Web configuration* → **Web Push certificates → Generate key pair**. Put the public key in `vapidKey` in [`src/lib/firebase-config.ts`](src/lib/firebase-config.ts). It's public by design.
2. **Service account (secret):** Project settings → **Service accounts → Generate new private key**. In GitHub: repo → Settings → Secrets and variables → **Actions → New repository secret**, name `FIREBASE_SERVICE_ACCOUNT`, value: the full contents of the downloaded JSON file. Then delete the file from your computer. Never commit it.
3. In the app (on iPhone: from the home-screen icon): **Program → Reminders → Turn on reminders**, and pick your times.

GitHub pauses scheduled workflows in repos with no activity for 60 days; it emails you, and one click (or any push) turns them back on. Action logs only contain counts, never your data.

## 3. Install it on your phone

- **iPhone (Safari):** open the link → Share → **Add to Home Screen**.
- **Android (Chrome):** open the link → ⋮ menu → **Install app** or **Add to Home screen**.

It then opens full screen, without browser bars, and keeps working without signal. Changes sync when you're back online.

## 4. iPhone app (native, sideloaded)

The same app wrapped with [Capacitor](https://capacitorjs.com): real Taptic Engine haptics, reminders scheduled on the phone itself (on time, offline), no browser bars. Installed with a free Apple ID and kept alive by SideStore.

### A. One-time setup on the Mac

1. Install **Xcode** from the Mac App Store (large download). Open it once and let it install its components.
2. Install Node.js 22 or newer from https://nodejs.org.
3. In Terminal:
   ```
   git clone https://github.com/meyerkesmaat/rebuild.git
   cd rebuild
   npm install
   npm run ios:sync
   npm run ios:open
   ```
4. In Xcode: **Settings → Accounts → +** and sign in with your Apple ID.
5. Select the **App** target → **Signing & Capabilities** → Team: *your name (Personal Team)*. If Xcode says the bundle ID is taken, change it (for example `nl.yourname.rebuild`).

### B. First install with a cable (quick test)

1. Connect the iPhone, unlock it, tap **Trust**.
2. In Xcode pick your iPhone at the top and press **Run** (▶).
3. On the iPhone: **Settings → Privacy & Security → Developer Mode → On** (restart when asked), then **Settings → General → VPN & Device Management → your Apple ID → Trust**.
4. Run again. The app opens. Sign in and turn on reminders under Program.

An app installed this way stops opening after 7 days. Step C keeps it alive.

### C. Keep it running with SideStore

SideStore re-signs the app on the iPhone itself every few days, no computer needed afterwards.

1. Install SideStore by following the official guide: https://docs.sidestore.io (it uses the Mac once to create a pairing file).
2. Build the app file on the Mac: `npm run ios:ipa`. This creates **Rebuild.ipa** in the repo folder.
3. AirDrop **Rebuild.ipa** to the iPhone (or save it to iCloud Drive), open SideStore → **My Apps → +** and pick the file.
4. Delete the Xcode-installed copy if you have both. Your data is safe: it lives in your account.
5. SideStore refreshes apps in the background; if it ever fails, open SideStore and tap **Refresh**.

A free Apple ID allows 3 sideloaded apps at once (SideStore counts as one) and doesn't allow server push, so the iPhone app schedules its reminders on the device. If you also used the web app's reminders, turn those off in the web app to avoid double notifications.

### D. Updates

- **Normal changes** (screens, logic, design) are pushed to GitHub, and the iPhone app downloads them at start and applies them on the next launch. Nothing to do.
- **Native changes** (new plugins, iOS settings) bump `NATIVE_API` in `src/lib/updater.ts`. Then on the Mac: `git pull`, `npm install`, `npm run ios:ipa`, and install the new Rebuild.ipa through SideStore.

## 5. Fitbit data (iPhone app, via Google Health)

The Fitbit Web API was shut down in November 2026; its successor is the [Google Health API](https://developers.google.com/health). The iPhone app reads sleep, steps, active calories, resting heart rate and Fitbit-scale weigh-ins (last 14 days, synced at start and when you come back to the app). Sign-in runs in the system browser with PKCE; tokens and the client ID stay on the phone.

**One-time setup in Google Cloud (about 10 minutes, with your own Google account):**
1. Make sure your Fitbit data shows up in the **Google Health** app on your phone, signed in with the same Google account. The API refuses accounts that were never linked there.
2. Go to https://console.cloud.google.com, create a project (e.g. "Rebuild").
3. Enable the API: https://console.developers.google.com/apis/library/health.googleapis.com → **Enable**.
4. **Google Auth Platform → Branding**: app name "Rebuild", your email as support and developer contact. **Audience**: User type **External**; add your own Google address under **Test users**.
5. **Data Access → Add or remove scopes**: search "Google Health API" and add `googlehealth.sleep.readonly`, `googlehealth.activity_and_fitness.readonly`, `googlehealth.health_metrics_and_measurements.readonly` and `googlehealth.nutrition.readonly` (food log: calories and protein).
6. **Clients → Create client → Application type: iOS**, bundle ID `nl.meyerkesmaat.rebuild`. Copy the **client ID** (ends in `.apps.googleusercontent.com`).
7. In the iPhone app: **Program → Fitbit**, paste the client ID, tap **Connect with Google**.

**Staying signed in:** while the app is in *Testing* (Audience page), Google ends the sign-in after 7 days. For a personal app you can press **Publish app** on the Audience page: unverified apps may have up to 100 users, and you then see an "unverified app" warning once when connecting, but the sign-in no longer expires weekly.

If Google answers that a client secret is required, create a **Web application** client instead, add `https://meyerkesmaat.github.io/rebuild/oauth.html` under *Authorized redirect URIs*, and paste its ID and secret in the app (Program → Fitbit → Advanced). The secret is stored only on the phone; that page just hands the sign-in result back to the app.

## Project layout

```
src/lib/program.ts       exercises, weekly split, phases, warm-ups, rescheduling
src/lib/progression.ts   weight decisions (top set + back-off, steps, flags), PRs
src/lib/body.ts          weight trend, weekly verdict, calorie advice
src/lib/checkin.ts       weekly check-in review
src/lib/store.tsx        Firebase sync (with offline cache) and local mode
src/screens/             Home, Workout, Body, Progress, Program, sign-in and setup
src/lib/native.ts        iPhone app detection; localReminders.ts, updater.ts, nativeInit.ts for native features
ios/                     Xcode project (Capacitor); capacitor.config.ts holds the app ID and plugin settings
scripts/make-ipa.sh      builds Rebuild.ipa on a Mac for SideStore
```

This app gives general training guidance, not medical advice.
