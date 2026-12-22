# Bike Travelling Guide

A route explorer for bike and car travellers. The user picks a start, a destination and optional via stops (to force a specific path), and the app shows every worthwhile place along that exact route: temples, forts, viewpoints, waterfalls, treks, lakes, food and fuel. Each place has a category, rating, photos, reviews, best vehicle, best time to visit and items to carry. A discovery pipeline finds "hidden places" in YouTube videos.

The app must work for **any** start, destination and via stops the user types. Bengaluru → Kalasa is only the test case used in the docs and tests; never hard-code it in app logic.

Reference example used throughout: **Bengaluru → Kalasa**, via Sakleshpur (NH75 → Sakleshpur → Mudigere → Kottigehara) or via Chikkamagaluru (NH75 → Hassan → Belur → Chikkamagaluru → Balehonnur). Both share NH75 up to Hassan.

## Read these first

| File                       | What it covers                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `docs/01-product-spec.md`  | Features, screens, user stories, acceptance criteria                                                       |
| `docs/02-architecture.md`  | Stack, folders, services, routing and corridor search                                                      |
| `docs/03-data-model.md`    | Postgres + PostGIS schema (SQL) and TypeScript types                                                       |
| `docs/04-build-plan.md`    | Phased build steps. Work through phases in order                                                           |
| `docs/05-hidden-places.md` | YouTube discovery pipeline and its rules                                                                   |
| `docs/06-seed-data.md`     | Seed places for the Bengaluru → Kalasa demo                                                                |
| `docs/07-growth-plan.md`   | Product positioning, growth features, open-source tools and licences, the research behind G5, making money |
| `docs/08-design.md`        | The "Ghat Road" design: tokens, type, components, layout and motion. Follow it for any UI                  |

Clubs, hosted group rides and their roles (G6) are in `docs/02-architecture.md`, "Community (G6)".

## Stack (decided)

- **Next.js 15 (App Router) + TypeScript**, deployed as a PWA. Tailwind CSS for styling.
- **Maps**: **Google Maps JavaScript API** via `@vis.gl/react-google-maps` when a Google key is set; **MapLibre GL JS** via `react-map-gl/maplibre` with OpenStreetMap tiles (OpenFreeMap) otherwise (dev without a key, tests). Both behind the same `MapView` props. The offline pack reads our own PMTiles file of India (G5), never a public tile server.
- **Google Maps Platform fills gaps only** (decided 2026-09-29): photos, rating and reviews for places that have none of our own, and exact Google Maps links. Our own data, OSRM, Photon and the PostGIS corridor search stay the core. See "Google Maps Platform" in `docs/02-architecture.md`.
- **Supabase**: Postgres with **PostGIS**, Auth, Storage.
- **Routing**: OSRM (public demo server in dev, self-hosted later) behind a `RoutingProvider` interface so Google Routes / GraphHopper can be swapped in. The "Scenic" label picks among the routes OSRM already gives, by our scenic score (G5); an off-highway router (Valhalla) comes only when we run it on our own server.
- **Alerts**: NDMA SACHET's CAP feeds (each feed states `<copyright>public domain</copyright>`), read on the server only (G5, "Alerts on the route" in `docs/02-architecture.md`). District outlines are our own, from OpenStreetMap.
- **Geocoding**: Photon (komoot, `https://photon.komoot.io/api`) for suggestions while the user types, Nominatim as the fallback when Enter is pressed, both behind the `GeocodingProvider` interface. Our own places are listed before Photon results (see "Place search" in `docs/02-architecture.md`).
- **Drizzle ORM** for schema and queries; raw SQL for PostGIS functions.
- **Zod** for validating every API input and external API response.
- **Vitest** for unit tests, **Playwright** for end-to-end.
- **pnpm** as package manager.

## Commands

