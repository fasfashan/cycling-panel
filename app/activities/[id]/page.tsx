import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { BackLink, EffortMeter, HeroNum, Metric, SectionTitle } from "@/components/panel";
import { RouteLine } from "@/components/route-line";
import {
  durationFromSeconds, fmtClock, fmtNum, fmtPace, kmFromMeters, kmhFromMs, localDateLabel, localTimeLabel,
  metersRounded, weekdayLabel,
} from "@/lib/format";
import { getActivityById } from "@/lib/stats/activities";
import type { ActivityWithGear } from "@/lib/stats/activities";
import { decoupling, getRuns, paceS, runRecords } from "@/lib/stats/runs";
import type { Run, RunRecord } from "@/lib/stats/runs";
import { getActivityPhotos, photoUrl } from "@/lib/strava/photos";
import type { StravaPhoto } from "@/lib/strava/photos";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function Splits({ run }: { run: Run }) {
  // A trailing few meters is not a kilometer worth comparing.
  const splits = run.splits.filter((s) => s.distance >= 200 && s.moving_time > 0);
  if (splits.length < 2) return null;
  const paces = splits.map((s) => s.moving_time / (s.distance / 1000));
  const full = paces.filter((_, i) => splits[i].distance >= 900);
  const best = Math.min(...full);
  const slowest = Math.max(...paces);
  // Bars start well below the slowest pace, so small gaps still show.
  const width = (p: number) => 45 + ((slowest - p) / Math.max(20, slowest - best)) * 55;
  const hasHr = splits.some((s) => s.average_heartrate);

  return (
    <section aria-labelledby="splits">
      <SectionTitle title="Split" aside={hasHr ? "pace, HR" : "pace"} />
      <h3 id="splits" className="sr-only">Split per km</h3>
      <ol className="space-y-1.5">
        {splits.map((s, i) => (
          <li key={s.split} className="grid grid-cols-[28px_1fr_36px] items-center gap-2 text-sm tabular-nums">
            <span className="text-muted-foreground">
              {s.distance >= 900 ? s.split : fmtNum(s.distance / 1000)}
            </span>
            <span
              className={cn(
                "flex h-8 items-center rounded-[4px] px-2.5 font-semibold",
                paces[i] === best ? "bg-brand text-background" : "bg-raised"
              )}
              style={{ width: `${width(paces[i])}%` }}
            >
              {fmtPace(paces[i])}
            </span>
            <span className="text-right text-muted-foreground">
              {s.average_heartrate ? Math.round(s.average_heartrate) : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function recordText(rec: RunRecord): { value: string; previous: string | null } {
  const f = (v: number) => (rec.key === "long" ? `${kmFromMeters(v, 2)} km` : fmtClock(v));
  return { value: f(rec.value), previous: rec.previous === null ? null : f(rec.previous) };
}

function Photos({ photos, name }: { photos: StravaPhoto[]; name: string }) {
  if (photos.length === 0) return null;
  return (
    <section aria-label="Foto" className={photos.length === 1 ? "mt-10" : "mt-10 grid grid-cols-2 gap-2"}>
      {photos.map((photo) => {
        const url = photoUrl(photo);
        if (!url) return null;
        return (
          <a key={photo.unique_id} href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={photo.caption || name}
              loading="lazy"
              className={photos.length === 1 ? "max-h-[60vh] w-full object-cover" : "aspect-square w-full object-cover"}
            />
          </a>
        );
      })}
    </section>
  );
}

function StravaLink({ id }: { id: number }) {
  return (
    <a
      href={`https://www.strava.com/activities/${id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-10 flex h-11 items-center justify-center rounded-md border border-line text-sm font-medium hover:bg-raised"
    >
      Buka di Strava
    </a>
  );
}

function RunDetail({ run, records, photos, shoe }: { run: Run; records: RunRecord[]; photos: StravaPhoto[]; shoe: string | null }) {
  const drift = decoupling(run);
  const stoppedS = run.elapsedTimeS - run.movingTimeS;

  return (
    <AppShell>
      <BackLink href="/activities" label="Lari" />
      <h1 className="text-2xl font-bold leading-tight tracking-tight">{run.name}</h1>
      <p className="mt-1 text-sm tabular-nums text-muted-foreground">
        {weekdayLabel(run.startLocal)}, {localDateLabel(run.startLocal)} jam {localTimeLabel(run.startLocal)}
        {shoe ? `, pakai ${shoe}` : ""}
      </p>

      <RouteLine polyline={run.polyline} width={398} height={260} stroke={4} ends className="mt-5 h-auto w-full text-brand" />

      <div className="mt-6 grid grid-cols-[1fr_auto] items-end gap-6">
        <p>
          <span className="num-hero block text-[clamp(52px,17vw,72px)] font-semibold leading-[0.9]"><HeroNum>{kmFromMeters(run.distanceM, 2)}</HeroNum></span>
          <span className="mt-2 block text-sm text-muted-foreground">kilometer</span>
        </p>
        <dl className="space-y-3">
          <Metric label="Pace" value={fmtPace(paceS(run))} unit="/km" />
          <Metric label="Waktu" value={fmtClock(run.movingTimeS)} />
        </dl>
      </div>

      <dl className="mt-6 grid grid-cols-4 gap-x-3 gap-y-5 border-t border-line pt-5">
        {run.avgHr ? <Metric label="HR rata-rata" value={String(Math.round(run.avgHr))} /> : null}
        {run.maxHr ? <Metric label="HR maks" value={String(Math.round(run.maxHr))} /> : null}
        {run.cadence ? <Metric label="Cadence" value={String(run.cadence)} /> : null}
        <Metric label="Elevasi" value={metersRounded(run.elevationGainM)} unit="m" />
        {stoppedS > 60 ? <Metric label="Berhenti" value={fmtClock(stoppedS)} /> : null}
      </dl>
      {!run.avgHr ? <p className="mt-4 text-sm text-muted-foreground">Lari ini direkam tanpa jam, jadi nggak ada HR.</p> : null}

      <Link
        href={`/activities/${run.id}/stiker`}
        className="mt-7 flex h-12 items-center justify-center rounded-md bg-brand text-[15px] font-semibold text-background"
      >
        Bikin stiker
      </Link>

      {records.length > 0 ? (
        <section aria-label="PR di lari ini">
          <SectionTitle title="PR di lari ini" />
          <ul>
            {records.map((rec) => {
              const t = recordText(rec);
              return (
                <li key={rec.key} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                  <span className="text-[15px]">{rec.title}</span>
                  <span className="text-right">
                    <span className="block font-heading text-xl font-semibold tabular-nums text-brand">{t.value}</span>
                    {t.previous ? <span className="block text-xs tabular-nums text-muted-foreground">sebelumnya {t.previous}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <Splits run={run} />

      {drift !== null ? (
        <section aria-label="Decoupling">
          <SectionTitle title="Tahan sampai akhir?" />
          <p className="flex items-baseline gap-2">
            <span className="num-hero text-4xl font-semibold"><HeroNum>{fmtNum(drift)}</HeroNum>%</span>
            <span className={cn("text-sm font-semibold", drift < 5 ? "text-ok" : drift < 10 ? "text-caution" : "text-rest")}>
              {drift < 5 ? "Tahan" : drift < 10 ? "Mulai berat" : "Kepanjangan"}
            </span>
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Decoupling: seberapa jauh pace dan HR lo kepisah di paruh kedua. Di bawah 5% artinya badan lo siap buat durasi ini.
          </p>
        </section>
      ) : null}

      <section aria-label="RPE">
        <SectionTitle title="Rasanya" />
        {run.rpe !== null ? (
          <div className="flex items-end gap-4">
            <span className="num-hero text-4xl font-semibold leading-none">
              {run.rpe}
              <span className="text-base text-muted-foreground">/10</span>
            </span>
            <EffortMeter value={run.rpe} />
          </div>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">
            RPE belum diisi. Isi Perceived Exertion di Strava, nanti ikut masuk waktu sync harian (berlaku buat lari 7 hari terakhir).
          </p>
        )}
      </section>

      <Photos photos={photos} name={run.name} />
      <StravaLink id={run.id} />
    </AppShell>
  );
}

function RideDetail({ ride, photos }: { ride: ActivityWithGear; photos: StravaPhoto[] }) {
  return (
    <AppShell>
      <BackLink href="/arsip" label="Arsip sepeda" />
      <h1 className="text-2xl font-bold leading-tight tracking-tight">{ride.name}</h1>
      <p className="mt-1 text-sm tabular-nums text-muted-foreground">
        {weekdayLabel(ride.startLocal)}, {localDateLabel(ride.startLocal)}
        {ride.gear ? `, ${ride.gear.name}` : ""}
      </p>
      <p className="mt-6 flex items-baseline gap-2">
        <span className="num-hero text-5xl font-semibold"><HeroNum>{kmFromMeters(ride.distanceM)}</HeroNum></span>
        <span className="text-muted-foreground">km</span>
      </p>
      <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
        <Metric label="Waktu" value={durationFromSeconds(ride.movingTimeS)} />
        <Metric label="Rata-rata" value={kmhFromMs(ride.avgSpeedMs)} unit="km/j" />
        <Metric label="Elevasi" value={metersRounded(ride.elevationGainM)} unit="m" />
      </dl>
      <Photos photos={photos} name={ride.name} />
      <StravaLink id={ride.id} />
    </AppShell>
  );
}

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();

  // Photos can be added after the first sync, so always ask Strava.
  const [activity, runs, photos] = await Promise.all([getActivityById(id), getRuns(), getActivityPhotos(id, 2000)]);
  if (!activity) notFound();

  const run = runs.find((r) => r.id === id);
  if (!run) return <RideDetail ride={activity} photos={photos} />;
  return (
    <RunDetail run={run} records={runRecords(runs).byRun.get(id) ?? []} photos={photos} shoe={activity.gear?.name ?? null} />
  );
}
