import Link from "next/link";

import { RouteLine } from "@/components/route-line";
import {
  dateFromDayIndex, fmtClock, fmtKm, fmtNum, fmtPace, kmFromMeters, localDateLabel, weekdayLabel,
} from "@/lib/format";
import type { Session } from "@/lib/program/jrf2027";
import { paceS } from "@/lib/stats/runs";
import type { Run } from "@/lib/stats/runs";
import { cn } from "@/lib/utils";

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <header>
      <h1 className="text-[32px] font-bold leading-tight tracking-tight">{title}</h1>
      {sub ? <p className="mt-1 text-sm tabular-nums text-muted-foreground">{sub}</p> : null}
    </header>
  );
}

export function SectionTitle({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="mb-3 mt-10 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {aside ? <span className="text-xs tabular-nums text-muted-foreground">{aside}</span> : null}
    </div>
  );
}

/** Hero number. Mono punctuation fills a whole cell and splits "7:23", so it is pulled in. */
export function HeroNum({ children }: { children: string }) {
  return children.split(/([,:])/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="-mx-[0.17em]">
        {part}
      </span>
    ) : (
      part
    )
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 mb-2 inline-flex h-11 items-center gap-1 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" aria-hidden>
        <path d="M10 4L6 8l4 4" />
      </svg>
      {label}
    </Link>
  );
}

/** Perceived Exertion as ten rising steps, taller toward the hard end. */
export function EffortMeter({ value, max = 10 }: { value: number; max?: number }) {
  return (
    <span className="flex items-end gap-[3px]" role="img" aria-label={`RPE ${value} dari ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={cn("w-[7px] rounded-[2px]", i < value ? (value >= 8 ? "bg-rest" : "bg-foreground") : "bg-raised")}
          style={{ height: 8 + Math.round(((i + 1) / max) * 16) }}
        />
      ))}
    </span>
  );
}

/** Value on top, plain label under it. */
export function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-0.5 text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-xl font-semibold tabular-nums">
        {value}
        {unit ? <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span> : null}
      </dd>
    </div>
  );
}

export function CheckMark({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square" className={className} aria-hidden>
      <path d="M2.5 7.5l3 3 6-7" />
    </svg>
  );
}

/** What to do, in order. */
export function Steps({ steps, onBrand = false }: { steps: Session["steps"]; onBrand?: boolean }) {
  return (
    <ol className="space-y-3">
      {steps.map((s) => (
        <li key={s.label} className="grid grid-cols-[104px_1fr] gap-3 text-sm">
          <span className={onBrand ? "text-background/80" : "text-muted-foreground"}>{s.label}</span>
          <span>
            <span className="block font-semibold tabular-nums">{s.value}</span>
            {s.note ? (
              <span className={cn("block leading-5", onBrand ? "text-background/80" : "text-muted-foreground")}>{s.note}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One run: its shape on the left, distance leading, pace and HR under it. */
export function RunRow({ run, prCount = 0, latest = false }: { run: Run; prCount?: number; latest?: boolean }) {
  return (
    <Link href={`/activities/${run.id}`} className="flex items-center gap-4 rounded-lg py-3 hover:bg-surface">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-surface">
        <RouteLine
          polyline={run.polyline}
          width={44}
          height={44}
          stroke={1.75}
          className={cn("size-11", latest ? "text-brand" : "text-foreground/80")}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-heading text-lg font-semibold tabular-nums">
            {kmFromMeters(run.distanceM, 2)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">km</span>
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {weekdayLabel(run.startLocal)}, {localDateLabel(run.startLocal)}
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-3 text-sm tabular-nums text-muted-foreground">
          <span>
            {fmtPace(paceS(run))}/km{run.avgHr ? `, HR ${Math.round(run.avgHr)}` : ""}
          </span>
          {prCount > 0 ? <span className="font-semibold text-brand">PR</span> : <span>{fmtClock(run.movingTimeS)}</span>}
        </span>
      </span>
    </Link>
  );
}

/** Seven days: grey is the plan, orange is what was run. */
export function WeekBars({ plan, actual, today }: { plan: number[]; actual: number[]; today: number | null }) {
  const H = 96;
  const max = Math.max(5, ...plan, ...actual);
  const names = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  const summary = names.map((n, i) => `${n}: rencana ${fmtNum(plan[i])} km, lari ${fmtNum(actual[i])} km`).join("; ");
  return (
    <div className="grid grid-cols-7 gap-2" role="img" aria-label={summary}>
      {names.map((n, i) => (
        <div key={n} className="flex flex-col items-center gap-2">
          <div className="flex w-full items-end justify-center gap-[3px] border-b border-line" style={{ height: H }}>
            <span className="w-2.5 rounded-t-[3px] bg-muted-foreground/45" style={{ height: (plan[i] / max) * H }} />
            <span className="w-2.5 rounded-t-[3px] bg-brand" style={{ height: (actual[i] / max) * H }} />
          </div>
          <span className={cn("text-xs", i === today ? "font-semibold text-foreground" : "text-muted-foreground")}>{n}</span>
        </div>
      ))}
    </div>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-raised"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
    >
      <div className="h-full rounded-full bg-foreground" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}

/** Planned session as a row; done sessions link to the run that covered them. */
export function SessionRow({ session, monday, run, missed }: { session: Session; monday: number; run?: Run; missed: boolean }) {
  const date = run ? run.startLocal : dateFromDayIndex(monday + session.day);
  const moved = run && run.day !== monday + session.day;
  const body = (
    <>
      <span className="w-12 shrink-0">
        <span className="block text-xs text-muted-foreground">{weekdayLabel(date)}</span>
        <span className="block text-sm font-semibold tabular-nums">{localDateLabel(date)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{session.title}</span>
        <span className="block text-sm tabular-nums text-muted-foreground">
          {run
            ? `${kmFromMeters(run.distanceM, 2)} km di ${fmtPace(paceS(run))}/km${moved ? ", digeser" : ""}`
            : session.kind === "strength"
              ? `${session.hero.value} menit`
              : `±${fmtKm(session.km)} km`}
        </span>
      </span>
      {run ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-ok">
          <CheckMark /> Kelar
        </span>
      ) : missed ? (
        <span className="text-xs text-muted-foreground">Kelewat</span>
      ) : null}
    </>
  );
  const cls = "flex min-h-14 items-center gap-3 border-b border-line py-3";
  return run ? (
    <Link href={`/activities/${run.id}`} className={cn(cls, "hover:bg-surface")}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function EmptyState({
  title,
  body,
  href = "https://www.strava.com/upload/select",
  cta = "Upload lari di Strava",
}: {
  title: string;
  body: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="flex min-h-[60dvh] flex-col justify-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 max-w-[34ch] text-[15px] leading-6 text-muted-foreground">{body}</p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 inline-flex h-11 w-fit items-center rounded-md bg-brand px-4 text-sm font-semibold text-background"
      >
        {cta}
      </a>
    </div>
  );
}
