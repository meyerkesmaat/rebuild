import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";
import { isNative } from "./native.ts";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";
import { firebaseConfig, isConfigured } from "./firebase-config.ts";

let app: FirebaseApp | null = null, auth: Auth | null = null, db: Firestore | null = null;

// Development only: add ?local to the URL to try the app with on-device data instead of Firebase.
const forceLocal = import.meta.env.DEV && new URLSearchParams(location.search).has("local");

if (isConfigured() && !forceLocal) {
  app = initializeApp(firebaseConfig);
  // In the iPhone app, skip the browser popup/redirect helpers (they load an iframe that never finishes there).
  auth = isNative() ? initializeAuth(app, { persistence: indexedDBLocalPersistence }) : getAuth(app);
  // Offline cache: the app keeps working in the gym without signal and syncs when back online.
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
}

export { app, auth, db };
