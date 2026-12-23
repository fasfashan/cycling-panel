/**
 * The training program, transcribed from pasa-berlari/docs/program-jrf-2027.md
 * (version 5). That document is the source; change it there first, then here.
 *
 * The document gives Thursday sessions as repeating cycles. HARD spells them
 * out per week, applying its own overrides: LT2 tests in weeks 3, 15 and 29,
 * and an easy Thursday whenever the long run is mode C or the week is a deload.
 */

const DAY = 86_400_000;
export const PROGRAM_START = Date.UTC(2026, 11, 21) / DAY; // Monday, week 1
export const RACE_DAY = Date.UTC(2027, 9, 23) / DAY;
export const TOTAL_WEEKS = 44;

export type SessionKind = "easy" | "hard" | "long" | "strength" | "rest" | "race";

export type Step = { label: string; value: string; note?: string };

export type Session = {
  /** Stable within a week: "easy", "hard", "easy2", "long", ... */
  id: string;
  /** 0 = Monday … 6 = Sunday. */
  day: number;
  kind: SessionKind;
  title: string;
  /** Planned distance, estimated for sessions the program sets by time. */
  km: number;
  /** The one number to remember on the way out of the door. */
  hero: { value: string; unit?: string; label: string };
  /** Secondary targets next to the hero. */
  targets: { label: string; value: string }[];
  steps: Step[];
  note?: string;
};

export type Phase = { name: string; from: number; to: number; focus: string };

export const PHASES: Phase[] = [
  { name: "Basis", from: 1, to: 14, focus: "Konsistensi dan volume easy" },
  { name: "Bangun", from: 15, to: 27, focus: "Threshold lebih panjang, race 10K" },
  { name: "Spesifik HM", from: 28, to: 42, focus: "Pace HM dan latihan makan-minum" },
  { name: "Taper", from: 43, to: 44, focus: "Volume turun, intensitas tetap" },
];

type LongMode = "A" | "B" | "C";

/** [km, mode, km at HM pace when mode C] per week, starting at week 1. */
const LONG: [number, LongMode, number?][] = [
  [10, "B"], [10, "A"], [10, "B"], [8, "A"], [11, "A"], [11, "B"], [12, "A"], [9, "A"],
  [12, "B"], [13, "A"], [13, "C", 2], [10, "A"], [13, "B"], [14, "A"], [14, "B"], [11, "A"],
  [15, "A"], [15, "C", 2], [16, "A"], [12, "A"], [16, "B"], [16, "C", 3], [17, "A"], [13, "A"],
  [16, "C", 2], [12, "B"], [10, "A"], [10, "A"], [16, "A"], [17, "C", 3], [18, "A"], [14, "A"],
  [18, "B"], [19, "C", 4], [18, "A"], [14, "A"], [19, "A"], [20, "A"], [18, "C", 6], [14, "A"],
  [19, "C", 8], [16, "A"], [12, "B"], [21.1, "A"],
];

const TUNE_UP_WEEK = 27;
const RACE_WEEK = 44;

export function isDeload(week: number): boolean {
  return week % 4 === 0 && week <= 40;
}

type Hard = {
  title: string;
  core: string;
  rest?: string;
  pace?: string;
  hr?: string;
  rpe: string;
  note?: string;
};

