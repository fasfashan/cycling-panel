import { localDayIndex } from "@/lib/format";

/** The owner lives in WIB (UTC+7); the server runs in UTC. */
const TZ_OFFSET_MS = 7 * 60 * 60 * 1000;

export function todayIndex(): number {
  return localDayIndex(new Date(Date.now() + TZ_OFFSET_MS));
}

export function mondayOf(dayIndex: number): number {
  return dayIndex - weekdayOf(dayIndex);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(dayIndex: number): number {
  const dow = new Date(dayIndex * 86_400_000).getUTCDay();
  return (dow + 6) % 7;
}
