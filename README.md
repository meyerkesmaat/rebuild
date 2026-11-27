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

## 3. Install it on your phone

- **iPhone (Safari):** open the link → Share → **Add to Home Screen**.
- **Android (Chrome):** open the link → ⋮ menu → **Install app** or **Add to Home screen**.

It then opens full screen, without browser bars, and keeps working without signal. Changes sync when you're back online.

## Project layout

```
src/lib/program.ts       exercises, weekly split, phases, warm-ups, rescheduling
src/lib/progression.ts   weight decisions (top set + back-off, steps, flags), PRs
src/lib/body.ts          weight trend, weekly verdict, calorie advice
src/lib/checkin.ts       weekly check-in review
src/lib/store.tsx        Firebase sync (with offline cache) and local mode
src/screens/             Home, Workout, Body, Progress, Program, sign-in and setup
```

This app gives general training guidance, not medical advice.
