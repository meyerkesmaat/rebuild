import { useState } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from "firebase/auth";
import { auth } from "../lib/firebase.ts";
import { isNative } from "../lib/native.ts";

const MSG: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match. Check them, or reset your password.",
  "auth/user-not-found": "No account with that email yet. Switch to “Create account”.",
  "auth/wrong-password": "Wrong password. Try again or reset it.",
  "auth/email-already-in-use": "That email already has an account. Switch to “Sign in”.",
  "auth/weak-password": "Use at least 6 characters for your password.",
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/popup-closed-by-user": "The Google window was closed before you finished signing in.",
  "auth/popup-blocked": "Your browser blocked the Google window. Use email and password instead.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/operation-not-allowed": "This sign-in method is switched off in Firebase. Turn it on under Authentication → Sign-in method.",
  "auth/unauthorized-domain": "This website isn't allowed to sign in yet. Add it under Firebase → Authentication → Settings → Authorized domains.",
  "auth/configuration-not-found": "Firebase Authentication isn't set up yet. Open Authentication in the Firebase console and click Get started.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again."
};

export default function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState(""), [info, setInfo] = useState(""), [busy, setBusy] = useState(false);
  const fail = (e: unknown) => { const code = (e as { code?: string }).code ?? ""; setErr(MSG[code] ?? `Sign-in didn't work${code ? ` (${code})` : ""}. Try again.`); };

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!auth) return; setErr(""); setInfo(""); setBusy(true);
    try { if (mode === "in") await signInWithEmailAndPassword(auth, email.trim(), pw); else await createUserWithEmailAndPassword(auth, email.trim(), pw); }
    catch (x) { fail(x); } finally { setBusy(false); }
  }
  async function google() { if (!auth) return; setErr(""); try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (x) { fail(x); } }
  async function reset() {
    if (!auth) return; if (!email.trim()) { setErr("Type your email first, then tap “Forgot password”."); return; }
    try { await sendPasswordResetEmail(auth, email.trim()); setInfo("Reset link sent. Check your inbox."); setErr(""); } catch (x) { fail(x); }
  }

  return <div className="center"><form className="card" onSubmit={submit}>
    <img className="logo" src={import.meta.env.BASE_URL + "icons/icon-192.png"} alt="" />
    <div className="head"><h1>Rebuild Training</h1><p className="muted small">Sign in to sync your training between your phone and computer.</p></div>
    <label className="field">Email<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
    <label className="field">Password<input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} value={pw} onChange={e => setPw(e.target.value)} required minLength={6} /></label>
    {err && <p className="error" role="alert">{err}</p>}
    {info && <p className="small" role="status">{info}</p>}
    <button className="btn block" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</button>
    {!isNative() && <button type="button" className="btn ghost block" onClick={google}>Continue with Google</button>}
    <div className="row">
      <button type="button" className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(""); }}>{mode === "in" ? "Create account" : "I already have an account"}</button>
      {mode === "in" && <button type="button" className="link mut" onClick={reset}>Forgot password</button>}
    </div>
  </form></div>;
}
