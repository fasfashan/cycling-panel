import { fmtPace } from "@/lib/format";
import { routeShape } from "@/lib/polyline";
import type { Shape } from "@/lib/polyline";
import { paceS } from "@/lib/stats/runs";
import type { Run } from "@/lib/stats/runs";

export type Stat = { label: string; value: string };
export type StickerData = {
  /** Distance, pace, time, elevation, then calories and HR when recorded. */
  stats: Stat[];
  /** Whole kilometres only. */
  splits: { km: string; pace: string; seconds: number }[];
  route: Shape | null;
  start: string;
  date: { month: string; day: string; weekday: string; full: string };
};

const part = (d: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(d);

/** Same fields and wording as Strava's stickers, so English and a decimal point. */
export function stickerData(run: Run): StickerData {
  const s = Math.round(run.movingTimeS);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = run.startLocal;
  return {
    stats: [
      { label: "Distance", value: `${(run.distanceM / 1000).toFixed(2)} km` },
      { label: "Pace", value: `${fmtPace(paceS(run))} /km` },
      { label: "Time", value: h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s` },
      { label: "Elev Gain", value: `${Math.round(run.elevationGainM)} m` },
      ...(run.calories ? [{ label: "Cal", value: `${Math.round(run.calories)} Cal` }] : []),
      ...(run.avgHr ? [{ label: "Avg HR", value: `${Math.round(run.avgHr)} bpm` }] : []),
    ],
    splits: run.splits
      .filter((x) => x.distance >= 950)
      .map((x) => {
        const seconds = x.moving_time / (x.distance / 1000);
        return { km: String(x.split), pace: fmtPace(seconds), seconds };
      }),
    route: routeShape(run.polyline),
    start: part(d, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    date: {
      month: part(d, { month: "short" }),
      day: String(d.getUTCDate()),
      weekday: part(d, { weekday: "long" }),
      full: part(d, { month: "short", day: "numeric", year: "numeric" }),
    },
  };
}
