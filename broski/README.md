# Gondola 🚠

**The group ski-trip planner.** Survey → ranking → booked trip, with split costs, live snow and crew cards.

- **Survey**: budget, level, ski or board, priorities, weeks and vetoes. A live preview shows how your answers move the group ranking.
- **Ranking**: 21 Alpine resorts scored on the whole crew's answers, with costs. Lock the winner.
- **Bookings**: flights, car and lodging in one list, with remove and undo.
- **Costs**: expense log in EUR, USD, CHF, GBP or ILS with live ECB rates, and the fewest transfers to settle up.
- **Crew**: video-game player cards with ratings, badges and photos, on a rotating 3D carousel, plus a Spotify anthem.
- **Snow**: 7-day forecast at riding altitude from Open-Meteo for the locked resort and the top picks.
- **Online now**: who's looking at the trip, and which tab they're on.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

With no environment variables, Gondola runs in **demo mode** (`/demo`): a fictional crew, nothing saved. That's enough to deploy and share.

## Real trips (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run `supabase/schema.sql`.
3. Authentication → Providers → **Google**: turn it on and add your Google OAuth client ID and secret.
4. Authentication → URL configuration: set the Site URL to your Vercel URL and add `https://<your-domain>/auth/callback` to the redirect URLs.
5. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

Then: sign in → **Start a trip** → **Invite the crew** copies a join link.

## Deploy on Vercel

Import the repo in Vercel, add the two environment variables (or none for demo-only), and deploy. No other configuration is needed.

## Structure

```
app/            pages, auth callback, /api/snow and /api/fx
components/     one component per tab
lib/engine.js   the resort data and scoring engine
lib/useTrip.ts  data layer: demo (in memory) or live (Supabase + realtime + presence)
supabase/       schema, row-level security and RPCs
```

## Phase 2

- Upload your own photo and build your own game card (Supabase Storage).
- Trip history imported from Gmail.
- Live lift status and location sharing on the mountain.