```bash
pnpm install
pnpm dev              # Next.js dev server on :3000
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit
pnpm test             # Vitest
pnpm test:e2e         # Playwright
pnpm db:setup         # migrations + load data/snapshot into empty tables (--replace --yes, --from-sources)
pnpm db:migrate       # apply Drizzle migrations
pnpm db:seed          # load docs/06 seed data
pnpm db:import-osm -- --region=<key|all>       # places from OpenStreetMap (--resume after a stopped run)
pnpm db:import-photos                          # Wikimedia Commons photos (--recheck drops wrong links)
pnpm db:import-descriptions                    # Wikipedia / Wikidata descriptions, credited
pnpm db:import-films                           # films shot at our places, from Wikidata (P915, CC0)
pnpm db:link-wikidata                          # link places to Wikidata by name and distance (--dry-run)
pnpm db:import-services -- --region=<key|all>  # hospitals, police, ATMs, tyre/repair shops, stays, EV charging (--kinds=)
pnpm db:seed-rides    # route and store the famous rides in data/rides.json (--tiers-only sets each ride's tier, no routing)
pnpm db:import-ride-photos                     # up to 8 Wikimedia Commons photos along each famous ride (--only=, --force)
pnpm db:import-districts                       # India's districts with LGD codes, for official alerts (G5)
pnpm db:seed-road-rules                        # night bans, permits, e-passes and fees in data/road-rules.json (G5)
pnpm db:import-open-places -- --region=<key|all>   # fuel, food and coffee from Overture Places into open_place (G5)
pnpm spike:open-places          # compare Overture with our data on two test rides (read only)
pnpm tiles:extract              # our own PMTiles file of India for offline packs (G5)
pnpm rides:lookup -- "<name>"   # coordinates for a ride's stops (our towns, then Nominatim)
pnpm db:export-snapshot         # rewrite data/snapshot from the live database (read only)
pnpm screenshots -- --base=<url>  # README screenshots into docs/media
pnpm check:pages -- --base=<url>  # key pages' weight and caching against a production build (CI runs it)
pnpm job:discover     # run hidden-places discovery once (phase 6)
```

Add these scripts to `package.json` as the phases introduce them.

## Conventions

- TypeScript `strict: true`. No `any` without a comment explaining why.
- Server-only code (DB, API keys, external APIs) lives under `src/server/`. Never import it from client components.
- All external API calls go through a provider interface in `src/server/providers/`, so each can be mocked in tests.
- Phones first: touch targets at least 44 px and input text at least 16 px below 768 px wide (see "Phone layout" in `docs/02-architecture.md`).
- UI follows `docs/08-design.md`: palette tokens and `stone-*` (remapped to warm paper and ink), `font-display` for headings, `font-mono tabular` for numbers, motion that respects reduced motion.
- Distances are stored in metres and shown as km with one decimal. Coordinates are `[lng, lat]` (GeoJSON order) everywhere in code.
- Months are stored as integers 1–12.
- Every image stored or displayed must carry `source`, `license` and `author`. Never re-host social media videos or photos; embed or link them.
- Secrets live in `.env.local` (never committed). Keep `.env.example` up to date.
- Run `pnpm lint && pnpm typecheck && pnpm test` before calling a task done, and `NEXT_DIST_DIR=.next-build pnpm build` before pushing to `main` (Vercel runs `next build`, which checks more than `tsc`). GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck and unit tests on every push, and a second job builds against Supabase's Postgres image loaded from `data/snapshot`, then runs Lighthouse.
- Small commits, one feature per commit, message in imperative mood.

## Choosing new features

Decided 2026-10-15: build only features that no one else can take away later. Whenever new features are researched, suggested or planned, check every data source and service each one needs against this list, and say in the plan how each passes.

- **Allowed**: our own data; open data under a published licence that allows commercial use, downloaded and stored by us (OpenStreetMap/ODbL, CC0, CC BY, Apache-2.0, CDLA-Permissive); open-source software we can run on our own server; paid services we already use and could swap (Supabase, Vercel, Anthropic, Google behind its provider and budget), when the feature switches off cleanly without them.
- **Avoid**: anything that needs someone's approval or an answer first (app reviews, "email them and ask"); terms that are missing, unclear or non-commercial; anything that only works on someone else's free public server with no way to run it ourselves.
- Features that fail go to "Checked and left out" in `docs/07-growth-plan.md` with the reason, not into the build plan.
- The core already uses free public servers (OSRM, Nominatim, Photon, OpenFreeMap). They are all open source and get self-hosted before launch (Phase 8). New features add no new dependence on public servers.

## Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
DATABASE_URL=
NEXT_PUBLIC_MAP_STYLE_DARK_URL=   # MapLibre style for dark mode; empty = OpenFreeMap "dark" (always light when a custom style URL is set)
NEXT_PUBLIC_MAP_STYLE_URL=        # MapLibre style JSON URL
NEXT_PUBLIC_TERRAIN_TILES_URL=    # Terrarium tiles for the profile and 3D terrain; empty = AWS Terrain Tiles
NEXT_PUBLIC_SITE_URL=             # public address for share cards and the sitemap
WRITE_LIMIT_SALT=                 # salt for hashed visitor IPs (rate limits); default derived from DATABASE_URL
CRON_SECRET=                      # Vercel Cron's secret for the daily clean-up in /api/health
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=  # one Google key: Maps JavaScript API + Places API (New), used by the map and the server; empty = MapLibre, no Google content
NEXT_PUBLIC_GOOGLE_MAP_ID=        # Map ID for Advanced Markers
GOOGLE_MAPS_API_KEY=              # optional separate server key; empty = the key above
OSRM_BASE_URL=https://router.project-osrm.org
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
NOMINATIM_USER_AGENT=bike-travelling-guide/0.1 (contact email)   # also sent to Photon and Overpass
PHOTON_BASE_URL=https://photon.komoot.io/api   # suggestions while typing
OVERPASS_URLS=https://overpass-api.de/api/interpreter,...   # OSM imports; servers tried in order
YOUTUBE_API_KEY=                  # phase 6
ANTHROPIC_API_KEY=                # "plan in plain words" (empty = hidden, no AI calls); phase 6 extraction; G5 review pre-screen
ANTHROPIC_TRIP_MODEL=             # default claude-haiku-4-5
SACHET_BASE_URL=https://sachet.ndma.gov.in/cap_public_website   # alerts on the route: feeds in rss/, CAP messages and their areas (G5)
NEXT_PUBLIC_OFFLINE_TILES_URL=    # our own PMTiles file of India for offline packs (G5); empty = no "Save for offline"
ALTCHA_HMAC_KEY=                  # proof of work for reviews, photos and road reports (G5); empty = closed
ADMIN_EMAILS=                     # who may sign in to /admin (G5); set in the deployment, never committed
NEXT_PUBLIC_VAPID_PUBLIC_KEY=     # Web Push for clubs and group rides (G11); empty = no notices
VAPID_PRIVATE_KEY=                # its private half; server only
PHOTO_STORE=                      # tests only: "memory" keeps riders' photos out of Supabase Storage
NEXT_PUBLIC_COMMUNITY=            # 0 hides clubs, group rides and Me (G6); on whenever Supabase is set
NEXT_PUBLIC_COMMUNITY_AUTH=       # tests only: "local" uses signed test accounts instead of Supabase users
```

## Things to avoid

- Do not scrape Instagram, YouTube or Google. Use official APIs only.
- Never store or cache Google content (Maps ToS 3.2.3(b)): only `place.google_place_id` is stored. Ratings, reviews, photos, names and hours are fetched live, shown, and thrown away: never in the DB, `media`, ISR/static HTML, the sitemap, JSON-LD or share cards.
- Never show Google content on or near a MapLibre map (Maps ToS 3.2.3(e)). Google content appears only when the Google map is on, or on a screen with no map, with Google's attribution.
- Call Google only to fill a gap (a place with no photos or reviews of our own, an exact link), never for list rows, in a loop or from imports, and always through the daily budget in `src/server/providers/google/budget.ts`.
- Public OSRM and Nominatim servers have strict usage limits (Nominatim: max 1 request/second, custom User-Agent required). Cache responses and never call them in a loop without throttling.
- Terrain tiles are read only through `src/lib/terrain.ts` (`NEXT_PUBLIC_TERRAIN_TILES_URL`), never a hard-coded URL elsewhere.
- The 3D ride preview, its video and the ride story are MapLibre / our data only: no Google content.
- The rider's "plan in plain words" text is sent to Anthropic and never stored or logged; the feature stays hidden without `ANTHROPIC_API_KEY`.
- The data snapshot (`data/snapshot`) never includes trips, reviews, accounts, usage, caches, users' photos or Google ids (`src/lib/snapshot.ts`). Refresh it with `pnpm db:export-snapshot` after imports.
- No link to the code repository anywhere in the app (footer, planner, About, metadata); the README is where the repository is. `tests/unit/no-repo-link.test.ts` checks it.
- Never use Nominatim for search-as-you-type (its usage policy forbids it); suggestions come from our own places and Photon. Photon's public server asks for fair use: keep suggestions debounced (300 ms), cached, and for 2+ characters only.
- Every road rule shows its link and the date it was checked: the authority's own page where there is one, else the newest reliable report, named in `source`. Add or change a rule only after checking it there; reports disagree on hours (G5).
- Ride-together positions travel only through the Realtime channel: never stored, logged or sent to our server, and only after a tap on "Share my position" (G5).
- A rider's GPX file is read in the browser; only the line leaves the phone, with 500 m cut from each end (G5).
- Offline packs take tiles only from our own PMTiles file (`NEXT_PUBLIC_OFFLINE_TILES_URL`), never from OpenFreeMap or another public tile server: at most 3,000 tiles or 50 MB per pack, 4 requests at a time (G5). The service worker still never stores `/api/` answers; the page writes packs.
- Clubs and group rides (G6): a ride's exact meeting point, WhatsApp link and room id go only to riders a host let in, a club's WhatsApp link and members list only to its members; who may do what lives only in `src/lib/community/roles.ts`. Riders show by nickname only. No approval queue: platform admins only take down by link.
- A famous ride's gallery photos come only from Wikimedia Commons (geosearch along its road, `pnpm db:import-ride-photos`), shown from Commons with author, licence and file page; only CC BY, CC BY-SA, CC0 and public-domain files (nothing NC or ND). Never Google photos, never copied files.
- Bucket-list marks (`ride_mark`) belong to the rider alone: never in the snapshot, never public. The "I rode this" card (`/og/done`) shows our own route and numbers only: no nickname, note or photo.
- Never build a menu or dialog as a fixed `div` with a z-index: menus are native popovers (`SiteMenu`), dialogs use `Modal` (`<dialog>` with `showModal()`), so they cover the phone sheet and are never clipped by a panel (`docs/08-design.md`, "Layers and panels"). Add new key screens to `tests/e2e/layout.spec.ts`.
- "My bike" (`rider_vehicle`, and `rng`/`kpl`/`fp` in the trip link) belongs to the rider alone: never in the snapshot or browser storage, read and written only by our server (row level security on).
- Dark mode follows `data-theme` on `<html>` (`src/lib/theme.ts`, `docs/08-design.md`, "Light and dark"): every text and border colour needs its `dark:` pair, form fields keep the `globals.css` border rule, and the Google map's lines use `useMapColors`.
- Takedown requests come only through the form on `/terms` (`content_report`); never publish an admin's email address on the site. A request's contact is used only to answer and goes 90 days after it is settled.
- Every key screen in `tests/e2e/layout.spec.ts` also passes axe (`tests/helpers/axe.ts`): no serious or critical findings. A sideways strip that scrolls takes keyboard focus.
- "Send my position" builds its message on the phone and opens WhatsApp or SMS: the position never goes to our server (G10).
- The road book (`/book`) is our own data only: a sketch of the road, no map tiles, nothing from Google.
- Push notices name only the ride or club and what happened: never a meeting point, WhatsApp link or room id (`src/lib/pushNotices.ts`).
- The ride log (`ride_log`) holds numbers only, never a line or a position; the year card shows no nickname.
- Only `/embed/*` may be framed by other sites; embeds draw our own sketch and data, never Google content.
- "Ask this route" questions go to Anthropic and are never stored or logged; the answer may name only places and rules from the route's own data.
- Share to Triplan never follows or fetches a Google short link; a shared file is read on the phone like an opened GPX.
- The app's own words live in `src/lib/messages/`; add every new UI string there (English first), and keep the drafts marked unchecked until a native speaker checks them. Client code never imports a draft (`src/lib/messages/<lang>.ts` other than `en`, or `src/server/messages.ts`): a server page in a language wraps itself in `PageLang`, which hands the browser that one language (docs/02, "Languages").
- YouTube API data is refreshed or deleted within 30 days (YouTube developer policies); keep the video id and our own extracted facts (phase 6).