const tempo = (core: string, rest: string): Hard => ({
  title: "Tempo", core, rest, pace: "6:10–6:25", rpe: "6–7",
});
const norwegian = (core: string): Hard => ({
  title: "Norwegian 4×4", core, rest: "Jog 3'", pace: "5:35–5:45", hr: "165–175", rpe: "8",
  note: "HR baru naik di menit kedua atau ketiga tiap repetisi. Pegang pace dulu, HR nyusul.",
});
const threshold = (core: string, rest?: string): Hard => ({
  title: "Threshold", core, rest, rpe: "7", note: "Pace dan HR ikut hasil tes LT2 terakhir.",
});
const vo2 = (core: string): Hard => ({
  title: "VO2max", core, rest: "Jog 3'", rpe: "8", note: "Kencang tapi rata. Repetisi terakhir harus sama dengan yang pertama.",
});
const hmPace = (core: string): Hard => ({
  title: "Pace HM", core, rest: "Jog 2'", pace: "6:15–6:25", rpe: "6–7",
  note: "Pace ditetapkan ulang setelah race 10K tune-up.",
});
const LT2_TEST: Hard = {
  title: "Tes LT2", core: "30'", rpe: "9",
  note: "Sekuat yang bisa dijaga rata 30 menit. HR rata-rata 20 menit terakhir = perkiraan HR LT2.",
};

/** Weeks not listed here are easy Thursdays (deload or mode C). */
const HARD: Record<number, Hard> = {
  1: norwegian("3×4'"), 2: tempo("2×8'", "Jog 2'"), 3: LT2_TEST,
  5: tempo("2×10'", "Jog 2'"), 6: norwegian("4×4'"), 7: tempo("3×6'", "Jog 1'"),
  9: tempo("3×8'", "Jog 2'"), 10: norwegian("4×4'"),
  13: tempo("3×8'", "Jog 2'"), 14: norwegian("4×4'"), 15: LT2_TEST,
  17: threshold("3×10'", "Jog 2'"), 19: threshold("3×12'", "Jog 2'"),
  21: threshold("2×15'", "Jog 3'"), 23: { ...threshold("25'"), title: "Tempo progresif" },
  26: { title: "Pace 10K", core: "3×1 km", rest: "Jog 2'", rpe: "7", note: "Pemanasan buat race 10K minggu depan. Jangan lebih." },
  29: LT2_TEST, 31: vo2("5×3'"), 33: hmPace("3×3 km"), 35: vo2("5×3'"),
  37: hmPace("2×5 km"), 38: threshold("25–35'"), 42: threshold("25'"), 43: hmPace("3×2 km"),
};

/** [Tuesday, Thursday, Friday] in km for the first eight weeks. */
const EARLY_KM: [number, number, number][] = [
  [5, 5, 0], [5.5, 5.5, 0], [6, 6, 0], [4.5, 4, 0], [6, 6, 0], [6.5, 6, 0], [6, 6, 3], [5, 4.5, 2.5],
];

const half = (n: number) => Math.round(n * 2) / 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Weekly volume from the phase table: a straight climb, deload weeks at 78%. */
function volumeKm(week: number): number {
  // The document gives no volume for the 10K race; ease into it and race fresh.
  if (week === 26) return 27;
  if (week === TUNE_UP_WEEK) return 21;
  if (week === 43) return 25;
  if (week === 42) return 36;
  const full =
    week <= 14 ? lerp(26, 28, (week - 9) / 5)
    : week <= 27 ? lerp(28, 35, (week - 15) / 12)
    : lerp(35, 42, (week - 28) / 13);
  return isDeload(week) ? full * 0.78 : full;
}

function weekKm(week: number): { tue: number; thu: number; fri: number } {
  if (week <= 8) {
    const [tue, thu, fri] = EARLY_KM[week - 1];
    return { tue, thu, fri };
  }
  if (week === RACE_WEEK) return { tue: 5, thu: 3, fri: 0 };
  const rest = Math.max(9, volumeKm(week) - LONG[week - 1][0]);
  return { tue: half(rest * 0.38), thu: half(rest * 0.37), fri: half(rest * 0.25) };
}

const EASY_HR = "137–147";

/** Easy minutes at roughly the current easy pace, rounded to 5. */
function easyMinutes(km: number): number {
  return Math.round((km * 7.6) / 5) * 5;
}

