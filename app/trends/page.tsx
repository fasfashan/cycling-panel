import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { EmptyState, HeroNum, PageTitle, SectionTitle } from "@/components/panel";
import { longCapKm } from "@/lib/coach/today";
import { dateFromDayIndex, fmtClock, fmtKm, fmtNum, fmtPace, kmFromMeters, localDateLabel } from "@/lib/format";
import { TOTAL_WEEKS, PROGRAM_START, programWeek, weekNumber } from "@/lib/program/jrf2027";
import { REF_HR, getRuns, kmByWeek, paceAtRefHr, runRecords, sumKm } from "@/lib/stats/runs";
import type { Run } from "@/lib/stats/runs";
import { cn } from "@/lib/utils";
import { mondayOf, todayIndex } from "@/lib/week";

export const dynamic = "force-dynamic";

/** Rough milestones from the program document. */
const MILESTONES = [
  { pace: 450, label: "7:30", when: "Maret 2027" },
  { pace: 420, label: "7:00", when: "Mei–Juni 2027" },
  { pace: 390, label: "6:30", when: "akhir 2027" },
  { pace: 360, label: "6:00", when: "2028" },
];
/** One fast day proves nothing; wait for this many before calling a trend. */
const MIN_POINTS = 5;

type Point = { run: Run; pace: number };

