// Simple line figures that show the position of an exercise, so you recognise it at a glance.
// One drawing per movement type, shared by the exercises that look alike. Drawn on a 120 × 120 grid:
// h = head centre, b = body lines, e = equipment lines, c = equipment circles (plates, pads), g = the working muscle (green).
export interface Fig { h: [number, number]; b: string; e?: string; c?: [number, number, number][]; g?: string }

const FLOOR = "M14 108H106";
const BENCH = "M22 78H86M32 78V100M76 78V100";
export const FIGS: Record<string, Fig> = {
  pulldown: { h: [60, 42], e: "M24 22H96M60 8V22M46 90H74", b: "M60 54V86M60 57L42 44L34 24M60 57L78 44L86 24M60 86L46 92V110M60 86L74 92V110", g: "M54 60L52 76M66 60L68 76" },
  pullup: { h: [60, 34], e: "M22 16H98", b: "M60 46V80M60 49L44 38L38 18M60 49L76 38L82 18M60 80L54 96L56 112M60 80L66 96L64 112", g: "M54 52L52 68M66 52L68 68" },
  rowseat: { h: [44, 36], e: "M100 30V100M100 62H60M30 84H62M34 84V104M86 86V102", b: "M44 48L46 80M45 54L32 68L60 64M46 80H74L84 96", g: "M40 52L41 70" },
  rowinc: { h: [84, 40], e: "M30 100L78 46M30 100H56M46 100V110M68 90H80", b: "M74 54L46 86M72 58L74 86M46 86L30 96L20 110", g: "M68 48L52 66" },
  rowbent: { h: [80, 40], e: FLOOR, c: [[66, 84, 7]], b: "M40 56L72 46M70 48L66 78M40 56L48 82L44 108", g: "M46 49L66 42" },
  pullover: { h: [52, 30], e: "M100 14V100M100 22L78 44", b: "M50 42L44 78M50 46L78 44M44 78L50 108M44 78L38 108", g: "M45 50L42 66" },
  pressflat: { h: [86, 70], e: BENCH + "M54 34H74", b: "M76 72H40M72 72L64 36M40 72L24 74L22 100", g: "M70 66H54" },
  pressinc: { h: [78, 42], e: "M26 96L76 46M44 96V108M26 96H52M56 26H72", b: "M68 56L42 84M68 56L64 28M42 84L22 82L20 108", g: "M62 60L52 70" },
  pressmach: { h: [46, 34], e: "M34 30V84H62M40 84V106M84 48V68", b: "M46 46V80M46 54L66 60L84 58M46 80H70V104", g: "M52 52V64" },
  fly: { h: [60, 32], e: "M10 20L30 44M110 20L90 44", b: "M60 44V80M60 48L42 50L30 44M60 48L78 50L90 44M60 80L52 110M60 80L68 110", g: "M53 55H67" },
  pushup: { h: [92, 58], e: "M14 96H106", b: "M84 64L22 92M82 66V94", g: "M78 72L66 77" },
  dip: { h: [64, 26], e: "M34 68H74M54 68V108", b: "M62 38L58 74M62 42L44 52L54 68M58 74L62 94L48 104", g: "M67 43L65 58" },
  ohp: { h: [60, 40], e: "M26 20H94M46 92H74", b: "M60 52V86M60 56L40 50L38 22M60 56L80 50L82 22M60 86L46 92V110M60 86L74 92V110", g: "M55 55L45 52M65 55L75 52" },
  lateral: { h: [60, 30], e: "M14 38V50M106 38V50", b: "M60 42V80M60 46L16 44M60 46L104 44M60 80L52 110M60 80L68 110", g: "M54 46L42 45M66 46L78 45" },
  rear: { h: [46, 32], e: "M104 20V100M104 40H80", b: "M46 44V80M46 50L64 42L80 40M46 80L40 108M46 80L54 108", g: "M41 46L40 56" },
  curl: { h: [50, 26], c: [[72, 48, 5]], b: "M50 38V76M50 44L52 62L70 50M50 76L46 108M50 76L56 108", g: "M56 46L57 58" },
  curlinc: { h: [70, 36], e: "M24 100L66 44M24 100H50M40 100V110", c: [[80, 64, 4]], b: "M62 52L40 84M60 54L62 78L78 66M40 84L60 88L62 108", g: "M66 56L67 72" },
  preacher: { h: [44, 34], e: "M58 50L84 74M70 62V104M30 84H50M40 84V104", c: [[81, 49, 4]], b: "M44 46L42 82M46 52L72 70L80 52M42 82H64V106", g: "M52 50L68 61" },
  pushdown: { h: [50, 28], e: "M98 14V100M98 22L70 76", b: "M50 40L48 78M50 46L54 64L70 76M48 78L44 108M48 78L54 108", g: "M46 48L49 62" },
  trioh: { h: [54, 40], c: [[36, 28, 5]], b: "M54 52V82M55 54L68 22L40 24M54 82L48 110M54 82L60 110", g: "M63 54L73 28" },
  skull: { h: [86, 70], e: BENCH, c: [[92, 50, 4]], b: "M76 72H40M72 72V44L90 50M40 72L24 74L22 100", g: "M67 68V48" },
  wrist: { h: [42, 32], e: "M30 86H56M36 86V106", c: [[86, 62, 4]], b: "M42 44L44 80M43 50L56 70L78 72L84 64M44 80H76L78 106", g: "M58 65L76 67" },
  squat: { h: [58, 30], e: FLOOR, c: [[50, 40, 7]], b: "M54 42L42 72M42 72L68 76L62 106", g: "M46 67L66 70" },
  legpress: { h: [44, 50], e: "M14 100L36 60M14 100H52M100 26L86 80", b: "M42 62L32 90L64 70L90 54", g: "M40 78L60 65" },
  legext: { h: [44, 30], e: "M32 30L36 82H66M40 82V108M66 82V108", c: [[100, 64, 4]], b: "M44 42L46 76M46 76H78L104 70M45 50L58 66", g: "M52 71H74" },
  legcurl: { h: [42, 30], e: "M30 30L36 82H78M36 82V108M78 82V108", c: [[72, 104, 5]], b: "M42 42L46 76H80L74 100M44 50L62 62", g: "M52 81H74" },
  legcurlly: { h: [20, 68], e: "M16 80H84M26 80V104M74 80V104", c: [[80, 46, 4]], b: "M30 72L60 74L84 76L78 50M32 74L22 84", g: "M62 69L82 71" },
  lunge: { h: [56, 24], e: FLOOR, c: [[60, 70, 4]], b: "M56 36V68M56 68L76 76V106M56 68L46 90L28 104M56 42L60 66", g: "M60 66L74 71" },
  hinge: { h: [84, 44], e: "M24 108H100", c: [[72, 86, 8]], b: "M46 54L76 48M74 50L72 78M46 54L50 82L48 108", g: "M41 60L44 80" },
  thrust: { h: [28, 54], e: "M16 64H40M22 64V104M34 64V104M14 106H104", c: [[66, 56, 6]], b: "M36 62L68 64L90 68V104M40 62L62 58", g: "M60 70L72 71" },
  calf: { h: [56, 18], e: "M40 100H80V110", b: "M56 30V66M56 66L58 88L56 96L64 100M56 36L60 60", g: "M52 74V90" },
  shrug: { h: [60, 26], e: "M36 78H48M72 78H84", b: "M60 40V80M60 42L44 40L42 74M60 42L76 40L78 74M60 80L52 110M60 80L68 110", g: "M55 35L46 39M65 35L74 39" },
  crunch: { h: [36, 72], e: "M14 100H106", b: "M44 78L64 92L82 70L96 96M46 80L40 66", g: "M51 77L63 85" },
  hangraise: { h: [60, 32], e: "M30 14H90", b: "M60 44V76M60 46L50 34L48 16M60 46L70 34L72 16M60 76L46 70L50 92M60 76L74 70L70 92", g: "M60 50V70" },
  plank: { h: [94, 62], e: "M14 96H106", b: "M86 68L22 92M84 70V92H98", g: "M72 80L56 86" },
  twist: { h: [60, 30], e: "M8 20V100M8 50H38", b: "M60 42V80M60 48L46 56L38 50M60 48L52 60L38 50M60 80L50 110M60 80L70 110", g: "M56 56V72M64 56V72" },
  hips: { h: [60, 30], e: "M44 84H76", b: "M60 42V80M60 48L48 66M60 48L72 66M60 80L34 88L30 110M60 80L86 88L90 110", g: "M54 85L42 89M66 85L78 89" }
};

