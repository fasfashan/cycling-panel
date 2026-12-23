# CLAUDE.md

Project context and working instructions for Claude Code. Read this fully before
writing or modifying code.

---

## 1. Project Overview

A **personal, single-user running dashboard** ("Pasa Berlari"; the repo keeps its old
name, cycling-panel). It pulls the owner's Strava data and shows today's session, a
44-week program, and aerobic progress. It was a cycling dashboard until 23 Dec 2026.

- **Owner / sole user:** Muhamad Fasha Fadillah, recreational runner since 19 Nov 2026.
- **Goal race:** Half Marathon, Jakarta Running Festival, Sat 23 Oct 2027.
- **Deploy target:** Vercel. Keep the current URL: the Strava webhook is registered to it.
- **Sensors:** Garmin Forerunner 55 since 13 Dec 2026 (wrist HR, cadence). Runs before
  that have no HR. No power data in use.

---

## 2. Critical Context — READ FIRST

**This app talks to the official Strava REST API (`developers.strava.com`).**
It does **NOT** use any Claude/Anthropic "Strava MCP" connector. The MCP is a
Claude-internal bridge and is irrelevant to this codebase. All data flows through
Strava's public OAuth2 + REST API.

Because this is a **single-user app**, it lives in Strava's **"single-player mode"**:
only the owner's account authenticates, and **no Strava app review/approval is needed**.
Do **not** build a multi-user auth system, login screens, or per-user account tables.
There is exactly one athlete: the owner.

---

## 3. Tech Stack

| Layer        | Choice                                                        |
|--------------|---------------------------------------------------------------|
| Framework    | **Next.js (App Router)** — React + serverless API routes in one repo |
| Language     | **TypeScript**                                                |
| Styling      | **Tailwind CSS**                                              |
| Charts       | **Recharts** (or Chart.js) for trends/progression             |
| Data fetching| **SWR** (client revalidation)                                |
| Storage      | **Postgres (Neon)** or **Redis (Upstash)** via Vercel marketplace |
| Scheduling   | **Vercel Cron** and/or **Strava Webhooks**                    |
| Hosting      | **Vercel**                                                    |

Keep it lean. Don't add a heavy ORM if a thin query layer works; if an ORM is used,
prefer **Drizzle** or **Prisma**.

---

## 4. Architecture

### Auth (one-time setup, single user)

1. Register app at `developers.strava.com` → get **Client ID** + **Client Secret**.
2. Run the OAuth2 authorization flow **once** (scopes: `read,activity:read_all`).
3. Exchange the code for a **refresh_token** and store it as a **Vercel env secret**.
4. The `access_token` **expires every 6 hours** — always refresh server-side using the
   `refresh_token` before calling the API. Cache the live access token (in-memory or
   storage) with its `expires_at`.

> **Hard rule:** `STRAVA_CLIENT_SECRET` and the refresh token NEVER reach the browser.
> All Strava calls go through server-side API routes only.

### Data flow (auto-update)

Primary (preferred) — **Webhook push**:

```
New ride uploaded → Strava POSTs event → /api/strava/webhook (Vercel function)
  → fetch the new/updated activity → upsert into DB → frontend revalidates (SWR)
```

Fallback / supplement — **Cron poll**:

```
Vercel Cron (e.g. hourly) → /api/strava/sync → fetch recent activities
  → upsert new ones into DB
```

The frontend reads from **our DB**, not live from Strava on every load. This keeps us
well under rate limits and makes the UI fast. SWR handles client-side revalidation.

### Webhook setup notes

- Endpoint must be a public HTTPS URL (Vercel provides this).
- Strava sends a **GET validation handshake** with `hub.challenge` — the endpoint must
  echo it back to confirm the subscription.
- Subsequent events arrive as **POST** with `object_type`, `aspect_type`, `object_id`.
- On `create`/`update` for an activity, fetch that activity and upsert.

---

## 5. Features

- **Program** (`lib/program/jrf2027.ts`): transcribed from
  `pasa-berlari/docs/program-jrf-2027.md`, which is the source. Change that first.
- **Coach** (`lib/coach/today.ts`): deterministic rules from the program's limits. No LLM;
  every sentence must trace back to a rule.
