import { z } from "zod";
import type { RouteCurvature } from "./curvature";
import type { ElevationProfile } from "./elevation";
import type { LngLat } from "./geo";
import type { RoadMix } from "./trip";
import { lngLatSchema, VEHICLES, type Vehicle } from "./trip";
import { serializeTripUrl, type UrlStop } from "./tripUrl";

// Famous rides (docs/02-architecture.md, "Famous rides"): a hand-picked list kept as data in
// data/rides.json, routed once by `pnpm db:seed-rides` into the ride table. Never hard-coded in
// app logic: pages and the planner read whatever rides the table holds.

/** "legend" rides are the once-in-a-lifetime ones; the rest are "classic". */
export const RIDE_TIERS = ["classic", "legend"] as const;
export type RideTier = (typeof RIDE_TIERS)[number];

const stopSchema = z.object({ label: z.string().min(1).max(80), location: lngLatSchema });

export const rideSourceSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(5).max(80),
  blurb: z.string().min(40).max(400),
  region: z.string().min(2).max(60),
  vehicle: z.enum(VEHICLES),
  tags: z.array(z.string().min(2).max(30)).max(4),
  tier: z.enum(RIDE_TIERS).default("classic"),
  bestMonths: z.array(z.number().int().min(1).max(12)).min(1).max(12),
  notes: z.string().max(400).nullable().default(null),
  stops: z.array(stopSchema).min(2).max(7),
  /** Points the route must pass within CHECKPOINT_M, so a wrong road is never stored. */
  checkpoints: z.array(stopSchema).default([]),
  expect: z.object({ km: z.number().positive(), hairpinsMin: z.number().int().min(0).optional() }),
});

export const ridesFileSchema = z.array(rideSourceSchema).min(1);

export type RideSource = z.infer<typeof rideSourceSchema>;

/** The route must pass this close to every checkpoint (bypasses miss town centres by 1–2 km). */
export const CHECKPOINT_M = 3_000;
/** The routed distance may differ from the expected one by this share. */
export const KM_TOLERANCE = 0.15;

/** A famous ride as stored (ride table) and shown on its page. */
export interface Ride {
  slug: string;
  title: string;
  blurb: string;
  region: string;
  vehicle: Vehicle;
  tags: string[];
  tier: RideTier;
  bestMonths: number[];
  notes: string | null;
  stops: UrlStop[];
  distanceKm: number;
  durationMin: number;
  ascentM: number | null;
  hairpins: number;
  roadMix: RoadMix | null;
  curvature: RouteCurvature | null;
  profile: ElevationProfile | null;
}

/** A ride in a list: the numbers and a small line to sketch. */
/** A ride card's photo: the best place near its road that has one, with the photo's credit. */
export interface RidePhoto {
  thumbUrl: string;
  placeName: string;
  author: string | null;
  license: string;
  source: string;
  /** The 960 px version, for the ride page; cards use `thumbUrl`. */
  url?: string;
  /** The photo's page on Commons, where the full credit is. */
  pageUrl?: string;
}

export interface RideSummary {
  slug: string;
  title: string;
  region: string;
  vehicle: Vehicle;
  tags: string[];
  tier: RideTier;
  bestMonths: number[];
  stops: UrlStop[];
  distanceKm: number;
  durationMin: number;
  ascentM: number | null;
  hairpins: number;
  /** The highest point on the route in metres, when its elevation profile is stored. */
  highestM: number | null;
  line: LngLat[];
}

/** Broad parts of India for filtering rides, by the first state a ride's region names. */
export const RIDE_AREAS = [
  "South",
  "West",
  "Central",
  "North and Himalaya",
  "East and North-east",
] as const;
export type RideArea = (typeof RIDE_AREAS)[number];

const AREA_OF_STATE: Record<string, RideArea> = {
  karnataka: "South",
  kerala: "South",
  "tamil nadu": "South",
  telangana: "South",
  "andhra pradesh": "South",
  puducherry: "South",
  goa: "West",
  maharashtra: "West",
  gujarat: "West",
  rajasthan: "West",
  "madhya pradesh": "Central",
  "himachal pradesh": "North and Himalaya",
  ladakh: "North and Himalaya",
  "jammu and kashmir": "North and Himalaya",
  "andaman and nicobar islands": "East and North-east",
  uttarakhand: "North and Himalaya",
  punjab: "North and Himalaya",
  haryana: "North and Himalaya",
  delhi: "North and Himalaya",
  "uttar pradesh": "North and Himalaya",
  "west bengal": "East and North-east",
  sikkim: "East and North-east",
  assam: "East and North-east",
  "arunachal pradesh": "East and North-east",
  meghalaya: "East and North-east",
  nagaland: "East and North-east",
  manipur: "East and North-east",
  mizoram: "East and North-east",
  tripura: "East and North-east",
  odisha: "East and North-east",
  bihar: "East and North-east",
  jharkhand: "Central",
  chhattisgarh: "Central",
};

