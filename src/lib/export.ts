import { EX, DAYS } from "./program.ts";
import type { BodyEntry, Profile, Session, WeeklyCheckin } from "./types.ts";

const cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows: unknown[][]) => rows.map(r => r.map(cell).join(",")).join("\r\n");

export function setsCsv(sessions: Record<string, Session>, profile?: Profile) {
  const rows: unknown[][] = [["date", "workout", "exercise", "set", "kg", "reps", "rpe", "flagged", "note"]];
  Object.values(sessions).sort((a, b) => (a.date < b.date ? -1 : 1)).forEach(s => {
    Object.entries(s.sets || {}).forEach(([id, arr]) => arr.forEach((x, i) => {
      if (x.done) rows.push([s.date, (profile?.program?.days?.[s.day] ?? DAYS[s.day])?.name ?? s.day, EX[id]?.n ?? id, i + 1, x.w, x.r, x.rpe, s.flags?.[id] ? "yes" : "", s.notes?.[id] ?? ""]);
    }));
  });
  return csv(rows);
}
export function bodyCsv(body: Record<string, BodyEntry>) {
  const rows: unknown[][] = [["date", "weight_kg", "calories", "protein_g", "protein_120g_check", "waist_cm", "tags"]];
  Object.keys(body).sort().forEach(d => { const e = body[d]; rows.push([d, e.w, e.kcal, e.p, e.pOk ? "yes" : "", e.waist, (e.tags || []).join(" ")]); });
  return csv(rows);
}
export function backupJson(profile: Profile, sessions: Record<string, Session>, body: Record<string, BodyEntry>, checkins: Record<string, WeeklyCheckin>) {
  return JSON.stringify({ app: "rebuild", version: 1, exported: new Date().toISOString(), profile, sessions, body, checkins }, null, 2);
}
export function download(filename: string, text: string, type = "text/csv") {
  const blob = new Blob([text], { type: type + ";charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
