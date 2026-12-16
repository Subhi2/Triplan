# 04 · Build plan

Work through the phases in order. Each phase ends with a working app, passing `pnpm lint && pnpm typecheck && pnpm test`, and a commit. Each step below is sized to be one Claude Code task; the "Done when" line is the check.

---

## Phase 0 · Project setup

1. Create the Next.js 15 app with TypeScript, Tailwind, ESLint, App Router, `src/` dir, pnpm.
2. Add Vitest, Playwright, Prettier, Zod, Drizzle (`drizzle-orm`, `drizzle-kit`, `postgres`), `@supabase/supabase-js`, `@supabase/ssr`, `maplibre-gl`, `react-map-gl`.
3. Create the folder layout from `02-architecture.md` with placeholder `index.ts` files.
4. Add `.env.example` with the variables listed in `CLAUDE.md`.
5. Add `package.json` scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`.
6. Set up the PWA manifest and icons (use `@serwist/next` or `next-pwa`).

**Done when:** `pnpm dev` shows a placeholder home page and all check scripts pass.

## Phase 1 · Database and seed data

1. Create a Supabase project (or run `supabase start` locally). Enable PostGIS.
2. Write the Drizzle schema for every table in `03-data-model.md`. Use `customType` for `geography` columns. Generate and apply the migration.
3. Add the triggers, the `places_along_route` SQL function and RLS policies as a hand-written SQL migration.
4. Write `scripts/seed.ts` that loads categories, carry items, and the places in `06-seed-data.md` (with guide fields and carry items). Make it idempotent (upsert on slug).
5. Integration test: call `places_along_route` with a hard-coded Bengaluru → Sakleshpur → Kalasa line and assert Manjarabad Fort is returned and Belur is not.

**Done when:** `pnpm db:migrate && pnpm db:seed` works on a fresh DB and the integration test passes.

## Phase 2 · Map, geocoding and routing

1. `GeocodingProvider` interface + Nominatim implementation (India bias: `countrycodes=in`), with DB cache and 1 req/s throttle. `GET /api/geocode?q=`.
2. `RoutingProvider` interface + OSRM implementation, with DB cache. Zod-validate OSRM responses. Unit test parsing with a recorded fixture.
3. `routeService.getRoutes(trip)`: builds waypoints, calls the provider, computes `viaLabel` from towns (see "Suggesting via towns" in `02-architecture.md`). `POST /api/route`.
4. `MapView` component (MapLibre) with `RouteLayer` that draws all route options, selected one thick, others thin and dashed.
5. `TripForm`: start and destination with autocomplete, "Add stop" with drag-to-reorder (`@dnd-kit/sortable`), vehicle select, corridor select. State in the URL query string so trips are shareable (`?from=...&to=...&via=...`).
6. `RouteCards`: distance, time, via label; clicking selects the route.

**Done when:** searching Bengaluru → Kalasa draws routes on the map; adding "Sakleshpur" as a stop reroutes through it.

## Phase 3 · Places along the route

0. **Places for any trip, not just the demo.** Write `scripts/import-osm.ts` (`pnpm db:import-osm -- --region=<name>`) that downloads places from OpenStreetMap through the Overpass API (`https://overpass-api.de/api/interpreter`) region by region, starting with all of Karnataka, then Kerala, Tamil Nadu, Goa and Maharashtra. Tags: `tourism=viewpoint|attraction|museum|camp_site`, `historic=fort|castle|monument|ruins|archaeological_site|memorial`, `natural=waterfall|peak|beach|cave_entrance`, `water=lake|reservoir` with a name, `amenity=place_of_worship` with a `wikidata` or `wikipedia` tag, `amenity=fuel`, and `place=town|city` into the towns table. Map each to a category, upsert on `osm_id`, store as `status='verified'` with `source='osm'` (guide fields empty, shown as "Not known yet"). Throttle to one Overpass request at a time and split large regions into tiles. Test: a trip that isn't Bengaluru → Kalasa (e.g. Bengaluru → Ooty, Mysuru → Coorg, Pune → Goa) returns a sensible place list.
1. `corridorService.placesAlong(geometry, corridorM, categories)` calling the SQL function. `POST /api/places/along`.
2. `PlaceList` + `PlaceRow`: km marker, name, category chip, rating, best-time summary, detour label. Sorted by km.
3. Category filter chips and "hide detours over N km" toggle.
4. `PlaceMarkers` on the map, coloured by category, clustered at low zoom. Hover/click syncs with the list.
5. Mobile layout: map top, list in a draggable bottom sheet (`vaul` or custom).
6. Playwright test for the Sakleshpur vs Chikkamagaluru acceptance criteria in `01-product-spec.md`.

**Done when:** acceptance criteria 1–4 in the product spec pass.

## Phase 4 · Place detail and trips

1. `GET /api/places/[slug]` returning `PlaceDetail`.
2. Place page and sheet: gallery with attribution, rating, `MonthStrip` (12 cells: best / ok / avoid), best vehicle with last-mile note, `CarryList` (current-season first), timings, fee, dress code, reviews, related videos (empty for now).
3. "Add to trip": insert the place as a via stop at the right position (by km from start) and recompute the route.
4. ~~Supabase Auth~~: dropped. The app is open, no sign-in (decided 2026-09-29).
5. Save trip, list trips, open trip, share the trip's link. Trips are open: one shared list, no owners.

**Done when:** a user can plan Bengaluru → Kalasa via Sakleshpur, add Manjarabad Fort, save and reopen the trip.

**MVP complete here.** Deploy to Vercel + Supabase.

## Growth G1 · Share, photos and ride check

From `07-growth-plan.md`: features that need no API key, cost nothing and need no product decision. One commit each.

1. **Share cards and SEO**: share images for saved trips, planner links and places (`next/og`); a Share button (phone share sheet, WhatsApp, copy link); `sitemap.xml`, `robots.txt`, canonical URLs and schema.org JSON-LD on place pages.
2. **Photos from Wikimedia Commons**: `pnpm db:import-photos` takes each place's Wikidata image (`P18`) with its author and licence from Commons, into `media` with `source = 'wikimedia'`. Throttled, identifies itself with the User-Agent, resumable.
3. **Ride check** on the selected route: the longest stretch without a fuel station against the vehicle's range, and the start time with arrival against sunset (`suncalc`).
4. **GPX export** of the route, stops and ticked places, for OsmAnd, Organic Maps and GPS units.
5. **Weather on the ride** from MET Norway (free, commercial use allowed, CC BY 4.0): rain, temperature and wind at points along the route at the time the rider reaches them.

**Done when:** a pasted trip link shows its route card in WhatsApp; Manjarabad Fort's page shows a Wikimedia photo with credit; Bengaluru → Kalasa shows the longest fuel gap, the arrival against sunset, the weather along the way, and downloads as a GPX file that opens in OsmAnd.

## Growth G1-Google · Google fills the gaps (needs Google keys)

