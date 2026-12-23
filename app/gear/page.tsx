import { eq } from "drizzle-orm";

import { AppShell } from "@/components/app-shell";
import { BackLink, PageTitle } from "@/components/panel";
import { getDb } from "@/lib/db";
import { gear } from "@/lib/db/schema";
import { fmtNum } from "@/lib/format";
import { getRuns } from "@/lib/stats/runs";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Common rule of thumb, not a hard limit: start checking, then replace. */
const CHECK_KM = 500;
const REPLACE_KM = 800;

export default async function ShoesPage() {
  const [shoes, runs] = await Promise.all([getDb().select().from(gear).where(eq(gear.type, "shoe")), getRuns()]);
  const untagged = runs.filter((r) => !r.gearId).length;

  return (
    <AppShell>
      <BackLink href="/trends" label="Progres" />
      <PageTitle title="Sepatu" sub={`Mulai cek di ${CHECK_KM} km, ganti sebelum ${REPLACE_KM} km`} />

      {shoes.length === 0 ? (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Belum ada sepatu yang tercatat</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-[15px] leading-6 text-muted-foreground">
            <li>Tambahin sepatu lo di Strava dan jadiin default buat lari.</li>
            <li>Pasang juga ke {untagged} lari yang udah ada, biar km-nya bener dari awal.</li>
            <li>Km sepatu muncul di sini setelah lari berikutnya masuk.</li>
          </ol>
          <a
            href="https://www.strava.com/settings/gear"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-11 items-center rounded-md bg-brand px-4 text-sm font-semibold text-background"
          >
            Atur sepatu di Strava
          </a>
        </section>
      ) : (
        <ul className="mt-6">
          {shoes.map((s) => {
            const km = s.totalDistanceM / 1000;
            const state = s.retired
              ? { text: "Udah pensiun", cls: "text-muted-foreground" }
              : km >= REPLACE_KM
                ? { text: "Waktunya ganti", cls: "text-rest" }
                : km >= CHECK_KM
                  ? { text: "Cek sol dan bantalannya", cls: "text-caution" }
                  : { text: `${fmtNum(CHECK_KM - km, 0)} km lagi sebelum perlu dicek`, cls: "text-muted-foreground" };
            return (
              <li key={s.id} className="border-b border-line py-5">
                <p className="text-[15px] font-medium">{s.name}</p>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="num-hero text-5xl font-semibold leading-none">{fmtNum(km, 0)}</span>
                  <span className="text-muted-foreground">km</span>
                </p>
                <p className={cn("mt-2 text-sm tabular-nums", state.cls)}>{state.text}</p>
                <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
                  <div className="h-full rounded-full bg-foreground" style={{ width: `${Math.min(100, (km / REPLACE_KM) * 100)}%` }} />
                  <span className="absolute inset-y-0 w-0.5 bg-background" style={{ left: `${(CHECK_KM / REPLACE_KM) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
