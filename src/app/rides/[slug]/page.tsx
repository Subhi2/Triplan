import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CountUp, type CountUnit } from "@/components/motion/CountUp";
import { RideCarousel } from "@/components/ride/RideCarousel";
import { MarkRide } from "@/components/ride/MarkRide";
import { RideActions } from "@/components/ride/RideActions";
import { communityEnabled } from "@/lib/community/enabled";
import { PHONE_ACTION_BAR_SPACE } from "@/components/site/PhoneActionBar";
import { RouteSketch } from "@/components/ride/RouteSketch";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { RoadMixBar } from "@/components/trip/RoadMixBar";
import { categoryStyle, PLACE_LIST_CATEGORIES } from "@/lib/categories";
import { formatKm } from "@/lib/format";
import type { LngLat } from "@/lib/geo";
import { mediaSourceName } from "@/lib/media";
import { bestAlongRoute, placeRank, type PlaceAlong } from "@/lib/places";
import { ridePlannerUrl, type Ride } from "@/lib/rides";
import { SITE_NAME, siteUrl } from "@/lib/site";
import { placesAlong, toPlaceAlong } from "@/server/services/corridorService";
import { getPlaceDetail } from "@/server/services/placeDetailService";
import { getRide, rideGallery } from "@/server/services/rideService";
import { EmbedSnippet } from "@/components/embed/EmbedSnippet";
import { PageLang } from "@/server/PageLang";
import { translate, type Lang, type MessageKey } from "@/lib/i18n";
import { categoryWords, detourWords } from "@/lib/placeWords";
import { rideMonthsWords, shortCreditWords } from "@/lib/rideWords";
import { langFromCookie } from "@/server/lang";
import { PageBoundary } from "@/components/ui/PageBoundary";

// Rides change only when seeded again, their places when OpenStreetMap is imported again.
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string }> };

/** Places listed on the page; the rest are a tap away in the planner. */
const LISTED = 15;

const loadRide = cache(async (slug: string) =>
  /^[a-z0-9-]{3,100}$/.test(slug) ? getRide(slug).catch(() => null) : null,
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await loadRide((await params).slug);
  if (!found) {
    return { title: `${translate(await langFromCookie(), "rides.notFound")} · ${SITE_NAME}` };
  }
  const { ride } = found;
  const hairpins = ride.hairpins > 0 ? `, ${ride.hairpins} hairpins` : "";
  const description = `${formatKm(ride.distanceKm * 1000)}${hairpins}. ${ride.blurb}`;
  return {
    title: `${ride.title} · ${SITE_NAME}`,
    description,
    alternates: { canonical: `/rides/${ride.slug}` },
    // The share image comes from opengraph-image.tsx next to this page.
    openGraph: { siteName: SITE_NAME, type: "article", title: ride.title, description },
    twitter: { card: "summary_large_image", title: ride.title, description },
  };
}

/** schema.org TouristTrip: the ride with its stops in order. */
function rideJsonLd(ride: Ride) {
  return {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: ride.title,
    description: ride.blurb,
    url: `${siteUrl()}/rides/${ride.slug}`,
    touristType: ride.vehicle === "bike" ? "Motorcycle riders" : "Road trippers",
    itinerary: {
      "@type": "ItemList",
      numberOfItems: ride.stops.length,
      itemListElement: ride.stops.map((s, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Place",
          name: s.label,
          geo: { "@type": "GeoCoordinates", latitude: s.location[1], longitude: s.location[0] },
        },
      })),
    },
  };
}

function Fact({ label, value, unit }: { label: string; value: number; unit: CountUnit }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-(--surface) px-3 py-2 dark:border-stone-700">
      <dt className="text-xs text-stone-600 dark:text-stone-400">{label}</dt>
      <dd className="tabular font-mono text-lg font-semibold">
        <CountUp value={value} unit={unit} fromServer />
      </dd>
    </div>
  );
}

/** The page's words in the reader's language; the JSON-LD and metadata stay English. */
const wordsFor =
  (lang: Lang) =>
  (key: MessageKey, vars?: Record<string, string | number>): string =>
    translate(lang, key, vars);

