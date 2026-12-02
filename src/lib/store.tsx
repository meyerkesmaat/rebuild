import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, deleteDoc, disableNetwork, doc, enableNetwork, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase.ts";
import { DEFAULT_PROFILE, type BodyEntry, type Ctx, type PhotoMeta, type Profile, type Session, type WeeklyCheckin } from "./types.ts";
import { todayIso } from "./dates.ts";

interface Store {
  user: User | null | undefined;
  loaded: boolean;
  profile: Profile;
  sessions: Record<string, Session>;
  body: Record<string, BodyEntry>;
  photos: PhotoMeta[];
  checkins: Record<string, WeeklyCheckin>;
  today: string;
  ctx: Ctx;
  saveError: string | null;
  /** "saved": everything is in the cloud; "saving": changes on their way; "offline": changes wait on this device. */
  sync: "saved" | "saving" | "offline";
  /** Reconnect to the cloud and fetch the latest (pull to refresh). */
  refresh: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => void;
  updateSession: (id: string, make: (s: Session | undefined) => Session, delay?: number) => void;
  updateBody: (date: string, make: (e: BodyEntry) => BodyEntry, delay?: number) => void;
  addPhoto: (meta: PhotoMeta, dataUrl: string) => Promise<void>;
  getPhoto: (id: string) => Promise<string | null>;
  deletePhoto: (id: string) => Promise<void>;
  saveCheckin: (c: WeeklyCheckin) => void;
}

const StoreCtx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(StoreCtx); if (!s) throw new Error("StoreProvider missing"); return s; };