const GROUPS: Record<string, string> = {
  pulldown: "latpd latpdw salatpd", pullup: "wpull chinup", rowseat: "mroww mrow seatedrow sacr invrow", rowinc: "incdbrow", rowbent: "bbrow dbrow",
  pullover: "pullover dbpullover", pressflat: "bench dbbench smithbench closebench dbfly", pressinc: "incdb smithinc lowinc incbench incfly", pressmach: "mpress",
  fly: "fly pecdeck lowfly", pushup: "pushup diamond", dip: "chestdip tridip", ohp: "shpress dbshpress smithohp ohp", lateral: "lat dblat mlat frontraise",
  rear: "reardelt revpec dbrear facepull", curl: "bayes ezcurl dbcurl cablecurl bbcurl hammer revcurl zottman crosshammer ropehammer conc", curlinc: "incurl spider",
  preacher: "preacher mcurl", pushdown: "pushdown sapush ropepush kickback mtri", trioh: "ohtri ohdb", skull: "skull dbskull",
  wrist: "wrist revwrist bbwrist wext dbwrist cablewrist", squat: "hack smithsq pendulum goblet bsquat fsquat sissy", legpress: "legpress slegpress legpresshi",
  legext: "legext slegext", legcurl: "legcurl slcurl", legcurlly: "lylegcurl nordic ballcurl", lunge: "bulg lunge stepup",
  hinge: "rdl dbrdl deadlift backext pullthrough glutekick", thrust: "hipthrust bbthrust slbridge", calf: "scalf seatcalf smithcalf slcalf lpcalf tib",
  shrug: "dbshrug cableshrug smithshrug bbshrug uprow", crunch: "crunch cablecrunch mcrunch revcrunch legraise deadbug", hangraise: "hangraise",
  plank: "plank abwheel", twist: "pallof woodchop", hips: "adductor abductor"
};
/** Exercise id → figure key. */
export const FIG_OF: Record<string, string> = Object.fromEntries(Object.entries(GROUPS).flatMap(([k, ids]) => ids.split(" ").map(id => [id, k])));
export const figureFor = (id: string): Fig | undefined => FIGS[FIG_OF[id]];

/** "Watch how": a YouTube search for the exercise, for when you want to see the real movement. */
export const watchUrl = (name: string) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(name.replace(/,/g, "") + " exercise form");
