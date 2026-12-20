# Gondola 🚠

**The group ski-trip planner.** Survey → shortlist → veto → locked trip, with travel planning, split costs, live snow and crew cards.

## How the ranking works

1. **Trip setup (organiser):** candidate weeks and home airport.
2. **Survey (everyone, privately):** budget, level, ski or board, own gear or rent, how much each priority matters, which weeks work, trip length, lodging style, new place or old favourite. No resort list here.
3. **Ranking:** every Alpine ski area with 30 km of runs or more (about 200) is scored. Each priority is a measured number, turned into a 0–10 score by its percentile in the pool, then weighted by the crew's average answers. Resorts over budget for some of the crew lose points.
4. **Shortlist:** the organiser freezes the top 8 that a majority can afford.
5. **Veto:** each member can veto one resort on the shortlist. A vetoed resort is out.
6. **Lock:** the organiser locks a resort and the week with the most votes.

| Priority | Measured by | Source |
| --- | --- | --- |
| Big ski area | Total km of downhill runs | OpenSkiData |
| Blue & red runs | Km of easy and intermediate runs | OpenSkiData |
| Off-piste & steeps | Km of advanced and freeride runs, plus vertical | OpenSkiData |
| Reliable snow | Snowfall on the upper mountain in a poor season (20th percentile of the last 10 winters); top altitude until that is measured | Open-Meteo historical weather (ERA5) |
| Après | Bars, pubs and clubs within 5 km | OpenStreetMap (Overpass) |
| Short transfer | Estimated drive time from the best-value airport | Distance-based estimate |
| Price | Flight + transfer + pass + rental + lodging + food | Published pass prices where known, otherwise labelled estimates |
| Fits our levels | Share of runs by difficulty vs the crew's levels | OpenSkiData |
| Newness | Where the crew has been (ticked in the Resorts tab) | The crew |

Nothing in the ranking is a hand-picked resort score.

## Data

- `data/resorts.json` is rebuilt weekly by `.github/workflows/resorts.yml` (`scripts/build-resorts.mjs`) from [OpenSkiData](https://openskidata.org). Data © OpenStreetMap contributors, OpenSkiMap.org, Skimap.org, Who's On First, Mapterhorn, under the ODbL.
- `data/enrich.json` is filled 30 resorts a day by `.github/workflows/enrich.yml` (`scripts/enrich-resorts.mjs`): snow history from [Open-Meteo](https://open-meteo.com) (CC BY 4.0) and bar counts from OpenStreetMap.
- Open-Meteo's free tier is for non-commercial use. Once Gondola earns money (including affiliate links), add an Open-Meteo subscription key as `OPEN_METEO_KEY` in Vercel and as a GitHub Actions secret.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

With no environment variables, Gondola runs in **demo mode** (`/demo`): a fictional crew, nothing saved.

## Real trips (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run `supabase/schema.sql`. It creates the tables, row-level security, and the private `portraits` storage bucket. It's safe to run again after updates, except the last line (`alter publication`), which you can skip the second time.
3. Authentication → Sign In / Providers → **Allow anonymous sign-ins**: on. Riders join with just a name on their device.
   Email links work too, but Supabase's built-in mail only reaches your Supabase team until you add your own SMTP.
   Google is optional: turn it on there with your OAuth client, then set `NEXT_PUBLIC_GOOGLE_AUTH=1` in Vercel.
4. Authentication → URL configuration: set the Site URL to your Vercel URL and add `https://<your-domain>/auth/callback` to the redirect URLs.
5. Copy `.env.example` to `.env.local` and fill in the values.

## Environment variables

| Name | What for | Needed? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign-in and saving trips | For real trips |
| `GEMINI_API_KEY` | Crew portraits and the crew poster (Gemini image model, about $0.04 per image) | For portraits |
| `GEMINI_IMAGE_MODEL` | Override the image model | No |
| `OPEN_METEO_KEY` | Commercial Open-Meteo plan | Once the product is commercial |

## Crew images

Each member uploads 1–3 photos of themselves (Edit card → Make my portrait) and picks from closed lists: scene (player card or après), skis or board, jacket colour, one prop. The prompt is built from a fixed house-style template, so every card in a crew looks like the same game. Photos go to the model and aren't stored; the result is saved in the private `portraits` bucket, readable only by that trip's members. With two or more portraits, **Make the crew poster** puts everyone in one gondola cabin. Each crew picks its own Spotify anthem.

## Structure

```
app/            pages, auth callback, /api/snow, /api/fx, /api/portrait
components/     one component per tab
lib/engine.js   ranking engine and cost model
lib/geo.mjs     airports, distances, drive-time estimate
lib/portrait.ts crew image templates
lib/useTrip.ts  data layer: demo (in memory) or live (Supabase + realtime + presence)
scripts/        resort data build and enrichment
supabase/       schema, row-level security, storage policies, RPCs
```

## Next

- Routed drive times (OpenRouteService or OSRM) instead of the distance estimate.
- Walking distance from a lodging to the nearest lift, from OpenSkiData lift stations.
- Flight price estimates from a fare API for any home airport.