const LOCAL_KEY = "rebuild-local-v1";
export const isLocalMode = () => !db;
type Pending<T> =Record<string, { value: T; timer: ReturnType<typeof setTimeout> | null }>;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [remoteSessions, setRemoteSessions] = useState<Record<string, Session>>({});
  const [remoteBody, setRemoteBody] = useState<Record<string, BodyEntry>>({});
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [checkins, setCheckins] = useState<Record<string, WeeklyCheckin>>({});
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [, bump] = useState(0);
  const [inflight, setInflight] = useState(0), [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener("online", on); window.addEventListener("offline", off); return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); }; }, []);
  const [today, setToday] = useState(todayIso());
  const pendS = useRef<Pending<Session>>({}), pendB = useRef<Pending<BodyEntry>>({});
  const photoCache = useRef<Record<string, string>>({});

  // keep "today" correct when the app stays open past midnight
  useEffect(() => { const t = setInterval(() => setToday(todayIso()), 60_000); const v = () => setToday(todayIso()); document.addEventListener("visibilitychange", v); return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); }; }, []);

  // Local mode (no Firebase config yet): a fake user and data kept in this browser's storage.
  const local = !db;
  useEffect(() => { if (!auth) { setUser({ uid: "local", email: null } as unknown as User); return; } return onAuthStateChanged(auth, u => setUser(u)); }, []);
  useEffect(() => {
    if (!local) return;
    try {
      const j = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
      if (j.profile) setProfile({ ...DEFAULT_PROFILE, ...j.profile });
      setRemoteSessions(j.sessions || {}); setRemoteBody(j.body || {}); setPhotos(j.photos || []); setCheckins(j.checkins || {});
      photoCache.current = j.photoData || {};
    } catch { /* fresh start */ }
    setLoaded(true);
  }, [local]);

  useEffect(() => {
    if (!user || !db) { if (!local) setLoaded(false); return; }
    const base = `users/${user.uid}`;
    let got = 0; const mark = () => { got++; if (got >= 3) setLoaded(true); };
    const onErr = () => setSaveError("Your data can't be reached right now. Anything you log is kept on this device and syncs when the connection is back.");
    const u1 = onSnapshot(doc(db, base), snap => { setProfile({ ...DEFAULT_PROFILE, ...(snap.data() as Partial<Profile> | undefined) }); mark(); }, onErr);
    const u2 = onSnapshot(collection(db, base, "sessions"), snap => {
      const o: Record<string, Session> = {}; snap.forEach(d => { o[d.id] = d.data() as Session; }); setRemoteSessions(o); mark();
    }, onErr);
    const u3 = onSnapshot(collection(db, base, "body"), snap => {
      const o: Record<string, BodyEntry> = {}; snap.forEach(d => { o[d.id] = d.data() as BodyEntry; }); setRemoteBody(o); mark();
    }, onErr);
    const u4 = onSnapshot(collection(db, base, "photosMeta"), snap => {
      const a: PhotoMeta[] = []; snap.forEach(d => { a.push(d.data() as PhotoMeta); }); a.sort((x, y) => (x.date < y.date ? 1 : -1)); setPhotos(a);
    }, onErr);
    const u5 = onSnapshot(collection(db, base, "checkins"), snap => {
      const o: Record<string, WeeklyCheckin> = {}; snap.forEach(d => { o[d.id] = d.data() as WeeklyCheckin; }); setCheckins(o);
    }, onErr);
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, [user]);

  // merge local edits that haven't reached the store yet over the remote data
  const merge = <T extends { updated?: number }>(remote: Record<string, T>, pend: Pending<T>) => {
    const out = { ...remote };
    for (const [id, p] of Object.entries(pend)) {
      const r = remote[id];
      if (!p.timer && r && (r.updated || 0) >= (p.value.updated || 0)) { delete pend[id]; continue; }
      out[id] = p.value;
    }
    return out;
  };
  const sessions = merge(remoteSessions, pendS.current);
  const body = merge(remoteBody, pendB.current);

  const localState = useRef({ profile: DEFAULT_PROFILE as Profile, sessions: {} as Record<string, Session>, body: {} as Record<string, BodyEntry>, photos: [] as PhotoMeta[], checkins: {} as Record<string, WeeklyCheckin> });
  localState.current = { profile, sessions: remoteSessions, body: remoteBody, photos, checkins };
  const localWrite = useCallback((path: string, data: unknown, del = false) => {
    const parts = path.split("/"), L = localState.current, d = structuredClone(data) as never;
    if (parts.length === 2) { L.profile = d; setProfile(d); }
    else {
      const [, , col, id] = parts;
      if (col === "sessions") { L.sessions = { ...L.sessions }; if (del) delete L.sessions[id]; else L.sessions[id] = d; setRemoteSessions(L.sessions); }
      if (col === "body") { L.body = { ...L.body }; if (del) delete L.body[id]; else L.body[id] = d; setRemoteBody(L.body); }
      if (col === "checkins") { L.checkins = { ...L.checkins, [id]: d }; setCheckins(L.checkins); }
      if (col === "photosMeta") { L.photos = del ? L.photos.filter(p => p.id !== id) : [...L.photos.filter(p => p.id !== id), d as PhotoMeta].sort((x, y) => (x.date < y.date ? 1 : -1)); setPhotos(L.photos); }
    }
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...L, photoData: photoCache.current })); }
    catch { setSaveError("This device's storage is full. Connect Firebase to sync, or delete some photos."); }
  }, []);

  const write = useCallback((path: string, data: object) => {
    if (!db) { localWrite(path, data); return; }
    setInflight(n => n + 1);
    setDoc(doc(db, path), JSON.parse(JSON.stringify(data))).then(() => setSaveError(null)).catch(() =>
      setSaveError("Couldn't save to the cloud. Your entry is kept on this device and will retry.")).finally(() => setInflight(n => n - 1));
  }, []);

  const schedule = useCallback(<T extends { updated?: number }>(pend: Pending<T>, id: string, value: T, path: string, delay: number) => {
    const cur = pend[id]; if (cur?.timer) clearTimeout(cur.timer);
    const entry = { value, timer: null as ReturnType<typeof setTimeout> | null };
    entry.timer = setTimeout(() => { entry.timer = null; write(path, entry.value); }, delay);
    pend[id] = entry; bump(x => x + 1);
  }, [write]);

  const uid = user?.uid;
  const profileRef = useRef(profile); profileRef.current = profile;
  const updateProfile = useCallback((patch: Partial<Profile>) => {
    const next = { ...profileRef.current, ...patch }; profileRef.current = next; setProfile(next);
    if (uid) write(`users/${uid}`, next);
  }, [uid, write]);
  const updateSession = useCallback((id: string, make: (s: Session | undefined) => Session, delay = 600) => {
    if (!uid) return;
    const cur = pendS.current[id]?.value ?? remoteSessions[id];
    const next = { ...make(cur ? structuredClone(cur) : undefined), id, updated: Date.now() };
    schedule(pendS.current, id, next, `users/${uid}/sessions/${id}`, delay);
  }, [uid, remoteSessions, schedule]);
  const updateBody = useCallback((date: string, make: (e: BodyEntry) => BodyEntry, delay = 300) => {
    if (!uid) return;
    const cur = pendB.current[date]?.value ?? remoteBody[date] ?? { date };
    const next = { ...make(structuredClone(cur)), date, updated: Date.now() };
    schedule(pendB.current, date, next, `users/${uid}/body/${date}`, delay);
  }, [uid, remoteBody, schedule]);

  const addPhoto = useCallback(async (meta: PhotoMeta, dataUrl: string) => {
    if (!uid) return;
    photoCache.current[meta.id] = dataUrl;
    if (!db) { localWrite(`users/${uid}/photosMeta/${meta.id}`, meta); return; }
    await setDoc(doc(db, `users/${uid}/photoData/${meta.id}`), { data: dataUrl });
    await setDoc(doc(db, `users/${uid}/photosMeta/${meta.id}`), meta);
  }, [uid]);
  const getPhoto = useCallback(async (id: string) => {
    if (photoCache.current[id]) return photoCache.current[id];
    if (!uid || !db) return null;
    const s = await getDoc(doc(db, `users/${uid}/photoData/${id}`));
    const d = (s.data() as { data?: string } | undefined)?.data ?? null;
    if (d) photoCache.current[id] = d;
    return d;
  }, [uid]);
  const deletePhoto = useCallback(async (id: string) => {
    if (!uid) return;
    if (!db) { delete photoCache.current[id]; localWrite(`users/${uid}/photosMeta/${id}`, null, true); return; }
    await deleteDoc(doc(db, `users/${uid}/photosMeta/${id}`));
    await deleteDoc(doc(db, `users/${uid}/photoData/${id}`));
    delete photoCache.current[id];
  }, [uid]);
  const saveCheckin = useCallback((c: WeeklyCheckin) => { if (uid) write(`users/${uid}/checkins/${c.id}`, c); }, [uid, write]);

  const queued = Object.values(pendS.current).some(p => p.timer) || Object.values(pendB.current).some(p => p.timer);
  const sync: Store["sync"] = !online ? "offline" : inflight > 0 || queued ? "saving" : "saved";
  const refresh = useCallback(async () => {
    setToday(todayIso());
    if (!db) return;
    try { await disableNetwork(db); await enableNetwork(db); } catch { /* stays on the cached data */ }
  }, []);

  const ctx = useMemo<Ctx>(() => ({ profile, sessions, body, today }), [profile, sessions, body, today]);

  const value: Store = { user, loaded, profile, sessions, body, photos, checkins, today, ctx, saveError, sync, refresh, updateProfile, updateSession, updateBody, addPhoto, getPhoto, deletePhoto, saveCheckin };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const sid = (date: string, dk: string) => `s-${date}-${dk}`;
export const emptySession = (date: string, dk: string): Session =>
  ({ id: sid(date, dk), date, day: dk, sets: {}, swaps: {}, notes: {}, flags: {}, skipped: {} });
