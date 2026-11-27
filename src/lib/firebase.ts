import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";
import { firebaseConfig, isConfigured } from "./firebase-config.ts";

let app: FirebaseApp | null = null, auth: Auth | null = null, db: Firestore | null = null;

if (isConfigured()) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  // Offline cache: the app keeps working in the gym without signal and syncs when back online.
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
}

export { app, auth, db };
