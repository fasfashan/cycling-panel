import { asc, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { activities } from "@/lib/db/schema";
import { localDayIndex } from "@/lib/format";
import { mondayOf } from "@/lib/week";

type Split = {
  split: number;
  distance: number;
  moving_time: number;
  average_heartrate?: number;
  elevation_difference?: number;
};
type Effort = { name: string; moving_time: number };

export type Run = {
  id: number;
  name: string;
  startLocal: Date;
  distanceM: number;
  movingTimeS: number;
  elapsedTimeS: number;
  elevationGainM: number;
  rpe: number | null;
  gearId: string | null;
  avgHr: number | null;
  maxHr: number | null;
  calories: number | null;
  /** Steps per minute; Strava reports one leg, we store both. */
  cadence: number | null;
  polyline: string | null;
  splits: Split[];
  efforts: Effort[];
  /** Local day index of the start. */
  day: number;
};

const raw = activities.raw;
const rawNum = (key: string) => sql<number | null>`(${raw}->>${sql.raw(`'${key}'`)})::float8`;

/** Every run, oldest first. Only the raw fields we use leave the database. */
export async function getRuns(): Promise<Run[]> {
  const rows = await getDb()
    .select({
      id: activities.id,
      name: activities.name,
      startLocal: activities.startLocal,
      distanceM: activities.distanceM,
      movingTimeS: activities.movingTimeS,
      elapsedTimeS: activities.elapsedTimeS,
      elevationGainM: activities.elevationGainM,
      rpe: activities.rpe,
      gearId: activities.gearId,
      avgHr: rawNum("average_heartrate"),
      maxHr: rawNum("max_heartrate"),
      calories: rawNum("calories"),
      legCadence: rawNum("average_cadence"),
      polyline: sql<string | null>`${raw}->'map'->>'summary_polyline'`,
      splits: sql<Split[] | null>`${raw}->'splits_metric'`,
      efforts: sql<Effort[] | null>`${raw}->'best_efforts'`,
    })
    .from(activities)
    .where(sql`${activities.sportType} ilike '%run%'`)
    .orderBy(asc(activities.startDate));

  return rows.map(({ legCadence, ...r }) => ({
    ...r,
    polyline: r.polyline || null,
    splits: r.splits ?? [],
    efforts: r.efforts ?? [],
    cadence: legCadence ? Math.round(legCadence * 2) : null,
    day: localDayIndex(r.startLocal),
  }));
}

export async function getRides() {
  return getDb()
    .select({
      id: activities.id,
      name: activities.name,
      startLocal: activities.startLocal,
      distanceM: activities.distanceM,
      movingTimeS: activities.movingTimeS,
      elevationGainM: activities.elevationGainM,
    })
    .from(activities)
    .where(sql`${activities.sportType} ilike '%ride%'`)
    .orderBy(asc(activities.startDate));
}

/** Seconds per km. */
export function paceS(run: { distanceM: number; movingTimeS: number }): number {
  return run.distanceM > 0 ? run.movingTimeS / (run.distanceM / 1000) : 0;
}

export const sumKm = (runs: Run[]) => runs.reduce((s, r) => s + r.distanceM, 0) / 1000;

// ── Aerobic progress ───────────────────────────────────────────────────

export const REF_HR = 145;

/**
 * Pace this run would have at HR 145, scaling speed with heart rate. Only for
 * easy runs, where the average HR is close enough for that to hold.
 */
export function paceAtRefHr(run: Run): number | null {
  if (!run.avgHr || run.avgHr < 135 || run.avgHr > 152 || run.movingTimeS < 20 * 60) return null;
  return paceS(run) * (run.avgHr / REF_HR);
}

/**
 * Pa:HR drift between the first and second half of the time, from km splits.
 * Null unless the run was long and easy; intervals and short runs would
 * produce a number that means nothing.
 */
export function decoupling(run: Run): number | null {
  if (!run.avgHr || run.avgHr > 152 || run.movingTimeS < 55 * 60) return null;
  const splits = run.splits.filter((s) => s.average_heartrate && s.moving_time > 0);
  const total = splits.reduce((s, x) => s + x.moving_time, 0);
  if (splits.length < 6) return null;

  const halves = [{ m: 0, s: 0, beats: 0 }, { m: 0, s: 0, beats: 0 }];
  let t = 0;
  for (const s of splits) {
    const inFirst = Math.min(s.moving_time, Math.max(0, total / 2 - t));
    [inFirst, s.moving_time - inFirst].forEach((sec, i) => {
      halves[i].m += s.distance * (sec / s.moving_time);
      halves[i].s += sec;
      halves[i].beats += sec * s.average_heartrate!;
    });
    t += s.moving_time;
  }
  const [a, b] = halves.map((h) => h.m / h.s / (h.beats / h.s));
  return ((a - b) / a) * 100;
}

// ── Weeks ──────────────────────────────────────────────────────────────

export function kmByWeek(runs: Run[]): Map<number, number> {
  const weeks = new Map<number, number>();
  for (const r of runs) {
    const mon = mondayOf(r.day);
    weeks.set(mon, (weeks.get(mon) ?? 0) + r.distanceM / 1000);
  }
  return weeks;
}

// ── Records ────────────────────────────────────────────────────────────

const DISTANCES = [
  { key: "1K", title: "1 km tercepat", m: 1000 },
  { key: "5K", title: "5 km tercepat", m: 5000 },
  { key: "10K", title: "10 km tercepat", m: 10000 },
];

/**
 * Time over a distance. Strava's best effort counts stops, so when the whole
 * run is about that long (a race or time trial) the moving time wins.
 */
function effortS(run: Run, key: string, m: number): number | null {
  const times: number[] = [];
  const effort = run.efforts.find((e) => e.name === key);
  if (effort) times.push(effort.moving_time);
  if (run.distanceM >= m * 0.998 && run.distanceM <= m * 1.02) {
    times.push(run.movingTimeS);
  }
  return times.length ? Math.min(...times) : null;
}

export type RunRecord = {
  key: string;
  title: string;
  run: Run;
  /** Meters for the longest run, seconds for the rest. */
  value: number;
  previous: number | null;
};

/** Walk runs oldest first. A run earns a PR by beating an earlier one. */
export function runRecords(runs: Run[]): { current: RunRecord[]; byRun: Map<number, RunRecord[]> } {
  const best = new Map<string, RunRecord>();
  const byRun = new Map<number, RunRecord[]>();
  const offer = (key: string, title: string, run: Run, value: number, better: (a: number, b: number) => boolean) => {
    const prev = best.get(key);
    if (prev && !better(value, prev.value)) return;
    const rec: RunRecord = { key, title, run, value, previous: prev?.value ?? null };
    best.set(key, rec);
    if (prev) byRun.set(run.id, [...(byRun.get(run.id) ?? []), rec]);
  };
  for (const run of runs) {
    for (const d of DISTANCES) {
      const s = effortS(run, d.key, d.m);
      if (s) offer(d.key, d.title, run, s, (a, b) => a < b);
    }
    offer("long", "Lari terjauh", run, run.distanceM, (a, b) => a > b);
  }
  const order = [...DISTANCES.map((d) => d.key), "long"];
  return { current: order.flatMap((k) => best.get(k) ?? []), byRun };
}
