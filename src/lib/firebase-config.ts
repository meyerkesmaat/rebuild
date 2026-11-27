// Paste the web app config from Firebase console → Project settings → Your apps.
// These values are public by design; your data is protected by the Firestore security rules (firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyCq3yNe3X8qYlwF07Aq_2SERrjc3OiwVHI",
  authDomain: "training-4eef5.firebaseapp.com",
  projectId: "training-4eef5",
  storageBucket: "training-4eef5.firebasestorage.app",
  messagingSenderId: "717134737976",
  appId: "1:717134737976:web:bfd3bfd953615505adaccd"
};

// Firebase console → Project settings → Cloud Messaging → Web Push certificates → key pair (public key).
export const vapidKey = "BBfCBKV2i83pVShQDihShAAqc_LolSLB8BpUrQXkSYSsvb3-2ul5KqieyOjpjOqnlxZjw-kP8qODcavJoWHl5cQ";

export const isConfigured =() => !!firebaseConfig.apiKey && !!firebaseConfig.projectId;
