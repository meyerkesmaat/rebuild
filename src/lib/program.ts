import { addDays, daysBetween, monday, wdIdx } from "./dates.ts";
import type { CustomProgram, Profile, Session } from "./types.ts";

export interface Exercise {
  n: string; m: Muscle; s: number; r: [number, number]; rest: number; inc: number;
  pri?: 1; c?: 1; bo?: 1; bw?: 1; chest?: 1; re?: [number, number, number]; tech?: "lp" | "drop"; note?: string;
  /** Loads the lower back (deadlifts, barbell squats, bent-over rows). In the library to choose yourself; the app never picks it on its own. */
  lb?: 1;
  /** Superset: after each set go straight to this exercise; the rest timer starts after that one. */
  ss?: string;
}
export type Muscle = "Back" | "Traps" | "Biceps" | "Forearms" | "Chest" | "Shoulders" | "Triceps" | "Quads" | "Hamstrings" | "Glutes" | "Calves" | "Abs";
export const MUSCLES: Muscle[] = ["Back", "Traps", "Biceps", "Forearms", "Quads", "Chest", "Shoulders", "Triceps", "Hamstrings", "Glutes", "Calves", "Abs"];

const PAD = "If the chest pad presses on your scars during re-entry, do single-arm cable rows instead.";

export const EX: Record<string, Exercise> = {
  latpd: { n: "Lat pulldown, neutral grip", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, pri: 1, c: 1 },
  wpull: { n: "Pull-up, weighted or assisted", m: "Back", s: 2, r: [6, 10], rest: 180, inc: 2.5, pri: 1, c: 1, bw: 1, note: "Log added weight. Assisted: log the assistance as a negative number." },
  mroww: { n: "Row machine, wide grip", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, pri: 1, c: 1, note: PAD },
  mrow: { n: "Row machine, close grip", m: "Back", s: 2, bo: 1, r: [6, 8], rest: 180, inc: 2.5, pri: 1, c: 1, note: PAD },
  incdbrow: { n: "Incline-bench dumbbell row", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 150, inc: 2, pri: 1, c: 1, note: PAD },
  sacr: { n: "Single-arm cable row", m: "Back", s: 1, r: [10, 12], rest: 120, inc: 2.5, c: 1 },
  pullover: { n: "Cable pullover", m: "Back", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "lp" },
  bayes: { n: "Bayesian cable curl", m: "Biceps", s: 2, r: [8, 10], rest: 90, inc: 1, pri: 1, tech: "lp" },
  incurl: { n: "Incline dumbbell curl", m: "Biceps", s: 2, r: [8, 10], rest: 90, inc: 1, pri: 1, tech: "lp" },
  ezcurl: { n: "EZ-bar curl", m: "Biceps", s: 2, r: [6, 8], rest: 120, inc: 2.5, pri: 1, tech: "lp" },
  preacher: { n: "Preacher curl", m: "Biceps", s: 2, r: [8, 10], rest: 90, inc: 1, pri: 1, tech: "lp" },
  hammer: { n: "Hammer curl", m: "Forearms", s: 1, r: [8, 12], rest: 90, inc: 1, tech: "lp" },
  wrist: { n: "Wrist curl", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 1, pri: 1, tech: "lp", ss: "revwrist" },
  revwrist: { n: "Reverse wrist curl", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 1, pri: 1, tech: "lp" },
  revcurl: { n: "Reverse-grip EZ curl", m: "Forearms", s: 2, r: [10, 12], rest: 90, inc: 2.5, pri: 1, tech: "lp" },
  bbwrist: { n: "Behind-the-back wrist curl", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 2.5, pri: 1, tech: "lp" },
  wext: { n: "Wrist extension", m: "Forearms", s: 1, r: [12, 15], rest: 60, inc: 1, tech: "lp" },
  mpress: { n: "Machine chest press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [1, 2, 2] },
  smithinc: { n: "Incline Smith press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [1, 2, 2] },
  incdb: { n: "Incline dumbbell press", m: "Chest", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2, c: 1, chest: 1, re: [0, 1, 2] },
  lowinc: { n: "Low-incline machine press", m: "Chest", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [0, 1, 2] },
  fly: { n: "Cable fly, high to low", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2.5, chest: 1, re: [0, 0, 1], tech: "lp" },
  pecdeck: { n: "Pec deck", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2.5, chest: 1, re: [0, 0, 1], tech: "drop" },
  shpress: { n: "Machine shoulder press", m: "Shoulders", s: 1, r: [6, 10], rest: 150, inc: 2.5, c: 1 },
  lat: { n: "Cable lateral raise", m: "Shoulders", s: 2, r: [10, 15], rest: 75, inc: 1, tech: "lp" },
  reardelt: { n: "Rear-delt cable fly", m: "Shoulders", s: 1, r: [12, 15], rest: 75, inc: 1, tech: "drop" },
  ohtri: { n: "Overhead cable triceps extension", m: "Triceps", s: 2, r: [8, 12], rest: 90, inc: 2.5, pri: 1, tech: "lp" },
  pushdown: { n: "Triceps pushdown", m: "Triceps", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "drop" },
  skull: { n: "EZ-bar skull crusher", m: "Triceps", s: 2, r: [8, 10], rest: 120, inc: 2.5, pri: 1, tech: "lp" },
  sapush: { n: "Single-arm cable pushdown", m: "Triceps", s: 1, r: [10, 12], rest: 75, inc: 1, tech: "drop" },
  ohdb: { n: "Overhead dumbbell triceps extension", m: "Triceps", s: 1, r: [8, 12], rest: 90, inc: 2, tech: "lp" },
  hack: { n: "Hack squat", m: "Quads", s: 2, bo: 1, r: [6, 8], rest: 180, inc: 5, pri: 1, c: 1 },
  smithsq: { n: "Smith machine squat, feet forward", m: "Quads", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 5, pri: 1, c: 1, note: "Feet a step in front of the bar, torso upright. Keeps the load off your lower back." },
  legpress: { n: "Leg press, feet low and narrow", m: "Quads", s: 1, r: [10, 12], rest: 180, inc: 10, pri: 1, c: 1, note: "Keep your lower back on the pad; stop the descent before your hips curl up." },
  legext: { n: "Leg extension", m: "Quads", s: 2, r: [10, 12], rest: 90, inc: 2.5, pri: 1, tech: "lp" },
  legcurl: { n: "Seated leg curl", m: "Hamstrings", s: 2, r: [8, 10], rest: 90, inc: 2.5, tech: "lp" },
  lylegcurl: { n: "Lying leg curl", m: "Hamstrings", s: 2, r: [8, 10], rest: 90, inc: 2.5, tech: "lp" },
  hipthrust: { n: "Hip thrust, machine", m: "Glutes", s: 2, bo: 1, r: [8, 10], rest: 150, inc: 5, c: 1 },
  adductor: { n: "Adductor machine", m: "Glutes", s: 1, r: [10, 12], rest: 90, inc: 5, tech: "drop" },
  scalf: { n: "Standing calf raise", m: "Calves", s: 2, r: [8, 12], rest: 75, inc: 5, tech: "lp" },
  seatcalf: { n: "Seated calf raise", m: "Calves", s: 2, r: [10, 15], rest: 75, inc: 5, tech: "lp" },
  // ---- Extended library: more choice for replacements and generated programs ----
  // Back
  seatedrow: { n: "Seated cable row", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 150, inc: 2.5, pri: 1, c: 1 },
  latpdw: { n: "Lat pulldown, wide grip", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, pri: 1, c: 1 },
  chinup: { n: "Chin-up, underhand", m: "Back", s: 2, r: [6, 10], rest: 180, inc: 2.5, pri: 1, c: 1, bw: 1, note: "Log added weight. Assisted: log the assistance as a negative number." },
  salatpd: { n: "Single-arm lat pulldown", m: "Back", s: 1, r: [10, 12], rest: 120, inc: 2.5, c: 1 },
  dbrow: { n: "Single-arm dumbbell row", m: "Back", s: 2, r: [8, 10], rest: 120, inc: 2, pri: 1, c: 1, note: "One hand and knee on a bench, so your lower back is supported." },
  invrow: { n: "Inverted row", m: "Back", s: 2, r: [8, 12], rest: 120, inc: 2.5, c: 1, bw: 1 },
  dbpullover: { n: "Dumbbell pullover", m: "Back", s: 1, r: [10, 12], rest: 90, inc: 2, tech: "lp" },
  bbrow: { n: "Barbell bent-over row", m: "Back", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, lb: 1 },
  deadlift: { n: "Deadlift", m: "Back", s: 1, r: [3, 6], rest: 240, inc: 5, c: 1, lb: 1 },
  // Traps
  dbshrug: { n: "Dumbbell shrug", m: "Traps", s: 2, r: [10, 12], rest: 90, inc: 2, tech: "lp" },
  cableshrug: { n: "Cable shrug", m: "Traps", s: 2, r: [10, 15], rest: 90, inc: 2.5, tech: "lp" },
  smithshrug: { n: "Smith machine shrug", m: "Traps", s: 2, r: [8, 12], rest: 90, inc: 5, tech: "lp" },
  bbshrug: { n: "Barbell shrug", m: "Traps", s: 2, r: [8, 12], rest: 90, inc: 5, tech: "lp" },
  uprow: { n: "Cable upright row, wide grip", m: "Traps", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "drop" },
  // Biceps
  dbcurl: { n: "Dumbbell curl", m: "Biceps", s: 2, r: [8, 12], rest: 90, inc: 1, pri: 1, tech: "lp" },
  cablecurl: { n: "Cable curl, straight bar", m: "Biceps", s: 2, r: [8, 12], rest: 90, inc: 2.5, pri: 1, tech: "drop" },
  bbcurl: { n: "Barbell curl", m: "Biceps", s: 2, r: [6, 10], rest: 120, inc: 2.5, pri: 1, tech: "lp" },
  spider: { n: "Spider curl", m: "Biceps", s: 2, r: [8, 12], rest: 90, inc: 1, pri: 1, tech: "lp" },
  conc: { n: "Concentration curl", m: "Biceps", s: 1, r: [10, 12], rest: 75, inc: 1, tech: "lp" },
  mcurl: { n: "Machine preacher curl", m: "Biceps", s: 2, r: [8, 12], rest: 90, inc: 2.5, pri: 1, tech: "drop" },
  // Forearms
  dbwrist: { n: "Dumbbell wrist curl", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 1, tech: "lp" },
  cablewrist: { n: "Cable wrist curl", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 2.5, tech: "lp" },
  zottman: { n: "Zottman curl", m: "Forearms", s: 1, r: [8, 12], rest: 90, inc: 1 },
  crosshammer: { n: "Cross-body hammer curl", m: "Forearms", s: 1, r: [8, 12], rest: 90, inc: 1, tech: "lp" },
  ropehammer: { n: "Rope hammer curl", m: "Forearms", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "drop" },
  // Chest
  dbbench: { n: "Dumbbell bench press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2, c: 1, chest: 1, re: [0, 1, 2] },
  smithbench: { n: "Smith machine bench press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [0, 1, 2] },
  bench: { n: "Barbell bench press", m: "Chest", s: 2, bo: 1, r: [5, 8], rest: 180, inc: 2.5, c: 1, chest: 1, re: [0, 0, 1] },
  incbench: { n: "Incline barbell press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [0, 0, 1] },
  chestdip: { n: "Chest dip", m: "Chest", s: 2, r: [6, 10], rest: 150, inc: 2.5, c: 1, bw: 1, chest: 1, re: [0, 0, 0], note: "Log added weight. Assisted: log the assistance as a negative number." },
  pushup: { n: "Push-up", m: "Chest", s: 2, r: [10, 20], rest: 90, inc: 2.5, c: 1, bw: 1, chest: 1, re: [0, 1, 2] },
  lowfly: { n: "Cable fly, low to high", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2.5, chest: 1, re: [0, 0, 1], tech: "lp" },
  incfly: { n: "Incline cable fly", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2.5, chest: 1, re: [0, 0, 1], tech: "lp" },
  dbfly: { n: "Dumbbell fly", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2, chest: 1, re: [0, 0, 1], tech: "lp" },
  // Shoulders
  dbshpress: { n: "Seated dumbbell shoulder press", m: "Shoulders", s: 2, r: [6, 10], rest: 150, inc: 2, c: 1 },
  smithohp: { n: "Smith machine shoulder press", m: "Shoulders", s: 2, r: [6, 10], rest: 150, inc: 2.5, c: 1 },
  ohp: { n: "Standing barbell overhead press", m: "Shoulders", s: 2, r: [5, 8], rest: 180, inc: 2.5, c: 1, lb: 1 },
  dblat: { n: "Dumbbell lateral raise", m: "Shoulders", s: 2, r: [10, 15], rest: 75, inc: 1, tech: "lp" },
  mlat: { n: "Machine lateral raise", m: "Shoulders", s: 2, r: [10, 15], rest: 75, inc: 2.5, tech: "drop" },
  facepull: { n: "Face pull", m: "Shoulders", s: 1, r: [12, 15], rest: 75, inc: 2.5, tech: "drop" },
  revpec: { n: "Reverse pec deck", m: "Shoulders", s: 1, r: [12, 15], rest: 75, inc: 2.5, tech: "drop" },
  dbrear: { n: "Chest-supported rear-delt raise", m: "Shoulders", s: 1, r: [12, 15], rest: 75, inc: 1, tech: "lp" },
  frontraise: { n: "Cable front raise", m: "Shoulders", s: 1, r: [10, 12], rest: 75, inc: 1 },
  // Triceps
  ropepush: { n: "Rope pushdown", m: "Triceps", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "drop" },
  dbskull: { n: "Dumbbell skull crusher", m: "Triceps", s: 2, r: [8, 12], rest: 120, inc: 1, pri: 1, tech: "lp" },
  mtri: { n: "Machine triceps extension", m: "Triceps", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "drop" },
  kickback: { n: "Cable triceps kickback", m: "Triceps", s: 1, r: [10, 15], rest: 75, inc: 1, tech: "drop" },
  closebench: { n: "Close-grip bench press", m: "Triceps", s: 2, r: [6, 10], rest: 150, inc: 2.5, c: 1 },
  tridip: { n: "Triceps dip, upright", m: "Triceps", s: 2, r: [6, 10], rest: 150, inc: 2.5, c: 1, bw: 1, note: "Log added weight. Assisted: log the assistance as a negative number." },
  diamond: { n: "Diamond push-up", m: "Triceps", s: 2, r: [8, 15], rest: 90, inc: 2.5, c: 1, bw: 1 },
  // Quads
  pendulum: { n: "Pendulum squat", m: "Quads", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 5, pri: 1, c: 1 },
  goblet: { n: "Goblet squat", m: "Quads", s: 2, r: [8, 12], rest: 150, inc: 2, pri: 1, c: 1 },
  bulg: { n: "Bulgarian split squat", m: "Quads", s: 2, r: [8, 10], rest: 150, inc: 2, pri: 1, c: 1 },
  slegpress: { n: "Single-leg press", m: "Quads", s: 1, r: [10, 12], rest: 120, inc: 5, pri: 1, c: 1 },
  lunge: { n: "Walking lunge", m: "Quads", s: 2, r: [10, 12], rest: 150, inc: 2, c: 1 },
  stepup: { n: "Step-up", m: "Quads", s: 1, r: [10, 12], rest: 120, inc: 2, c: 1 },
  slegext: { n: "Single-leg extension", m: "Quads", s: 2, r: [10, 12], rest: 75, inc: 2.5, pri: 1, tech: "lp" },
  sissy: { n: "Sissy squat", m: "Quads", s: 1, r: [8, 15], rest: 90, inc: 2.5, bw: 1 },
  bsquat: { n: "Barbell back squat", m: "Quads", s: 2, bo: 1, r: [5, 8], rest: 210, inc: 2.5, c: 1, lb: 1 },
  fsquat: { n: "Front squat", m: "Quads", s: 2, bo: 1, r: [5, 8], rest: 210, inc: 2.5, c: 1, lb: 1 },
  // Hamstrings
  backext: { n: "45° back extension", m: "Hamstrings", s: 2, r: [10, 15], rest: 90, inc: 2.5, bw: 1, note: "Round nothing: hinge at the hips with a long spine. Hold a plate to add weight." },
  slcurl: { n: "Single-leg curl", m: "Hamstrings", s: 2, r: [8, 12], rest: 75, inc: 2.5, tech: "lp" },
  nordic: { n: "Nordic curl", m: "Hamstrings", s: 2, r: [4, 8], rest: 120, inc: 2.5, bw: 1 },
  ballcurl: { n: "Stability-ball leg curl", m: "Hamstrings", s: 2, r: [10, 15], rest: 75, inc: 2.5, bw: 1 },
  rdl: { n: "Romanian deadlift", m: "Hamstrings", s: 2, r: [6, 10], rest: 180, inc: 5, c: 1, lb: 1 },
  dbrdl: { n: "Dumbbell Romanian deadlift", m: "Hamstrings", s: 2, r: [8, 12], rest: 150, inc: 2, c: 1, lb: 1 },
  // Glutes
  bbthrust: { n: "Barbell hip thrust", m: "Glutes", s: 2, bo: 1, r: [8, 10], rest: 150, inc: 5, c: 1 },
  legpresshi: { n: "Leg press, feet high and wide", m: "Glutes", s: 2, r: [8, 12], rest: 180, inc: 10, c: 1, note: "Keep your lower back on the pad; stop the descent before your hips curl up." },
  pullthrough: { n: "Cable pull-through", m: "Glutes", s: 2, r: [10, 15], rest: 90, inc: 2.5 },
  glutekick: { n: "Cable glute kickback", m: "Glutes", s: 1, r: [10, 15], rest: 75, inc: 1, tech: "drop" },
  abductor: { n: "Abductor machine", m: "Glutes", s: 1, r: [10, 15], rest: 75, inc: 5, tech: "drop" },
  slbridge: { n: "Single-leg glute bridge", m: "Glutes", s: 2, r: [10, 15], rest: 75, inc: 2.5, bw: 1 },
  // Calves
  lpcalf: { n: "Leg-press calf raise", m: "Calves", s: 2, r: [10, 15], rest: 75, inc: 10, tech: "lp" },
  smithcalf: { n: "Smith machine calf raise", m: "Calves", s: 2, r: [8, 12], rest: 75, inc: 5, tech: "lp" },
  slcalf: { n: "Single-leg dumbbell calf raise", m: "Calves", s: 2, r: [10, 15], rest: 60, inc: 2, tech: "lp" },
  tib: { n: "Tibialis raise", m: "Calves", s: 1, r: [12, 20], rest: 60, inc: 2.5, bw: 1 },
  // Abs
  cablecrunch: { n: "Cable crunch", m: "Abs", s: 2, r: [10, 15], rest: 75, inc: 2.5, tech: "drop" },
  mcrunch: { n: "Machine crunch", m: "Abs", s: 2, r: [10, 15], rest: 75, inc: 2.5, tech: "drop" },
  hangraise: { n: "Hanging knee raise", m: "Abs", s: 2, r: [8, 15], rest: 75, inc: 2.5, bw: 1 },
  legraise: { n: "Lying leg raise", m: "Abs", s: 2, r: [10, 15], rest: 60, inc: 2.5, bw: 1 },
  crunch: { n: "Crunch", m: "Abs", s: 2, r: [12, 20], rest: 60, inc: 2.5, bw: 1 },
  revcrunch: { n: "Reverse crunch", m: "Abs", s: 2, r: [10, 15], rest: 60, inc: 2.5, bw: 1 },
  deadbug: { n: "Dead bug", m: "Abs", s: 2, r: [8, 12], rest: 60, inc: 2.5, bw: 1 },
  pallof: { n: "Pallof press", m: "Abs", s: 2, r: [10, 12], rest: 60, inc: 2.5 },
  woodchop: { n: "Cable woodchop", m: "Abs", s: 2, r: [10, 12], rest: 60, inc: 2.5 },
  plank: { n: "Plank", m: "Abs", s: 2, r: [30, 60], rest: 60, inc: 2.5, bw: 1, note: "Log the seconds you held it as reps." },
  abwheel: { n: "Ab wheel rollout", m: "Abs", s: 2, r: [6, 12], rest: 90, inc: 2.5, bw: 1, lb: 1 }
};

export interface Day { name: string; focus: string; optional?: boolean; items: [string, string | null, number?][] }
export const DAYS: Record<string, Day> = {
  pull: { name: "Pull", focus: "Back width · biceps · forearms", items: [["latpd", "wpull"], ["mroww", "incdbrow"], ["sacr", null], ["pullover", null], ["bayes", "incurl"], ["hammer", null], ["wrist", null], ["revwrist", null]] },
  push: { name: "Push", focus: "Chest · shoulders · triceps", items: [["mpress", "smithinc"], ["incdb", "lowinc"], ["fly", "pecdeck"], ["shpress", null], ["lat", null], ["ohtri", null], ["pushdown", null]] },
  legsB: { name: "Legs B", focus: "Hamstrings · glutes · quads", items: [["legcurl", "lylegcurl"], ["smithsq", "hack"], ["hipthrust", null], ["legext", null], ["adductor", null], ["scalf", null]] },
  arms: { name: "Arms", focus: "Biceps · triceps · forearms", optional: true, items: [["ezcurl", "preacher"], ["skull", null], ["sapush", null], ["revcurl", null], ["bbwrist", null]] },
  upper: { name: "Upper", focus: "Back thickness · arms · chest", items: [["mrow", "incdbrow"], ["wpull", "latpd"], ["smithinc", "mpress"], ["reardelt", null], ["preacher", "ezcurl"], ["ohdb", null], ["wext", null]] },
  legsA: { name: "Legs A", focus: "Quads first", items: [["hack", "smithsq"], ["legpress", null], ["legext", null], ["lylegcurl", "legcurl"], ["seatcalf", null]] }
};
/** Monday … Sunday */
export const SCHEDULE = ["pull", "push", "legsB", "arms", "upper", "legsA", "rest"];

export type PhaseKey = "recovery" | "re" | "build";
export interface Phase { key: PhaseKey; name: string; w: number; wk: number; rir: number; block: number; deload: boolean; tech: boolean }

export const weekNo = (p: Profile, date: string) => Math.floor(daysBetween(monday(p.clearance), monday(date)) / 7) + 1;
export const buildStart = (p: Profile) => addDays(monday(p.clearance), 21);

export function phase(p: Profile, date: string): Phase {
  const none = { block: 0, deload: false, tech: false };
  if (!p.clearance || date < p.clearance) return { key: "recovery", name: "Recovery", w: 0, wk: 0, rir: 3, ...none };
  const prog = programFor(p, date);
  if (prog) { // a generated program: straight into 6-week build blocks from its start
    const b = Math.floor(daysBetween(prog.start, monday(date)) / 7), block = Math.floor(b / 6) + 1, wk = (b % 6) + 1;
    const deload = wk === 6 || !!p.deloads?.includes(monday(date));
    return { key: "build", name: "Block " + block, w: b + 1, wk, block, deload, rir: deload ? 3 : [1, 0, 0, 0, 0, 3][wk - 1], tech: !deload && wk >= 3 && wk <= 5 };
  }
  const w = weekNo(p, date);
  if (w <= 3) return { key: "re", name: "Re-entry", w, wk: w, rir: [4, 3, 2][w - 1], ...none };
  const b = w - 4, block = Math.floor(b / 6) + 1, wk = (b % 6) + 1;
  // Week 6 is the planned deload; you can also start one yourself when fatigue builds up (Profile.deloads).
  const deload = wk === 6 || !!p.deloads?.includes(monday(date));
  return { key: "build", name: "Build " + block, w, wk, block, deload, rir: deload ? 3 : [1, 0, 0, 0, 0, 3][wk - 1], tech: !deload && wk >= 3 && wk <= 5 };
}
export const targetRir = (ex: Exercise, ph: Phase) => (ph.key === "re" && ex.chest ? Math.max(3, ph.rir) : ph.rir);

/** Your generated program applies from its start date; before that (and without one) the built-in split does. */
export function programFor(p: Profile, date: string): CustomProgram | undefined {
  if (p.program && date >= p.program.start) return p.program;
  return p.pastPrograms?.find(q => date >= q.start && date < q.end);
}
export const customOn = (p: Profile, date: string) => !!programFor(p, date);
/**
 * The profile change for starting a new generated program (or going back to the built-in split when `next` is null)
 * without rewriting days you already trained: a program that has started keeps its own period, up to the day the next one begins.
 * Going back to the built-in split takes effect next Monday.
 */
export function switchProgram(p: Profile, next: CustomProgram | null, today: string): Partial<Profile> {
  const past = [...(p.pastPrograms ?? [])], cur = p.program, end = next ? next.start : addDays(monday(today), 7);
  if (cur && cur.start <= today && cur.start < end) past.push({ ...cur, end });
  return { program: next ?? undefined, pastPrograms: past.length ? past : undefined };
}
/** A training day by key: from your generated program, otherwise from the built-in split. Undefined for "rest", "mt" and so on. */
export const dayDef = (p: Profile, dk: string): Day => {
  const c = p.program?.days?.[dk] ?? p.pastPrograms?.map(q => q.days[dk]).find(Boolean);
  return (c ? { name: c.name, focus: c.focus, items: c.items.map(i => [i.m, i.a ?? null, i.s] as [string, string | null, number?]) } : DAYS[dk]) as Day;
};
/** Weekdays with Muay Thai (Monday = 0): the ones you picked, Tuesday and Thursday by default, none when it's off. */
export const thaiDays = (p: Profile): number[] => (p.mt ? p.mtDays ?? [1, 3] : []);
/**
 * What's planned on a date before any rescheduling. A Muay Thai weekday keeps its lifting session (a double day),
 * except when that session is optional or the day is free: then it's a Muay Thai day without lifting ("mt").
 */
export function scheduledDay(p: Profile, date: string) {
  const wd = wdIdx(date), thai = thaiDays(p).includes(wd);
  const prog = programFor(p, date);
  if (prog) { const k = prog.schedule[wd] ?? "rest"; return k === "rest" || k === "mt" ? (thai ? "mt" : "rest") : k; }
  const k = SCHEDULE[wd];
  return thai && (k === "rest" || DAYS[k]?.optional) ? "mt" : k;
}
/** The day key for a date, after rescheduling. Can be a DAYS key, "rest", "mt", "moved" or "skipped". */
export function dayKey(p: Profile, date: string) {
  return p.overrides?.[date] || scheduledDay(p, date);
}
export const isTraining = (p: Profile, dk: string) => !!dayDef(p, dk);

export const stepFor = (p: Profile, id: string) => p.steps?.[id] || EX[id].inc;
const isOut = (p: Profile, id: string) => !!p.unavailable?.[id];

function pickId(p: Profile, main: string, alt: string | null, useAlt: boolean, used: Set<string>) {
  const order = useAlt && alt ? [alt, main] : [main, alt];
  for (const id of order) {
    if (!id) continue;
    if (!isOut(p, id) && !used.has(id)) return id;
    const r = p.replacements?.[id]; // the replacement you picked yourself
    if (r && EX[r] && !isOut(p, r) && !used.has(r)) return r;
  }
  const m = EX[main];
  return Object.keys(EX).find(id => EX[id].m === m.m && !EX[id].lb && !isOut(p, id) && !used.has(id) && !!EX[id].c === !!m.c && !(EX[id].chest && !m.chest))
    || Object.keys(EX).find(id => EX[id].m === m.m && !EX[id].lb && !isOut(p, id) && !used.has(id)) || null;
}

export interface PlanItem { id: string; ex: Exercise; sets: number; base: string; other: string | null; swappedFrom?: string; skipped?: boolean; dropped?: boolean;
  /** Sets taken off for a short session. */
  cut?: number;
  /** Superset made for a short session: do this exercise id right after, without rest. */
  ss?: string }
/** The exercise to do right after this one without rest: a fixed superset, or one made for a short session. */
export const ssOf = (p: PlanItem) => p.ss ?? p.ex.ss;

export function basePlan(p: Profile, date: string, dk: string): PlanItem[] {
  const ph = phase(p, date), day = dayDef(p, dk);
  if (!day) return [];
  const useAlt = ph.key === "build" && ph.block % 2 === 0, used = new Set<string>();
  const out: PlanItem[] = [];
  for (const [main, alt, sOver] of day.items) {
    const id = pickId(p, main, alt, useAlt, used);
    if (!id) continue;
    used.add(id);
    const ex = EX[id];
    let sets = sOver || ex.s;
    if (ph.key === "re") sets = ex.chest ? Math.min(sets, ex.re![ph.wk - 1]) : Math.min(sets, [1, 2, 2][ph.wk - 1]);
    else if (ph.key === "build" && ph.deload) sets = 1;
    if (sets <= 0) continue;
    out.push({ id, ex, sets, base: id, other: null, _cand: [main, alt] } as PlanItem & { _cand: (string | null)[] });
  }
  for (const it of out as (PlanItem & { _cand: (string | null)[] })[]) {
    it.other = it._cand.find(x => x && x !== it.id && !isOut(p, x) && !used.has(x)) || null;
    delete (it as Partial<typeof it>)._cand;
  }
  return out;
}

/** The plan as it applies to one session: swaps, light day, custom order and skips. */
export function sessionPlan(p: Profile, date: string, dk: string, s?: Session | null): PlanItem[] {
  let pl = basePlan(p, date, dk).map(it => {
    const sw = s?.swaps?.[it.id];
    return sw && EX[sw] ? { ...it, id: sw, ex: EX[sw], swappedFrom: it.id } : it;
  });
  if (s?.light) pl = pl.map(it => (it.ex.bo && it.sets > 1 ? { ...it, sets: 1 } : it));
  if (s?.order?.length) {
    const pos = (id: string) => { const i = s.order!.indexOf(id); return i < 0 ? 999 : i; };
    pl = pl.map((it, i) => ({ it, i })).sort((a, b) => (pos(a.it.base) - pos(b.it.base)) || a.i - b.i).map(x => x.it);
  }
  pl = pl.map(it => ({ ...it, skipped: !!s?.skipped?.[it.base] }));
  return isShort(p, date, dk, s) ? shorten(pl, s) : pl;
}

/** Rough session length in minutes: every set plus its rest, and a couple of minutes per exercise to set up. */
export const estMinutes = (items: PlanItem[]) => Math.round(items.reduce((a, p) => a + p.sets * ((ssOf(p) && items.some(q => q.id === ssOf(p)) ? 0 : p.ex.rest) + 45), 0) / 60) + items.length * 2;
export const SHORT_MIN = 30;
const importance = (ex: Exercise) => (ex.c && ex.pri ? 3 : ex.c ? 2 : ex.pri ? 1 : 0);
/** Your priority muscles (the ones with priority exercises in the library): trimmed last. */
const PRIORITY = new Set<Muscle>(Object.values(EX).filter(e => e.pri).map(e => e.m));

/**
 * The 30-minute version of a session. Growth follows hard sets per muscle per week, and the first set for a muscle
 * gives the most, so time is taken where it costs least, in this order, until the session fits:
 *  1. muscles with 3 or more sets today give up sets, from their least important exercise first
 *     (a second exercise for the same muscle goes before the main one);
 *  2. two small exercises for different muscles are paired as a superset, which saves their rest;
 *  3. muscles go down to one set, non-priority muscles first;
 *  4. only then are exercises dropped, and never the last one for a priority muscle while others remain.
 * Exercises you already started are never cut below what you did.
 */
function shorten(all: PlanItem[], s?: Session | null): PlanItem[] {
  let items = all.map(it => ({ ...it }));
  // The cuts are decided from the plan alone, so the session doesn't reshuffle while you train.
  // What you've logged only adds back: see the end of this function.
  const logged = (it: PlanItem) => (s?.sets?.[it.id] || []).filter(x => x.done).length;
  const done = (_it: PlanItem) => 0;
  const live = () => items.filter(it => !it.skipped);
  const over = () => estMinutes(live()) > SHORT_MIN;
  const setsOf = (m: Muscle) => live().filter(it => it.ex.m === m).reduce((n, it) => n + it.sets, 0);
  const muscles = () => [...new Set(live().map(it => it.ex.m))];
  /** The set a muscle would give up next: from its least important exercise that still has one to give. */
  const giver = (m: Muscle) => live().filter(x => x.ex.m === m && x.sets > done(x)).sort((x, y) => importance(x.ex) - importance(y.ex) || items.indexOf(y) - items.indexOf(x))[0];
  /** Minutes saved by that set (plus the set-up time when the exercise goes entirely). */
  const saving = (m: Muscle) => { const it = giver(m); return it ? ((ssOf(it) ? 0 : it.ex.rest) + 45) / 60 + (it.sets === 1 ? 2 : 0) : 0; };
  /** Take one set from the least important exercise of a muscle; an exercise left with none is dropped. */
  const take = (m: Muscle) => {
    const it = giver(m);
    if (!it) return false;
    it.sets--; it.cut = (it.cut ?? 0) + 1;
    if (it.sets <= 0) { it.sets = 1; it.skipped = true; it.dropped = true; }
    return true;
  };
  let guard = 80;
  // 1. no muscle needs more than two sets today
  while (over() && guard--) {
    const m = muscles().filter(x => setsOf(x) >= 3).sort((x, y) => setsOf(y) - setsOf(x) || Number(PRIORITY.has(x)) - Number(PRIORITY.has(y)))[0];
    if (!m || !take(m)) break;
  }
  // 2. supersets of small exercises for different muscles
  while (over() && guard--) {
    const free = live().filter(it => !it.ex.c && !ssOf(it) && !live().some(q => ssOf(q) === it.id) && done(it) === 0);
    const lead = free.find(x => free.some(y => y.ex.m !== x.ex.m)), mate = lead && free.find(y => y.ex.m !== lead.ex.m);
    if (!lead || !mate) break;
    lead.ss = mate.id;
    items = items.filter(it => it !== mate); items.splice(items.indexOf(lead) + 1, 0, mate);
  }
  // 3. down to one set per muscle: non-priority muscles first, and among equals the smallest cut that is enough
  while (over() && guard--) {
    const need = estMinutes(live()) - SHORT_MIN, enough = (m: Muscle) => saving(m) >= need - 0.5;
    const m = muscles().filter(x => setsOf(x) >= 2 && giver(x)).sort((x, y) => Number(PRIORITY.has(x)) - Number(PRIORITY.has(y))
      || Number(enough(y)) - Number(enough(x)) || (enough(x) ? saving(x) - saving(y) : saving(y) - saving(x)))[0];
    if (!m || !take(m)) break;
  }
  // 4. last resort: drop whole exercises, least important first
  while (over() && live().length > 2 && guard--) {
    const it = live().filter(x => done(x) === 0).sort((x, y) => Number(PRIORITY.has(x.ex.m)) - Number(PRIORITY.has(y.ex.m)) || importance(x.ex) - importance(y.ex) || items.indexOf(y) - items.indexOf(x))[0];
    if (!it) break;
    it.skipped = true; it.dropped = true;
  }
  // An exercise you started stays, with at least the sets you did.
  for (const it of items) {
    const d = logged(it), orig = all.find(a => a.base === it.base)!;
    if (!d) continue;
    if (it.dropped) { it.skipped = false; it.dropped = false; it.sets = Math.max(1, Math.min(d, orig.sets)); }
    else it.sets = Math.max(it.sets, Math.min(d, orig.sets));
    it.cut = orig.sets - it.sets || undefined;
  }
  return items;
}

/** Is there Muay Thai on this date? */
export const thaiDay = (p: Profile, date: string) => thaiDays(p).includes(wdIdx(date));
/** A lifting session on a day you also do Muay Thai. Not when you swapped a skipped Muay Thai day for lifting. */
export const doubleDay = (p: Profile, date: string, dk: string) => thaiDay(p, date) && !!dayDef(p, dk) && !thaiSwap(p, date, dk);
/** Arms on a Muay Thai-only day: you skipped Muay Thai and lift instead. */
export const thaiSwap = (p: Profile, date: string, dk: string) => dk === "arms" && scheduledDay(p, date) === "mt" && p.overrides?.[date] === "arms";
/**
 * Is this the 30-minute version? Your own choice for the session wins (Only 30 min? / Back to the full session).
 * Without one, a double day starts short, unless you turned that off under Settings.
 */
export const isShort = (p: Profile, date: string, dk: string, s?: Session | null) => s?.short ?? (p.mtShort !== false && doubleDay(p, date, dk));

export function coachNotes(p: Profile, date: string, dk: string): string[] {
  const ph = phase(p, date), out: string[] = [];
  if (ph.key === "re") {
    out.push(`<b>Re-entry week ${ph.wk} of 3.</b> ` + [
      "One working set per exercise, stopping about 4 reps short of failure (RPE 6). Chest: machine press only, around half your pre-surgery weight.",
      "Two sets on most exercises now, RPE 7. Incline pressing comes back. Chest stays at RPE 7 or lower.",
      "RPE 8: two reps short of failure. Flys return, light and controlled. Next week you start training to failure."][ph.wk - 1]);
    if (basePlan(p, date, dk).some(x => x.ex.chest)) out.push("Stop a chest set straight away if you feel pulling, pain or swelling around the scars.");
  } else if (ph.key === "build") {
    out.push(`<b>${ph.name}, week ${ph.wk} of 6.</b> ` + [
      "New block. Every working set stops 1 rep short of failure (RPE 9) while you find your weights.",
      "Every working set to failure from now on. Low volume only works if each set really counts.",
      "Failure on every set, plus a technique on the last set of isolation exercises: lengthened partials or a drop set.",
      "Failure plus last-set techniques. Beat your logbook: one more rep or a bit more weight.",
      "Last hard week. Failure plus techniques; go for rep PRs.",
      "Deload. One set per exercise, about 90% weight, stop 3 reps short (RPE 7). Fatigue drops, strength comes back."][ph.wk - 1]);
    if (!ph.deload) out.push("Big lifts: a heavy top set, then a back-off set about 10% lighter. Both to failure.");
  }
  if (doubleDay(p, date, dk)) out.push(p.mtShort !== false ? "Muay Thai today too, so this is the 30-minute version. Feeling good? Switch to the full session above." : "Muay Thai today too. Lift at least 6 hours before, or keep this session short.");
  return out;
}

/** One-line summary of the week, shown above the details in the coach card. */
export function coachShort(p: Profile, date: string): string | null {
  const ph = phase(p, date);
  if (ph.key === "re") return `Re-entry week ${ph.wk} · stop ${[4, 3, 2][ph.wk - 1]} reps short`;
  if (ph.key !== "build") return null;
  if (ph.deload) return "Deload · one easy set each";
  return ph.wk === 1 ? "Week 1 · stop 1 rep short" : ph.wk === 2 ? "Week 2 · every set to failure" : `Week ${ph.wk} · failure + last-set technique`;
}

export const r1 = (x: number) => Math.round(x * 10) / 10;

export function warmupText(ex: Exercise, firstForMuscle: boolean, topW: number, step: number): string | null {
  if (!firstForMuscle && !ex.c) return null;
  const ramp: [number, number][] = firstForMuscle && ex.c ? [[0.5, 8], [0.7, 4], [0.85, 2]] : [[0.7, 5]];
  if (ex.bw || !(topW > 0)) return ramp.length > 1 ? "2–3 ramp-up sets (about 50% × 8, 70% × 4, 85% × 2)" : "1 feeder set at about 70% × 5";
  const seen = new Set<number>();
  return ramp.map(([f, r]) => [r1(Math.max(step, Math.round((topW * f) / step) * step)), r] as [number, number])
    .filter(([x]) => !seen.has(x) && !!seen.add(x)).map(([x, r]) => `${x} × ${r}`).join(" · ");
}
export function techText(ex: Exercise, ph: Phase): string | null {
  if (!ph.tech || ex.c || !ex.tech) return null;
  return ex.tech === "drop" ? "drop set. At failure, take about 25% off and go to failure again."
    : "lengthened partials. At failure, keep going with half reps in the stretched position until you can't move it.";
}

/** A lifting day earlier this week that was missed and not yet moved or skipped. */
export function missedDay(p: Profile, sessions: Record<string, Session>, today: string): { date: string; dk: string } | null {
  if (!p.clearance || today < p.clearance) return null;
  const m = monday(today);
  for (let d = m; d < today; d = addDays(d, 1)) {
    if (d < p.clearance) continue;
    const dk = dayKey(p, d), day = dayDef(p, dk);
    if (!day || day.optional) continue;
    const s = sessions["s-" + d + "-" + dk];
    const any = s && Object.values(s.sets || {}).some(a => a.some(x => x.done));
    if (!any) return { date: d, dk };
  }
  return null;
}
/** The next free (rest) day after `from` in the same week, used to absorb a displaced workout. */
export function nextFreeDay(p: Profile, from: string): string | null {
  const end = addDays(monday(from), 6);
  for (let d = addDays(from, 1); d <= end; d = addDays(d, 1)) {
    const dk = dayKey(p, d);
    if (dk === "rest" || (dayDef(p, dk)?.optional)) return d;
  }
  return null;
}
