export const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const parse = (s: string) => { const [a, b, c] = s.split("-").map(Number); return new Date(a, b - 1, c, 12); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
/** Monday = 0 … Sunday = 6 */
export const wdIdx = (s: string) => (parse(s).getDay() + 6) % 7;
export const monday = (s: string) => addDays(s, -wdIdx(s));
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
export const fmt = (s: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  parse(s).toLocaleDateString("en-GB", o);
export const todayIso = () => iso(new Date());
export const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
