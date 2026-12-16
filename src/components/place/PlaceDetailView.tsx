import { formatDuration } from "@/lib/format";
import { googleEnabled } from "@/lib/google";
import { placeGoogleMapsHref } from "@/lib/googleMaps";
import { translate, type Lang, type MessageKey } from "@/lib/i18n";
import type { PlaceDetail } from "@/lib/placeDetail";
import { categoryStyle } from "@/lib/categories";
import { categoryWords, detourWords, estimateBasisWords } from "@/lib/placeWords";
import { mediaSourceName } from "@/lib/media";
import type { Vehicle } from "@/lib/trip";
import { PhotoForm } from "../posts/PhotoForm";
import { PlaceFlagForm } from "../posts/PlaceFlagForm";
import { ReviewForm } from "../posts/ReviewForm";
import { CarryList } from "./CarryList";
import { FromGoogle } from "./FromGoogle";
import { AvoidNowNotice, MonthStrip } from "./MonthStrip";
import { NotKnown } from "./NotKnown";
import { monthShort, vehicleWord } from "./placeText";

interface Props {
  place: PlaceDetail;
  /** The current month (1–12), for the month strip and the items to carry. */
  month: number;
  headingLevel: 1 | 2;
  /** Where the place is on the selected route, when shown from the planner. */
  along?: { kmFromStart: number; detourKm: number } | null;
  /** The trip's vehicle, to warn when the place is better reached another way. */
  vehicle?: Vehicle;
  /** Buttons under the title, e.g. "Add to trip". */
  actions?: React.ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** The reader's language (G12): the server page reads the cookie, the planner's panel useLang(). */
  lang?: Lang;
}

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

interface Fact {
  label: string;
  value: React.ReactNode;
  source?: string;
  /** Sentences take the full row. */
  wide?: boolean;
}

const isEmpty = (value: React.ReactNode) => value === null || value === undefined || value === "";

/**
 * The known facts as tiles, `wide` ones (sentences) across the row; the unknown ones named on one
 * line under them, so a little-known place is not a wall of empty tiles.
 */
