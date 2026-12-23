import { Barlow_Condensed } from "next/font/google";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { BackLink, PageTitle } from "@/components/panel";
import { StickerStudio } from "@/components/sticker-studio";
import { kmFromMeters, localDateLabel, weekdayLabel } from "@/lib/format";
import { getRuns } from "@/lib/stats/runs";
import { stickerData } from "@/lib/sticker/data";

export const dynamic = "force-dynamic";

// From the owner's sticker design; only this page uses it.
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["400", "600", "700"], display: "swap" });

export default async function StickerPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const run = (await getRuns()).find((r) => r.id === id);
  if (!run) notFound();

  return (
    <AppShell>
      <BackLink href={`/activities/${run.id}`} label="Detail lari" />
      <PageTitle
        title="Bikin stiker"
        sub={`${kmFromMeters(run.distanceM, 2)} km, ${weekdayLabel(run.startLocal)} ${localDateLabel(run.startLocal)}`}
      />
      <StickerStudio
        data={stickerData(run)}
        family={barlow.style.fontFamily}
        filename={`lari-${run.startLocal.toISOString().slice(0, 10)}`}
      />
    </AppShell>
  );
}