function easySession(id: string, day: number, km: number, strides: number): Session {
  return {
    id, day, km, kind: "easy", title: "Easy run",
    hero: { value: EASY_HR, unit: "bpm", label: "Jaga HR di" },
    targets: [{ label: "Durasi", value: `±${easyMinutes(km)}'` }, { label: "RPE", value: "2–3" }],
    steps: [
      { label: "Lari easy", value: `±${easyMinutes(km)}'`, note: "Masih bisa ngobrol satu kalimat penuh" },
      ...(strides ? [{ label: "Strides", value: `${strides}×20"`, note: "Cepat tapi rileks, jeda jalan 1'" }] : []),
    ],
  };
}

function mafTest(km: number): Session {
  return {
    id: "easy", day: 1, km, kind: "easy", title: "MAF Test",
    hero: { value: "145", unit: "bpm", label: "Tahan HR di" },
    targets: [{ label: "Tes", value: "3 km" }, { label: "RPE", value: "3" }],
    steps: [
      { label: "Pemanasan", value: "10'", note: "Jog pelan" },
      { label: "Tes", value: "3 km", note: "Rute sama tiap bulan, HR ±145" },
      { label: "Pendinginan", value: "5'" },
    ],
    note: "Bandingin pace tiap km sama tes bulan lalu. Turun di HR yang sama = mesin aerobik berkembang.",
  };
}

function hardSession(week: number, km: number): Session {
  const h = HARD[week];
  if (!h) {
    const s = easySession("hard", 3, km, 6);
    return {
      ...s,
      title: "Easy + strides",
      note: isDeload(week) ? "Minggu deload, jadi nggak ada sesi keras." : "Sesi keras minggu ini pindah ke akhir long run.",
    };
  }
  const targets = [
    ...(h.pace ? [{ label: "Inti", value: h.core }] : []),
    ...(h.hr ? [{ label: "HR", value: h.hr }] : []),
    { label: "RPE", value: h.rpe },
  ];
  return {
    id: "hard", day: 3, km, kind: "hard", title: h.title,
    hero: h.pace ? { value: h.pace, unit: "/km", label: "Target pace" } : { value: h.core, label: "Inti" },
    targets,
    steps: [
      { label: "Pemanasan", value: "6–10'", note: "Jog, lalu 1' drill dinamis" },
      { label: "Inti", value: h.core, note: h.rest ? `Jeda ${h.rest.toLowerCase()}` : undefined },
      { label: "Pendinginan", value: "5'", note: "Jalan atau jog pulang" },
    ],
    note: h.note,
  };
}

function longSession(week: number): Session {
  const [km, mode, hm = 0] = LONG[week - 1];
  if (week === TUNE_UP_WEEK) {
    return {
      id: "long", day: 5, km: 10, kind: "race", title: "Race 10K tune-up",
      hero: { value: "10", unit: "km", label: "Jarak" },
      targets: [{ label: "RPE", value: "9" }],
      steps: [{ label: "Pemanasan", value: "10'" }, { label: "Race", value: "10 km", note: "Hasilnya nentuin target HM" }],
    };
  }
  const steps: Step[] =
    mode === "C"
      ? [
          { label: "MAF", value: `${km - hm} km`, note: `HR ${EASY_HR}` },
          { label: "Fast finish", value: `${hm} km`, note: "Pace HM 6:15–6:25" },
        ]
      : [
          { label: "MAF", value: `${km} km`, note: `HR ${EASY_HR}. Run-walk boleh` },
          ...(mode === "B" ? [{ label: "Strides", value: '4×20"', note: "Di akhir, kalau kaki masih segar" }] : []),
        ];
  return {
    id: "long", day: 5, km, kind: "long",
    title: mode === "C" ? "Long run, fast finish" : mode === "B" ? "Long run + strides" : "Long run",
    hero: { value: String(km), unit: "km", label: "Jarak maksimal" },
    targets: [{ label: "HR", value: EASY_HR }, { label: "RPE", value: mode === "C" ? "3, lalu 7" : "2–4" }],
    steps,
    note:
      week === 41
        ? "Gladi resik: sepatu, sarapan, dan gel persis kayak hari race."
        : km >= 12
          ? "Bawa minum, dan latihan makan karbo 30–60 g per jam."
          : undefined,
  };
}