function Facts({ facts, className = "", lang }: { facts: Fact[]; className?: string; lang: Lang }) {
  const known = facts.filter((f) => !isEmpty(f.value));
  const unknown = facts.filter((f) => isEmpty(f.value));
  return (
    <>
      {known.length > 0 && (
        <dl className={`grid grid-cols-2 gap-2 ${className}`}>
          {known.map((f) => (
            <div
              key={f.label}
              className={`rounded-xl border border-stone-200 bg-(--surface) px-3 py-2.5 dark:border-stone-800 ${
                f.wide ? "col-span-2" : ""
              }`}
            >
              <dt className="text-xs text-stone-600 dark:text-stone-400">{f.label}</dt>
              <dd className={`mt-0.5 text-[15px] ${f.wide ? "" : "font-bold"}`}>
                {f.value}
                {f.source && (
                  <span className="text-xs text-stone-500 dark:text-stone-400"> ({f.source})</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {unknown.length > 0 && (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          <NotKnown lang={lang} />: {unknown.map((f) => f.label.toLowerCase()).join(", ")}.
        </p>
      )}
    </>
  );
}

/** Says that the fields above or below are estimated, not checked for this place. */
function EstimateNote({ basis, t }: { basis: string; t: T }) {
  return (
    <p className="text-xs text-stone-600 dark:text-stone-400">
      <span className="mr-1.5 rounded-full border border-stone-300 px-2 py-0.5 font-bold dark:border-stone-600">
        {t("pd.estimate")}
      </span>
      {t("pd.estimateNote", { basis })}
    </p>
  );
}

function Section(props: {
  title: string;
  level: 2 | 3;
  /** An anchor to link to (#reviews). */
  id?: string;
  children: React.ReactNode;
}) {
  const H = props.level === 2 ? "h2" : "h3";
  return (
    <section id={props.id} className="flex scroll-mt-4 flex-col gap-2">
      <H className="font-display text-lg font-bold tracking-tight">{props.title}</H>
      {props.children}
    </section>
  );
}

function Stars({ rating, t }: { rating: number; t: T }) {
  return (
    <>
      <span aria-hidden className="text-marigold dark:text-amber-400">
        ★{" "}
      </span>
      <span className="sr-only">{t("place.rated")} </span>
      {rating.toFixed(1)}
    </>
  );
}

const external = "noopener noreferrer nofollow";

/** "visited Mar 2025 by bike", in the reader's language. */
function visitedWords(
  lang: Lang,
  t: T,
  month: number,
  year: number | null,
  vehicle: PlaceDetail["reviews"][number]["vehicleUsed"],
): string {
  const when = year ? `${monthShort(lang, month)} ${year}` : monthShort(lang, month);
  return vehicle
    ? t("pd.visitedBy", { when, vehicle: vehicleWord(lang, vehicle).toLowerCase() })
    : t("pd.visited", { when });
}

const isRoadCondition = (c: string): c is "good" | "fair" | "rough" =>
  c === "good" || c === "fair" || c === "rough";

/**
 * Everything known about a place: photos, rating, guide fields (with "Not known yet" for empty
 * ones), items to carry, reviews and videos. Used on /place/[slug] and in the planner's panel.
 */

export function PlaceDetailView({
  place,
  month,
  headingLevel,
  along,
  vehicle,
  actions,
  headingRef,
  lang = "en",
}: Props) {
  const t: T = (key, vars) => translate(lang, key, vars);
  const cat = categoryStyle(place.category);
  const g = place.guide;
  const basis = place.estimate
    ? estimateBasisWords(t, lang, place.category, place.estimate.basis)
    : null;
  const guessed = place.estimate?.guide ? basis : null;
  const guessedCarry = place.estimate?.carry ? basis : null;
  const H = headingLevel === 1 ? "h1" : "h2";
  const sub = headingLevel === 1 ? 2 : 3;
  const [lng, lat] = place.location;
  const area = [place.district, place.state].filter(Boolean).join(", ");
  const notIdeal =
    vehicle && g && g.bestVehicles.length > 0 && !g.bestVehicles.includes(vehicle)
      ? g.bestVehicles.map((v) => vehicleWord(lang, v).toLowerCase()).join(` ${t("pd.or")} `)
      : null;
  // "From Wikipedia, CC BY-SA 4.0": the source is a link inside the sentence.
  const [descBefore, descAfter] = t("pd.descFrom").split("{source}");

  return (
    <article className="flex flex-col gap-6" aria-labelledby={`place-${place.id}`}>
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 font-bold dark:bg-stone-800">
            <span
              aria-hidden
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: cat.color }}
            />
            {categoryWords(t, place.category)}
          </span>
          {place.trending && (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 font-medium text-rose-800 dark:bg-rose-950 dark:text-rose-300">
              {t("near.trending")}
            </span>
          )}
        </div>
        <H
          id={`place-${place.id}`}
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-[28px] leading-[1.05] font-extrabold tracking-tight outline-none md:text-3xl"
        >
          {place.name}
        </H>
        {area && <p className="text-sm text-stone-600 dark:text-stone-400">{area}</p>}
        {along && (
          <p className="text-sm">
            <span className="tabular font-mono font-semibold">
              KM {Math.round(along.kmFromStart)}
            </span>{" "}
            {t("pd.fromStart")} · {detourWords(t, along.detourKm)}
          </p>
        )}
        <p className="text-sm">
          {place.rating !== null ? (
            <>
              <Stars rating={place.rating} t={t} /> (
              {place.ratingCount === 1
                ? t("pd.oneReview")
                : t("pd.reviewCount", { n: place.ratingCount })}
              )
            </>
          ) : (
            <span className="text-stone-600 dark:text-stone-400">{t("pd.noReviews")}</span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {actions}
          <a
            href={placeGoogleMapsHref(place, googleEnabled)}
            target="_blank"
            rel={external}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-(--surface) px-3.5 text-sm font-bold hover:border-stone-500 md:min-h-10 dark:border-stone-700"
          >
            <svg
              aria-hidden
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {t("bar.openInMaps")}
          </a>
        </div>
      </header>

      <AvoidNowNotice guide={g} month={month} estimated={Boolean(guessed)} />

      {place.media.length > 0 ? (
        <ul
          className="-mx-1 flex snap-x scroll-px-1 gap-2 overflow-x-auto px-1 pb-1"
          aria-label={t("pd.photos")}
        >
          {place.media.map((m) => (
            <li key={m.url} className="w-72 shrink-0 snap-start">
              <figure>
                {/* Photos come from many hosts (Wikimedia, uploads), each shown with its credit. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.thumbUrl ?? m.url}
                  alt={
                    m.author ? t("pd.photoBy", { place: place.name, author: m.author }) : place.name
                  }
                  loading="lazy"
                  className="h-44 w-72 rounded-2xl bg-stone-200 object-cover dark:bg-stone-800"
                />
                <figcaption className="mt-1 truncate text-xs text-stone-600 dark:text-stone-400">
                  {m.authorUrl ? (
                    <a href={m.authorUrl} rel={external} target="_blank" className="underline">
                      {m.author ?? t("pd.unknownAuthor")}
                    </a>
                  ) : (
                    (m.author ?? t("pd.unknownAuthor"))
                  )}{" "}
                  · {m.license} ·{" "}
                  {m.source === "user" ? t("pd.riderPhoto") : mediaSourceName(m.source)}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : (
        // With Google on, its photos (if any) fill this gap in the section below.
        !googleEnabled && (
          <p className="rounded-2xl bg-stone-100 px-3 py-8 text-center text-sm text-stone-600 dark:bg-stone-900 dark:text-stone-400">
            {t("pd.noPhotos")}
          </p>
        )
      )}

      {place.postsOpen && <PhotoForm slug={place.slug} placeName={place.name} />}

      <FromGoogle
        key={place.slug}
        slug={place.slug}
        placeName={place.name}
        ownPhotos={place.media.length}
        ownReviews={place.reviews.length}
        headingLevel={sub}
      />

      {place.description && (
        <div className="flex flex-col gap-1">
          <p className="text-sm leading-relaxed">{place.description}</p>
          {place.descriptionCredit && (
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {descBefore}
              <a
                href={place.descriptionCredit.url}
                rel={external}
                target="_blank"
                className="underline"
              >
                {place.descriptionCredit.source === "wikipedia" ? "Wikipedia" : "Wikidata"}
              </a>
              {descAfter}, {place.descriptionCredit.license}
            </p>
          )}
        </div>
      )}

      <Section title={t("pd.gettingThere")} level={sub}>
        <Facts
          lang={lang}
          facts={[
            {
              label: t("pd.bestVehicle"),
              value:
                g && g.bestVehicles.length > 0
                  ? g.bestVehicles.map((v) => vehicleWord(lang, v)).join(", ")
                  : null,
              source: guessed ? t("pd.typical") : undefined,
            },
            { label: t("pd.lastMile"), value: g?.lastMileNote, wide: true },
            {
              label: t("pd.road"),
              value: g?.roadCondition && (
                <span className="capitalize">
                  {isRoadCondition(g.roadCondition)
                    ? t(`pd.road.${g.roadCondition}`)
                    : g.roadCondition}
                </span>
              ),
            },
          ]}
        />
        {notIdeal && vehicle && (
          <p className="bg-marigold-tint text-ghat-dark rounded-xl px-3 py-2.5 text-sm font-bold dark:bg-orange-950 dark:text-orange-200">
            {t("pd.betterBy", {
              better: notIdeal,
              vehicle: vehicleWord(lang, vehicle).toLowerCase(),
            })}
          </p>
        )}
      </Section>

      <Section title={t("pd.whenToGo")} level={sub}>
        {guessed && <EstimateNote basis={guessed} t={t} />}
        <MonthStrip guide={g} month={month} estimated={Boolean(guessed)} lang={lang} />
        <Facts
          lang={lang}
          className="mt-1"
          facts={[
            { label: t("pd.timeOfDay"), value: g?.bestTimeOfDay },
            {
              label: t("pd.timeNeeded"),
              value: g?.visitDurationMin
                ? t("pd.about", { duration: formatDuration(g.visitDurationMin) })
                : null,
            },
          ]}
        />
      </Section>

      <Section title={t("pd.whatToCarry")} level={sub}>
        {guessedCarry && !guessed && <EstimateNote basis={guessedCarry} t={t} />}
        <CarryList carry={place.carry} month={month} lang={lang} />
      </Section>

      <Section title={t("pd.visiting")} level={sub}>
        <Facts
          lang={lang}
          facts={[
            {
              label: t("pd.timings"),
              value: g?.timings ?? place.osm.openingHours,
              source: !g?.timings && place.osm.openingHours ? "OpenStreetMap" : undefined,
              wide: true,
            },
            {
              label: t("pd.entryFee"),
              value: g?.entryFee ?? place.osm.fee,
              source: !g?.entryFee && place.osm.fee ? "OpenStreetMap" : undefined,
            },
            { label: t("pd.dressCode"), value: g?.dressCode },
            { label: t("pd.permit"), value: g?.permitNeeded },
            ...(g?.notes ? [{ label: t("pd.notes"), value: g.notes, wide: true }] : []),
          ]}
        />
      </Section>

      <Section title={t("pd.reviews")} level={sub} id="reviews">
        {place.reviews.length === 0 ? (
          <p className="text-sm text-stone-600 dark:text-stone-400">{t("pd.noReviews")}.</p>
        ) : (
          <ul className="space-y-3">
            {place.reviews.map((r) => (
              <li key={r.id} className="text-sm">
                <p>
                  <Stars rating={r.rating} t={t} /> · {r.author ?? t("pd.traveller")}
                  {r.visitedMonth && (
                    <span className="text-stone-600 dark:text-stone-400">
                      {" "}
                      · {visitedWords(lang, t, r.visitedMonth, r.visitedYear, r.vehicleUsed)}
                    </span>
                  )}
                </p>
                {r.body && <p className="mt-0.5 leading-relaxed">{r.body}</p>}
              </li>
            ))}
          </ul>
        )}
        {place.postsOpen && <ReviewForm slug={place.slug} placeName={place.name} />}
      </Section>

      {/* Seen in films (G12): Wikidata's filming locations, CC0, credited. */}
      {place.films && place.films.length > 0 && (
        <Section title={t("pd.films")} level={sub}>
          <ul className="flex flex-col gap-1 text-sm">
            {place.films.map((f) => (
              <li key={f.qid}>
                <a
                  href={`https://www.wikidata.org/wiki/${f.qid}`}
                  target="_blank"
                  rel={external}
                  className="font-bold underline"
                >
                  {f.title}
                </a>
                {f.year ? ` (${f.year})` : ""}
              </li>
            ))}
          </ul>
          <p className="text-xs text-stone-600 dark:text-stone-400">{t("pd.filmsCredit")}</p>
        </Section>
      )}

      {/* Nothing fills videos until the YouTube discovery (phase 6): no empty section till then. */}
      {place.videos.length > 0 && (
        <Section title={t("pd.videos")} level={sub}>
          <ul className="space-y-1 text-sm">
            {place.videos.map((v) => (
              <li key={v.url}>
                <a
                  href={v.url}
                  rel={external}
                  target="_blank"
                  className="text-brand inline-flex min-h-11 items-center underline md:min-h-0 dark:text-teal-300"
                >
                  {v.title ?? v.url}
                </a>
                <span className="text-stone-600 dark:text-stone-400">
                  {" "}
                  · YouTube
                  {v.creator && ` · ${v.creator}`}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <footer className="flex flex-col gap-2 border-t border-stone-200 pt-3 text-sm dark:border-stone-800">
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
            rel={external}
            target="_blank"
            className="text-brand inline-flex min-h-11 items-center underline md:min-h-0 dark:text-teal-300"
          >
            {t("pd.directions")}
          </a>
          <a
            href={
              place.osm.id
                ? `https://www.openstreetmap.org/${place.osm.id}`
                : `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`
            }
            rel={external}
            target="_blank"
            className="text-brand inline-flex min-h-11 items-center underline md:min-h-0 dark:text-teal-300"
          >
            OpenStreetMap
          </a>
          {place.osm.wikipediaUrl && (
            <a
              href={place.osm.wikipediaUrl}
              rel={external}
              target="_blank"
              className="text-brand inline-flex min-h-11 items-center underline md:min-h-0 dark:text-teal-300"
            >
              Wikipedia
            </a>
          )}
          {place.osm.website && (
            <a
              href={place.osm.website}
              rel={external}
              target="_blank"
              className="text-brand inline-flex min-h-11 items-center underline md:min-h-0 dark:text-teal-300"
            >
              {t("pd.website")}
            </a>
          )}
        </p>
        {place.osm.id && (
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t("pd.mapData")}{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              rel={external}
              target="_blank"
              className="underline"
            >
              {t("pd.osmContributors")}
            </a>
          </p>
        )}
        {/* A closed, misplaced or doubled place, told to an admin (G8); never shown publicly. */}
        {place.postsOpen && <PlaceFlagForm slug={place.slug} placeName={place.name} />}
      </footer>
    </article>
  );
}
