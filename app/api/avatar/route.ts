import { getAthlete } from "@/lib/strava/client";

export const dynamic = "force-dynamic";

/**
 * The owner's Strava profile photo, served from our own origin so the sticker
 * canvas stays exportable. 404 when Strava has none or can't be reached.
 */
export async function GET() {
  try {
    const { profile } = await getAthlete();
    if (!profile?.startsWith("https://")) return new Response(null, { status: 404 });
    const res = await fetch(profile, { cache: "no-store" });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return new Response(null, { status: 404 });
    return new Response(await res.arrayBuffer(), {
      headers: { "Content-Type": type, "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch (err) {
    console.error("avatar:", err instanceof Error ? err.message : err);
    return new Response(null, { status: 404 });
  }
}
