import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { BackLink, PageTitle } from "@/components/panel";
import { durationFromSeconds, fmtNum, kmFromMeters, localDateLabel } from "@/lib/format";
import { getRides } from "@/lib/stats/runs";

export const dynamic = "force-dynamic";

export default async function ArchivePage() {
  const rides = (await getRides()).reverse();
  const km = rides.reduce((s, r) => s + r.distanceM, 0) / 1000;

  return (
    <AppShell>
      <BackLink href="/trends" label="Progres" />
      <PageTitle
        title="Arsip sepeda"
        sub={
          rides.length > 0
            ? `${rides.length} ride, ${fmtNum(km, 0)} km, ${localDateLabel(rides[rides.length - 1].startLocal)} – ${localDateLabel(rides[0].startLocal)}`
            : "Nggak ada ride yang tersimpan."
        }
      />
      <ul className="mt-6">
        {rides.map((r) => (
          <li key={r.id}>
            <Link href={`/activities/${r.id}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-line py-2.5 hover:bg-surface">
              <span className="min-w-0">
                <span className="block truncate text-[15px]">{r.name}</span>
                <span className="block text-xs tabular-nums text-muted-foreground">
                  {localDateLabel(r.startLocal)}, {durationFromSeconds(r.movingTimeS)}
                </span>
              </span>
              <span className="shrink-0 font-heading text-lg font-semibold tabular-nums">
                {kmFromMeters(r.distanceM)}
                <span className="ml-1 text-xs font-normal text-muted-foreground">km</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