function strength(id: string, day: number, full: boolean): Session {
  return {
    id, day, km: 0, kind: "strength", title: full ? "Strength penuh" : "Strength ringan",
    hero: { value: full ? "±40" : "±20", unit: "menit", label: "Durasi" },
    targets: [{ label: "Sisakan", value: "2–3 repetisi" }],
    steps: full
      ? [
          { label: "Plyometric", value: "60–80 pijakan", note: "Pogo hop, A-skip, squat jump" },
          { label: "Heavy", value: "3×6–10 / kaki", note: "Bulgarian split squat, single-leg RDL, calf raise" },
          { label: "Core", value: "3×8–10 / sisi", note: "Dead bug, side plank, bird dog" },
        ]
      : [
          { label: "Isometric", value: '3×30–45"', note: "Wall sit, split squat hold, calf raise hold" },
          { label: "Core", value: '3×30"', note: "Side plank, dead bug, shoulder tap" },
        ],
  };
}

const rest = (day: number): Session => ({
  id: `rest${day}`, day, km: 0, kind: "rest", title: "Libur",
  hero: { value: "Libur", label: "Hari ini" }, targets: [], steps: [],
});

export type ProgramWeek = {
  week: number;
  monday: number;
  phase: Phase;
  deload: boolean;
  longKm: number;
  /** Sum of the planned runs. */
  km: number;
  sessions: Session[];
};

export function programWeek(week: number): ProgramWeek {
  const km = weekKm(week);
  const light = isDeload(week) || week >= 43;
  let sessions: Session[];

  if (week === RACE_WEEK) {
    sessions = [
      rest(0),
      {
        ...hardSession(43, km.tue), id: "easy", day: 1, title: "Pace HM pendek",
        targets: [{ label: "Inti", value: "2×1 km" }, { label: "RPE", value: "6" }],
        steps: [{ label: "Pemanasan", value: "10'" }, { label: "Inti", value: "2×1 km", note: "Pace HM" }, { label: "Strides", value: '4×20"' }],
        note: undefined,
      },
      strength("st", 2, false),
      easySession("hard", 3, km.thu, 4),
      rest(4),
      {
        id: "long", day: 5, km: 21.1, kind: "race", title: "Half Marathon JRF 2027",
        hero: { value: "21,1", unit: "km", label: "Race day" },
        targets: [{ label: "Lokasi", value: "GBK" }],
        steps: [{ label: "Race", value: "21,1 km", note: "Nggak ada yang baru di hari race" }],
      },
      rest(6),
    ];
  } else {
    sessions = [
      rest(0),
      isDeload(week) ? mafTest(km.tue) : easySession("easy", 1, km.tue, 4),
      strength("st", 2, !light),
      hardSession(week, km.thu),
      ...(km.fri > 0 ? [easySession("easy2", 4, km.fri, 0)] : []),
      strength("st2", 4, false),
      longSession(week),
      rest(6),
    ];
  }

  return {
    week,
    monday: PROGRAM_START + (week - 1) * 7,
    phase: PHASES.find((p) => week >= p.from && week <= p.to)!,
    deload: isDeload(week),
    longKm: LONG[week - 1][0],
    km: Math.round(sessions.reduce((sum, s) => sum + s.km, 0) * 10) / 10,
    sessions,
  };
}

/** Week number for a day, clamped to the program. */
export function weekNumber(dayIndex: number): number {
  const w = Math.floor((dayIndex - PROGRAM_START) / 7) + 1;
  return Math.min(TOTAL_WEEKS, Math.max(1, w));
}

export const isRunSession = (s: Session) => s.km > 0;
