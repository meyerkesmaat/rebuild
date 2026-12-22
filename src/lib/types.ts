export type Theme = "auto" | "light" | "dark";

export interface Profile {
  setupDone: boolean;
  surgeryDate: string | null;
  /** First day training is allowed. Everything before is the recovery phase. */
  clearance: string;
  /** Weight to hold until the first build block starts. */
  holdKg: number;
  mt: boolean;
  theme: Theme;
  unavailable: Record<string, boolean>;
  /** Custom weight step per exercise id, overriding the default. */
  steps: Record<string, number>;
  /** Saved machine settings per exercise id (seat height, pad, grip). */
  machine: Record<string, string>;
  kcalStart: number | null;
  /** Calorie target approved in a weekly check-in. */
  kcalTarget: number | null;
  /** Per-date day overrides from rescheduling: a day key, "moved" or "skipped". */
  overrides: Record<string, string>;
  /** Your chosen replacement for an exercise marked "not in my gym". */
  replacements?: Record<string, string>;
  reminders?: Reminders;
  /** Weekly waist measurement: off unless turned on under Program. */
  waistOn?: boolean;
  /** A program made with the generator. Replaces the built-in split from its start date. */
  program?: CustomProgram;
  /** Generated programs you trained before, each with the day it ended, so past weeks keep their own plan. */
  pastPrograms?: (CustomProgram & { end: string })[];
  /** Weekdays with Muay Thai, Monday = 0. Default Tuesday and Thursday. Only used when `mt` is on. */
  mtDays?: number[];
  /** On a day with both lifting and Muay Thai, start with the 30-minute session. On unless set to false. */
  mtShort?: boolean;
  /** How fast to gain weight in build blocks (see PACES in body.ts). Default "fast". */
  pace?: Pace;
  /** Day-specific calories: more on training and Muay Thai days, less on rest days, same weekly total. */
  kcalCycle?: boolean;
  /** Extra deload weeks you started yourself (the Monday of each week). */
  deloads?: string[];
  /** First name for the greeting on Home. */
  name?: string;
  /** Milestones already celebrated (ids from home.ts). */
  milestonesSeen?: string[];
}

/** Your answers in the new-program generator. */
export interface GenAnswers {
  level: "beginner" | "intermediate" | "advanced";
  /** Lifting weekdays, Monday = 0 … Sunday = 6. */
  days: number[];
  /** Muscles to prioritise (up to 3). */
  focus: string[];
  split: "auto" | "full" | "ul" | "ppl";
  minutes: 45 | 60 | 75;
}
/** One training day of a generated program. Items are objects (not tuples) because Firestore can't store nested arrays. */
export interface ProgramDay { name: string; focus: string; items: { m: string; a?: string; s?: number }[] }
export interface CustomProgram {
  name: string; created: string;
  /** The Monday it takes effect; build blocks of 6 weeks count from here. */
  start: string;
  /** Day key per weekday (Monday first): a key of `days`, "rest" or "mt". */
  schedule: string[];
  days: Record<string, ProgramDay>;
  answers: GenAnswers;
}

export type Pace = "lean" | "steady" | "fast";

export type ReminderKey = "weigh" | "streak" | "workout" | "food" | "checkin";
export interface Reminders {
  enabled: boolean;
  /** IANA time zone of the phone that turned reminders on, e.g. Europe/Amsterdam. */
  tz: string;
  items: Record<ReminderKey, { on: boolean; time: string }>;
}
export const DEFAULT_REMINDERS: Reminders = {
  enabled: false,
  tz: "Europe/Amsterdam",
  items: {
    weigh: { on: true, time: "09:00" },
    streak: { on: true, time: "11:00" },
    workout: { on: true, time: "18:00" },
    food: { on: true, time: "21:30" },
    checkin: { on: true, time: "12:00" }
  }
};

export interface SetEntry { w: string; r: string; rpe: string; done: boolean; t?: number }

export interface Checkin { sleep: number; soreness: number; energy: number }

export interface Session {
  id: string;
  date: string;
  day: string;
  sets: Record<string, SetEntry[]>;
  swaps: Record<string, string>;
  notes: Record<string, string>;
  /** Exercises flagged "felt something" (pain or pulling). */
  flags: Record<string, boolean>;
  order?: string[];
  skipped: Record<string, boolean>;
  checkin?: Checkin;
  light?: boolean;
  /** "Short on time": the least important exercises are dropped to fit about 30 minutes. Unset = the default for that day (short on a Muay Thai double day), false = you chose the full session. */
  short?: boolean;
  /** Set when `short: false` came from logging Muay Thai as skipped (not from your own choice), so un-skipping can undo it. */
  shortBy?: "skip";
  startedAt?: number;
  finishedAt?: number;
  updated?: number;
}

export interface BodyEntry {
  date: string;
  w?: number;
  kcal?: number;
  p?: number;
  pOk?: boolean;
  tags?: string[];
  waist?: number;
  /** Muay Thai that day: how hard it was, or skipped. */
  thai?: "light" | "hard" | "skip";
  /** "fitbit" when calories and protein came from the Fitbit food log (typing your own clears it). */
  foodSrc?: string;
  /** Where the weight came from when it wasn't typed in, e.g. "fitbit". */
  src?: string;
  updated?: number;
}

export interface PhotoMeta { id: string; date: string; pose: "front" | "side" | "back"; created: number }

export interface WeeklyCheckin {
  id: string; // monday of the reviewed week
  created: number;
  rate: number | null;
  verdict: string | null;
  workouts: number;
  workoutsPlanned: number;
  weighins: number;
  foodDays: number;
  proteinDays: number;
  kcalOld: number | null;
  kcalNew: number | null;
  /** Measured maintenance and the advice text at the time of the check-in. */
  tdee?: number | null;
  note?: string;
  applied: boolean;
}

export interface Ctx {
  profile: Profile;
  sessions: Record<string, Session>;
  body: Record<string, BodyEntry>;
  today: string;
}

export const DEFAULT_PROFILE: Profile = {
  setupDone: false,
  surgeryDate: null,
  clearance: "",
  holdKg: 0,
  mt: false,
  theme: "auto",
  unavailable: {},
  steps: {},
  machine: {},
  kcalStart: null,
  kcalTarget: null,
  overrides: {}
};
