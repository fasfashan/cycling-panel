import { fmtNum } from "@/lib/format";
import {
  PROGRAM_START, RACE_DAY, isRunSession, programWeek,
} from "@/lib/program/jrf2027";
import type { ProgramWeek, Session } from "@/lib/program/jrf2027";
import { sumKm } from "@/lib/stats/runs";
import type { Run } from "@/lib/stats/runs";
import { mondayOf, weekdayOf } from "@/lib/week";

/**
 * Deterministic coach. No LLM: every sentence comes from a rule below, and the
 * limits come from the "5 aturan keras" in the program document.
 */

const HARD_RPE = 8;
const VERY_HARD_RPE = 9;
const RETURN_GAP_DAYS = 7;
/** Frandsen 2025: a single run stays within 10% of the 30-day longest. */
const LONG_CAP = 1.1;
const VOLUME_TOLERANCE = 1.15;

export const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export type WeekView = {
  plan: ProgramWeek;
  runs: Run[];
  km: number;
  /** Session id → the run that completed it. */
  done: Map<string, Run>;
};

/**
 * Pair this week's runs with planned sessions by what they look like, not by
 * weekday, because sessions get moved. Long is by distance, hard by effort.
 */
function matchRuns(plan: ProgramWeek, runs: Run[]): Map<string, Run> {
  const done = new Map<string, Run>();
  const planned = plan.sessions.filter(isRunSession);
  const has = (id: string) => planned.some((s) => s.id === id) && !done.has(id);
  const hardIsHard = planned.find((s) => s.id === "hard")?.kind === "hard";

  for (const run of runs) {
    const km = run.distanceM / 1000;
    const wd = weekdayOf(run.day);
    const effortful = (run.avgHr ?? 0) >= 155 || (run.rpe ?? 0) >= 6;
    if (has("long") && km >= plan.longKm * 0.75) done.set("long", run);
    else if (has("hard") && (hardIsHard ? effortful || wd === 3 : wd >= 3)) done.set("hard", run);
    else if (has("easy")) done.set("easy", run);
    else if (has("easy2")) done.set("easy2", run);
  }
  return done;
}

export function weekView(week: number, runs: Run[]): WeekView {
  const plan = programWeek(week);
  const inWeek = runs.filter((r) => mondayOf(r.day) === plan.monday);
  return { plan, runs: inWeek, km: sumKm(inWeek), done: matchRuns(plan, inWeek) };
}

export type Tone = "ok" | "caution" | "rest";
/** `hold`: today's planned run should wait, so the UI must not push it. */
export type Advice = { tone: Tone; label: string; text: string; why: string[]; hold?: boolean };

export function longCapKm(runs: Run[], today: number): number | null {
  const recent = runs.filter((r) => today - r.day <= 30);
  if (recent.length === 0) return null;
  return (Math.max(...recent.map((r) => r.distanceM)) / 1000) * LONG_CAP;
}

/** The next run that isn't done yet, today included. */
export function nextRun(view: WeekView, today: number, runs: Run[]): { session: Session; day: number } | null {
  const find = (v: WeekView) =>
    v.plan.sessions
      .filter((s) => isRunSession(s) && !v.done.has(s.id) && v.plan.monday + s.day >= today)
      .map((session) => ({ session, day: v.plan.monday + session.day }))
      .filter(({ day }) => !(day === today && runs.some((r) => r.day === today)))[0] ?? null;
  return find(view) ?? (view.plan.week < 44 ? find(weekView(view.plan.week + 1, runs)) : null);
}

export function advise(view: WeekView, runs: Run[], today: number): Advice {
  const last = runs.at(-1);
  if (!last) {
    return { tone: "ok", label: "Mulai", text: "Belum ada lari yang tercatat. Mulai dari yang easy dulu.", why: [] };
  }
  if (today < PROGRAM_START) {
    return { tone: "ok", label: "Belum mulai", text: "Program mulai Senin, 21 Desember.", why: [] };
  }
  if (today > RACE_DAY) {
    return { tone: "ok", label: "Program selesai", text: "Race udah lewat. Istirahat dulu, program berikutnya menyusul.", why: [] };
  }

  const gap = today - last.day;
  const rpe = last.rpe ?? 0;
  const next = nextRun(view, today, runs);
  const nextName = next?.session.title ?? "";
  const nextDay = next ? (next.day === today ? "Hari ini" : next.day === today + 1 ? "Besok" : DAY_NAMES[weekdayOf(next.day)]) : "";
  const why = [`Minggu ini ${fmtNum(view.km)} dari ±${fmtNum(view.plan.km)} km rencana.`];
  if (last.rpe === null) why.push("RPE lari terakhir belum diisi di Strava. Tanpa itu, coach nggak tahu seberat apa rasanya.");

  if (gap <= 1 && rpe >= VERY_HARD_RPE) {
    return {
      tone: "rest", label: "Rehat", hold: true,
      text: `Lari terakhir lo nilai ${rpe}/10. Libur dulu, jangan ditambah.`,
      why: ["RPE 9 ke atas butuh minimal satu hari pulih.", ...why],
    };
  }
  if (view.km > view.plan.km * VOLUME_TOLERANCE) {
    return {
      tone: "caution", label: "Tahan volume", hold: true,
      text: `Udah ${fmtNum(view.km)} km, lewat dari rencana ${fmtNum(view.plan.km)} km. Sisa minggu ini nggak usah nambah lari.`,
      why: ["Volume mingguan yang loncat lebih dari 30% dalam dua minggu berkaitan dengan cedera (Nielsen 2014)."],
    };
  }
  if (gap >= RETURN_GAP_DAYS) {
    return {
      tone: "caution", label: "Balik pelan-pelan", hold: true,
      text: `Udah ${gap} hari nggak lari. Mulai dari easy 30 menit, sesi kerasnya nanti dulu.`,
      why,
    };
  }

  const cap = longCapKm(runs, today);
  if (next?.session.kind === "long" && cap !== null && next.session.km > cap) {
    return {
      tone: "caution", label: "Batasi long run",
      text: `Rencananya ${fmtNum(next.session.km, 0)} km, tapi batas aman lo sekarang ${fmtNum(cap)} km. Ambil yang lebih pendek.`,
      why: ["Batasnya 10% di atas lari terjauh 30 hari terakhir (Frandsen 2025).", ...why],
    };
  }
  if (next?.session.kind === "hard" && next.day - last.day <= 1) {
    const heavy = rpe >= HARD_RPE;
    return {
      tone: heavy ? "caution" : "ok",
      label: heavy ? "Kasih jeda" : "Cek kaki dulu",
      text: `${nextDay} ${nextName}, sehari setelah lari. Kalau kaki belum segar, geser ke ${DAY_NAMES[(weekdayOf(next.day) + 1) % 7]} dan long run ke Minggu.`,
      why: ["Sesi keras lebih berguna kalau dimulai dengan kaki segar. Yang penting tetap ada jeda sebelum long run.", ...why],
    };
  }
  return {
    tone: "ok", label: "Sesuai rencana",
    text: next ? `${nextDay}: ${nextName}.` : "Semua sesi minggu ini udah kelar.",
    why,
  };
}