- **Matching:** runs are paired with planned sessions by distance and effort, not by
  weekday, because the owner moves sessions around. Strength cannot be detected.
- **Run stats** (`lib/stats/runs.ts`): pace at HR 145 (easy runs only, avg HR 135–152),
  decoupling (easy runs of 55+ minutes only), weekly km, records.
- **Stats stickers** (`/activities/[id]/stiker`, `lib/sticker/`): 11 layouts drawn on a
  canvas in the browser, in two looks: transparent and content-sized (`clear.ts`, the
  default; its 5×7 pixel digits are in `pixel.ts`) and green 980 × 980 cards (`draw.ts`). Geometry comes from the owner's Figma
  frames. Only the route's shape reaches the browser, never coordinates. `/api/avatar`
  proxies the owner's Strava photo; a photo picked on the device stays in localStorage
  and wins. Await only the real web font: Android has no Arial for the fallback.
- **Shoes** (`/gear`): km per Strava shoe. **Archive** (`/arsip`): old rides, read-only.
  Rides never count toward any running number.

---

## 6. Out of Scope

- Any LLM / AI API. Coaching stays rule-based.
- Maps. Routes are drawn as bare shapes because the app has no login.
- Multi-user or public-profile features.
- Agreed for later, not built: PR stickers for runs, PWA install.

---

## 7. Data Model (starting point)

Single athlete, so no users table. Suggested tables/keys:

- **activities** — `id` (Strava activity id, PK), `name`, `sport_type`, `start_local`,
  `distance_m`, `moving_time_s`, `elapsed_time_s`, `elevation_gain_m`, `avg_speed_ms`,
  `max_speed_ms`, `gear_id`, `pr_count`, `achievement_count`, `rpe` (1–10, nullable),
  raw JSON blob.
- **gear** — `id` (Strava gear id, PK), `name`, `type`, `total_distance_m`, `retired`.
- **maintenance** — unused since the move to running; kept for the bike data. `id`, `gear_id`, `task`, `interval_km`, `last_done_distance_m`, `notes`.
- **sync_state** — last sync cursor/time, cached access token + `expires_at`.

---

## 8. Strava API Reference (what we actually use)

- **Auth:** `POST /oauth/token` (authorization_code, then refresh_token grant).
- **Activities list:** `GET /athlete/activities` (paginated, metric units).
- **Single activity:** `GET /activities/{id}` (used by webhook handler).
- **Gear:** `GET /gear/{id}` and gear refs on the athlete profile.
- **Webhooks:** `POST /push_subscriptions` to subscribe; handle GET handshake + POST events.

### Units — IMPORTANT
Strava returns **metric**: distance in **meters**, speed in **m/s**.
- km = `distance_m / 1000`
- km/h = `avg_speed_ms * 3.6`
Convert at the display layer; store raw metric values.

### Perceived Exertion (RPE)
- `perceived_exertion` (1–10) is **undocumented** and only present on the **detail**
  endpoint, never on the list endpoint. Stored as `activities.rpe`.
- List syncs must not overwrite `raw` or `rpe`: `upsertActivities(rows, "summary")`
  merges raw JSON and leaves `rpe` alone; only `"detail"` replaces them.
- Strava sends no webhook when only RPE is edited, so each sync re-fetches the detail
  of recent rides with empty RPE (and rows missing a detail payload), capped per run.

### Personal records and stickers
- Run PRs (1K, 5K, 10K, longest) live in `lib/stats/runs.ts`. The first run in a category
  earns nothing.
- `lib/stats/records.ts` and the sticker route below still serve **rides only**. Nothing
  links to them now; they wait for the running sticker redesign.