Decided 2026-09-29: use Google Maps Platform only where our own data has a gap, within Google's free monthly usage. Rules, SKUs and budget are in "Google Maps Platform" in `02-architecture.md`. Do it after the Wikimedia photos (G1.2), so Google only fills what Commons could not. One commit per step.

Before starting (the owner does this in the Google Cloud console):
- A billing account with an Indian billing address; check that the Places and Maps prices shown are the India ones (70,000 free map loads a month). If not, lower the budget in step 2.
- Enable the Maps JavaScript API and the Places API (New). Create one key limited to those two APIs, with no application restriction (it is used in the browser and by the server), and optionally a Map ID.
- Per-day quotas: Maps JavaScript map loads 2,250; Place Details and Place Photo requests 225 each. A budget alert as well.

1. **Keys**: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (the one key, for the map and the server), `NEXT_PUBLIC_GOOGLE_MAP_ID` and an optional separate server key `GOOGLE_MAPS_API_KEY` in `src/server/env.ts` (all optional) and `.env.example`. A `googleEnabled` flag for the client: true only when the key is set.
2. **Budget**: migration adding `google_usage (day date, sku text, count int, PRIMARY KEY (day, sku))` and `place.google_place_checked_at`. `src/server/providers/google/budget.ts`: `take(sku)` increments atomically and says no once the day's limit is reached (`ids` 2,000, `details_atmosphere` 225, `photo` 225). Unit tests.
3. **Provider** `src/server/providers/google/places.ts` behind an interface, mocked in tests, responses Zod-validated, fixtures recorded once: `findPlaceId(name, [lng, lat])` (Text Search IDs only, rectangle about 600 m around the pin), `details(id, fields)`, `photoUri(name, maxWidthPx)`.
4. **Exact Google Maps links**: resolve the id the first time a place's details open (and on "Open in Google Maps"), store it in `place.google_place_id`, record `google_place_checked_at` when nothing was found so it is not retried for 30 days. The links use `query_place_id` once the id is known; with no id, or the budget used up, today's name-at-coordinates link.
5. **`GET /api/places/[slug]/google`**: works out the gaps (no verified `media` → `photos`; fewer than 3 verified reviews → `rating,userRatingCount,reviews,googleMapsUri`), makes one Place Details request with those fields, returns them with `Cache-Control: private, no-store`. Nothing is written to the DB but the id. `GET /api/google/photo?name=&w=`: checks the budget, redirects to Google's `photoUri`, no-store.
6. **Remove stored Google data**: drop `external_rating` (Google ratings may not be stored, and nothing else fills it) and its code in `placeDetailService`; `media.source` no longer takes `'google'`.
7. **Google map**: `@vis.gl/react-google-maps` and `@googlemaps/markerclusterer`. `MapView` picks the Google or MapLibre implementation from `googleEnabled`, with the same props; route lines, place dots, clusters, selection sync with the list, bottom padding following the sheet so the Google logo stays visible, one map instance per page. Check 1,000 places on a mid-range phone; if slow, use deck.gl's `GoogleMapsOverlay` for the dots.
8. **"From Google" section** in `PlaceDetailView`, loaded in the browser after the details show, only when `googleEnabled`: photos with author credit (first one now, the rest on swipe, at most 5), rating and count, up to 5 reviews with author name, photo and link, "See on Google Maps" (`googleMapsUri`). Hidden when there is no gap, no id or no budget. Our own photos and reviews always come first. On the place page (no map) the section is labelled "From Google" in text.
9. Playwright keeps running without Google keys; add a unit test that `/api/places/[slug]/google` asks only for the fields of the gaps and makes no call when the budget is used up.

**Done when:** with the keys set on a preview deploy, the planner shows a Google map with routes and clustered places; opening a place with no photos of our own shows Google photos and reviews with credit and the exact "Open in Google Maps" link; opening a place that has our photos and 3+ reviews makes no Google call (check the `google_usage` table); nothing from Google is in the DB but place ids; without the keys the app looks and works as before.

## Growth G2 · Near me

Decided 2026-09-30: well-known places around the rider, by road time. Design in "Nearby search" (`02-architecture.md`), the product in `01-product-spec.md` (features 12–15), the look in `08-design.md`. One commit per step.

1. **`places_near_point`** (migration 0012, a new function only): verified places within a radius of a point, most worthwhile first. `placesNearDb` in `nearbyService.ts`.
2. **OSRM table**: `RoutingTableProvider` (one source to at most 99 destinations), sharing the routing throttle, 6 s timeout, cached in `route_cache` under `table:v1:`.
3. **`GET /api/places/near`**: candidates by fame spread over distance, one table request, places over the time dropped; straight-line fallback; ride mode without OSRM. Position rounded to 3 decimals, `no-store`, never logged.
4. **Maps**: shared `DynamicMapView`; place pins; "you are here" dot; framing without routes; tap on the map.
5. **`/nearby`**: Use my location (on a tap only) / type a place / pick on the map; 30 min to half a day; Bike / Car; top 20 nearest first; category chips; details; link from the planner.
6. **Ride there** from a place to the planner.
7. **Use my location** in the planner's start field.
8. **In season** badge and ranking boost.
9. **Ahead of you** ride mode: heading from the device or movement, a cone ahead, wake lock.

**Done when:** at Sakleshpur, "Within 1 h by bike" lists Manjarabad Fort first (about 7 min); nothing asks for the position until a tap; the URL and requests carry 3 decimals; Ride there routes in the planner; ride mode heading north from Sakleshpur shows Belur and not Bisle; `tests/e2e/nearby.spec.ts` passes on desktop and at 375 px.

Next ideas: label "My location" by the nearest town from our own data ("Near Hassan") for shared trips (planned in G10). The last Near me list is kept on the phone for areas without signal (built: `packStore.ts`, `near-me`).

## Growth G3 · Showcase

Decided 2026-10-02: give the app an identity people can see and share ("see every hairpin, climb and stop on your road before you ride it"), and make the repo easy to run from a clone. The product is in `01-product-spec.md` (features 16–24), the design in `02-architecture.md`, the look in `08-design.md`. Steps in order, most visible first; one commit each. Migrations are additive only (the dev database is production).