/**
 * "Himachal Pradesh and Ladakh" -> "North and Himalaya": the area of the first state the region
 * names (state names with "and" in them, such as Jammu and Kashmir, match whole). Null for an
 * unknown state.
 */
export function rideArea(region: string): RideArea | null {
  const r = region.trim().toLowerCase();
  const state = Object.keys(AREA_OF_STATE)
    .sort((a, b) => b.length - a.length)
    .find((s) => r === s || r.startsWith(`${s} `) || r.startsWith(`${s},`));
  return state ? AREA_OF_STATE[state]! : null;
}

/** How many rides "Try a famous ride" shows on the empty planner. */
export const FAMOUS_STRIP_COUNT = 8;

/**
 * What a ride card in a list starts with: the first photo of the ride's gallery and how many the
 * gallery holds. The rest load when the rider turns to them (useRideGallery, from
 * /api/rides/[slug]/photos). Sending every gallery made Famous rides 1.2 MB (689 photos, each as
 * an <img> and again as data) and the planner 573 KB.
 */
export interface GalleryPreview {
  first: RidePhoto;
  count: number;
}

/** A photo as a card shows it: the small picture and its credit, without the large version. */
export function cardPhoto(photo: RidePhoto): RidePhoto {
  return {
    thumbUrl: photo.thumbUrl,
    placeName: photo.placeName,
    author: photo.author,
    license: photo.license,
    source: photo.source,
    ...(photo.pageUrl && { pageUrl: photo.pageUrl }),
  };
}

/** Each ride's preview, for the rides given (all of them by default). */
export function galleryPreviews(
  galleries: Record<string, RidePhoto[]>,
  rides?: Pick<RideSummary, "slug">[],
): Record<string, GalleryPreview> {
  const out: Record<string, GalleryPreview> = {};
  for (const slug of rides ? rides.map((r) => r.slug) : Object.keys(galleries)) {
    const photos = galleries[slug];
    if (photos?.[0]) out[slug] = { first: cardPhoto(photos[0]), count: photos.length };
  }
  return out;
}

/** The previews of the rides "Try a famous ride" shows, and no others. */
export function stripPreviews(
  rides: Pick<RideSummary, "slug">[],
  galleries: Record<string, RidePhoto[]>,
): Record<string, GalleryPreview> {
  return galleryPreviews(galleries, rides.slice(0, FAMOUS_STRIP_COUNT));
}

/** /api/rides/[slug]/photos's answer, checked before the carousel shows it. */
export const cardPhotosSchema = z.object({
  photos: z.array(
    z.object({
      thumbUrl: z.string().url(),
      placeName: z.string(),
      author: z.string().nullable(),
      license: z.string(),
      source: z.string(),
      pageUrl: z.string().url().optional(),
    }),
  ),
});

/** The planner link that opens a ride with the same stops. */
export function ridePlannerUrl(ride: Pick<Ride, "stops" | "vehicle">): string {
  const [from, ...rest] = ride.stops;
  const to = rest.pop();
  return `/?${serializeTripUrl({
    from: from ?? null,
    via: rest,
    to: to ?? null,
    vehicle: ride.vehicle,
    corridorKm: 5,
    categories: [],
    maxDetourKm: null,
    rideHours: null,
    days: null,
  })}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sep–Feb" for a run of months (wrapping the year), or "Mar–May, Oct–Nov" for several runs. */
export function monthRange(months: number[]): string {
  const set = new Set(months);
  if (set.size === 12) return "All year";
  if (set.size === 0) return "";
  // Start each run at a month whose previous month is not in the set.
  const runs: [number, number][] = [];
  for (let m = 1; m <= 12; m++) {
    if (!set.has(m) || set.has(m === 1 ? 12 : m - 1)) continue;
    let end = m;
    while (set.has(end === 12 ? 1 : end + 1)) end = end === 12 ? 1 : end + 1;
    runs.push([m, end]);
  }
  return runs
    .map(([a, b]) => (a === b ? MONTHS[a - 1] : `${MONTHS[a - 1]}–${MONTHS[b - 1]}`))
    .join(", ");
}