- `/api/share/pr/[rideId]/[kind]` (`kind`: distance | elevation | speed) renders a
  transparent 1080px PNG with `next/og`, laid out like Strava's PR sticker but in our
  tokens: an orange PR badge with burst lines, the record title, the value as hero, and
  "+X dari rekor sebelumnya". Only the record itself; no other ride stats, route, ride
  name, wordmark, or date (owner's call). `?v=panel` is the dark-card variant for bright
  photos, `?download=1` serves an attachment.
- The sticker hero uses Space Grotesk Bold, not mono: a mono comma takes a full cell and
  splits decimals like "21,5".
- Satori quirks: no `undefined` style values, wrapped text needs an explicit width, and
  render inside try/catch (`.arrayBuffer()`) so failures return a 500.
- Strava segment effort ids exceed 2^53 and are rounded by `JSON.parse` at sync time;
  never key on them if segment data is used again.

### HR and cadence
`average_heartrate`, `max_heartrate`, `average_cadence` (one leg, so double it),
`splits_metric`, `best_efforts` and `map` are read from `activities.raw`. HR is null for
runs before 13 Dec 2026, so every HR feature needs a no-HR state.

---

## 9. Rate Limits (design around these)

Official defaults (as of the API Agreement dated 1 June 2026):
- **Overall:** 200 requests / 15 min, 2,000 / day.
- **Read (non-upload):** 100 requests / 15 min, 1,000 / day.
- Exceeding returns **429**; over-limit requests still count toward the daily total.
- Limits reset at natural 15-min marks; daily resets at **midnight UTC**.

For a single-user dashboard with DB caching + webhooks, usage is trivial. The only real
risk is an un-cached **backfill** or a tight polling loop — avoid both. Webhooks are the
correct mechanism for near-real-time updates; do not poll aggressively.

---

## 10. Environment Variables

```
STRAVA_CLIENT_ID=
STRAVA_CLIENT_SECRET=        # server-only, never exposed to client
STRAVA_REFRESH_TOKEN=        # owner's long-lived refresh token
STRAVA_WEBHOOK_VERIFY_TOKEN= # arbitrary string for the webhook handshake
DATABASE_URL=                # Neon Postgres (or Upstash Redis URL)
SYNC_SECRET=                 # protects /api/strava/sync (cron + manual calls)
```

---

## 11. Security & Constraints

- Client Secret + tokens are **server-side only**. Never ship them to the browser or
  commit them. All Strava traffic proxies through Next.js API routes.
- Refresh the access token proactively (6-hour expiry); handle refresh failures gracefully.
- **Review the Strava API Agreement** (last updated 1 June 2026) before changing scope.
  Personal single-user display of the owner's own data is fine; publishing data publicly,
  showing other athletes' data, or adding AI analysis features may trigger additional
  terms — revisit before Phase 2.
- Respect Strava brand guidelines (e.g. "Connect with Strava" button, proper attribution)
  if any auth UI is shown.

---

## 13. Conventions

- TypeScript strict mode on.
- Keep Strava API logic in a single `lib/strava/` module (auth, fetch, types).
- Store raw metric values; convert units only for display.
- Prefer server components / server-side fetching for data; use SWR for client revalidation.
- No secrets in client bundles. No `<form>` posting secrets. Validate webhook payloads.

---

## 14. UI & Visual Design Direction

**Design direction lives in [`DESIGN.md`](DESIGN.md). Read it before any UI work.**
It is owner-authored and holds identity, character, dials, theme, color tokens,
typography, language, coaching, and per-screen direction. If anything below
conflicts with `DESIGN.md`, `DESIGN.md` wins. Do not invent direction for items
it marks as "Belum diputuskan" — ask the owner.

The antislop skills (`antislop`, `antislop-ui`, etc.) are the filter: read
`DESIGN.md` for direction, then apply antislop to reject generic AI patterns.

### Implementation notes (still apply)

- Use **shadcn/ui** for primitives, but override its tokens, fonts, and radius from
  `DESIGN.md` — never ship the default shadcn theme.
- Consistent small radius (**6–8px**). Flat surfaces, hairline borders; shadow only
  where elevation is meaningful.
- Use a real icon set, sized consistently. No emoji as UI icons.
- No purple/violet or blue→purple gradients, neon glows, or glassmorphism.

### Quality floor (non-negotiable)

- Fully responsive, **mobile-first** (the owner is primarily on mobile).
- Visible keyboard focus states; proper contrast (WCAG AA).
- Tabular figures for every number so columns/tables don't jitter.
- Always respect `prefers-reduced-motion`.