1. **README, LICENSE, screenshots**: `README.md` (pitch, features, how it works, stack, data and licences), MIT `LICENSE`, `pnpm screenshots -- --base=<url>` (Playwright, phone 390×844 and desktop 1440×900, into `docs/media/`).
2. **Hairpins and twistiness** on each route card, from the route's shape (`src/lib/curvature.ts`): bend radius from each three points 25 m apart, weighted as on roadcurvature.com; a hairpin is a turn of 150° or more within 125 m that reverses the heading.
3. **Terrain tiles provider** (`src/server/providers/elevation/`): heights from AWS Terrain Tiles (Terrarium PNGs, SRTM for India, no key), decoded with `fast-png`.
4. **Elevation profile API** `POST /api/route/profile`: heights every 100 m, smoothed, ascent and descent, climbs of 200 m or more at 3% or steeper named after the nearest town, about 300 points for the chart; cached in `route_cache`.
5. **Planner header** moved out of `Planner.tsx` (no change in behaviour).
6. **Elevation profile in the planner**: an area chart under the route cards with ghats tinted, places as dots, and a scrubber that moves a marker on the map; a climb chip on each card.
7. **3D ride preview**: a full-screen MapLibre view that flies along the route over 3D terrain, slower in ghats, with a heads-up display (km, height, climb) and place cards as it passes them. Play, pause, scrub, speed. No autoplay under reduced motion.
8. **Ride story poster** `GET /og/story`: a 1080×1920 image (route shape, km, time, climb, hairpins, top stops) to share to Instagram stories or WhatsApp status from the phone's share sheet.
9. **Save the preview as a video**: the 3D preview recorded in the browser (MP4 where the browser can, WebM otherwise) with its credits drawn in.
10. **Famous rides data**: table `ride` (migration 0013), `data/rides.json` with about 20 well-known rides (100 since G7), `pnpm rides:lookup` for coordinates, `pnpm db:seed-rides` that routes each ride once, checks it passes its checkpoints, and stores the route with its profile and hairpins.
11. **Famous ride pages** `/rides` and `/rides/[slug]` (stats, profile, places, best months, Plan this ride, Preview in 3D, JSON-LD, share card, sitemap), and "Try a famous ride" on the empty planner.
12. **Site navigation, About, 404 and error pages**: About tells the story, how it works, the stack, and every data source with its licence.
13. **Usage numbers**: table `usage_daily` (migration 0014) counting routes planned per day; Vercel Web Analytics; "N rides planned · M places · K trips saved" on About.
14. **AI trip provider** (`src/server/providers/llm/`): Claude (`ANTHROPIC_TRIP_MODEL`, default `claude-haiku-4-5`) turns a sentence into a trip intent through structured outputs.
15. **Plan in plain words**: `POST /api/trip-from-words` (6 per visitor per hour, 200 per day) resolves the intent's places through our place search and opens the planner. Hidden without `ANTHROPIC_API_KEY`; the text is never stored or logged.
16. **OSM tile loop** moved out of the place import so a second import can share it (no change in behaviour).
17. **Service points**: table `service_point` (migration 0015) for hospitals, police, ATMs, tyre and repair shops and stays, kept apart from places (no pages); `pnpm db:import-services -- --region=<name>`; SQL function `services_along_route`.
18. **Safety stops** on the route: chips with counts per 50 km, pins on the map, tap to call, and the longest stretch without a hospital in the ride check.
19. **Multi-day split**: riding hours per day (6 by bike, 8 by car), overnight towns near each split with stays nearby, day sections in the list and on the road strip, one GPX track per day.
20. **One-command data setup**: `pnpm db:export-snapshot` writes our public tables to gzipped CSV with a manifest (licence ODbL, OpenStreetMap-derived), uploaded to a GitHub Release; `pnpm db:setup` runs the migrations and loads the latest snapshot into an empty database; `--from-sources` rebuilds from OpenStreetMap instead.
21. **README from clone to deployment, docs refresh**: every step and setting from `git clone` to a Vercel deploy; docs 02, 03, 08, CLAUDE.md and `.env.example` brought up to date; fresh screenshots.

**Done when:** Bengaluru → Kalasa via Sakleshpur shows about 20 hairpins on the way to Kalasa and the descents into Kalasa on the profile; Pollachi → Valparai shows its 40 hairpins and the climb above Aliyar; a 3D preview that flies the route and saves as a video; its story poster shares to WhatsApp; `/rides` lists the famous rides and each opens in the planner; "2-day monsoon ride from Pune with waterfalls" fills the planner (with a key); safety chips count hospitals along the road; a 2-day split names an overnight town; on an empty Supabase project, the README alone gets from `git clone` through `pnpm db:setup` to a Vercel deploy.

**Built 2026-10-05.** Changes from the steps above:

- The video (step 9) is encoded frame by frame with Mediabunny through WebCodecs (H.264 MP4, else VP9 WebM). MediaRecorder kept wall-clock time across pauses and made a 30 s flyover 2 minutes long.
- Famous rides (step 10) check their checkpoints within 3 km. Kalhatti was dropped, because the public OSRM server will not route it.
- The data snapshot (step 20) is committed in `data/snapshot` as gzipped JSON lines (about 10 MB), not CSV on a GitHub Release, so `git clone` alone has the data. COPY streams hung now and then through the pooler; batched `json_populate_recordset` inserts load it in about 20 seconds.
- Service points cover all 35 states and union territories (110,000+ rows).

## Growth G4 · Fix and fill

Decided 2026-10-09 after an audit of features, data and code. Features are ahead of the data. Of 17,000 listable places, none has a description, 13 have best months, vehicle and items to carry, and about 10% have a photo. The audit also found risks to fix first: Google content cached by the service worker, an import that can close live places, open endpoints with no per-visitor limits, and saved trips anyone can overwrite. One commit per step. Migrations are additive only (the dev database is production). Reviews and YouTube (phases 5–6) wait for a later round.

**A · Risks**

1. The service worker never stores `/api/` answers or Google photos.
2. The OSM import treats an empty answer as a busy server when no other server can confirm it. Before closing a place it confirms with the OSM API that the place is gone, and it refuses to close more than 3% of a state without `--force`.
3. Per-visitor limits on `/api/route`, `/api/geocode?source=osm`, `/api/places/[slug]/google` and `/api/google/photo`. These fail open when the database is down. The request throttle has a bounded queue.
4. `/api/health` cleans up only for `CRON_SECRET`. The daily run also prunes old route and geocode cache rows. Without `WRITE_LIMIT_SALT`, the salt comes from `DATABASE_URL`, not a fixed string. (Server modules were already kept out of the client by an ESLint rule. A separate server Google key stays optional, as decided in G1-Google.)
5. Routing and suggestions keep working when the database is down. The database client has connect and statement timeouts.
6. Security headers.
7. **Saved trips get an edit token.** Saving returns a token. Only the saving device can change the trip; others can "Save a copy". `/trips` shows the trips saved on this device.
8. CI runs lint, typecheck, tests and build.

**B · Clean data at the source** (classifier rules, then a re-import)

1. One place per name across categories, keeping the most specific category (fort over heritage over attraction).
2. Generic names are dropped ("Viewpoint", "Shepherd camp", "Cave 3"). `name:en` is used when the name has no Latin letters.
3. Places are re-categorised by name words (an attraction named "… Temple" becomes a temple; tanks and ponds rank below lakes).
4. Wikidata links to people, far-away items or items shared by many places are not used for photos. `--recheck` removes the photos already taken from them.
5. Curated places take the Wikidata id of the OSM place they are linked to.
6. Category weights in the database follow `src/lib/categories.ts`.
7. Mountain passes, hot springs, glaciers, named treks, and highway food stops.
8. After the all-India import: a fresh snapshot.

**C · Fill the place pages**

