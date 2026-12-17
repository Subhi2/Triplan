import type { Metadata } from "next";
import Link from "next/link";
import { RideBrowser } from "@/components/ride/RideBrowser";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { listRides, rideGalleries } from "@/server/services/rideService";
import { PageBoundary } from "@/components/ui/PageBoundary";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/rides, served by src/middleware.ts).

export function ridesMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "rides.metaTitle")} · ${SITE_NAME}`,
    description: translate(lang, "rides.metaDescription"),
    alternates: { canonical: "/rides" },
  };
}

export async function RidesView({ lang }: { lang: Lang }) {
  // Timings in the build log: a production build once stalled on this page (2026-11-28).
  const started = Date.now();
  const [rides, photos] = await Promise.all([
    listRides()
      .catch(() => [])
      .finally(() => console.log(`/rides: rides loaded in ${Date.now() - started} ms`)),
    // Photos are a nicety: without them the cards keep their route sketches.
    rideGalleries()
      .catch(() => ({}))
      .finally(() => console.log(`/rides: photos loaded in ${Date.now() - started} ms`)),
  ]);
  return (
    <PageBoundary>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
        <SiteNav current="/rides" lang={lang} />
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
            {translate(lang, "rides.title")}
          </h1>
          <p className="max-w-2xl text-stone-600 dark:text-stone-400">
            {translate(lang, "rides.intro")}
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {translate(lang, "rides.gpxAsk")}{" "}
            <Link href="/" className="text-brand-dark font-bold hover:underline dark:text-teal-300">
              {translate(lang, "rides.gpxLink")}
            </Link>{" "}
            {translate(lang, "rides.gpxTail")}
          </p>
        </header>
        {rides.length === 0 ? (
          <p className="text-stone-600 dark:text-stone-400">{translate(lang, "rides.none")}</p>
        ) : (
          <RideBrowser rides={rides} photos={photos} />
        )}
        <SiteFooter lang={lang} />
      </main>
    </PageBoundary>
  );
}
