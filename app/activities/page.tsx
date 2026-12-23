import { AppShell } from "@/components/app-shell";
import { EmptyState, PageTitle, RunRow } from "@/components/panel";
import { fmtNum, kmFromMeters, localDateLabel, weekRangeLabel } from "@/lib/format";
import { getRuns, runRecords, sumKm } from "@/lib/stats/runs";
import type { Run } from "@/lib/stats/runs";
import { mondayOf } from "@/lib/week";

export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const runs = await getRuns();

  if (runs.length === 0) {
    return (
      <AppShell>
        <EmptyState title="Belum ada lari" body="Lari dari Strava otomatis masuk ke sini setelah lo upload." />
      </AppShell>
    );
  }

  const { byRun } = runRecords(runs);
  const latest = runs[runs.length - 1];
  const weeks = new Map<number, Run[]>();
  for (const r of [...runs].reverse()) {
    const mon = mondayOf(r.day);
    weeks.set(mon, [...(weeks.get(mon) ?? []), r]);
  }
  const totalM = runs.reduce((sum, r) => sum + r.distanceM, 0);

  return (
    <AppShell>
      <PageTitle
        title="Lari"
        sub={`${runs.length} lari, ${kmFromMeters(totalM)} km sejak ${localDateLabel(runs[0].startLocal)}`}
      />
      {[...weeks.entries()].map(([mon, list]) => (
        <section key={mon} aria-labelledby={`week-${mon}`} className="mt-8">
          <div className="sticky top-0 z-10 -mx-4 flex items-baseline justify-between bg-background px-4 pb-2 pt-[calc(8px+env(safe-area-inset-top))]">
            <h2 id={`week-${mon}`} className="font-sans text-sm font-semibold">{weekRangeLabel(mon)}</h2>
            <span className="text-sm tabular-nums text-muted-foreground">{fmtNum(sumKm(list))} km</span>
          </div>
          {list.map((r) => (
            <RunRow key={r.id} run={r} prCount={byRun.get(r.id)?.length ?? 0} latest={r.id === latest.id} />
          ))}
        </section>
      ))}
    </AppShell>
  );
}