1. **Estimated guidance.** Best months, best vehicle and items to carry are worked out from the category, the climate zone (from coordinates) and the height. They are shown as "Typical for … here", and curated data always wins.
2. **Descriptions** from Wikidata (CC0) and Wikipedia (CC BY-SA, credited): `pnpm db:import-descriptions`.
3. More Wikidata links by name and distance (Wikidata Query Service).
4. Up to 3 photos per place: OSM `wikimedia_commons` and `image` tags, plus Commons files near the place. Scaled thumbnails only, and tidy credits.
5. More famous rides outside the south.

**D · Phone UX.** The site menu is reachable after a trip loads. Retry on errors. 44 px targets everywhere. Tap a town on a route card to ride through it. In season badge in the planner list. Plain words keeps its number of days. A night town can become a via stop. Share and "Suggest an edit" on place pages. No empty Videos section. Map moves respect reduced motion. Filters on `/rides`.

**E · Speed.** Measure the corridor search on a 1,500 km route and split the line if it is slow. Simplified route lines to the browser. Towns along a route looked up once. Sitemaps past 45,000 places. Planner panels loaded when needed.

**F · Measure and grow.** Analytics events (save, share, GPX, preview, Ride there, plain words, Near me). An offline page, and the last trip and Near me list kept on the phone. Popular route pages `/routes/[a]-to-[b]`.

**Done when:** a place with only OpenStreetMap data shows typical months, vehicle and items to carry instead of "Not known yet". The planner list shows In season badges on most routes. Google answers never appear in Cache Storage. A trip saved on one device cannot be changed from another. Barabati Fort appears once. Bengaluru → Kalasa and Pune → Goa pass at 375 px.

**Built 2026-10-10.** Changes from the steps above:

- A4: no `server-only` imports. They throw in the import scripts and tests, and an ESLint rule already keeps `src/server` out of components and `src/lib`. The server's own Google key stays optional, as decided in G1-Google. Without `WRITE_LIMIT_SALT`, the salt is derived from `DATABASE_URL`.
- B: the dry run on Goa found 11 coffee stops, 9 food stops and 1 trek with the new filters. The new rules reach the database with the next `pnpm db:import-osm -- --region=all --resume`. Closing more than 3% of a state needs `--force` after reading `close-<region>.json`.
- C1: the climate zones were calibrated on the curated Karnataka places (waterfalls best Aug–Nov, temples Oct–Feb, treks avoid Jun–Sep).
- C2–C4: `pnpm db:link-wikidata`, then `pnpm db:import-photos` and `pnpm db:import-descriptions`. Linking is deliberately strict: a dry run on three Kerala tiles linked about 100 of 3,600 places, all by an exact or near-exact name.
- C5: six rides were added (Leh–Nubra over Khardung La, Leh–Pangong over Chang La, Srinagar–Leh over Zoji La, the Thamarassery Ghat, Shillong–Sohra, Gangtok–Tsomgo). A dry run of `pnpm db:seed-rides` routed all six within their expected distances.
- E1: no SQL change. The corridor search took about 0.5 s for 340 km and about 1 s for 1,700 km (Chennai to Kolkata, 17,650 points), within the 2 s the spec asks.
- E3, E6 and F3 were not built. The towns along a route are looked up two or three times across separate, cached requests. The "route id or geometry" code is one line in each route. Too few trips have been saved for popular route pages, and the famous rides cover them for now.
- F2: the offline page, and since G5 the last trip and the last Near me list kept on the phone (IndexedDB, `src/components/offline/packStore.ts`), shown on `/~offline`.
- Migrations 0017 (trip edit token) and 0018 (description credit) are on the live database.

## Growth G5 · Ride day, smart picks, ride together, riders' content

Decided 2026-10-14 after web research (`07-growth-plan.md`, "G5" and "Research behind G5"). The product is in `01-product-spec.md` (features 25–38) and the design in `02-architecture.md`. Four groups, in order: after each group, stop for the owner to check it on a preview deploy. One commit per step. Migrations are additive only and start at 0019 (the dev database is production). Pure logic goes in `src/lib/` with unit tests, providers are mocked with recorded fixtures, and what shows on screen gets a Playwright check at 375 px.

**A · Ride day**

1. **Alerts on the route.** `src/server/providers/alerts/` (`AlertsProvider`, `sachet.ts`, Zod, `fast-xml-parser`) reads SACHET's per-state RSS feeds (`rss_karnataka.xml`, `rss_tamil.xml`, `rss_andhra.xml`, … and `rss_india.xml`; public domain) and each item's CAP 1.2 message (`FetchXMLFile?identifier=`): event, severity, urgency, certainty, onset, expiry, headline, issuer, area, and the districts as LGD codes. Districts come from our own table: migration 0019 adds `district` (OSM admin_level 5 with `ref:LGD:district`, names, outlines simplified to about 200 m) and `districts_along_route`; `pnpm db:import-districts` fills it (Overpass for each state's boundaries, Nominatim's lookup for the outlines). An alert is on the route when one of its districts is; a river flood alert's district is read from its area name; only alerts with neither need SACHET's outline file (`FetchPolygonXMLFile`), at most 3 a request, 2 s apart, none for 6 hours after a 403. Cached in `geocode_cache`: a feed for 10 minutes, a message and a file for 7 days. `POST /api/route/alerts { routeId | geometry }` → `{ alerts, partial }`. The planner keeps the alerts in force while the rider is on the road (`alertsForRide`) and shows them as a banner under the route cards ("Moderate alert · Thunderstorm with Lightning · from km 254 · until Thu 7:35 pm · IMD Bengaluru") and as a line in the ride check, credited "NDMA's SACHET". No cron.
2. **Road rules and permits.** `data/road-rules.json`: slug, kind (`night_ban | permit | epass | fee`), title, a line along the road or an area, the hours closed (local time, may cross midnight), the vehicles it applies to, the months, the official link, `checked_on`, and a note. Coordinates come from `pnpm rides:lookup`. Migration 0020: table `road_rule`, and `rules_along_route(geojson, corridor_m)` with the km where the route meets each rule. `pnpm db:seed-road-rules` (upsert on slug, like `seed-rides`). `src/lib/roadRules.ts` (pure): `checkRules(rules, timeline, departure, vehicle)` with `routeTimeline` / `minAtKm` gives each rule a verdict. A night ban is "closed when you get there" (with the latest start that clears it) or "open". The other kinds are "permit needed", "e-pass needed" or "fee". Shown in the ride check and as a chip on the route card. Each rule shows its official link and "checked" date. First rules, each checked at its official source before it goes in: the Bandipur roads (NH766 to Sulthan Bathery, NH67 to Mudumalai), Mudumalai's own hours, the Nilgiris and Kodaikanal e-pass, Ladakh's fee and protected areas, Arunachal's ILP, Sikkim's permits, and Rohtang.
3. **Break planner.** `src/lib/breaks.ts` (pure): a stop near every 2 hours of riding (`routeTimeline`). It picks food and coffee places and fuel stations within 1 km of the road, the nearest to the mark within 20 minutes either side, and moves off 2–4 pm when there is a choice. Shown as cups on the road strip and a "Breaks" line in the ride check. A tap ticks the stop.
4. **Tolls and trip cost.** Service kind `toll` from `barrier=toll_booth` (`classifyService`). Migration 0021 widens the `service_point.kind` check. Then `pnpm db:import-services -- --region=all --kinds=toll` and a fresh snapshot. By bike: "No tolls: two-wheelers ride national highways free". By car: the toll plazas on the route, and the FASTag annual pass (₹3,000 for 200 NH and NE crossings). Cost: km ÷ mileage × fuel price. The rider types both and they are remembered per vehicle in `localStorage`; we publish no prices.
5. **Helplines.** 1033 (NHAI) when the route has national-highway km, and 112 always, at the top of "Safety on the way".

