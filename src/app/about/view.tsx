import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { localeOf, translate, type Lang, type MessageKey } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { getStats } from "@/server/services/statsService";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/about, served by src/middleware.ts).

export function aboutMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "nav.about")} · ${SITE_NAME}`,
    description: translate(lang, "about.description", { name: SITE_NAME }),
    alternates: { canonical: "/about" },
  };
}

/** Each source: what it gives in our words, who and the licence as given, or in our words. */
const SOURCES: {
  what: MessageKey;
  who: string | { key: MessageKey };
  href: string;
  licence: string | { key: MessageKey };
}[] = [
  {
    what: "about.srcOsm",
    who: "OpenStreetMap contributors",
    href: "https://www.openstreetmap.org/copyright",
    licence: "ODbL 1.0",
  },
  {
    what: "about.srcOverture",
    who: { key: "about.srcOvertureWho" },
    href: "https://docs.overturemaps.org/attribution/",
    licence: { key: "about.srcOvertureLicence" },
  },
  {
    what: "about.srcTiles",
    who: "OpenFreeMap, OpenMapTiles, OpenStreetMap",
    href: "https://openfreemap.org",
    licence: { key: "about.srcTilesLicence" },
  },
  {
    what: "about.srcRoutes",
    who: { key: "about.srcRoutesWho" },
    href: "https://project-osrm.org",
    licence: { key: "about.srcRoutesLicence" },
  },
  {
    what: "about.srcSearch",
    who: { key: "about.srcSearchWho" },
    href: "https://photon.komoot.io",
    licence: { key: "about.srcSearchLicence" },
  },
  {
    what: "about.srcPhotos",
    who: "Wikimedia Commons",
    href: "https://commons.wikimedia.org",
    licence: { key: "about.srcPhotosLicence" },
  },
  {
    what: "about.srcWeather",
    who: "MET Norway Locationforecast",
    href: "https://api.met.no",
    licence: "CC BY 4.0",
  },
  {
    what: "about.srcTerrain",
    who: { key: "about.srcTerrainWho" },
    href: "https://registry.opendata.aws/terrain-tiles/",
    licence: { key: "about.srcTerrainLicence" },
  },
  {
    what: "about.srcGoogle",
    who: "Google Maps Platform",
    href: "https://cloud.google.com/maps-platform/terms",
    licence: { key: "about.srcGoogleLicence" },
  },
];

function Stat({ value, label, lang }: { value: number | null; label: string; lang: Lang }) {
  // A zero says nothing good about the site; the tile shows once there is something to count.
  if (value === 0) return null;
  return (
    <div className="flex flex-col-reverse rounded-xl border border-stone-200 bg-(--surface) px-4 py-3 dark:border-stone-700">
      <dt className="text-sm text-stone-600 dark:text-stone-400">{label}</dt>
      <dd className="font-display text-3xl font-extrabold">
        {value === null ? "–" : value.toLocaleString(localeOf(lang))}
      </dd>
    </div>
  );
}

export async function AboutView({ lang }: { lang: Lang }) {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const words = (s: string | { key: MessageKey }) => (typeof s === "string" ? s : t(s.key));
  const stats = await getStats().catch(() => null);
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-6 [&_p]:max-w-prose">
      <SiteNav current="/about" lang={lang} />
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
          {t("foot.about", { name: SITE_NAME })}
        </h1>
        <p className="text-lg">{t("site.tagline")}</p>
        <p>{t("about.lead", { name: SITE_NAME })}</p>
      </header>

      <section aria-labelledby="numbers">
        <h2 id="numbers" className="sr-only">
          {t("about.numbers")}
        </h2>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3" data-stats>
          <Stat value={stats?.places ?? null} label={t("about.statPlaces")} lang={lang} />
          <Stat value={stats?.routesPlanned ?? null} label={t("about.statRides")} lang={lang} />
          <Stat value={stats?.tripsSaved ?? null} label={t("about.statTrips")} lang={lang} />
        </dl>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-3">
        <h2 id="how" className="font-display text-2xl font-bold tracking-tight">
          {t("about.how")}
        </h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          {(
            [
              ["about.routesTitle", "about.routes"],
              ["about.placesTitle", "about.places"],
              ["about.checkTitle", "about.check"],
              ["about.upsTitle", "about.ups"],
            ] as const
          ).map(([title, text]) => (
            <li key={title}>
              <strong>{t(title)}</strong> {t(text)}
            </li>
          ))}
        </ol>
        <p>{t("about.built")}</p>
      </section>

      <section aria-labelledby="data" className="flex flex-col gap-3">
        <h2 id="data" className="font-display text-2xl font-bold tracking-tight">
          {t("about.data")}
        </h2>
        <ul className="flex flex-col divide-y divide-stone-200 dark:divide-stone-800">
          {SOURCES.map((s) => (
            <li key={s.what} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
              <span className="font-bold sm:w-64 sm:shrink-0">{t(s.what)}</span>
              <span className="text-sm text-stone-600 dark:text-stone-400">
                <a href={s.href} className="underline">
                  {words(s.who)}
                </a>{" "}
                · {words(s.licence)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="privacy" className="flex flex-col gap-2">
        <h2 id="privacy" className="font-display text-2xl font-bold tracking-tight">
          {t("about.privacy")}
        </h2>
        <p>{t("about.privacyText")}</p>
      </section>

      <section aria-labelledby="who" className="flex flex-col gap-2">
        <h2 id="who" className="font-display text-2xl font-bold tracking-tight">
          {t("about.who")}
        </h2>
        <p>{t("about.whoText")}</p>
        <p>
          <Link
            href="/rides"
            className="text-brand-dark inline-flex min-h-11 items-center font-bold underline md:min-h-0 dark:text-teal-300"
          >
            {t("about.startRide")}
          </Link>
        </p>
      </section>
      <SiteFooter lang={lang} />
    </main>
  );
}
