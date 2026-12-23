import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { CheckMark, EmptyState, HeroNum, Metric, ProgressBar, SectionTitle, Steps, WeekBars } from "@/components/panel";
import { RouteLine } from "@/components/route-line";
import { DAY_NAMES, advise, nextRun, weekView } from "@/lib/coach/today";
import type { Tone, WeekView } from "@/lib/coach/today";
import { dateFromDayIndex, fmtClock, fmtKm, fmtNum, fmtPace, kmFromMeters, localDateLabel } from "@/lib/format";
import { PROGRAM_START, RACE_DAY, TOTAL_WEEKS, weekNumber } from "@/lib/program/jrf2027";
import type { Session } from "@/lib/program/jrf2027";
import { getRuns, paceS } from "@/lib/stats/runs";
import type { Run } from "@/lib/stats/runs";
import { cn } from "@/lib/utils";
import { todayIndex, weekdayOf } from "@/lib/week";

export const dynamic = "force-dynamic";

const TONE: Record<Tone, string> = { ok: "text-ok", caution: "text-caution", rest: "text-rest" };
const SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function DayStrip({ view, today, selected }: { view: WeekView; today: number; selected: number }) {
  return (
    <nav aria-label="Hari di minggu ini" className="mt-5 grid grid-cols-7">
      {SHORT.map((name, i) => {
        const day = view.plan.monday + i;
        const ran = view.runs.some((r) => r.day === day);
        const isSelected = i === selected;
        return (
          <Link
            key={name}
            href={day === today ? "/" : `/?hari=${i}`}
            scroll={false}
            aria-current={isSelected ? "date" : undefined}
            aria-label={`${DAY_NAMES[i]}, ${localDateLabel(dateFromDayIndex(day))}${ran ? ", udah lari" : ""}`}
            className="flex min-h-[72px] flex-col items-center gap-1.5"
          >
            <span className="text-xs text-muted-foreground">{name}</span>
            <span
              className={cn(
                "flex size-10 items-center justify-center rounded-full font-heading text-base font-semibold tabular-nums",
                isSelected ? "bg-foreground text-background" : day === today ? "border border-foreground" : "hover:bg-raised"
              )}
            >
              {dateFromDayIndex(day).getUTCDate()}
            </span>
            <span className={cn("h-3.5", ran ? "text-ok" : "invisible")}>
              <CheckMark />
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The one loud block in the app: what to go and do. */
function SessionHero({ session }: { session: Session }) {
  return (
    <section aria-labelledby="session" className="mt-4 rounded-xl bg-brand p-5 text-background">
      <h2 id="session" className="text-2xl font-bold tracking-tight">{session.title}</h2>
      <p className="mt-6 text-sm text-background/80">{session.hero.label}</p>
      <p className="flex items-baseline gap-2">
        <span className="num-hero whitespace-nowrap text-[clamp(40px,12.5vw,54px)] font-semibold leading-tight">
          <HeroNum>{session.hero.value}</HeroNum>
        </span>
        {session.hero.unit ? <span className="text-base font-medium">{session.hero.unit}</span> : null}
      </p>
      {session.targets.length > 0 ? (
        <dl className="mt-3 flex flex-wrap gap-x-7 gap-y-3">
          {session.targets.map((t) => (
            <div key={t.label}>
              <dt className="text-xs text-background/80">{t.label}</dt>
              <dd className="font-heading text-lg font-semibold tabular-nums">{t.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {session.steps.length > 0 ? (
        <div className="mt-5 border-t border-background/20 pt-4">
          <Steps steps={session.steps} onBrand />
        </div>
      ) : null}
      {session.note ? <p className="mt-4 text-sm leading-6">{session.note}</p> : null}
    </section>
  );
}

function RunHero({ run, title }: { run: Run; title: string | null }) {
  return (
    <Link href={`/activities/${run.id}`} className="mt-4 block overflow-hidden rounded-xl bg-surface p-5 hover:bg-raised">
      <span className="flex items-center gap-2 text-sm font-medium text-ok">
        <CheckMark /> {title ? `${title} kelar` : "Lari tambahan"}
      </span>
      <span className="mt-4 flex items-center justify-between gap-4">
        <span>
          <span className="num-hero block text-[clamp(52px,17vw,68px)] font-semibold leading-[0.9]">
            <HeroNum>{kmFromMeters(run.distanceM, 2)}</HeroNum>
          </span>
          <span className="mt-2 block text-sm text-muted-foreground">kilometer</span>
        </span>
        <RouteLine polyline={run.polyline} width={130} height={150} stroke={3} ends className="h-[150px] w-[130px] shrink-0 text-brand" />
      </span>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        <Metric label="Pace" value={fmtPace(paceS(run))} unit="/km" />
        <Metric label="Waktu" value={fmtClock(run.movingTimeS)} />
        <Metric label="HR rata-rata" value={run.avgHr ? String(Math.round(run.avgHr)) : "–"} />
      </dl>
    </Link>
  );
}

function QuietSession({ session, moved, label }: { session: Session; moved?: Run; label?: string }) {
  if (moved) {
    return (
      <section className="mt-4 rounded-xl bg-surface p-5">
        <h2 className="text-2xl font-bold tracking-tight">{session.title}</h2>
        <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
          Udah dilari hari {DAY_NAMES[weekdayOf(moved.day)]}, {kmFromMeters(moved.distanceM, 2)} km.
        </p>
      </section>
    );
  }
  if (session.kind === "rest") {
    return (
      <section className="mt-4 rounded-xl bg-surface p-5">
        <h2 className="text-3xl font-bold tracking-tight">Libur</h2>
        <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
          Nggak ada sesi. Badan jadi kuat waktu istirahat, bukan waktu lari.
        </p>
      </section>
    );
  }
  return (
    <section className="mt-3 rounded-xl bg-surface p-5">
      {label ? <p className="text-sm text-muted-foreground">{label}</p> : null}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight">{session.title}</h2>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {session.hero.value} {session.hero.unit}
        </span>
      </div>
      <div className="mt-4">
        <Steps steps={session.steps} />
      </div>
    </section>
  );
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ hari?: string }> }) {
  const [{ hari }, runs] = await Promise.all([searchParams, getRuns()]);

  if (runs.length === 0) {
    return (
      <AppShell>
        <EmptyState title="Belum ada lari" body="Upload lari pertama lo di Strava. Begitu masuk, sesi hari ini muncul di sini." />
      </AppShell>
    );
  }

  const today = todayIndex();
  const week = weekNumber(today);
  const view = weekView(week, runs);
  const inProgram = today >= PROGRAM_START && today <= RACE_DAY + 1;
  const todayPos = weekdayOf(today);
  const parsed = Number(hari);
  const selected = hari !== undefined && Number.isInteger(parsed) && parsed >= 0 && parsed <= 6 ? parsed : todayPos;
  const day = view.plan.monday + selected;
  const isToday = day === today;

  const advice = advise(view, runs, today);
  const dayRuns = view.runs.filter((r) => r.day === day);
  const planned = view.plan.sessions.filter((s) => s.day === selected);
  const sessionOf = (run: Run) => view.plan.sessions.find((s) => view.done.get(s.id)?.id === run.id)?.title ?? null;
  const upNext = isToday ? nextRun(view, today, runs) : null;
  const daysLeft = RACE_DAY - today;

  const planKm = SHORT.map((_, i) => view.plan.sessions.filter((s) => s.day === i).reduce((n, s) => n + s.km, 0));
  const actualKm = SHORT.map((_, i) =>
    view.runs.filter((r) => r.day === view.plan.monday + i).reduce((n, r) => n + r.distanceM / 1000, 0)
  );

  return (
    <AppShell>
      <header className="flex items-end justify-between gap-4">
        <h1 className="text-[32px] font-bold leading-tight tracking-tight">{isToday ? "Hari ini" : DAY_NAMES[selected]}</h1>
        {daysLeft >= 0 ? (
          <Link href="/program" className="pb-1 text-right text-sm text-muted-foreground hover:text-foreground">
            <span className="font-semibold tabular-nums text-foreground">{daysLeft} hari</span> lagi JRF
          </Link>
        ) : null}
      </header>

      <DayStrip view={view} today={today} selected={selected} />

      {isToday ? (
        <section aria-label="Kata coach" className="mt-4">
          <p className={cn("text-sm font-semibold", TONE[advice.tone])}>{advice.label}</p>
          <p className="mt-1 text-[17px] leading-7">{advice.text}</p>
          {advice.why.length > 0 ? (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground [&::-webkit-details-marker]:hidden">
                Kenapa?
              </summary>
              <ul className="space-y-2 pb-3 text-sm leading-6 text-muted-foreground">
                {advice.why.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}

      {dayRuns.map((run) => (
        <RunHero key={run.id} run={run} title={sessionOf(run)} />
      ))}

      {inProgram
        ? planned.map((s) => {
            const done = view.done.get(s.id);
            if (done && done.day === day) return null;
            if (s.kind === "rest" && dayRuns.length > 0) return null;
            if (done || s.kind === "rest") return <QuietSession key={s.id} session={s} moved={done} />;
            const secondary = dayRuns.length > 0 || (s.kind === "strength" && planned.length > 1);
            if (secondary) return <QuietSession key={s.id} session={s} label={day < today ? "Rencana" : "Masih ada"} />;
            if (day < today) return <QuietSession key={s.id} session={s} label={s.kind === "strength" ? "Rencana" : "Kelewat"} />;
            if (isToday && advice.hold && s.kind !== "strength") return <QuietSession key={s.id} session={s} label="Rencana awal, tahan dulu" />;
            return <SessionHero key={s.id} session={s} />;
          })
        : null}

      {upNext && upNext.day !== today ? (
        <Link
          href={upNext.day < view.plan.monday + 7 ? `/?hari=${weekdayOf(upNext.day)}` : `/program?minggu=${week + 1}`}
          className="mt-3 flex min-h-16 items-center justify-between gap-4 rounded-xl border border-line px-5 py-3 hover:bg-surface"
        >
          <span>
            <span className="block text-sm text-muted-foreground">
              Lari berikutnya, {upNext.day === today + 1 ? "besok" : DAY_NAMES[weekdayOf(upNext.day)]}
            </span>
            <span className="block text-[17px] font-semibold">{upNext.session.title}</span>
          </span>
          <span className="shrink-0 text-right text-sm tabular-nums text-muted-foreground">
            {upNext.session.hero.value} {upNext.session.hero.unit}
          </span>
        </Link>
      ) : null}

      <SectionTitle title={`Minggu ${week} dari ${TOTAL_WEEKS}`} aside={view.plan.phase.name} />
      <p className="flex items-baseline gap-2">
        <span className="num-hero text-4xl font-semibold"><HeroNum>{fmtNum(view.km)}</HeroNum></span>
        <span className="text-sm tabular-nums text-muted-foreground">dari ±{fmtKm(view.plan.km)} km</span>
      </p>
      <div className="mt-3">
        <ProgressBar value={view.km} max={view.plan.km} label="Jarak minggu ini dibanding rencana" />
      </div>
      <div className="mt-8">
        <WeekBars plan={planKm} actual={actualKm} today={todayPos} />
      </div>
      <p className="mt-4 flex gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-muted-foreground/45" />Rencana</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-brand" />Lari lo</span>
      </p>
    </AppShell>
  );
}