**Done when:** a recorded SACHET answer with a Chikkamagaluru outline shows its alert on Bengaluru → Kalasa and not on Pune → Goa; Bengaluru → Ooty through Gundlupet, leaving at 6 pm, says the Bandipur road is closed when the rider gets there and gives the latest start that clears it (leaving at 5 pm gets through with minutes to spare, which is a warning); Bengaluru → Kalasa suggests a break near each 2 hours; the trip shows "No tolls" by bike and the NH75 plazas by car; 1033 is listed. Then stop for the owner's check.

**B · Smart picks and routes**

6. **Best stops for my time.** `src/lib/pickStops.ts` (pure). Choices: 30 min, 1 h, 2 h, half a day. Each sight costs its detour there and back at 40 km/h plus a time per category (`visitMin` in `categories.ts`: viewpoint 15, waterfall 45, fort 60, temple 30 …). It is worth `placeRank` × 1.3 when in season. An exact knapsack pick, at most one stop per hour, skipping the start of the route and places more than 5 km off the road (see `02`). The picked places are ticked, so the GPX and Google Maps use them. Counted as `stops_picked`.
7. **Popular ↔ Offbeat.** A three-way control (Popular, Mixed, Offbeat) on the default list. Popularity comes from `notable`, the review count, a photo and trending. Popular keeps only the well known and Offbeat only the lesser known, 5 per 10 km stretch of `bestAlongRoute` as before. Mixed is today's list.
8. **Sunset stop.** For each day (or the whole ride), the best viewpoint, peak, beach or lake in its last quarter, with "leave by" to get there 30 minutes before sunset (`suncalc`, `routeTimeline`). One line in the ride check; a tap ticks it.
9. **Scenic score and the Scenic label.** `src/lib/scenic.ts` (pure): scenic places (viewpoint, waterfall, peak, lake, fort, beach, pass) within 2 km of the road per 10 km, plus the ghat share of the road mix, as 0–10, shown as a chip on every route card. Among the routes we already find (OSRM and `altRoutes`), the one with the highest score is labelled "Scenic" when it is not the fastest and scores at least 1 point more. No new service. (Changed 2026-10-15 under "Choosing new features" in `CLAUDE.md`: the off-highway route from Valhalla's public FOSSGIS server is dropped; it comes back only if we run Valhalla on our own server, see "Later" in `07`.)

**Done when:** "2 h for stops" on Bengaluru → Kalasa via Sakleshpur ticks Manjarabad Fort, and the picked detours and visits add up to 2 hours or less; Offbeat and Popular show different places (Popular only well-known ones); a sunset stop near the end of Bengaluru → Kalasa has a leave-by time; every card shows a scenic score, and a slower option that scores at least 1 point more than the fastest is labelled "Scenic". Then stop for the owner's check.

**C · Share and ride together**

10. **Ride your GPX.** "Open a GPX" in the planner and on `/rides`. A GPX, KML or TCX file is read in the browser (`@tmcw/togeojson`, BSD-2) and its longest track taken. 500 m is cut from each end and the line is simplified to 10 m. `POST /api/route/upload { geometry, name? }` (limited per visitor) stores it in `route_cache` under its content hash as a `RouteResult` (no road refs; ghats come from the shape). Places along, the profile, hairpins, the 3D replay and video, and `/og/story?route=` then work as for a planned route. Nothing else is kept. Counted as `gpx_opened`.
11. **Offline trip pack.** The tiles come from our own PMTiles file of India, never from OpenFreeMap or another public tile server (changed 2026-10-15 under "Choosing new features"; nobody needs to be asked). `pnpm tiles:extract` cuts India at zoom 0–13 out of a Protomaps daily build (OpenStreetMap data, ODbL) with the `pmtiles` CLI (BSD-3); if those builds ever stop, Planetiler (Apache-2.0) builds the same file from OpenStreetMap. It is refreshed a few times a year. The owner uploads it to storage that serves HTTP range requests (Cloudflare R2 or Supabase Storage) and sets `NEXT_PUBLIC_OFFLINE_TILES_URL`; empty hides "Save for offline". The style is Protomaps' basemap style (`@protomaps/basemaps`, BSD-3) with its fonts next to the file and no sprite, so the offline map looks a little different from the online one. "Save for offline" reads the corridor's tiles at zoom 6–13 from the file (`pmtiles` in the browser, BSD-3; at most 3,000 tiles or 50 MB, 4 at a time, with a lower top zoom for long routes) plus the glyphs. They go into a `pack-<route id>` cache that the offline map reads through MapLibre protocols. The route, places, services and stops go into IndexedDB as JSON, written by the page. The planner opens a saved pack with no signal. The last trip and the last Near me list are kept the same way (G4 F2). Packs are listed and deleted on `/trips`. Offline uses the MapLibre map, so there is no Google content, and `/api/` stays network only. Counted as `pack_saved`.
12. **Ride together.** `/ride/[room]` (a random 128-bit id) opens from the planner's "Ride together" and is shared to WhatsApp. Each rider picks a nickname. Supabase Realtime Presence lists who is in, and Broadcast sends each rider's position every 10 s while the screen is on (Wake Lock, as in ride mode), rounded to 5 decimals. Anyone can drop a regroup pin, and a read-only "Follow" link is for family. Nothing is stored or logged. A rider stops sharing with one tap, and the page stops after 12 hours. Counted as `room_opened`.

**Done when:** a ghat GPX (a recorded fixture) opens with hairpins, a profile, the places passed and a story poster, and the request carries no point within 500 m of either end; Bengaluru → Kalasa's pack stays within 3,000 tiles and 50 MB, every tile comes from our own file, and its map and list open in airplane mode; two browsers in one room see each other move, and no position is in the database. Then stop for the owner's check.

**D · Riders' content and more data**

13. **Open places from Overture.** `pnpm spike:open-places` (DuckDB `@duckdb/node-api`, dev only) reads Overture's places GeoParquet by bounding box. It compares fuel, food, coffee and stays with ours along Bengaluru → Kalasa and Pune → Goa: how many are new, how many we already have, and 50 on the open road checked by hand. Result (release 2026-10-21.0): food is the gap. Along Bengaluru → Kalasa we had 21 food places within 5 km and Overture adds 1,702; Pune → Goa 9 and 2,092. Fuel adds 96 and 153 pumps, coffee 368 and 428. Of the 50 checked, about 45 were real and rightly placed; the rest were stays: eateries filed as hotels, booking-site listings, homestays not found anywhere. So stays are left out, and `pnpm db:import-open-places -- --region=<key|all>` writes fuel, food and coffee to their own table `open_place` (migration 0022), used only by the break planner and the fuel gap (docs/02, "Open places from Overture"). The About page, the ride check and the snapshot's licence files credit Overture.
14. **Reviews, photos and road reports without sign-in.** Migration 0023: `review.user_id` becomes nullable; `review.device_hash` (one review per place per device), `review.nickname` and `review.moderation` (jsonb); `media.device_hash`; tables `road_report` (kind `closed | landslide | flooded | potholes | diversion`, a point, a note, `expires_at` 24–72 hours by kind) and `pow_spent`. Every post needs a proof of work (`altcha-lib`, MIT, solved in the browser without ALTCHA's widget; `ALTCHA_HMAC_KEY`) and passes `allowWrite`. The device's key edits or deletes its own review. A Claude Haiku pre-screen (spam, abuse, personal data, off-topic) stores its verdict with the post; every post waits in `/admin` for approval. Photos go to Supabase Storage at 1600 px and 400 px with their metadata removed (`sharp`, now a dependency), licence `user-granted`. Road reports show in the ride check until they expire. Ranking uses a Bayesian rating (prior 3.5, weight 5). Only admins sign in: Supabase Auth email link for addresses in `ADMIN_EMAILS`.

**Done when:** the spike's numbers are in its commit message; a review without sign-in needs the proof of work, is pre-screened and shows only after approval; a road report disappears when it expires; the snapshot's place count matches its manifest.

## Growth G6 · Clubs, group rides and roles

Decided 2026-11-05 (`07`, "G6"): riders host rides and run clubs themselves, with device accounts and no approval step. Rules in `02`, "Community (G6)".

1. **Device accounts.** `src/server/auth/session.ts` (`supabaseForRequest` moved here; `currentAccount`, `accountForNewRider`, test accounts with `NEXT_PUBLIC_COMMUNITY_AUTH=local`), table `rider` (migration 0024), `GET/POST/DELETE /api/me`, the nickname prompt, `/me` with Keep my account (`/auth/rider`) and Delete my account. Supabase: Anonymous sign-ins on.
2. **Rules.** `src/lib/community/roles.ts`, `seats.ts`, `schemas.ts`, `shareText.ts`, with unit tests for every role and action.
3. **Clubs.** Tables `club`, `club_member`; `clubService.ts`; the club API; `/clubs`, `/clubs/new`, `/clubs/[slug]`.
4. **Running a club.** Requests, admins, owner hand-over, block, invite link, edit, delete.
5. **Group rides.** Tables `group_ride`, `group_ride_member`; `groupRideService.ts`; "Host a group ride" on the save bar; `/group-rides/new`, `/group-rides/[id]`.
6. **Joining.** Ask to join, the host's panel (let in, waitlist, decline, remove, co-hosts), seats with a row lock, the waitlist moving up, call off.
7. **Ride day.** A room id per ride, Ride together for riders who are in, WhatsApp texts.
8. **Finding.** `/group-rides` with its filters, club rides on club pages, the badge on Me (`/api/me/updates`), Group rides, Clubs and Me in the site menu.
9. **Clean-up.** Join notes and idle device accounts in the daily clean-up, the admin's takedown by link, the community tables out of the snapshot, docs.

**Done when:** a host puts up a one-seat ride and lets a rider in, who then sees the meeting point and Ride together; the next rider waitlists and moves up when the first leaves an open ride; a club approves a request and the member sees its WhatsApp link (`tests/e2e/community.spec.ts`, desktop and 375 px).

## Growth G7 · Ride bucket list and 100 rides

Decided 2026-11-19: cover as many of India's famous rides as we can, let riders mark each one done or wanted, and encourage riding each once. Rules in `02`, "Famous rides", "Ride photos" and "Ride bucket list".

1. **Catalogue.** `data/rides.json` grows from 27 to 100 rides, region by region (Himalaya, South, West, East and North-east, Central), each routed by `pnpm db:seed-rides` after a dry run and checked against its checkpoints; coordinates from `pnpm rides:lookup`.
2. **Marks.** `ride_mark` (migration 0026), `/api/me/rides`, `MarkRide` on ride pages, `/bucket-list`, the Me card.
3. **Legend tier and lists.** `ride.tier` (0027), `--tiers-only`, curated list chips from `src/lib/rideLists.ts`.
4. **Badges and share card.** `src/lib/badges.ts`; `/og/done`.
5. **Map.** A map of India on the bucket list with the rides coloured by mark.
6. **Photos.** `ride_photo` (0028), `pnpm db:import-ride-photos`, `RideCarousel` on every ride card and page, the table in the snapshot.
7. **Light and dark.** The toggle, `data-theme`, both maps following it (the Google scheme and OpenFreeMap's dark style), a nav that moves links into the Menu where the bar is narrow (container query), and a contrast and phone-width audit of every page (`08`).

**Done when:** a rider with a nickname marks a ride done on its page and sees it counted on `/bucket-list` and `/me`, lit on the map and in a badge; every ride card scrolls through up to eight credited photos with the route over the corner; the whole site reads in both light and dark; `NEXT_DIST_DIR=.next-build pnpm build` passes.

**Passes the new-features check** (`CLAUDE.md`, "Choosing new features"): rides, marks, badges and lists are our own data; photos are Commons files under CC BY, CC BY-SA, CC0 or public domain, found once by an import we run (the Commons API is used only then, never by a page), shown with credit from Commons servers that any reader may use; no app review or approval is needed; the toggle is browser-only.

**Not built / left open:** rides in Bihar and the Andaman and Nicobar Islands (no stop coordinates found); a "Central" filter (Madhya Pradesh and Chhattisgarh rides sit under West and East and North-east); the 3D ride preview keeps its light map in dark mode; ride photos are picked by title words, so a few will not match their road.

## Growth G8 · Layout audit, ride-day polish and My bike

Decided 2026-11-19 to 2026-11-23, after an audit of every screen at phone and laptop width (`08`, "Layers and panels"). Rules in `02`, "My bike", "Community (G6)" and "Ride your GPX".

1. **Layers.** The Menu is a native popover (`SiteMenu`) and dialogs use `Modal` (`<dialog>` with `showModal()`), so neither sits under the phone sheet or inside a box that clips it; the ride story, 3D preview and riding mode moved onto it. Bars that reach a panel's edges use `panel-bleed` and `panel-foot` from the panel's `--panel-px` and `--panel-pb`. Thin scroll bars with a mouse; side panels keep a stable gutter. Photo strips line up with the text; route names stay whole; chip colours live once in `src/components/ui/chips.ts`.
2. **Updates on phones.** The count on "Me" also shows on the Menu button and its "Me" entry, where phones keep "Me"; asked only when the browser holds a rider session (`mayHaveRider`).
3. **Layout guard.** `tests/e2e/layout.spec.ts` checks every key screen at 375 and 1280 px, with the Menu open, for sideways scroll, controls under another layer or cut off, and small targets (`tests/helpers/layoutAudit.ts`). An e2e global setup compiles every route before the tests.
4. **First paint in the right layout.** The planner and Near me get the server's guess at the screen (`vp` cookie, else the device type), so laptops no longer start in the phone layout and jump (`08`, "Layout").
5. **Ride check on a group ride.** A ride still to come shows the ride check at its own start time (`GroupRideCheck`).
6. **GPX to bucket list.** An opened GPX that follows a famous ride offers "I've ridden it" (`src/lib/rideMatch.ts`, matched in the browser).
7. **My bike.** Range, mileage and fuel price kept with the rider's account (`rider_vehicle`, migration 0029, `/api/me/vehicle`) and in the trip's link and saved trip (`rng`, `kpl`, `fp`), never in browser storage (`useMyBike`).

**Done when:** `layout.spec.ts` passes at both widths; the Menu and every dialog open over the phone sheet; a laptop's first paint of the planner is its laptop layout with scripts off; a hosted ride's page shows its night bans, alerts and sunset for its own day; a rider who opens a GPX of a famous ride can tick it off; a rider's range set on one trip comes back on a new trip and another device; `NEXT_DIST_DIR=.next-build pnpm build` passes.

**Passes the new-features check** (`CLAUDE.md`, "Choosing new features"): all our own code and data; the Popover API, `<dialog>`, cookies and the user-agent parser are web standards and Next.js built-ins; My bike and the bucket list use Supabase Postgres, a service we already use and could swap; nothing needs anyone's approval or a public server.

**Not built / next:** "Share to Triplan" (G12) and a return trip or loop in one tap (G10). "Something's wrong here" was finished in G9.

## Growth G9 · Launch basics

Decided 2026-11-28, after an audit of gaps in the built features (A), quality and launch readiness (B) and new features (C). The owner chose all of them, in four phases (G9 to G12), each checked before the next. Left out: GlitchTip, self-hosted OSRM, Nominatim, Photon and tiles, and Valhalla (each needs a server that costs money), and YouTube (postponed); see `07`, "Checked and left out".

1. **"Something's wrong here"** (A1): `place_flag` (migration 0030), `POST /api/places/[slug]/flags`, `PlaceFlagForm`, the admin's "Places riders flagged" (Hide the place, Fixed, Dismiss); settled flags go after 90 days. Unit and e2e tests.
2. **CI that builds** (B4): a `build` job with Supabase's Postgres image (`supabase db start`), `pnpm db:setup` from `data/snapshot`, `next build`.
3. **Lighthouse** (B3): `lighthouserc.json` on the planner, a place, `/rides` and a ride, at 0.9 for each category, as warnings until the pages pass; then blocking.
4. **Accessibility** (B5): axe-core in `layout.spec.ts` on every key screen at both widths. Fixed: photo strips take keyboard focus and turn with the arrow keys; the planner's steps take their spoken name from their text.
5. **Terms and takedowns** (B1): `/terms` (plain-words rules, data licences, no warranty for routes, rules and alerts) and its takedown form (`content_report`, migration 0031, `POST /api/takedown`); "Takedown requests" in `/admin`; links in the footer.
6. **Towns once per route** (B7): `routeTowns.ts` (see `02`, "Towns along a route").
7. **Avoid-month warning** (A11): `AvoidNowNotice` near the top of the place page in an avoid month, with the monsoon or heat and the month it is good again. A matching chip in the planner's list was left out: it needs the avoid months in `places_along_route`, a change to the corridor function on the live database.

**Done when:** a place can be flagged and hidden from `/admin`; CI builds against the snapshot and Lighthouse runs on the four pages; axe finds nothing serious on any key screen; `/terms` exists and a takedown request reaches `/admin`; one route queries its towns once.

**Passes the new-features check** (`CLAUDE.md`, "Choosing new features"): all our own code and data; axe-core (MPL-2.0), Lighthouse CI (Apache-2.0) and the Supabase CLI (MIT) are open source and run in GitHub Actions; nothing needs anyone's approval or a public server.

## Growth G10 · Ride-day tools

Built 2026-11-28; how each works is in `02`, "Ride check and GPX" and "My bike".

1. **Return trip and loop** (A3): "Ride back" reverses the stops; "Make it a loop" ends where it started, within `MAX_VIA_STOPS`.
2. **"Near Hassan"** (A5): `nearestTown` from our own towns; a shared or saved trip's "My location" becomes "Near <town>" (the coordinates stay).
3. **Electric bikes and cars** (B9): a fuel type on My bike (`rider_vehicle`, `ft` in the link); OSM `amenity=charging_station` as a service kind; the ride check counts charging gaps.
4. **Fuel-stop picks** (C2): `pickFuelStops` names where to fill for the range, with a reserve; in the ride check and as GPX waypoints.
5. **Packing list** (C3): from the ticked places' carry items and the season; ticks kept with a saved trip (`trip.packing`, edit token).
6. **Road book** (C4): `/book`, a printable A4 trip from the trip link: route sketch, stops, fuel, breaks, rules with their links, helplines, sunset, packing list and a QR code. No map tiles, no Google content.
7. **Send my position** (C5): one tap in Ride mode and Safety stops opens WhatsApp or SMS with an OpenStreetMap link, the nearest town and the km; nothing goes to our server.
8. **Add to calendar** (C1): an `.ics` built in the browser for a trip or a group ride; the exact meeting point only for riders let in.

**Done when:** Bengaluru → Kalasa gets a return trip and a loop in one tap; a trip started from "Use my location" near Hassan reads "Near Hassan"; an electric bike counts charging points; the ride check says where to fill up; a saved trip keeps its packing ticks; `/book` prints the trip; "Send my position" gets WhatsApp and SMS ready and sends nothing to our server; a trip and a group ride download an `.ics`.

**As built:** the fuel picks are in the ride check and the road book; they are not GPX waypoints (the GPX keeps the stops and ticked places). Charging points are imported region by region, so a region not yet run has none, and the ride check then says it knows no charger on the way.

**Passes the new-features check:** our own data and code, OpenStreetMap (ODbL) through the existing import, web standards (`wa.me`, `sms:`, iCalendar), `qrcode` (MIT).

## Growth G11 · Community and content

Built 2026-11-28; how each works is in `02`, "Reviews, photos and road reports", "Community (G6)" and "Famous rides".

1. **Add a place** (A9, Phase 5 steps 3–4): `/contribute` with a pin, name, category, optional guide fields, photos and a plain link; proof of work, pre-screen, a duplicate check (`pg_trgm` > 0.4 within 1 km) and the admin's "New places".
2. **Review after the ride** (C6): a past trip or group ride asks for reviews of its stops.
3. **Ride log and year in rides** (C7): `ride_log` (numbers only, rider only), "My rides" on `/me`, an `/og/year` card with no nickname.
4. **Push notices** (C9): Web Push with our own VAPID keys (`web-push`, MPL-2.0) for join requests, decisions and changed or cancelled rides; never a meeting point in the text; off without keys.
5. **Ride photos** (A8): a tighter distance from the road, and `ride_photo_block` so a photo an admin hides stays hidden after a re-import.
6. **Famous rides** (A6): a "Central" area; Bihar and Andaman rides only if every stop resolves.
7. **3D preview in dark mode** (A7).

**As built:**
- Add a place takes no photos at first: riders add them on the place's page once it is approved. No AI pre-screen either: an admin reads every new place.
- "Review after the ride" shows on a saved trip left unchanged for 12 hours (trips keep no ride date) and on a past group ride, which links to its trip.
- The ride log is filled from "I rode this today" on a saved trip, by hand on Me, and from famous rides marked ridden; not from an opened GPX.
- Push notices are off until `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are set on Vercel (`npx web-push generate-vapid-keys`).
- Two rides were added (Port Blair to Chidiya Tapu, Rajgir to Bodh Gaya), so Bihar and the Andaman and Nicobar Islands now have one each.

**Passes the new-features check:** our own data; Supabase (a service we use and could swap); Web Push is a web standard with keys we hold; Commons as already used.

## Growth G12 · Reach and data

Built 2026-11-28 except where "As built" says; how each works is in `02`, "Embeds", "Share to Triplan", "Ask this route", "Seen in films" and "Languages".

1. **Embeds** (C8): `/embed/route` and `/embed/ride/[slug]`, MapLibre only, framable anywhere, `noindex`.
2. **Share to Triplan** (A2): a `share_target` for GPX files and Google Maps links (Android); files read in the browser, full links parsed, short links searched by the place name in the shared text and never fetched.
3. **Ask this route** (C10): answers only from the route's own places, rules and services, ids checked; never stored; off without `ANTHROPIC_API_KEY`.
4. **Seen in films** (C11): Wikidata `P915` (CC0) into `place_film`.
5. **No-signal stretches** (C12): OpenCelliD (CC BY-SA 4.0), only if its download needs no card or approval.
6. **Landslide risk** (C13): NASA LHASA, only if it downloads without a login; a daily GitHub Actions job.
7. **Languages** (B6): `next-intl` (MIT) with a `lang` cookie; Kannada, Hindi, Tamil, Malayalam and Marathi as drafts marked unreviewed.

**As built:**
- Embeds draw a sketch of the road (our own SVG), not a MapLibre map: lighter in a stranger's page and the same look as the road book.
- Share to Triplan: full Google Maps links are read; short links are never followed, so the place name in the shared text is searched instead.
- Ask this route is off in production until `ANTHROPIC_API_KEY` is set on Vercel.
- Seen in films: 133 films at 54 places (only places linked to Wikidata). No planner chip yet.
- **No-signal stretches (C12) and landslide risk (C13) stopped at step 0:** OpenCelliD's country files need an API token from a registered account, and NASA's LHASA archive sits in a controlled S3 bucket that needs a NASA Earthdata login (and is a retrospective daily record, not clearly a live nowcast). Both accounts are free; they wait for the owner to decide whether to make them.
- Languages: our own small `useT()` context instead of `next-intl`. Reading a cookie in the root layout (what `next-intl` does without `/hi/` addresses) would make every page render per request. Pages that already render per request read the `lang` cookie on the server; static pages (About, Terms, Famous rides, the bucket list, Add a place, Trips, New club) have a cached copy per language that a small middleware serves at the page's own address (2026-12-16). Translated, in five AI drafts marked unchecked: the planner, Near me with ride mode, Me, and the content pages (place, ride, club and group ride pages, the ride room, About, Terms, Add a place, trips, the road book, 404 and offline). Embeds, the admin area, WhatsApp/SMS texts and push notices stay in English; any key missing from a language falls back to English.

**Passes the new-features check:** open data under commercial-use licences, stored by us (CC0, CC BY-SA, public domain), open-source libraries, and Anthropic behind its switch; each data source gets a step-0 check before it is built.

## Phase 5 · Community content

Steps 1, 2 and 5 are planned in Growth G5 D (step 14), without sign-in for riders. Steps 3 and 4 ("Add a place") stay here.

1. Reviews: form (rating, month visited, vehicle, text, photos), one per user per place, rating trigger.
2. Photo uploads to Supabase Storage with resize, EXIF strip, license = `user-granted`.
3. "Add a place" (`/contribute`): pin on map, name, category, guide fields (optional), photos, optional link to a YouTube video or an Instagram post (kept as a plain link, no Meta API). Creates `place` with `status = 'unverified'` and, if a link is given, a `social_post` with `source = 'user_link'`.
4. Duplicate check on submit: warn if a place with a similar name (`pg_trgm` similarity > 0.4) exists within 1 km.
5. Admin area (`/admin`), gated by `profile.role`: queues for places, reviews, photos. Approve / edit / reject.

**Done when:** a user submission appears on the map only after admin approval.

## Phase 6 · Hidden places from YouTube

Follow `05-hidden-places.md`. YouTube's developer policies require API data to be refreshed or deleted within 30 days: the nightly job refreshes or clears the titles, captions and counts of posts older than that (see "Rules" in `05`).

1. `discovery_region` admin CRUD, seeded with regions along the demo routes.
2. YouTube provider: `search.list` (keyword + location/radius), `videos.list` for stats and full descriptions. Quota tracking table; stop when the day's budget is used.
3. LLM extraction (`src/server/providers/llm/extractPlace.ts`) with the prompt and JSON schema in `05`.
4. Geocoding + matching to existing places.
5. `pnpm job:discover` CLI and a scheduled run (Vercel Cron or Supabase scheduled function) nightly.
6. Admin discovery queue: candidate cards with the embedded video, extracted fields, map pin to drag and fix, and Approve (creates or links a place) / Reject.
7. Show linked videos on place pages. Compute `trending_score` from recent post count and views.

**Done when:** a nightly run over the Sakleshpur region produces reviewable candidates, and approving one creates a place visible on the route.

## Phase 7 · Instagram (dropped 2026-10-26)

Not built. Instagram's API needs Meta's app review, which fails the owner's rule (`07`, "How we choose features"), and even approved it reads only hashtag results (30 hashtags a week) with no location. Riders can still paste an Instagram post link when they add a place: it is kept as a plain link (`source = 'user_link'`), with no Meta API call and no embed.

## Phase 8 · Polish and launch

- Monsoon warnings on place pages during avoid months, Lighthouse ≥ 90, error monitoring (Sentry), self-hosted OSRM and Valhalla, terms and privacy pages, image and content takedown process. (The offline trip pack is G5 step 11; analytics were built in G3 and G4.)

---

## Suggested first message to Claude Code

> Read CLAUDE.md and everything in docs/. Then do Phase 0 of docs/04-build-plan.md. Stop after Phase 0 and show me what you did before starting Phase 1.