export default async function RidePage({ params }: Props) {
  const found = await loadRide((await params).slug);
  if (!found) notFound();
  const lang = await langFromCookie();
  const t = wordsFor(lang);
  const { ride, geometry } = found;
  const places = await placesAlong(geometry, 5_000, PLACE_LIST_CATEGORIES)
    .then((rows) => bestAlongRoute(rows.map(toPlaceAlong), "mixed", ride.distanceKm))
    .catch(() => []);
  const line = geometry.coordinates as LngLat[];
  const gallery = await rideGallery(ride.slug).catch(() => []);
  const lead = gallery.length > 0 ? null : await leadPhoto(places);

  return (
    // The whole page, so the client pieces (Menu, marks, preview) are in the language too.
    <PageBoundary>
      <PageLang lang={lang}>
        <main
          className={`mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-6 [&_header_p]:max-w-prose ${PHONE_ACTION_BAR_SPACE}`}
        >
          <script
            type="application/ld+json"
            // JSON-LD must be inline; "<" is escaped so a name cannot close the script tag.
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(rideJsonLd(ride)).replace(/</g, "\\u003c"),
            }}
          />
          <SiteNav current="/rides" lang={lang} />
          <header className="flex flex-col gap-2">
            <Link
              href="/rides"
              className="text-brand-dark inline-flex min-h-11 items-center self-start text-sm font-bold hover:underline md:min-h-0 dark:text-teal-300"
            >
              ← {t("rides.title")}
            </Link>
            {ride.tier === "legend" && (
              <p className="text-ghat-dark text-xs font-bold tracking-wide uppercase dark:text-orange-300">
                {t("rides.legendTag")}
              </p>
            )}
            <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
              {ride.title}
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {ride.region} · {t(ride.vehicle === "bike" ? "trip.bike" : "trip.car")} ·{" "}
              {t("rides.best", { months: rideMonthsWords(t, lang, ride.bestMonths) })}
            </p>
            <p className="text-base">{ride.blurb}</p>
          </header>

          {gallery.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-5">
              <RideCarousel
                photos={gallery}
                line={line}
                size="hero"
                linkCredit
                className="md:col-span-3"
              />
              <RouteSketch
                line={line}
                className="bg-brand-tint h-40 w-full rounded-2xl md:col-span-2 md:h-80 dark:bg-teal-950"
              />
            </div>
          ) : lead ? (
            <div className="grid gap-3 md:grid-cols-5">
              <figure className="flex flex-col gap-1 md:col-span-3">
                {/* Our own credited photo (Wikimedia Commons or a rider's), never Google's. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={lead.photo.url}
                  alt={
                    lead.photo.author
                      ? t("rides.photoBy", { place: lead.place.name, author: lead.photo.author })
                      : lead.place.name
                  }
                  className="h-56 w-full rounded-2xl bg-stone-200 object-cover md:h-72 dark:bg-stone-800"
                />
                <figcaption className="text-xs text-stone-600 dark:text-stone-400">
                  <Link href={`/place/${lead.place.slug}`} className="font-bold hover:underline">
                    {lead.place.name}
                  </Link>{" "}
                  · km {Math.round(lead.place.kmFromStart)} · {t("rides.photo")}{" "}
                  {lead.photo.authorUrl ? (
                    <a href={lead.photo.authorUrl} rel="noopener noreferrer" className="underline">
                      {lead.photo.author ?? t("rides.unknownAuthor")}
                    </a>
                  ) : (
                    (lead.photo.author ?? t("rides.unknownAuthor"))
                  )}{" "}
                  · {lead.photo.license} ·{" "}
                  {lead.photo.source === "user"
                    ? t("pd.riderPhoto")
                    : mediaSourceName(lead.photo.source)}
                </figcaption>
              </figure>
              <RouteSketch
                line={line}
                className="bg-brand-tint h-40 w-full rounded-2xl md:col-span-2 md:h-72 dark:bg-teal-950"
              />
            </div>
          ) : (
            <RouteSketch
              line={line}
              className="bg-brand-tint h-56 w-full rounded-2xl dark:bg-teal-950"
            />
          )}

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Fact label={t("rides.distance")} value={ride.distanceKm} unit="km" />
            <Fact label={t("rides.rideTime")} value={ride.durationMin} unit="duration" />
            {ride.ascentM !== null && (
              <Fact label={t("rides.climb")} value={ride.ascentM} unit="metres" />
            )}
            {ride.hairpins > 0 ? (
              <Fact label={t("rides.hairpins")} value={ride.hairpins} unit="count" />
            ) : (
              ride.profile && (
                <Fact label={t("rides.highest")} value={ride.profile.highest.m} unit="metres" />
              )
            )}
          </dl>

          {communityEnabled && <MarkRide rideSlug={ride.slug} />}

          <RideActions
            plannerUrl={ridePlannerUrl(ride)}
            storyUrl={`/og/story?ride=${ride.slug}`}
            title={ride.title}
            geometry={geometry}
            ghats={ride.roadMix?.ghats ?? []}
            hairpinKm={ride.curvature?.hairpinKm ?? []}
            profile={ride.profile}
            places={places}
          />

          <EmbedSnippet src={`${siteUrl()}/embed/ride/${ride.slug}`} title={ride.title} />

          {ride.roadMix && (
            <section aria-labelledby="roads" className="flex flex-col gap-1">
              <h2 id="roads" className="font-display text-xl font-bold tracking-tight">
                {t("rides.roads")}
              </h2>
              <RoadMixBar mix={ride.roadMix} words={t} />
            </section>
          )}

          {ride.notes && (
            <aside className="bg-marigold-tint rounded-xl px-4 py-3 text-sm text-stone-900 dark:bg-amber-950 dark:text-amber-100">
              <strong>{t("rides.beforeYouGo")}</strong> {ride.notes}
            </aside>
          )}

          <section aria-labelledby="the-way" className="flex flex-col gap-2">
            <h2 id="the-way" className="font-display text-xl font-bold tracking-tight">
              {t("rides.way")}
            </h2>
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {ride.stops.map((s, i) => (
                <li key={s.label} className="flex items-center gap-2">
                  {i > 0 && (
                    <span aria-hidden className="text-stone-400">
                      →
                    </span>
                  )}
                  <span className="font-bold">{s.label}</span>
                </li>
              ))}
            </ol>
          </section>

          {places.length > 0 && (
            <section aria-labelledby="worth-stopping" className="flex flex-col gap-2">
              <h2 id="worth-stopping" className="font-display text-xl font-bold tracking-tight">
                {t("rides.worth")}
              </h2>
              <ul className="flex flex-col divide-y divide-stone-200 dark:divide-stone-800">
                {places.slice(0, LISTED).map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/place/${p.slug}`}
                      className="flex min-h-12 items-center gap-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-900"
                    >
                      <span className="tabular w-16 shrink-0 font-mono text-sm text-stone-600 dark:text-stone-400">
                        km {Math.round(p.kmFromStart)}
                      </span>
                      <span
                        aria-hidden
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: categoryStyle(p.category).color }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-bold">{p.name}</span>
                        <span className="text-sm text-stone-600 dark:text-stone-400">
                          {categoryWords(t, p.category)} · {detourWords(t, p.detourKm)}
                        </span>
                        {p.thumbUrl && p.thumbCredit && (
                          <span className="block truncate text-xs text-stone-600 dark:text-stone-400">
                            {shortCreditWords(t, p.thumbCredit)}
                          </span>
                        )}
                      </span>
                      {p.thumbUrl && (
                        // Its credit is the line under the place's facts.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.thumbUrl}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-14 w-14 shrink-0 rounded-xl bg-stone-200 object-cover dark:bg-stone-800"
                        />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              {places.length > LISTED && (
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  {t("rides.morePlanner", { n: places.length - LISTED })}
                </p>
              )}
            </section>
          )}
          <SiteFooter lang={lang} />
        </main>
      </PageLang>
    </PageBoundary>
  );
}

/**
 * The photo at the top of the page: the most worthwhile place on the way that has a photo of
 * its own, with the photo's credit. None when no place has one or the database is down.
 */
async function leadPhoto(places: PlaceAlong[]) {
  const best = places
    .filter((p) => p.thumbUrl)
    .sort((a, b) => placeRank(b) - placeRank(a) || a.detourKm - b.detourKm)[0];
  if (!best) return null;
  const detail = await getPlaceDetail(best.slug).catch(() => null);
  const photo = detail?.media[0];
  return photo ? { place: best, photo } : null;
}
