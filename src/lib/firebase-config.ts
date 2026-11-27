// Paste the web app config from Firebase console → Project settings → Your apps.
// These values are public by design; your data is protected by the Firestore security rules (firestore.rules).
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

export const isConfigured = () => !!firebaseConfig.apiKey && !!firebaseConfig.projectId;