function PaceChart({ points, goal }: { points: Point[]; goal: number }) {
  const W = 360;
  const H = 170;
  const right = 40;
  const paces = points.map((p) => p.pace);
  const lo = Math.min(goal, ...paces) - 12;
  const hi = Math.max(...paces) + 12;
  // Faster is up.
  const y = (p: number) => 10 + ((p - lo) / (hi - lo)) * (H - 20);
  const [d0, d1] = [points[0].run.day, points[points.length - 1].run.day];
  const x = (d: number) => 8 + ((d - d0) / Math.max(1, d1 - d0)) * (W - right - 16);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={points.map((p) => `${localDateLabel(p.run.startLocal)}: ${fmtPace(p.pace)} per km`).join("; ")}
    >
      <line x1="0" x2={W - right} y1={y(goal)} y2={y(goal)} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth="1.5" />
      <text x={W} y={y(goal) + 4} textAnchor="end" fontSize="12" fill="var(--muted-foreground)">{fmtPace(goal)}</text>
      <polyline
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        points={points.map((p) => `${x(p.run.day)},${y(p.pace)}`).join(" ")}
      />
      {points.map((p, i) => (
        <circle
          key={p.run.id}
          cx={x(p.run.day)}
          cy={y(p.pace)}
          r={i === points.length - 1 ? 6 : 4}
          fill={i === points.length - 1 ? "var(--brand)" : "var(--background)"}
          stroke="var(--brand)"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

const dayMonth = (monday: number) => {
  const d = dateFromDayIndex(monday);
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
};

/** Weeks behind us as solid bars, the weeks ahead as outlines of the plan. */
function VolumeChart({ runs, today }: { runs: Run[]; today: number }) {
  const H = 110;
  const byWeek = kmByWeek(runs);
  const thisMonday = mondayOf(today);
  const first = Math.max(mondayOf(runs[0].day), thisMonday - 6 * 7);
  const weeks: { monday: number; km: number; plan: number | null }[] = [];
  for (let monday = first; monday <= thisMonday + 3 * 7; monday += 7) {
    const n = (monday - PROGRAM_START) / 7 + 1;
    weeks.push({ monday, km: byWeek.get(monday) ?? 0, plan: n >= 1 && n <= TOTAL_WEEKS ? programWeek(n).km : null });
  }
  const max = Math.max(...weeks.map((w) => Math.max(w.km, w.plan ?? 0)));

  return (
    <div
      className="flex gap-1.5"
      role="img"
      aria-label={weeks.map((w) => `${localDateLabel(dateFromDayIndex(w.monday))}: ${fmtNum(w.km)} km${w.plan ? `, rencana ${fmtNum(w.plan)}` : ""}`).join("; ")}
    >
      {weeks.map((w) => {
        const now = w.monday === thisMonday;
        const future = w.monday > thisMonday;
        return (
          <div key={w.monday} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className={cn("text-xs tabular-nums", now ? "font-semibold" : "text-muted-foreground")}>
              {fmtNum(future ? w.plan ?? 0 : w.km, 0)}
            </span>
            <div className="relative w-full" style={{ height: H }}>
              {w.plan ? (
                <span
                  className="absolute inset-x-0 bottom-0 rounded-t-[4px] border border-b-0 border-dashed border-muted-foreground/60"
                  style={{ height: (w.plan / max) * H }}
                />
              ) : null}
              <span
                className={cn("absolute inset-x-0 bottom-0 rounded-t-[4px]", now ? "bg-brand" : "bg-muted-foreground/55")}
                style={{ height: (w.km / max) * H }}
              />
            </div>
            <span className={cn("whitespace-nowrap text-[11px] tabular-nums", now ? "font-semibold" : "text-muted-foreground")}>
              {now ? "Ini" : dayMonth(w.monday)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function LinkRow({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center justify-between gap-4 border-b border-line py-3 hover:bg-surface">
      <span>
        <span className="block text-[15px] font-medium">{title}</span>
        <span className="block text-sm tabular-nums text-muted-foreground">{sub}</span>
      </span>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" className="shrink-0 text-muted-foreground" aria-hidden>
        <path d="M6 4l4 4-4 4" />
      </svg>
    </Link>
  );
}

export default async function ProgressPage() {
  const runs = await getRuns();
  if (runs.length === 0) {
    return (
      <AppShell>
        <EmptyState title="Belum ada progres" body="Butuh minimal satu lari buat mulai ngitung progres." />
      </AppShell>
    );
  }

  const today = todayIndex();
  const points = runs.flatMap((run) => {
    const pace = paceAtRefHr(run);
    return pace ? [{ run, pace }] : [];
  });
  const latest = points.at(-1);
  // Aim one milestone beyond what the average of the last three runs supports.
  const recent = points.slice(-3);
  const typical = recent.reduce((s, p) => s + p.pace, 0) / Math.max(1, recent.length);
  const goal = MILESTONES.find((m) => m.pace < typical) ?? MILESTONES[MILESTONES.length - 1];
  const longest = runs.filter((r) => today - r.day <= 30).reduce<Run | null>((a, r) => (!a || r.distanceM > a.distanceM ? r : a), null);
  const cap = longCapKm(runs, today);
  const planLong = programWeek(weekNumber(today)).longKm;
  const { current } = runRecords(runs);

  return (
    <AppShell>
      <PageTitle title="Progres" sub={`${fmtNum(sumKm(runs))} km dari ${runs.length} lari sejak ${localDateLabel(runs[0].startLocal)}`} />

      <section aria-labelledby="aerobic" className="mt-8">
        <h2 id="aerobic" className="text-lg font-semibold tracking-tight">Pace di HR {REF_HR}</h2>
        {latest ? (
          <>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="num-hero text-[64px] font-semibold leading-none text-brand"><HeroNum>{fmtPace(latest.pace)}</HeroNum></span>
              <span className="text-muted-foreground">/km</span>
            </p>
            <p className="mt-3 text-[15px] leading-6 text-muted-foreground">
              {points.length < MIN_POINTS
                ? `Baru ${points.length} lari easy yang bisa dihitung, jadi ini belum tren. Tunggu ${MIN_POINTS - points.length} lagi.`
                : `Rata-rata 3 lari easy terakhir ${fmtPace(typical)}/km.`}{" "}
              {latest.pace <= goal.pace
                ? `Milestone ${goal.label} (perkiraan ${goal.when}) udah kena sekali, tapi baru sah kalau rata-rata 3 lari ikut tembus.`
                : `Target berikutnya ${goal.label}, perkiraan ${goal.when}.`}
            </p>
            {points.length >= 2 ? (
              <div className="mt-5">
                <PaceChart points={points} goal={goal.pace} />
                <div className="mt-1 flex justify-between pr-10 text-xs tabular-nums text-muted-foreground">
                  <span>{localDateLabel(points[0].run.startLocal)}</span>
                  <span>{localDateLabel(latest.run.startLocal)}</span>
                </div>
              </div>
            ) : null}
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Dihitung dari lari dengan HR rata-rata 135–152, lalu disetarakan ke HR {REF_HR}. Makin ke atas makin cepat.
            </p>
          </>
        ) : (
          <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
            Belum ada lari easy yang direkam pakai HR. Lari 20 menit atau lebih di HR 137–147, nanti grafiknya muncul.
          </p>
        )}
      </section>

      <SectionTitle title="Km per minggu" aside="garis putus = rencana" />
      <VolumeChart runs={runs} today={today} />

      {longest && cap ? (
        <>
          <SectionTitle title="Batas long run" aside="30 hari terakhir" />
          <p className="flex items-baseline gap-2">
            <span className="num-hero text-4xl font-semibold"><HeroNum>{fmtNum(cap)}</HeroNum></span>
            <span className="text-muted-foreground">km</span>
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            10% di atas lari terjauh lo, {kmFromMeters(longest.distanceM, 2)} km. Rencana minggu ini {fmtKm(planLong)} km,{" "}
            {planLong <= cap ? "masih aman." : "lewat batas, jadi ambil yang lebih pendek."}
          </p>
        </>
      ) : null}

      <SectionTitle title="Rekor lo" />
      <div>
        {current.map((r) => (
          <Link
            key={r.key}
            href={`/activities/${r.run.id}`}
            className="flex min-h-14 items-center justify-between gap-3 border-b border-line py-2.5 hover:bg-surface"
          >
            <span>
              <span className="block text-[15px]">{r.title}</span>
              <span className="block text-xs tabular-nums text-muted-foreground">{localDateLabel(r.run.startLocal)}</span>
            </span>
            <span className="font-heading text-2xl font-semibold tabular-nums">
              {r.key === "long" ? kmFromMeters(r.value, 2) : fmtClock(r.value)}
              {r.key === "long" ? <span className="ml-1 text-xs font-normal text-muted-foreground">km</span> : null}
            </span>
          </Link>
        ))}
      </div>

      <SectionTitle title="Lainnya" />
      <LinkRow href="/gear" title="Sepatu" sub="Km per sepatu dan kapan ganti" />
      <LinkRow href="/arsip" title="Arsip sepeda" sub="Semua ride sebelum pindah ke lari" />
    </AppShell>
  );
}
