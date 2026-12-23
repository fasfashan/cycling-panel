import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { CheckMark, PageTitle, SectionTitle, SessionRow, Steps } from "@/components/panel";
import { ScrollToCurrent } from "@/components/scroll-to-current";
import { weekView } from "@/lib/coach/today";
import { fmtKm, fmtNum, weekRangeLabel } from "@/lib/format";
import { PHASES, RACE_DAY, TOTAL_WEEKS, isRunSession, programWeek, weekNumber } from "@/lib/program/jrf2027";
import { getRuns } from "@/lib/stats/runs";
import { cn } from "@/lib/utils";
import { todayIndex } from "@/lib/week";

export const dynamic = "force-dynamic";

const WEEKS = Array.from({ length: TOTAL_WEEKS }, (_, i) => programWeek(i + 1));

export default async function ProgramPage({ searchParams }: { searchParams: Promise<{ minggu?: string }> }) {
  const [{ minggu }, runs] = await Promise.all([searchParams, getRuns()]);
  const today = todayIndex();
  const current = weekNumber(today);
  const parsed = Number(minggu);
  const selected = Number.isInteger(parsed) && parsed >= 1 && parsed <= TOTAL_WEEKS ? parsed : current;
  const view = weekView(selected, runs);
  const { plan } = view;
  const phaseWeeks = WEEKS.filter((w) => w.week >= plan.phase.from && w.week <= plan.phase.to);
  const maxLong = Math.max(...WEEKS.map((w) => w.longKm));
  const keySession = plan.sessions.find((s) => s.id === "hard")!;
  const longRun = plan.sessions.find((s) => s.id === "long")!;
  const href = (w: number) => (w === current ? "/program" : `/program?minggu=${w}`);

  return (
    <AppShell>
      <PageTitle title="Half Marathon JRF" sub="Sabtu, 23 Oktober 2027, GBK Jakarta" />

      <div className="mt-6 flex items-end justify-between">
        <p className="flex items-baseline gap-2">
          <span className="num-hero text-[56px] font-semibold leading-none">{current}</span>
          <span className="text-muted-foreground">dari {TOTAL_WEEKS} minggu</span>
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">{Math.max(0, RACE_DAY - today)} hari lagi</p>
      </div>

      {/* Phases share one bar, each as long as it lasts. */}
      <nav aria-label="Fase program" className="mt-5 flex gap-1">
        {PHASES.map((p) => {
          const len = p.to - p.from + 1;
          const done = Math.min(len, Math.max(0, current - p.from + (current >= p.from ? 1 : 0)));
          const active = p.name === plan.phase.name;
          return (
            <Link
              key={p.name}
              href={href(current >= p.from && current <= p.to ? current : p.from)}
              scroll={false}
              aria-current={active ? "true" : undefined}
              aria-label={`Fase ${p.name}, minggu ${p.from} sampai ${p.to}`}
              className="min-w-11 py-2"
              style={{ flexGrow: len, flexBasis: 0 }}
            >
              <span className="block h-1.5 overflow-hidden rounded-full bg-raised">
                <span className="block h-full bg-foreground" style={{ width: `${(done / len) * 100}%` }} />
              </span>
              <span className={cn("mt-2 block truncate text-xs", active ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {p.name}
              </span>
            </Link>
          );
        })}
      </nav>
      <p className="mt-2 text-sm text-muted-foreground">
        {plan.phase.focus}. Minggu {plan.phase.from}–{plan.phase.to}.
      </p>

      <SectionTitle title="Long run per minggu" aside="km, ketuk buat lihat" />
      <ScrollToCurrent current={selected} className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <ol className="flex min-w-full gap-1.5">
          {phaseWeeks.map((w) => {
            const on = w.week === selected;
            return (
              <li key={w.week} className="min-w-11 flex-1">
                <Link
                  href={href(w.week)}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  aria-label={`Minggu ${w.week}, long run ${fmtKm(w.longKm)} km${w.deload ? ", deload" : ""}`}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="flex h-28 w-full flex-col items-center justify-end gap-1">
                    <span className={cn("text-xs tabular-nums", on ? "font-semibold" : "text-muted-foreground")}>{fmtKm(w.longKm)}</span>
                    <span
                      className={cn(
                        "w-full rounded-t-[4px]",
                        on ? "bg-brand" : w.week < current ? "bg-muted-foreground/70" : w.deload ? "border border-b-0 border-muted-foreground/50" : "bg-raised"
                      )}
                      style={{ height: (w.longKm / maxLong) * 84 }}
                    />
                  </span>
                  <span className={cn("flex h-7 items-center text-xs tabular-nums", on ? "font-semibold" : "text-muted-foreground")}>
                    {w.week < current ? <CheckMark /> : w.week}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </ScrollToCurrent>
      <p className="mt-1 text-xs text-muted-foreground">Kotak kosong = minggu deload, porsinya dikurangi.</p>

      <SectionTitle title={`Minggu ${selected}`} aside={weekRangeLabel(plan.monday)} />
      <p className="-mt-2 mb-2 text-sm tabular-nums text-muted-foreground">
        {plan.monday <= today ? `${fmtNum(view.km)} dari ±${fmtKm(plan.km)} km` : `±${fmtKm(plan.km)} km`}
        {plan.deload ? ", minggu deload" : ""}
      </p>
      <div>
        {plan.sessions
          .filter((s) => s.kind !== "rest")
          .map((s) => (
            <SessionRow
              key={s.id}
              session={s}
              monday={plan.monday}
              run={view.done.get(s.id)}
              missed={isRunSession(s) && plan.monday + s.day < today}
            />
          ))}
      </div>

      {[keySession, longRun].map((s) => (
        <section key={s.id} className="mt-8">
          <h3 className="mb-3 text-base font-semibold">Isi {s.title}</h3>
          <Steps steps={s.steps} />
          {s.hero.unit === "/km" ? (
            <p className="mt-3 text-sm tabular-nums">Target pace {s.hero.value} /km</p>
          ) : null}
          {s.note ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{s.note}</p> : null}
        </section>
      ))}
    </AppShell>
  );
}
